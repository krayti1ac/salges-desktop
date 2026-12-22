'use client'

import { useState, useEffect, useMemo, useCallback, useDeferredValue } from 'react'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import { getCurrentUserAgencies, ALL_SALGES_AGENCIES } from '@/lib/user-agencies'
import { getActiveClients, type ClientRecord } from '@/lib/user-clients'
import { getActiveSectors, type SectorRecord } from '@/lib/user-sectors'
import { useLiveArticles } from '@/lib/use-live-master-data'
import { formatDate } from '@/lib/utils'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  type SaleLine,
  type ConsultBL,
  type CatalogProduct,
  DANONE_CATALOG,
  SEED_CONSULT_BLS,
  filterConsultList,
  computeSaleTotals,
  computePaymentMode,
  computeBalanceDue,
  computeEspeceARendre,
  computeClientNextSolde,
  applyGlobalDiscountPercent,
  applyGlobalDiscountValue,
  checkAndApplyPromoGift,
  prepareConsultBlExportData,
  generateNextBlNumber,
  validateLinePMin,
} from '@/lib/sales/admin-sales-utils'

export type SalesChannel = 'all' | 'depot' | 'vendeur' | 'chauffeur'
export type PriceTier = 'Prix1' | 'Prix2' | 'Prix3' | 'Prix4' | 'Colis'

export function useAdminSalesController(initialChannel: SalesChannel, isDirectSupplier: boolean) {
  const [selectedChannel, setSelectedChannel] = useState<SalesChannel>(initialChannel)

  useEffect(() => {
    if (isDirectSupplier) setSelectedChannel('depot')
    else if (initialChannel) setSelectedChannel(initialChannel)
  }, [initialChannel, isDirectSupplier])

  const { articles: liveArticles } = useLiveArticles()
  const effectiveCatalog = useMemo<CatalogProduct[]>(() => {
    const byRef = new Map<string, CatalogProduct>()
    for (const p of DANONE_CATALOG) byRef.set(p.ref.toUpperCase(), p)
    for (const a of liveArticles) {
      const ref = String(a.ref || a.code || '').trim()
      if (!ref) continue
      const key = ref.toUpperCase()
      const ex = byRef.get(key)
      const pu1 = Number(a.pu || ex?.pu1 || 0)
      if (pu1 <= 0) continue
      byRef.set(key, {
        ref,
        code: String(a.code || ex?.code || ref),
        codeBarre: ex?.codeBarre || `6111025${String(a.code || ref).replace(/\D/g, '').padStart(6, '0').slice(-6)}`,
        nom: a.designation || ex?.nom || ref,
        pu1,
        pu2: ex?.pu2 ?? Number((pu1 * 0.97).toFixed(2)),
        pu3: ex?.pu3 ?? Number((pu1 * 0.95).toFixed(2)),
        pu4: ex?.pu4 ?? Number((pu1 * 0.93).toFixed(2)),
        pMin: ex?.pMin ?? Number((pu1 * 0.9).toFixed(2)),
        tva: ex?.tva ?? 0,
        pCarton: Number(a.packaging_qty || ex?.pCarton || 1),
      })
    }
    return Array.from(byRef.values())
  }, [liveArticles])

  const [userAgencies, setUserAgencies] = useState<string[]>(ALL_SALGES_AGENCIES)
  const [clientsList, setClientsList] = useState<ClientRecord[]>([])
  const [sectorsList, setSectorsList] = useState<SectorRecord[]>([])
  const [consultList, setConsultList] = useState<ConsultBL[]>(SEED_CONSULT_BLS)

  useEffect(() => {
    const syncAgencies = () => setUserAgencies(getCurrentUserAgencies())
    const syncDropdowns = () => {
      setClientsList(getActiveClients())
      setSectorsList(getActiveSectors())
    }
    const syncPosTickets = () => {
      Promise.all([
        fetch('/api/sync-pos-sales', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/ventes/yocom-history?section=bls', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ])
        .then(([posJson, yocomJson]) => {
          const tickets = Array.isArray(posJson?.tickets) ? posJson.tickets : []
          const posMapped: ConsultBL[] = tickets
            .filter((t: Record<string, unknown>) => t && t.id)
            .map((t: Record<string, unknown>) => {
              const dt = t.createdAt ? new Date(String(t.createdAt)) : null
              const validDt = dt && !Number.isNaN(dt.getTime()) ? dt : null
              const totalTtc = Number(t.total || 0)
              const received = Number(t.received ?? totalTtc)
              const isCancelled = Boolean(t.cancelled || String(t.status || '').toLowerCase() === 'cancelled')
              const status: ConsultBL['status'] = isCancelled
                ? 'annule'
                : received >= totalTtc ? 'regle' : received > 0 ? 'partiel' : 'non_regle'
              return {
                id: `pos-${String(t.id)}`,
                codeClient: String(t.clientId || '999'),
                client: String(t.client || 'Client Comptoir'),
                blNo: String(t.id),
                date: validDt ? validDt.toLocaleDateString('fr-FR') : '08/10/2026',
                heure: validDt ? validDt.toLocaleTimeString('fr-FR', { hour12: false }) : '12:00:00',
                dureeMinutes: 1.0,
                bc: String(t.source || 'POS'),
                totalHt: Number((totalTtc / 1.2).toFixed(2)),
                totalTtc,
                status,
                selected: true,
                canal: (t.canal as ConsultBL['canal']) || (t.source === 'SALGES_Desktop' ? 'depot' : 'vendeur'),
                vendeur: String(t.agency || 'POS'),
              }
            })
          const yocomBls: ConsultBL[] = Array.isArray(yocomJson?.recentConsultBls) ? yocomJson.recentConsultBls : []
          const combined: ConsultBL[] = []
          const seenBl = new Set<string>()
          for (const bl of [...posMapped, ...yocomBls, ...SEED_CONSULT_BLS]) {
            if (!bl?.blNo || seenBl.has(bl.blNo)) continue
            seenBl.add(bl.blNo)
            combined.push(bl)
          }
          if (combined.length > 0) setConsultList(combined)
        })
        .catch(() => {})
    }

    syncAgencies()
    syncDropdowns()
    syncPosTickets()
    window.addEventListener('salges_user_agencies_updated', syncAgencies)
    window.addEventListener('salges_agences_updated', syncAgencies)
    window.addEventListener('salges_clients_updated', syncDropdowns)
    window.addEventListener('salges_sectors_updated', syncDropdowns)
    window.addEventListener('salges_pos_sales_updated', syncPosTickets)
    window.addEventListener('storage', syncAgencies)
    window.addEventListener('storage', syncDropdowns)
    window.addEventListener('storage', syncPosTickets)
    return () => {
      window.removeEventListener('salges_user_agencies_updated', syncAgencies)
      window.removeEventListener('salges_agences_updated', syncAgencies)
      window.removeEventListener('salges_clients_updated', syncDropdowns)
      window.removeEventListener('salges_sectors_updated', syncDropdowns)
      window.removeEventListener('salges_pos_sales_updated', syncPosTickets)
      window.removeEventListener('storage', syncAgencies)
      window.removeEventListener('storage', syncDropdowns)
      window.removeEventListener('storage', syncPosTickets)
    }
  }, [])

  // Saisie BL state
  const [selectedClientCode, setSelectedClientCode] = useState('999')
  const [blNumber, setBlNumber] = useState('33-268479')
  const [date, setDate] = useState('2026-10-08')
  const [blManuel, setBlManuel] = useState('')
  const [bonDeCommande, setBonDeCommande] = useState('')
  const [commercial, setCommercial] = useState('105: SAID KENCHOUR')
  const [priceTier, setPriceTier] = useState<PriceTier>('Prix1')
  const [montantReglement, setMontantReglement] = useState('')
  const [especeRecu, setEspeceRecu] = useState('')
  const [especeARendre, setEspeceARendre] = useState('')
  const [ajouterDroitDeTimbre, setAjouterDroitDeTimbre] = useState(false)
  const [facturer, setFacturer] = useState(false)
  const [afficherFacture, setAfficherFacture] = useState(false)
  const [chauffeur, setChauffeur] = useState('')
  const [matricule, setMatricule] = useState('')
  const [adresseLivraison, setAdresseLivraison] = useState('')
  const [afficherBl, setAfficherBl] = useState(false)
  const [cacherPu, setCacherPu] = useState(false)
  const [impBs, setImpBs] = useState(false)
  const [impDirect, setImpDirect] = useState(false)
  const [ticketChecked, setTicketChecked] = useState(false)
  const [activeTab, setActiveTab] = useState<'Saisir' | 'FicheArticle'>('Saisir')
  const [remiseGlobalePercent, setRemiseGlobalePercent] = useState('0')
  const [remiseGlobaleVal, setRemiseGlobaleVal] = useState('0')
  const [enregistrerCommeModele, setEnregistrerCommeModele] = useState(false)
  const [lines, setLines] = useState<SaleLine[]>([])

  const currentClient = useMemo(
    () => clientsList.find((c) => c.code === selectedClientCode) || clientsList[0] || { code: selectedClientCode, nom: selectedClientCode, soldeActuel: 0, adresse: '' },
    [clientsList, selectedClientCode]
  )

  useEffect(() => {
    setEspeceARendre(computeEspeceARendre(parseFloat(especeRecu) || 0, parseFloat(montantReglement) || 0))
  }, [especeRecu, montantReglement])

  const { totalHt, totalTtc, totalQt } = useMemo(() => computeSaleTotals(lines), [lines])

  useEffect(() => {
    if (totalTtc > 0 && !montantReglement) {
      setMontantReglement(totalTtc.toFixed(2))
    }
  }, [totalTtc, montantReglement])

  // Consultations state
  const [consultClientSearch, setConsultClientSearch] = useState('')
  const [consultType, setConsultType] = useState('')
  const [consultPeriod, setConsultPeriod] = useState("aujourd'hui")
  const [consultDateDebut, setConsultDateDebut] = useState('2026-10-08')
  const [consultDateFin, setConsultDateFin] = useState('2026-10-08')
  const [consultSecteur, setConsultSecteur] = useState('')
  const [consultCom, setConsultCom] = useState('')
  const [consultBlNo, setConsultBlNo] = useState('')
  const [consultCmdNo, setConsultCmdNo] = useState('')
  const [consultNbrCopie, setConsultNbrCopie] = useState(1)
  const [consultFilterStatus, setConsultFilterStatus] = useState<ConsultBL['status'] | null>(null)
  const [consultBottomTab, setConsultBottomTab] = useState<'Generale' | 'Details'>('Generale')
  const [consultDetailModalOpen, setConsultDetailModalOpen] = useState(false)
  const [consultOptionsModalOpen, setConsultOptionsModalOpen] = useState(false)
  const [activeConsultBl, setActiveConsultBl] = useState<ConsultBL | null>(null)
  const [agenciesChecklist, setAgenciesChecklist] = useState({ all: true, a027: true, a041: false, a082: false })

  const deferredClientSearch = useDeferredValue(consultClientSearch)
  const deferredBlNo = useDeferredValue(consultBlNo)

  const filteredConsultList = useMemo(
    () => filterConsultList(consultList, {
      channel: selectedChannel,
      status: consultFilterStatus,
      clientSearch: deferredClientSearch,
      blNo: deferredBlNo,
    }),
    [consultList, selectedChannel, consultFilterStatus, deferredClientSearch, deferredBlNo]
  )

  const consultTotalHt = useMemo(() => filteredConsultList.filter((c) => c.status !== 'annule').reduce((acc, c) => acc + c.totalHt, 0), [filteredConsultList])
  const consultTotalTtc = useMemo(() => filteredConsultList.filter((c) => c.status !== 'annule').reduce((acc, c) => acc + c.totalTtc, 0), [filteredConsultList])

  // MVente state
  const [mSearchClient, setMSearchClient] = useState('S')
  const [mSearchCode, setMSearchCode] = useState('')
  const [mSearchDate, setMSearchDate] = useState('2026-10-08')
  const [mSearchBl, setMSearchBl] = useState('')
  const [mTab, setMTab] = useState<'Generale' | 'InfoLivraison'>('Generale')
  const [mModClient, setMModClient] = useState('* abd er rahim kartirou')
  const [mModBl, setMModBl] = useState('')
  const [mModDate, setMModDate] = useState('2026-10-08')
  const [mModBlManuel, setMModBlManuel] = useState('')
  const [mModCmd, setMModCmd] = useState('')
  const [mModCom, setMModCom] = useState('')
  const [mModDroitTimbre, setMModDroitTimbre] = useState(false)
  const [mRemise, setMRemise] = useState('0')
  const [mAfficherDoc, setMAfficherDoc] = useState(true)

  // Handlers
  const handleAddProduct = useCallback((prod: CatalogProduct) => {
    let pu = prod.pu1
    if (priceTier === 'Prix2' && prod.pu2 !== undefined) pu = prod.pu2
    if (priceTier === 'Prix3' && prod.pu3 !== undefined) pu = prod.pu3
    if (priceTier === 'Prix4' && prod.pu4 !== undefined) pu = prod.pu4

    const newLine: SaleLine = {
      id: Date.now().toString(),
      codeBarre: prod.codeBarre,
      reference: prod.ref,
      nom: prod.nom,
      qtCarton: 1,
      unitsPerCarton: prod.pCarton,
      qt: prod.pCarton,
      pu,
      pMin: prod.pMin,
      tva: prod.tva,
      ht: prod.pCarton * pu,
      total: prod.pCarton * pu,
      remarques: '',
      remisePercent: 0,
      erreur: '',
    }
    setLines((prev) => [...prev, newLine])
    toast.success(`Ajouté: ${prod.nom}`)
  }, [priceTier])

  const handleLoadArticlesWithStock = useCallback(() => {
    const seededLines: SaleLine[] = effectiveCatalog.slice(0, 8).map((p, idx) => {
      const qtCarton = idx + 2
      const qt = qtCarton * p.pCarton
      const ht = qt * p.pu1
      return {
        id: (idx + 1).toString(),
        codeBarre: p.codeBarre,
        reference: p.ref,
        nom: p.nom,
        qtCarton,
        unitsPerCarton: p.pCarton,
        qt,
        pu: p.pu1,
        pMin: p.pMin,
        tva: p.tva,
        ht,
        total: ht,
        remarques: '',
        remisePercent: 0,
        erreur: '',
      }
    })
    setLines(seededLines)
    toast.info('Liste des articles avec stock chargée')
  }, [effectiveCatalog])

  const handleDeleteLine = useCallback((id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id))
  }, [])

  const handleUpdateLine = useCallback((id: string, field: 'qtCarton' | 'qt' | 'pu' | 'remisePercent', val: number) => {
    setLines((prevLines) => {
      const updatedList = prevLines.map((l) => {
        if (l.id !== id) return l
        const updated = { ...l }
        if (field === 'qtCarton') {
          updated.qtCarton = val
          updated.qt = val * updated.unitsPerCarton
        } else if (field === 'qt') {
          updated.qt = val
          updated.qtCarton = updated.unitsPerCarton ? Number((val / updated.unitsPerCarton).toFixed(2)) : 0
        } else if (field === 'pu') {
          updated.pu = val
        } else if (field === 'remisePercent') {
          updated.remisePercent = val
        }
        const discountedPu = updated.pu * (1 - updated.remisePercent / 100)
        updated.ht = updated.qt * discountedPu
        updated.total = updated.ht * (1 + updated.tva / 100)
        updated.erreur = validateLinePMin(updated)
        return updated
      })

      const promoResult = checkAndApplyPromoGift(updatedList)
      if (promoResult.added) toast.success('🎁 Promotion activée : 1 unité offerte ajoutée automatiquement !')
      return promoResult.lines
    })
  }, [])

  const handleApplyGlobalDiscountPercent = useCallback(() => {
    const p = parseFloat(remiseGlobalePercent) || 0
    if (lines.length === 0) {
      toast.warning('Aucune ligne dans le bon de livraison')
      return
    }
    setLines((prev) => applyGlobalDiscountPercent(prev, p).lines)
    toast.success(`Remise globale de ${p}% appliquée à toutes les lignes !`)
  }, [remiseGlobalePercent, lines.length])

  const handleApplyGlobalDiscountValue = useCallback(() => {
    const val = parseFloat(remiseGlobaleVal) || 0
    if (lines.length === 0) {
      toast.warning('Aucune ligne dans le bon de livraison')
      return
    }
    const result = applyGlobalDiscountValue(lines, val)
    setRemiseGlobalePercent(result.effectivePercent.toFixed(2))
    setLines(result.lines)
    toast.success(`Remise de ${val.toFixed(2)} DH (${result.effectivePercent.toFixed(2)}%) appliquée !`)
  }, [remiseGlobaleVal, lines])

  const handleSaveSale = useCallback(async () => {
    if (lines.length === 0) {
      toast.error('Veuillez ajouter au moins un article dans la vente')
      return
    }
    const invalidLine = lines.find((l) => l.erreur)
    if (invalidLine) {
      toast.error(`Validation impossible : L'article "${invalidLine.nom}" ne respecte pas le prix minimum autorisé (${invalidLine.pMin} DH) !`)
      return
    }

    const receivedAmt = Number((parseFloat(montantReglement) || 0).toFixed(2))
    const totalVal = Number(totalTtc.toFixed(2))
    const balanceDue = computeBalanceDue(totalVal, receivedAmt)
    const canal: ConsultBL['canal'] = selectedChannel === 'all' ? 'depot' : selectedChannel
    const sellerCodePrefix = canal === 'depot' ? 'DEPOT' : String(commercial || '').split(':')[0].trim() || '105'
    const nowTime = new Date().toTimeString().slice(0, 8)
    const ticket = {
      id: blNumber,
      saleId: `desk-${Date.now()}`,
      sellerCode: sellerCodePrefix,
      agency: canal === 'depot' ? 'COMPTOIR DEPOT' : commercial,
      canal,
      clientId: currentClient.code || selectedClientCode,
      clientCode: currentClient.code || selectedClientCode,
      client: currentClient.nom || selectedClientCode,
      paymentMode: computePaymentMode(receivedAmt, totalVal),
      items: lines.map((l) => ({
        code: l.reference,
        ref: l.reference,
        designation: l.nom,
        prix: l.pu,
        qte: l.qt,
        total: Number(l.total.toFixed(2)),
      })),
      total: totalVal,
      received: receivedAmt,
      balanceDue,
      createdAt: `${date}T${nowTime}`,
      source: 'SALGES_Desktop',
    }

    try {
      await fetch('/api/sync-pos-sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: ticket }),
      })
      if (ticket.balanceDue > 0 && ticket.clientCode && ticket.clientCode !== '999') {
        const matched = clientsList.find((c) => c.code === ticket.clientCode)
        const prevSolde = Number(matched?.soldeActuel ?? (matched as unknown as Record<string, unknown>)?.solde ?? 0) || 0
        const nextSolde = computeClientNextSolde(prevSolde, ticket.balanceDue)
        const updatedClient = {
          ...(matched || { id: `c-${ticket.clientCode}`, code: ticket.clientCode, nom: ticket.client }),
          solde: nextSolde,
          soldeActuel: nextSolde,
          balance: nextSolde,
          updated_at: new Date().toISOString(),
        }
        await fetch('/api/sync-clients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ newClient: updatedClient }),
        }).catch(() => {})
        setClientsList((prev) => prev.map((c) => (c.code === ticket.clientCode ? { ...c, soldeActuel: nextSolde } : c)))
        window.dispatchEvent(new CustomEvent('salges_clients_updated'))
      }
      window.dispatchEvent(new CustomEvent('salges_pos_sales_updated'))
      window.dispatchEvent(new CustomEvent('salges_stock_daily_updated'))
    } catch {}

    const newConsultRow: ConsultBL = {
      id: `desk-${Date.now()}`,
      codeClient: ticket.clientCode,
      client: ticket.client,
      blNo: blNumber,
      date: formatDate(date),
      heure: nowTime,
      dureeMinutes: 1.0,
      bc: bonDeCommande || 'SALGES_Desktop',
      totalHt: Number(totalHt.toFixed(2)),
      totalTtc: totalVal,
      status: receivedAmt >= totalVal ? 'regle' : receivedAmt > 0 ? 'partiel' : 'non_regle',
      selected: true,
      canal,
      vendeur: ticket.agency,
    }
    setConsultList((prev) => [newConsultRow, ...prev.filter((r) => r.blNo !== blNumber)])
    setLines([])
    setBlNumber((prev) => generateNextBlNumber(prev))
    toast.success(`Vente enregistrée et synchronisée ! BL N° ${blNumber}`)
  }, [lines, montantReglement, totalTtc, totalHt, selectedChannel, commercial, blNumber, currentClient, selectedClientCode, date, clientsList, bonDeCommande])

  const handleSelectAllConsult = useCallback((checked: boolean) => {
    setConsultList((prev) => prev.map((c) => ({ ...c, selected: checked })))
  }, [])

  const handleToggleSelectRow = useCallback((id: string) => {
    setConsultList((prev) => prev.map((c) => (c.id === id ? { ...c, selected: !c.selected } : c)))
  }, [])

  const handleDeleteConsultBl = useCallback(async () => {
    const sel = consultList.find((b) => b.selected)
    if (!sel) {
      toast.warning('Veuillez cocher ou sélectionner un bon de livraison à supprimer')
      return
    }
    if (await salgesConfirm(`Confirmez-vous la suppression du bon de livraison ${sel.blNo} (${sel.client}) ?`, { variant: 'danger' })) {
      setConsultList((prev) => prev.filter((b) => b.id !== sel.id))
      toast.success(`Bon de livraison ${sel.blNo} supprimé !`)
    }
  }, [consultList])

  const handleExportConsultExcel = useCallback(() => {
    const aoa = prepareConsultBlExportData(consultList)
    const ws = XLSX.utils.aoa_to_sheet(aoa)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'BL_Ventes')
    XLSX.writeFile(wb, 'bl_ventes.xlsx')
    toast.success('Bons de livraison exportés dans bl_ventes.xlsx !')
  }, [consultList])

  return {
    selectedChannel, setSelectedChannel,
    effectiveCatalog, userAgencies, clientsList, sectorsList,
    consultList, filteredConsultList, consultTotalHt, consultTotalTtc,
    selectedClientCode, setSelectedClientCode, currentClient,
    blNumber, setBlNumber, date, setDate, blManuel, setBlManuel,
    bonDeCommande, setBonDeCommande, commercial, setCommercial,
    priceTier, setPriceTier, montantReglement, setMontantReglement,
    especeRecu, setEspeceRecu, especeARendre,
    ajouterDroitDeTimbre, setAjouterDroitDeTimbre,
    facturer, setFacturer, afficherFacture, setAfficherFacture,
    chauffeur, setChauffeur, matricule, setMatricule,
    adresseLivraison, setAdresseLivraison,
    afficherBl, setAfficherBl, cacherPu, setCacherPu,
    impBs, setImpBs, impDirect, setImpDirect,
    ticketChecked, setTicketChecked,
    activeTab, setActiveTab,
    remiseGlobalePercent, setRemiseGlobalePercent,
    remiseGlobaleVal, setRemiseGlobaleVal,
    enregistrerCommeModele, setEnregistrerCommeModele,
    lines, setLines, totalHt, totalTtc, totalQt,
    consultClientSearch, setConsultClientSearch,
    consultType, setConsultType,
    consultPeriod, setConsultPeriod,
    consultDateDebut, setConsultDateDebut,
    consultDateFin, setConsultDateFin,
    consultSecteur, setConsultSecteur,
    consultCom, setConsultCom,
    consultBlNo, setConsultBlNo,
    consultCmdNo, setConsultCmdNo,
    consultNbrCopie, setConsultNbrCopie,
    consultFilterStatus, setConsultFilterStatus,
    consultBottomTab, setConsultBottomTab,
    consultDetailModalOpen, setConsultDetailModalOpen,
    consultOptionsModalOpen, setConsultOptionsModalOpen,
    activeConsultBl, setActiveConsultBl,
    agenciesChecklist, setAgenciesChecklist,
    mSearchClient, setMSearchClient, mSearchCode, setMSearchCode,
    mSearchDate, setMSearchDate, mSearchBl, setMSearchBl,
    mTab, setMTab, mModClient, setMModClient, mModBl, setMModBl,
    mModDate, setMModDate, mModBlManuel, setMModBlManuel,
    mModCmd, setMModCmd, mModCom, setMModCom,
    mModDroitTimbre, setMModDroitTimbre, mRemise, setMRemise,
    mAfficherDoc, setMAfficherDoc,
    handleAddProduct, handleLoadArticlesWithStock, handleDeleteLine,
    handleUpdateLine, handleSaveSale,
    handleApplyGlobalDiscountPercent, handleApplyGlobalDiscountValue,
    handleSelectAllConsult, handleToggleSelectRow,
    handleDeleteConsultBl, handleExportConsultExcel,
  }
}

export type AdminSalesController = ReturnType<typeof useAdminSalesController>
