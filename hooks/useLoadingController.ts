'use client'

import { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'

import { getTourneesFromAgencies, type TourneeItemFromAgency } from '@/lib/user-agencies'
import {
  getRRecupCarryover,
  type RRecupCarryoverPayload,
} from '@/components/admin/F16ClotureVendeurAccessForm'
import {
  SEED_T15_COMMANDES_ENTETES,
  T05_TOURNEES_CATALOG,
  T04_CHAUFFEURS_CATALOG,
  getLiveVendeurs,
  recalculerTotauxDetail,
  buildDetailFromCatalogArticle,
  calculerEmballagesCommande,
  mergeAllActiveArticlesIntoCommande,
  type T15CommandeEntete,
  type T04ChauffeurItem,
} from '@/lib/msAccessCommandesTourneesEngine'
import {
  useLiveArticles,
  useLiveEmballages,
  useLiveConsigneSlots,
  mergeStringOptions,
} from '@/lib/use-live-master-data'
import { resolveEmballageDisplayAbbreviation } from '@/lib/user-emballages'
import { summarizeExpiryMap, type NearestExpirySummary } from '@/lib/fefo-engine'
import { useLanguage } from '@/lib/context/LanguageContext'
import {
  FALLBACK_VEHICULE_OPTIONS,
  applyCarryoverToLines,
  buildAdjustedPosRequestItem,
  buildBonExcelExportRows,
  buildInitialDraftForPosRequest,
  capPosRequestDraftToDepotStock,
  computeEmballagesDepartAndEcart,
  computeSubformTotals,
  convertPosRequestToCommandeEntete,
  deduplicateBonsByCommande,
  filterAndSortCommandeLines,
  mergeLiveArticlesIntoCommandeCatalog,
  repriceLinesForTourneeType,
  resetPosRequestDraftToRequested,
  resolveLoadingViewTab,
  upsertBonAtTop,
  type LoadingDropdownMenu,
  type LoadingModeMaj,
  type LoadingViewTab,
  type PosDraftLineQty,
  type PosLoadingRequestItem,
} from '@/lib/loading/loading-utils'

export function useLoadingController() {
  const { isAr } = useLanguage()
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialOp = searchParams.get('op')
  const initialTab = searchParams.get('tab')
  const fluxParam = searchParams.get('flux')

  const [tourneesList, setTourneesList] = useState<TourneeItemFromAgency[]>(() =>
    getTourneesFromAgencies()
  )
  const [frigoExpiryMap, setFrigoExpiryMap] = useState<Record<string, NearestExpirySummary>>({})
  const [liveVendeurs, setLiveVendeurs] = useState<T04ChauffeurItem[]>(() => getLiveVendeurs())
  const [availableCarryover, setAvailableCarryover] = useState<RRecupCarryoverPayload | null>(() =>
    getRRecupCarryover()
  )

  const { articles: liveArticles } = useLiveArticles()
  const liveEmballages = useLiveEmballages(false)
  const consigneSlots = useLiveConsigneSlots()

  // Load FRIGO nearest expiry lots for FEFO alerts & per-row DLC badges
  useEffect(() => {
    let active = true
    fetch('/api/product-lots?location=FRIGO', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.nearestByProduct && typeof json.nearestByProduct === 'object') {
          setFrigoExpiryMap(json.nearestByProduct)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const frigoExpirySummary = useMemo(() => summarizeExpiryMap(frigoExpiryMap), [frigoExpiryMap])

  const articlesCommandeCatalog = useMemo(
    () => mergeLiveArticlesIntoCommandeCatalog(liveArticles),
    [liveArticles]
  )

  const vehiculeOptions = useMemo(
    () =>
      mergeStringOptions(
        [
          ...liveVendeurs.map((v) => v.vehicule),
          ...tourneesList.map((t) => t.defaultVehicule),
        ],
        FALLBACK_VEHICULE_OPTIONS
      ),
    [liveVendeurs, tourneesList]
  )

  // Live event listeners for agencies, sellers, chauffeurs, and evening R.Récup carryover
  useEffect(() => {
    const syncTournees = () => setTourneesList(getTourneesFromAgencies())
    const syncVendeurs = () => setLiveVendeurs(getLiveVendeurs())
    const syncCarryover = () => setAvailableCarryover(getRRecupCarryover())
    const handleStorageSync = () => {
      syncTournees()
      syncVendeurs()
      syncCarryover()
    }
    syncTournees()
    syncVendeurs()
    syncCarryover()
    window.addEventListener('salges_agences_updated', syncTournees)
    window.addEventListener('salges_users_updated', syncVendeurs)
    window.addEventListener('salges_vendeurs_updated', syncVendeurs)
    window.addEventListener('salges_chauffeurs_updated', syncVendeurs)
    window.addEventListener('salges_rrecup_updated', syncCarryover)
    window.addEventListener('storage', handleStorageSync)
    return () => {
      window.removeEventListener('salges_agences_updated', syncTournees)
      window.removeEventListener('salges_users_updated', syncVendeurs)
      window.removeEventListener('salges_vendeurs_updated', syncVendeurs)
      window.removeEventListener('salges_chauffeurs_updated', syncVendeurs)
      window.removeEventListener('salges_rrecup_updated', syncCarryover)
      window.removeEventListener('storage', handleStorageSync)
    }
  }, [])

  // Bons [T15 Commandes entetes] hydrated from /api/sync-commandes-tournees
  const [bonsList, setBonsList] = useState<T15CommandeEntete[]>(SEED_T15_COMMANDES_ENTETES)
  const [currentBonIndex, setCurrentBonIndex] = useState<number>(0)
  const [bonsHydrated, setBonsHydrated] = useState<boolean>(false)

  useEffect(() => {
    let active = true
    fetch('/api/sync-commandes-tournees', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active) return
        if (Array.isArray(json?.bons) && json.bons.length > 0) {
          setBonsList(deduplicateBonsByCommande(json.bons as T15CommandeEntete[]))
        }
        setBonsHydrated(true)
      })
      .catch(() => {
        if (active) setBonsHydrated(true)
      })

    fetch('/api/sync-rrecup', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active) return
        if (json?.carryover) {
          setAvailableCarryover(json.carryover)
        }
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [])

  // Debounced auto-save of bons to /api/sync-commandes-tournees
  useEffect(() => {
    if (!bonsHydrated) return
    const timer = setTimeout(() => {
      void fetch('/api/sync-commandes-tournees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_all', bons: bonsList }),
      }).catch(() => {})
    }, 450)
    return () => clearTimeout(timer)
  }, [bonsList, bonsHydrated])

  // Active view tab & top navigation dropdown state
  const [viewTab, setViewTab] = useState<LoadingViewTab>(
    () => resolveLoadingViewTab(initialOp, initialTab) || 'f15_saisie'
  )

  useEffect(() => {
    const resolved = resolveLoadingViewTab(initialOp, initialTab)
    if (resolved) setViewTab(resolved)
  }, [initialOp, initialTab])

  const [openDropdown, setOpenDropdown] = useState<LoadingDropdownMenu>(null)
  const navDropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (navDropdownRef.current && !navDropdownRef.current.contains(event.target as Node)) {
        setOpenDropdown(null)
      }
    }
    if (openDropdown) {
      document.addEventListener('mousedown', handleOutsideClick)
      return () => document.removeEventListener('mousedown', handleOutsideClick)
    }
  }, [openDropdown])

  // F15 Editor state
  const [modeMaj, setModeMaj] = useState<LoadingModeMaj>('Modification')
  const [filterOnlyNonZero, setFilterOnlyNonZero] = useState<boolean>(true)
  const [selectedRowIndex, setSelectedRowIndex] = useState<number>(7)
  const [retourEmballageInput, setRetourEmballageInput] = useState<number>(0)

  const currentBon = bonsList[currentBonIndex] || bonsList[0]

  // ================= POS J+1 LOADING REQUESTS =================
  const [posRequests, setPosRequests] = useState<PosLoadingRequestItem[]>([])
  const [loadingPosRequests, setLoadingPosRequests] = useState<boolean>(false)
  const [depotStockByCode, setDepotStockByCode] = useState<Record<string, number>>({})
  const [posEditsById, setPosEditsById] = useState<
    Record<string, Record<string, PosDraftLineQty>>
  >({})
  const [posAdminNotes, setPosAdminNotes] = useState<Record<string, string>>({})

  const initDraftsFromRequests = useCallback((list: PosLoadingRequestItem[]) => {
    setPosEditsById((prev) => {
      const next = { ...prev }
      for (const req of list) {
        if (!next[req.id]) {
          next[req.id] = buildInitialDraftForPosRequest(req)
        }
      }
      return next
    })
    setPosAdminNotes((prev) => {
      const next = { ...prev }
      for (const req of list) {
        if (next[req.id] === undefined && req.adminNote) {
          next[req.id] = req.adminNote
        }
      }
      return next
    })
  }, [])

  const fetchPosLoadingRequests = useCallback(async () => {
    setLoadingPosRequests(true)
    try {
      const [res, stockRes, prodRes] = await Promise.all([
        fetch('/api/sync-loading-requests', { cache: 'no-store' }),
        fetch('/api/sync-stock-daily', { cache: 'no-store' }).catch(() => null),
        fetch('/api/sync-articles', { cache: 'no-store' }).catch(() => null),
      ])
      if (res.ok) {
        const json = await res.json()
        const list = Array.isArray(json?.requests) ? json.requests : Array.isArray(json) ? json : []
        setPosRequests(list)
        initDraftsFromRequests(list)
      }

      const stockMap: Record<string, number> = {}
      if (prodRes && prodRes.ok) {
        const pj = await prodRes.json().catch(() => null)
        const prods = Array.isArray(pj?.articles)
          ? pj.articles
          : Array.isArray(pj?.products)
            ? pj.products
            : Array.isArray(pj)
              ? pj
              : []
        prods.forEach((p: { code?: string; ref?: string; stock?: unknown }) => {
          const stockVal = Number(p?.stock)
          if (!Number.isFinite(stockVal)) return
          const code = String(p?.code || '').trim().toUpperCase()
          const ref = String(p?.ref || '').trim().toUpperCase()
          if (code) stockMap[code] = stockVal
          if (ref && ref !== code) stockMap[ref] = stockVal
        })
      }
      if (stockRes && stockRes.ok) {
        const sj = await stockRes.json().catch(() => null)
        const frigo = sj?.liveFlux?.frigoPhysiqueByRef
        if (frigo && typeof frigo === 'object') {
          Object.entries(frigo as Record<string, { qteTotal?: unknown }>).forEach(([k, v]) => {
            if (v && Number.isFinite(Number(v.qteTotal))) {
              stockMap[String(k).trim().toUpperCase()] = Number(v.qteTotal)
            }
          })
        }
        const snapItems = sj?.snapshot?.items
        if (Array.isArray(snapItems)) {
          snapItems.forEach(
            (it: {
              codeArticle?: string
              code?: string
              ref?: string
              stockFinal?: unknown
              stockActuel?: unknown
              qteTotal?: unknown
            }) => {
              const code = String(it?.codeArticle || it?.code || it?.ref || '')
                .trim()
                .toUpperCase()
              const q = Number(it?.stockFinal ?? it?.stockActuel ?? it?.qteTotal ?? NaN)
              if (code && Number.isFinite(q)) stockMap[code] = q
            }
          )
        }
      }
      setDepotStockByCode(stockMap)
    } catch {
      // silent fallback
    } finally {
      setLoadingPosRequests(false)
    }
  }, [initDraftsFromRequests])

  useEffect(() => {
    void fetchPosLoadingRequests()
  }, [fetchPosLoadingRequests])

  const setPosLineDraftQty = useCallback(
    (reqId: string, code: string, field: 'casiers' | 'units', val: number, pack: number) => {
      const clean = Math.max(0, Math.floor(val || 0))
      setPosEditsById((prev) => {
        const curReq = prev[reqId] || {}
        const curLn = curReq[code] || { casiers: 0, units: 0 }
        return {
          ...prev,
          [reqId]: {
            ...curReq,
            [code]: {
              casiers: field === 'casiers' ? clean : curLn.casiers,
              units:
                field === 'units' ? (pack > 1 ? Math.min(pack - 1, clean) : clean) : curLn.units,
            },
          },
        }
      })
    },
    []
  )

  const handlePosAdminNoteChange = useCallback((reqId: string, note: string) => {
    setPosAdminNotes((prev) => ({ ...prev, [reqId]: note }))
  }, [])

  const handleCapPosRequestToDepotStock = useCallback(
    (reqItem: PosLoadingRequestItem) => {
      const nextLines = capPosRequestDraftToDepotStock(reqItem, depotStockByCode)
      setPosEditsById((prev) => ({ ...prev, [reqItem.id]: nextLines }))
      toast.info(
        isAr
          ? 'تم تعديل الكميات تلقائياً بما لا يتجاوز الستوك المتوفر في المستودع'
          : 'Quantités ajustées selon le stock disponible au dépôt'
      )
    },
    [depotStockByCode, isAr]
  )

  const handleResetPosRequestToRequested = useCallback((reqItem: PosLoadingRequestItem) => {
    const nextLines = resetPosRequestDraftToRequested(reqItem)
    setPosEditsById((prev) => ({ ...prev, [reqItem.id]: nextLines }))
  }, [])

  const updatePosRequestStatus = useCallback(
    async (
      reqItem: PosLoadingRequestItem,
      nextStatus: PosLoadingRequestItem['status']
    ): Promise<PosLoadingRequestItem> => {
      const updatedItem = buildAdjustedPosRequestItem(
        reqItem,
        posEditsById[reqItem.id] || {},
        posAdminNotes[reqItem.id],
        nextStatus
      )
      setPosRequests((prev) => prev.map((r) => (r.id === reqItem.id ? updatedItem : r)))
      try {
        await fetch('/api/sync-loading-requests', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ request: updatedItem, requestItem: updatedItem }),
        })
        toast.success(
          isAr
            ? `تم حفظ واعتماد الكميات وإرسالها لهاتف البائع (${updatedItem.approvedTotalCasiers} صندوق) ✓`
            : `Demande ${reqItem.id} validée et synchronisée vers le POS (${updatedItem.approvedTotalCasiers} cas.) ✓`
        )
      } catch {
        toast.error(
          isAr
            ? 'تعذر مزامنة القبول مع تطبيق الهاتف'
            : 'Impossible de synchroniser le statut vers le POS'
        )
      }
      return updatedItem
    },
    [posEditsById, posAdminNotes, isAr]
  )

  const handleConvertPosRequestToBon = useCallback(
    async (reqItem: PosLoadingRequestItem) => {
      const approvedItem = await updatePosRequestStatus(reqItem, 'PREPAREE_DEPOT')
      const baseTemplate = bonsList[0] || currentBon
      const vendeursPool = liveVendeurs.length > 0 ? liveVendeurs : T04_CHAUFFEURS_CATALOG
      const newBon = convertPosRequestToCommandeEntete(
        approvedItem,
        baseTemplate,
        tourneesList,
        vendeursPool
      )

      setBonsList((prev) => upsertBonAtTop(prev, newBon))
      setCurrentBonIndex(0)
      setModeMaj('Modification')
      setViewTab('f15_saisie')
      toast.success(
        isAr
          ? `تم توليد وصل الشحن ${newBon.nCommande} بالكميات المعدلة للبائع ${approvedItem.sellerName}`
          : `Bon ${newBon.nCommande} généré avec les quantités validées pour ${approvedItem.sellerName} !`
      )
    },
    [updatePosRequestStatus, bonsList, currentBon, liveVendeurs, tourneesList, isAr]
  )

  const pendingPosRequestsCount = useMemo(
    () => posRequests.filter((r) => r.status === 'EN_ATTENTE_MAGASINIER').length,
    [posRequests]
  )

  // ================= DERIVED BON LINES & TOTALS =================
  const displayedLines = useMemo(
    () => filterAndSortCommandeLines(currentBon.lignes, filterOnlyNonZero, viewTab === 'r15_etat'),
    [currentBon.lignes, filterOnlyNonZero, viewTab]
  )

  const selectedLine =
    displayedLines[selectedRowIndex] || displayedLines[0] || currentBon.lignes[0]

  const subformTotals = useMemo(() => computeSubformTotals(currentBon.lignes), [currentBon.lignes])

  const { totalDepart: totalEmballagesDepart, ecart: ecartEmballages } = useMemo(
    () => computeEmballagesDepartAndEcart(currentBon, retourEmballageInput),
    [currentBon, retourEmballageInput]
  )

  // ================= BON HEADER & DETAIL MUTATIONS =================
  const updateHeaderField = useCallback(
    <K extends keyof T15CommandeEntete>(field: K, value: T15CommandeEntete[K]) => {
      setBonsList((prev) =>
        prev.map((b, idx) => {
          if (idx !== currentBonIndex) return b
          const updated = { ...b, [field]: value }

          if (field === 'codeTournee') {
            const trn =
              tourneesList.find((t) => t.codeTournee === value) ||
              T05_TOURNEES_CATALOG.find((t) => t.codeTournee === value)
            if (trn) {
              updated.tourneeLabel = trn.tournee
              updated.typtrn = trn.typtrn
              if (trn.codeTournee === '999998') {
                updated.afacturer = false
              }
              updated.lignes = repriceLinesForTourneeType(
                updated.lignes,
                trn.typtrn,
                articlesCommandeCatalog
              )
            }
          }

          if (field === 'codeChauffeur') {
            const ch =
              liveVendeurs.find((c) => c.codeChauffeur === value) ||
              T04_CHAUFFEURS_CATALOG.find((c) => c.codeChauffeur === value)
            if (ch) {
              updated.vendeurLabel = ch.displayLabel
              if (ch.vehicule) {
                updated.codeVehicule = ch.vehicule
              }
            }
          }

          return updated
        })
      )
    },
    [currentBonIndex, tourneesList, articlesCommandeCatalog, liveVendeurs]
  )

  const handleUpdateDetailLine = useCallback(
    (
      detailId: string,
      field:
        | 'codeArticle'
        | 'qteCommandee'
        | 'qtesupp'
        | 'prixUnitaireC'
        | 'rRecup'
        | 'rTech'
        | 'rComer',
      rawValue: string | number
    ) => {
      setBonsList((prev) =>
        prev.map((bon, idx) => {
          if (idx !== currentBonIndex) return bon

          const nextLines = bon.lignes.map((line) => {
            if (line.id !== detailId) return line

            if (field === 'codeArticle') {
              const newCode = String(rawValue)
              const targetArt = articlesCommandeCatalog.find((a) => a.codeArticle === newCode)
              if (!targetArt) return line

              if (targetArt.codeSusp) {
                toast.error('Attention ! Article suspendu', {
                  description: `L'article ${targetArt.codeArticle} (${targetArt.article}) est suspendu dans le catalogue articles. Sélection annulée.`,
                })
                return line
              }

              return buildDetailFromCatalogArticle(
                targetArt,
                bon.nCommande,
                bon.typtrn,
                line.qteCommandee,
                line.qtesupp,
                true
              )
            }

            const numVal = Number(rawValue) || 0
            return recalculerTotauxDetail({
              ...line,
              [field]: numVal,
              modifie: field === 'qteCommandee' || field === 'qtesupp' ? true : line.modifie,
            })
          })

          const newMntArt = Number(nextLines.reduce((acc, l) => acc + l.chargement, 0).toFixed(2))
          const newMntPVN = Number(
            nextLines.reduce((acc, l) => acc + l.chargementPVN, 0).toFixed(2)
          )

          return {
            ...bon,
            lignes: nextLines,
            mntArt: newMntArt,
            mntArtPVN: newMntPVN,
          }
        })
      )
    },
    [currentBonIndex, articlesCommandeCatalog]
  )

  const handleToggleFilterOrInsertArticles = useCallback(() => {
    if (filterOnlyNonZero) {
      setBonsList((prev) =>
        prev.map((bon, idx) => {
          if (idx !== currentBonIndex) return bon
          return {
            ...bon,
            lignes: mergeAllActiveArticlesIntoCommande(bon.nCommande, bon.typtrn, bon.lignes),
          }
        })
      )
      setFilterOnlyNonZero(false)
      toast.info('Tous les articles actifs (affichcmd = Oui) sont affichés pour saisie rapide.')
    } else {
      setFilterOnlyNonZero(true)
      setSelectedRowIndex(0)
      toast.info('Filtre actif : seules les lignes avec QteCommandée + qtesupp ≠ 0 sont affichées.')
    }
  }, [filterOnlyNonZero, currentBonIndex])

  const handleCalculerEmballage = useCallback(() => {
    const calc = calculerEmballagesCommande(currentBon.lignes)
    setBonsList((prev) =>
      prev.map((bon, idx) => {
        if (idx !== currentBonIndex) return bon
        return {
          ...bon,
          qteEmballage1: calc.qteEmballage1,
          qteEmballage2: calc.qteEmballage2,
          qteEmballage3: calc.qteEmballage3,
          qteEmballage4: calc.qteEmballage4,
          qteEmballage5: calc.qteEmballage5,
          qteEmballage6: calc.qteEmballage6,
        }
      })
    )
    toast.success(
      `Emballages calculés : ${consigneSlots[0]?.abreviation || 'C24'} = ${calc.qteEmballage1}, ${consigneSlots[1]?.abreviation || 'D40'} = ${calc.qteEmballage2}, ${consigneSlots[5]?.abreviation || 'CAL'} = ${calc.qteEmballage6} (Total Départ = ${calc.totalDepart})`
    )
  }, [currentBon.lignes, currentBonIndex, consigneSlots])

  const handleDeleteSelectedLine = useCallback(() => {
    if (!selectedLine) return
    setBonsList((prev) =>
      prev.map((bon, idx) => {
        if (idx !== currentBonIndex) return bon
        const nextLines = bon.lignes.map((l) =>
          l.id === selectedLine.id
            ? recalculerTotauxDetail({ ...l, qteCommandee: 0, qtesupp: 0, modifie: false })
            : l
        )
        return {
          ...bon,
          lignes: nextLines,
          mntArt: Number(nextLines.reduce((a, c) => a + c.chargement, 0).toFixed(2)),
          mntArtPVN: Number(nextLines.reduce((a, c) => a + c.chargementPVN, 0).toFixed(2)),
        }
      })
    )
    toast.success(`Ligne ${selectedLine.codeArticle} (${selectedLine.article}) remise à zéro.`)
  }, [selectedLine, currentBonIndex])

  const handleCreateNewBon = useCallback(() => {
    const nextNum = `26/0180${Math.floor(960 + Math.random() * 39)}`
    const todayFR = new Date().toLocaleDateString('fr-FR')
    const liveTournees = getTourneesFromAgencies()
    const defaultTrn = liveTournees[0] || {
      codeTournee: '027',
      tournee: '027:ABDELAILAH BOUKATCHA',
      typtrn: 'N' as const,
    }
    const defaultCh = (liveVendeurs && liveVendeurs[0]) || T04_CHAUFFEURS_CATALOG[0]
    const carry = getRRecupCarryover()

    const baseLines = articlesCommandeCatalog
      .filter((a) => !a.codeSusp && a.affichcmd)
      .map((art) => buildDetailFromCatalogArticle(art, nextNum, defaultTrn.typtrn, 0, 0, false))

    const { lines: emptyLines, injectedCount } = applyCarryoverToLines(baseLines, carry)

    if (carry && injectedCount > 0) {
      toast.info(
        isAr
          ? `📦 تم إدراج المرتجع الصالح من إغلاق الأمس (${carry.totalValeurDH.toLocaleString('fr-FR')} DH) تلقائياً في خانة R.Récup لهذا البون!`
          : `📦 Le retour sain de la clôture d'hier (${carry.totalValeurDH.toLocaleString('fr-FR')} DH) a été reporté automatiquement dans R.Récup !`
      )
    }

    const newBon: T15CommandeEntete = {
      nCommande: nextNum,
      afacturer: false,
      dateCommande: todayFR,
      heureEdition: `${todayFR} ${new Date().toLocaleTimeString('fr-FR')}`,
      editePar: 'a',
      codeTournee: defaultTrn.codeTournee,
      tourneeLabel: defaultTrn.tournee,
      typtrn: defaultTrn.typtrn,
      codeChauffeur: defaultCh.codeChauffeur,
      vendeurLabel: defaultCh.displayLabel,
      codeVehicule: defaultCh.vehicule,
      codeEmballage1: 'CASIER 24',
      prixEmballage1: 50,
      qteEmballage1: 0,
      codeEmballage2: 'D40 HAUT',
      prixEmballage2: 50,
      qteEmballage2: 0,
      codeEmballage3: 'C.PLF',
      prixEmballage3: 30,
      qteEmballage3: 0,
      codeEmballage4: 'Casier Tetra',
      prixEmballage4: 50,
      qteEmballage4: 0,
      codeEmballage5: 'PALETTE EN BOIS',
      prixEmballage5: 150,
      qteEmballage5: 0,
      codeEmballage6: 'C. A LAIT',
      prixEmballage6: 50,
      qteEmballage6: 0,
      codeEmballage7: 'AUTRE',
      prixEmballage7: 0,
      qteEmballage7: 0,
      qteEmballageR1: 0,
      qteEmballageR2: 0,
      qteEmballageR3: 0,
      qteEmballageR4: 0,
      qteEmballageR5: 0,
      qteEmballageR6: 0,
      qteEmballageR7: 0,
      mntArt: 0,
      mntArtPVN: 0,
      mntEmb: 0,
      mntCred: 0,
      mntRegle: 0,
      valider: false,
      lignes: emptyLines,
    }

    setBonsList((prev) => upsertBonAtTop(prev, newBon))
    setCurrentBonIndex(0)
    setFilterOnlyNonZero(false)
    setModeMaj('Ajout')
    toast.success(`Nouveau Bon de Commande Agence N° ${nextNum} créé !`)
  }, [liveVendeurs, articlesCommandeCatalog, isAr])

  const handleApplyCarryoverToCurrentBon = useCallback(() => {
    const carry = getRRecupCarryover()
    if (!carry || !carry.articles || carry.articles.length === 0) {
      toast.info('Aucun retour marchandise saine (rRecup) disponible en mémoire.')
      return
    }
    setBonsList((prev) =>
      prev.map((bon, bIdx) => {
        if (bIdx !== currentBonIndex) return bon
        const { lines, mntArt, mntArtPVN } = applyCarryoverToLines(bon.lignes, carry)
        return { ...bon, lignes: lines, mntArt, mntArtPVN }
      })
    )
    toast.success(
      `📦 Stock sain reporté (${carry.totalValeurDH.toLocaleString('fr-FR')} DH) injecté dans le bon courant en R.Récup !`
    )
  }, [currentBonIndex])

  const handleValidateCurrentBon = useCallback(() => {
    const validatedBon: T15CommandeEntete = { ...currentBon, valider: true }
    const nextBons = bonsList.map((b, idx) => (idx === currentBonIndex ? validatedBon : b))
    setBonsList(nextBons)
    setModeMaj('Consultation')
    void fetch('/api/sync-commandes-tournees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'validate_bon',
        bon: validatedBon,
        bons: nextBons,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const syncedSeller = json?.syncedLedger?.sellerCode || validatedBon.codeTournee
        const syncedCount = json?.syncedLedger?.items?.length || 0
        toast.success(`Bon de Chargement N° ${validatedBon.nCommande} validé et synchronisé !`, {
          description: `${syncedCount} article(s) injectés dans le stock camion du vendeur ${syncedSeller} (SALGES POS).`,
        })
      })
      .catch(() => {
        toast.success(`Bon de Chargement N° ${validatedBon.nCommande} validé avec succès !`)
      })
  }, [currentBon, bonsList, currentBonIndex])

  const handleCancelEdits = useCallback(() => {
    setBonsList(SEED_T15_COMMANDES_ENTETES)
    toast.info('Modifications annulées.')
  }, [])

  const handleExportExcel = useCallback(() => {
    const rows = buildBonExcelExportRows(displayedLines, (code) =>
      resolveEmballageDisplayAbbreviation(code, liveEmballages)
    )
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Bon_Chargement_T15')
    XLSX.writeFile(wb, `Bon_Chargement_${currentBon.nCommande.replace(/\//g, '-')}.xlsx`)
    toast.success(`Bon N° ${currentBon.nCommande} exporté vers Excel !`)
  }, [displayedLines, liveEmballages, currentBon.nCommande])

  const handlePrintR15 = useCallback((delayMs = 150) => {
    setViewTab('r15_etat')
    setTimeout(() => window.print(), delayMs)
  }, [])

  const handleSelectBonIndex = useCallback((idx: number) => {
    setCurrentBonIndex(idx)
    setSelectedRowIndex(0)
  }, [])

  const handleUpdateCurrentBon = useCallback(
    (updated: T15CommandeEntete) => {
      setBonsList((prev) => prev.map((b, idx) => (idx === currentBonIndex ? updated : b)))
    },
    [currentBonIndex]
  )

  const handleCloseSubView = useCallback(() => setViewTab('f15_saisie'), [])

  const handleOpenCommandeFromHistory = useCallback(
    (nCmd: string) => {
      const foundIdx = bonsList.findIndex((b) => b.nCommande === nCmd)
      if (foundIdx !== -1) setCurrentBonIndex(foundIdx)
      setViewTab('f15_saisie')
    },
    [bonsList]
  )

  const handleOpenRendusFromHistory = useCallback(
    (nCmd: string) => {
      const foundIdx = bonsList.findIndex((b) => b.nCommande === nCmd)
      if (foundIdx !== -1) setCurrentBonIndex(foundIdx)
      setViewTab('dechargement_soir')
    },
    [bonsList]
  )

  const handleShowAllCatalogForAdd = useCallback(() => {
    setFilterOnlyNonZero(false)
    setSelectedRowIndex(displayedLines.length - 1)
    toast.info('Catalogue complet affiché pour ajout de ligne.')
  }, [displayedLines.length])

  const handleActivateModifyMode = useCallback(() => {
    setModeMaj('Modification')
    toast.info('Mode Modification activé.')
  }, [])

  const handleGoToInventory = useCallback(() => router.push('/admin/inventory'), [router])

  return {
    isAr,
    fluxParam,
    // Navigation
    viewTab,
    setViewTab,
    openDropdown,
    setOpenDropdown,
    navDropdownRef,
    // Master Data
    tourneesList,
    liveVendeurs,
    articlesCommandeCatalog,
    vehiculeOptions,
    liveEmballages,
    consigneSlots,
    // FEFO & Carryover
    frigoExpiryMap,
    frigoExpirySummary,
    availableCarryover,
    // Bons & Selection
    bonsList,
    currentBonIndex,
    currentBon,
    displayedLines,
    selectedRowIndex,
    setSelectedRowIndex,
    selectedLine,
    modeMaj,
    filterOnlyNonZero,
    subformTotals,
    retourEmballageInput,
    setRetourEmballageInput,
    totalEmballagesDepart,
    ecartEmballages,
    // POS Requests
    posRequests,
    loadingPosRequests,
    pendingPosRequestsCount,
    depotStockByCode,
    posEditsById,
    posAdminNotes,
    fetchPosLoadingRequests,
    setPosLineDraftQty,
    handlePosAdminNoteChange,
    handleCapPosRequestToDepotStock,
    handleResetPosRequestToRequested,
    updatePosRequestStatus,
    handleConvertPosRequestToBon,
    // Actions
    updateHeaderField,
    handleUpdateDetailLine,
    handleToggleFilterOrInsertArticles,
    handleCalculerEmballage,
    handleDeleteSelectedLine,
    handleCreateNewBon,
    handleApplyCarryoverToCurrentBon,
    handleValidateCurrentBon,
    handleCancelEdits,
    handleExportExcel,
    handlePrintR15,
    handleSelectBonIndex,
    handleUpdateCurrentBon,
    handleCloseSubView,
    handleOpenCommandeFromHistory,
    handleOpenRendusFromHistory,
    handleShowAllCatalogForAdd,
    handleActivateModifyMode,
    handleGoToInventory,
  }
}
