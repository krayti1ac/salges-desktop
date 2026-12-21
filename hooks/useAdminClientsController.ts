'use client'

import { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import { salgesConfirm } from '@/lib/ui-dialogs'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import { createClient } from '@/lib/supabase/client'
import { evaluateClientVisitStatus } from '@/lib/visit-scheduler'
import { mapAccessClientRow } from '@/lib/msAccessMapper'
import {
  getUserAuthorizedAgenciesList,
  getStaticSystemAgencies,
  getCurrentUsername,
} from '@/lib/user-agencies'
import {
  extractClientCatalogMeta,
  loadAccessClientsArchive,
} from '@/lib/clients/access-clients-loader'
import {
  getCachedControlVentesArchive,
  loadControlVentesArchive,
} from '@/lib/control-ventes/archive-loader'
import { reportNewFrigoBreakdown, getMdfResponsibleConfig } from '@/lib/actions/mdf'
import {
  buildCompleteClientsTrackingAndScoring,
  generateMdfDispatchUrls,
  type ControlVentesArchiveData,
  type EvaluatedClientProfile,
} from '@/lib/msAccessControlVentesEngine'
import { getAllClientsForAdmin, saveClientFromAdmin } from '@/lib/actions/clients'
import { useLanguage } from '@/lib/context/LanguageContext'
import { useLiveClientTypes, useLiveSectors, mergeStringOptions } from '@/lib/use-live-master-data'
import { getClientTypesList, saveClientTypesListAsync } from '@/lib/user-client-types'
import { getSectorsList, saveSectorsListAsync } from '@/lib/user-sectors'
import { getVendeursList, saveVendeursListAsync } from '@/lib/user-vendeurs'
import type { ColumnSortState } from '@/components/admin/ExcelTableFilter'
import {
  buildAccessStatsMap,
  buildClientExportRows,
  buildClientMockBls,
  buildClientMockDeliveries,
  computeClientDistinctValuesMap,
  computeClientVisitStatsPure,
  computeMatchingClosedInSearchCount,
  computeMatchingOtherAgenciesCount,
  computeShopStatusCounts,
  DEFAULT_CLIENT_COL_WIDTHS,
  EMPTY_CLIENT_COLUMN_FILTERS,
  filterAndSortClients,
  generateClientGpsShareMessage,
  INITIAL_CLIENT_TYPES,
  INITIAL_VILLES_ZONES,
  isClientClosed,
  isClientInAgency,
  parseGpsClientSide,
  type AdminClientsTab,
  type ClientRow,
  type ClientVisitStats,
  type MapProviderId,
  type MapZoomLevel,
  type MdfFilter,
  type ShopStatusFilter,
} from '@/lib/clients/admin-clients-utils'

let latestAccessStatsMap = buildAccessStatsMap(getCachedControlVentesArchive().clients)

const VISIT_EVAL_CACHE = new WeakMap<ClientRow, ReturnType<typeof evaluateClientVisitStatus>>()

export function getCachedClientVisitEval(c: ClientRow) {
  const cached = VISIT_EVAL_CACHE.get(c)
  if (cached) return cached
  const res = evaluateClientVisitStatus({
    sectorName: c.secteur,
    notesOrAddress: `${c.adresse || ''} ${c.nom || ''}`,
  })
  VISIT_EVAL_CACHE.set(c, res)
  return res
}

export function computeClientVisitStats(c?: ClientRow | null, isAr = false): ClientVisitStats {
  return computeClientVisitStatsPure(c, latestAccessStatsMap, isAr)
}

const INITIAL_SECTEURS: string[] = [
  'AAR Al Aaroui',
  'BACH Bouyafar',
  'Clients Camion',
  'FAT Nador Jadid',
  'SEL Selouane Centre',
  'TIZ Av. Hassan II',
  'ZAI Zaio Sud',
]

const INITIAL_COMMERCIAUX: string[] = [
  '027:ABDELAILAH BOUKATCHA',
  '041:KAMAL FAYAD',
  '082:DAFOUNE ISSAM',
  '105:SAID KENCHOUR',
  '256:AGHDOUM MOHAMED AMINE',
  '309:FATH ABDELKADER',
  'CAT 050-200',
  'CAT 200-400',
  'CAT 400-1000',
]

function mergeSortedUniqueStrings(base: string[], extras: string[]): string[] {
  if (extras.length === 0) return base
  return Array.from(new Set([...base, ...extras.filter(Boolean)])).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  )
}

export function useAdminClientsController() {
  const { isAr } = useLanguage()
  const [clients, setClients] = useState<ClientRow[]>([])
  const [controlVentesArchive, setControlVentesArchive] = useState<ControlVentesArchiveData>(() =>
    getCachedControlVentesArchive()
  )
  const hasHydratedInitialSelectionRef = useRef(false)
  const [visibleClientsLimit, setVisibleClientsLimit] = useState<number>(120)
  const [selectedId, setSelectedId] = useState<string>('1')
  const [activeTab, setActiveTab] = useState<AdminClientsTab>('clients')
  const [showListView, setShowListView] = useState<boolean>(false)
  const [mdfFilter, setMdfFilter] = useState<MdfFilter>('all')
  const [shopStatusFilter, setShopStatusFilter] = useState<ShopStatusFilter>('ACTIF')

  // Lazily hydrate CONTROL VENTES archive (frigos, actions, visit stats) without blocking initial paint
  useEffect(() => {
    let active = true
    void loadControlVentesArchive().then((archive) => {
      if (!active) return
      latestAccessStatsMap = buildAccessStatsMap(archive.clients)
      setControlVentesArchive(archive)
    })
    return () => {
      active = false
    }
  }, [])

  const accessStatsMap = useMemo(
    () => buildAccessStatsMap(controlVentesArchive.clients),
    [controlVentesArchive.clients]
  )

  const selectedClient = clients.find((c) => c.id === selectedId) || clients[0]

  const evaluatedProfile: EvaluatedClientProfile | null = useMemo(() => {
    if (!selectedClient) return null
    return buildCompleteClientsTrackingAndScoring(selectedClient, controlVentesArchive)
  }, [selectedClient, controlVentesArchive])

  // Dropdown master-data states
  const liveClientTypes = useLiveClientTypes(true)
  const liveSectors = useLiveSectors(true)
  const [clientTypes, setClientTypes] = useState<string[]>(INITIAL_CLIENT_TYPES)
  const [secteursList, setSecteursList] = useState<string[]>(INITIAL_SECTEURS)
  const [commerciauxList, setCommerciauxList] = useState<string[]>(INITIAL_COMMERCIAUX)
  const [villesZonesList, setVillesZonesList] = useState<string[]>(INITIAL_VILLES_ZONES)

  const effectiveClientTypes = useMemo(
    () =>
      mergeStringOptions(
        liveClientTypes.map((ct) => ct.nom),
        clientTypes
      ),
    [liveClientTypes, clientTypes]
  )

  const effectiveSecteursList = useMemo(
    () =>
      mergeStringOptions(
        liveSectors.map((s) => s.nom),
        secteursList
      ),
    [liveSectors, secteursList]
  )

  const selectedClientVisitStats = useMemo(
    () => computeClientVisitStatsPure(selectedClient, accessStatsMap, isAr),
    [selectedClient, accessStatsMap, isAr]
  )

  // Form states
  const [formNom, setFormNom] = useState(selectedClient?.nom || '')
  const [formTel, setFormTel] = useState(selectedClient?.tel || '')
  const [formCommercial, setFormCommercial] = useState(selectedClient?.commerciale || 'CAT 050-200')
  const [formAdresse, setFormAdresse] = useState(selectedClient?.adresse || '')
  const [formType, setFormType] = useState('Standard')
  const [formQrCode, setFormQrCode] = useState(selectedClient?.qrCode || '')
  const [formIce, setFormIce] = useState(selectedClient?.ice || '')
  const [formFridge, setFormFridge] = useState(selectedClient?.fridge_number || '')
  const [formEmail, setFormEmail] = useState(selectedClient?.email || '')
  const [formPrixType, setFormPrixType] = useState(selectedClient?.prixType || '1')
  const [formPlafond, setFormPlafond] = useState(String(selectedClient?.plafond || 0))
  const [formCin, setFormCin] = useState(selectedClient?.cin || '')
  const [formSoldePoint, setFormSoldePoint] = useState(String(selectedClient?.soldePoint || 0))
  const [formSecteur, setFormSecteur] = useState(selectedClient?.secteur || 'Clients Camion')
  const [formIf, setFormIf] = useState(selectedClient?.ifCode || '')
  const [formPhotoUrl, setFormPhotoUrl] = useState<string>(selectedClient?.photoUrl || '')

  const [formDefaultPos, setFormDefaultPos] = useState(selectedClient?.clientDefaultPOS ?? true)
  const [formComptant, setFormComptant] = useState(selectedClient?.clientComptant ?? true)
  const [formEcheance, setFormEcheance] = useState(String(selectedClient?.echeanceJours ?? 0))
  const [formPlafonner, setFormPlafonner] = useState(selectedClient?.clientPlafonner ?? false)
  const [formDesactGps, setFormDesactGps] = useState(selectedClient?.desactRestrictionsGPS ?? false)
  const [formStatutMagasin, setFormStatutMagasin] = useState<'ACTIF' | 'FERME'>(
    isClientClosed(selectedClient) ? 'FERME' : 'ACTIF'
  )
  const [formMotifFermeture, setFormMotifFermeture] = useState(selectedClient?.motifFermeture || '')
  const [formDateFermeture, setFormDateFermeture] = useState(selectedClient?.dateFermeture || '')

  // GPS Coordinates & Map Provider
  const [formLatitude, setFormLatitude] = useState(String(selectedClient?.latitude || 35.1687))
  const [formLongitude, setFormLongitude] = useState(String(selectedClient?.longitude || -2.9335))
  const [mapZoomLevel, setMapZoomLevel] = useState<MapZoomLevel>('proche')
  const [mapProvider, setMapProvider] = useState<MapProviderId>('google_hybrid')

  // Search Filters & Agency list
  const [searchQuery, setSearchQuery] = useState('')
  const [searchSecteur, setSearchSecteur] = useState('')
  const [searchVendeur, setSearchVendeur] = useState('')
  const [isADetail, setIsADetail] = useState(false)
  const [selectedAgence, setSelectedAgence] = useState('')
  const [availableAgencies, setAvailableAgencies] = useState<string[]>(() =>
    getStaticSystemAgencies()
  )

  // Avance Tab States
  const [plafondTousRadio, setPlafondTousRadio] = useState<'oui' | 'non'>('oui')
  const [plafondTousVal, setPlafondTousVal] = useState('')
  const [echeanceTousVal, setEcheanceTousVal] = useState('90')
  const [plafondGlobalVal, setPlafondGlobalVal] = useState('')

  // Top Action Modals States
  const [situationDialogOpen, setSituationDialogOpen] = useState(false)
  const [livraisonsModalOpen, setLivraisonsModalOpen] = useState(false)
  const [listeBlModalOpen, setListeBlModalOpen] = useState(false)
  const [partagerGpsModalOpen, setPartagerGpsModalOpen] = useState(false)
  const [arabicModalOpen, setArabicModalOpen] = useState(false)
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false)

  // Coller GPS Modal States
  const [collerGpsModalOpen, setCollerGpsModalOpen] = useState(false)
  const [pastedGpsText, setPastedGpsText] = useState('')
  const [parsedGpsResult, setParsedGpsResult] = useState<{
    lat: number
    lng: number
    source: string
    resolvedUrl?: string
  } | null>(null)
  const [isParsingGps, setIsParsingGps] = useState(false)
  const [parseGpsError, setParseGpsError] = useState<string | null>(null)

  // Inline [+] Modals States
  const [addTypeModalOpen, setAddTypeModalOpen] = useState(false)
  const [newTypeName, setNewTypeName] = useState('')

  const [addSecteurModalOpen, setAddSecteurModalOpen] = useState(false)
  const [newSecteurCode, setNewSecteurCode] = useState('')
  const [newSecteurNom, setNewSecteurNom] = useState('')
  const [newSecteurCommercial, setNewSecteurCommercial] = useState('')

  const [addVilleZoneModalOpen, setAddVilleZoneModalOpen] = useState(false)
  const [newVilleZoneNom, setNewVilleZoneNom] = useState('')

  const [addCommercialModalOpen, setAddCommercialModalOpen] = useState(false)
  const [newCommercialCode, setNewCommercialCode] = useState('')
  const [newCommercialNom, setNewCommercialNom] = useState('')
  const [newCommercialTel, setNewCommercialTel] = useState('')

  // Refs
  const excelClientsInputRef = useRef<HTMLInputElement>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)
  const mapIframeRef = useRef<HTMLIFrameElement>(null)

  // Excel column resize / sort / filter states
  const [clientColWidths, setClientColWidths] = useState<Record<string, number>>(
    DEFAULT_CLIENT_COL_WIDTHS
  )
  const [clientSortState, setClientSortState] = useState<ColumnSortState | null>(null)
  const [clientColumnFilters, setClientColumnFilters] = useState<Record<string, string[] | null>>(
    EMPTY_CLIENT_COLUMN_FILTERS
  )

  const handleSelectClient = useCallback((c: ClientRow) => {
    const raw = c as ClientRow & { closed_reason?: string; closed_at?: string }
    setSelectedId(c.id)
    setFormNom(c.nom || '')
    setFormTel(c.tel || '')
    setFormCommercial(c.commerciale || 'CAT 050-200')
    setFormAdresse(c.adresse || '')
    setFormQrCode(c.qrCode || '')
    setFormIce(c.ice || '')
    setFormFridge(c.fridge_number || '')
    setFormEmail(c.email || '')
    setFormPrixType(c.prixType || '1')
    setFormPlafond(String(c.plafond ?? 0))
    setFormCin(c.cin || '')
    setFormSoldePoint(String(c.soldePoint ?? 0))
    setFormSecteur(c.secteur || 'Clients Camion')
    setFormIf(c.ifCode || '')
    setFormDefaultPos(c.clientDefaultPOS ?? true)
    setFormComptant(c.clientComptant ?? true)
    setFormEcheance(String(c.echeanceJours ?? 0))
    setFormPlafonner(c.clientPlafonner ?? false)
    setFormDesactGps(c.desactRestrictionsGPS ?? false)
    setFormStatutMagasin(isClientClosed(c) ? 'FERME' : 'ACTIF')
    setFormMotifFermeture(c.motifFermeture || raw.closed_reason || '')
    setFormDateFermeture(c.dateFermeture || raw.closed_at || '')
    setFormPhotoUrl(c.photoUrl || '')
    setFormLatitude(c.latitude ? String(c.latitude) : '')
    setFormLongitude(c.longitude ? String(c.longitude) : '')

    try {
      mapIframeRef.current?.contentWindow?.postMessage(
        {
          type: 'SALGES_FOCUS_CLIENT',
          id: c.id,
          code: c.code,
          nom: c.nom,
          lat: c.latitude ?? null,
          lng: c.longitude ?? null,
          hasGps: Boolean(c.latitude && c.longitude),
          adresse: c.adresse || '',
          secteur: c.secteur || '',
        },
        '*'
      )
    } catch {}
  }, [])

  // Real-time listener for interactive map clicks & marker drags
  useEffect(() => {
    const handleMapMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'SALGES_MAP_COORD_CHANGE') {
        const { lat, lng } = event.data
        if (typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng)) {
          setFormLatitude(lat.toFixed(6))
          setFormLongitude(lng.toFixed(6))
        }
      }
      if (event.data && event.data.type === 'SALGES_MAP_SELECT_CLIENT') {
        const found = clients.find(
          (c) => c.id === event.data.clientId || c.code === event.data.clientCode
        )
        if (found) {
          handleSelectClient(found)
        }
      }
    }
    window.addEventListener('message', handleMapMessage)
    return () => window.removeEventListener('message', handleMapMessage)
  }, [clients, handleSelectClient])

  // Synchronize authorized agencies
  useEffect(() => {
    const handleAgSync = () => {
      setAvailableAgencies(
        getUserAuthorizedAgenciesList(getCurrentUsername()).sort((a, b) =>
          a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
        )
      )
    }
    handleAgSync()
    window.addEventListener('salges_agences_updated', handleAgSync)
    window.addEventListener('storage', handleAgSync)
    return () => {
      window.removeEventListener('salges_agences_updated', handleAgSync)
      window.removeEventListener('storage', handleAgSync)
    }
  }, [])

  // Load saved column widths
  useEffect(() => {
    try {
      const saved = localStorage.getItem('salges_clients_col_widths')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed && typeof parsed === 'object') {
          setClientColWidths((prev) => ({ ...prev, ...parsed }))
        }
      }
    } catch {}
  }, [])

  // Hydrate initial form selection once clients arrive asynchronously
  useEffect(() => {
    if (hasHydratedInitialSelectionRef.current || clients.length === 0) return
    const target = clients.find((c) => c.id === selectedId) || clients[0]
    if (target) {
      hasHydratedInitialSelectionRef.current = true
      handleSelectClient(target)
    }
  }, [clients, selectedId, handleSelectClient])

  // Load clients: localStorage warm cache + Supabase primary + lazy server archive fallback
  useEffect(() => {
    let mounted = true
    let loadedFromSupabase = false
    let hasRichClients = false

    const applyCatalogMetaFromClients = (list: ClientRow[]) => {
      if (!mounted || list.length === 0) return
      const meta = extractClientCatalogMeta(list)
      if (meta.secteurs.length > 0) {
        setSecteursList((prev) => mergeSortedUniqueStrings(prev, meta.secteurs))
      }
      if (meta.commerciaux.length > 0) {
        setCommerciauxList((prev) => mergeSortedUniqueStrings(prev, meta.commerciaux))
      }
    }

    const loadArchiveFallback = () => {
      if (!mounted || loadedFromSupabase || hasRichClients) return
      void loadAccessClientsArchive({ mode: 'full' }).then((archiveClients) => {
        if (!mounted || loadedFromSupabase || hasRichClients || archiveClients.length === 0) return
        hasRichClients = true
        setClients(archiveClients)
        applyCatalogMetaFromClients(archiveClients)
      })
    }

    try {
      const storedTypes = localStorage.getItem('salges_client_types')
      if (storedTypes) {
        const parsedTypes = JSON.parse(storedTypes)
        if (Array.isArray(parsedTypes)) {
          setClientTypes(
            Array.from(
              new Set(
                parsedTypes
                  .map((t: unknown) =>
                    typeof t === 'string'
                      ? t
                      : (t as { nom?: string; name?: string })?.nom ||
                        (t as { nom?: string; name?: string })?.name ||
                        ''
                  )
                  .filter(Boolean)
                  .map((t: string) => (t === 'Boutique حانوت' ? 'Boutique' : t))
              )
            )
          )
        }
      }
      const storedSecteurs = localStorage.getItem('salges_client_secteurs')
      if (storedSecteurs) setSecteursList(JSON.parse(storedSecteurs))
      const storedCommerciaux = localStorage.getItem('salges_client_commerciaux')
      if (storedCommerciaux) setCommerciauxList(JSON.parse(storedCommerciaux))
      const storedVilles = localStorage.getItem('salges_client_villes')
      if (storedVilles) setVillesZonesList(JSON.parse(storedVilles))

      // Warm instant render from localStorage if already cached locally
      const storedClients =
        localStorage.getItem('salges_clients_list') ||
        localStorage.getItem('salges_clients_data')
      if (storedClients) {
        const parsed = JSON.parse(storedClients)
        const hasGps =
          Array.isArray(parsed) &&
          parsed.some((c: { latitude?: number; longitude?: number }) => c.latitude && c.longitude)
        if (Array.isArray(parsed) && parsed.length >= 100 && hasGps) {
          hasRichClients = true
          setClients(parsed)
          applyCatalogMetaFromClients(parsed)
        }
      }
    } catch {}

    getAllClientsForAdmin()
      .then((rows) => {
        if (!mounted) return
        if (rows.length > 0) {
          loadedFromSupabase = true
          hasRichClients = true
          const mapped: ClientRow[] = rows.map((r) => {
            const row = r as unknown as Record<string, unknown>
            return {
              id: String(row.id ?? ''),
              code: String(row.code ?? ''),
              qrCode: String(row.qr_code || ''),
              nom: String(row.name || ''),
              prixType:
                row.prix_type === 'gros' ? '3' : row.prix_type === 'demi_gros' ? '2' : '1',
              tel: String(row.phone || ''),
              adresse: String(row.address || ''),
              ifCode: '',
              secteur: '',
              commerciale: '',
              cin: '',
              ice: String(row.ice || ''),
              fridge_number: (row.fridge_number as string | null) ?? null,
              email: String(row.email || ''),
              plafond: 0,
              soldePoint: 0,
              clientComptant: false,
              clientPlafonner: false,
              clientDefaultPOS: false,
              echeanceJours: 0,
              desactRestrictionsGPS: false,
              dateCreation: row.created_at
                ? new Date(String(row.created_at)).toLocaleDateString('fr-FR')
                : '',
              selected: false,
              nomArabe: undefined,
              soldeActuel: 0,
              soldeCasiers: 0,
              updated_at: row.updated_at ? String(row.updated_at) : undefined,
              photoUrl: undefined,
              latitude: undefined,
              longitude: undefined,
              xLatitude: undefined,
              yLatitude: undefined,
              gpsAlternatif: undefined,
              codeMdf: undefined,
              vendeur: undefined,
              agence: undefined,
              tourneeJours: {
                lundi: true,
                mardi: false,
                mercredi: true,
                jeudi: false,
                vendredi: true,
                samedi: false,
                dimanche: false,
              },
              lundi: true,
              mardi: false,
              mercredi: true,
              jeudi: false,
              vendredi: true,
              samedi: false,
              dimanche: false,
              dernierVisite: undefined,
              dernierReparation: undefined,
              frequenceVisite: undefined,
              frequance: undefined,
              isEligibleForNewMdf: undefined,
              statutMagasin: 'ACTIF' as const,
              active: true,
              motifFermeture: undefined,
              dateFermeture: undefined,
            }
          })
          setClients(mapped)
          applyCatalogMetaFromClients(mapped)
          try {
            const payload = JSON.stringify(mapped)
            safeLocalStorageSetItem('salges_clients_list', payload)
            safeLocalStorageSetItem('salges_clients_data', payload)
          } catch {}
        } else {
          loadArchiveFallback()
        }
      })
      .catch(() => {
        loadArchiveFallback()
      })

    const fallbackTimer = setTimeout(loadArchiveFallback, 1500)

    const handleClientsSync = (e: Event) => {
      try {
        const ce = e as CustomEvent
        if (Array.isArray(ce?.detail)) {
          setClients((prev) => (prev === ce.detail ? prev : ce.detail))
          return
        }
        const raw =
          localStorage.getItem('salges_clients_list') ||
          localStorage.getItem('salges_clients_data')
        if (!raw) return
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setClients(parsed)
        }
      } catch {}
    }
    window.addEventListener('salges_clients_updated', handleClientsSync)
    window.addEventListener('storage', handleClientsSync)
    return () => {
      mounted = false
      clearTimeout(fallbackTimer)
      window.removeEventListener('salges_clients_updated', handleClientsSync)
      window.removeEventListener('storage', handleClientsSync)
    }
  }, [])

  const deleteClientFromSupabase = async (code: string) => {
    const supabase = createClient()
    const { error } = await supabase.from('clients').delete().eq('code', code)
    if (error) throw error
  }

  const saveClientsToStorage = useCallback((updated: ClientRow[]) => {
    setClients(updated)
    try {
      const payload = JSON.stringify(updated)
      safeLocalStorageSetItem('salges_clients_list', payload)
      safeLocalStorageSetItem('salges_clients_data', payload)
      window.dispatchEvent(new CustomEvent('salges_clients_updated', { detail: updated }))
      window.dispatchEvent(new Event('storage'))
    } catch {}
  }, [])

  // MDF Breakdown / New Fridge Dispatch
  const handleRequestMdfAction = async (
    clientCode: string,
    actionType: 'DMD_MDF' | 'SAV_REPARATION'
  ) => {
    try {
      const isDmd = actionType === 'DMD_MDF'
      const obs = isDmd
        ? "Demande d'attribution d'une vitrine Danone additionnelle (Volume et potentiel élevé)"
        : "Panne signalée / Problème de compresseur et thermostat à inspecter d'urgence"

      await reportNewFrigoBreakdown({
        refClient: clientCode,
        clientNom: evaluatedProfile?.Nom || selectedClient?.nom || 'Client Danone',
        clientTel: evaluatedProfile?.Tel || selectedClient?.tel || '',
        clientAdresse: evaluatedProfile?.Adresse || selectedClient?.adresse || '',
        secteur: evaluatedProfile?.secteur || selectedClient?.secteur || 'NADOR',
        vendeur: evaluatedProfile?.Vendeur || selectedClient?.vendeur || 'SAID KENCHOUR',
        codeFrigo: evaluatedProfile?.codeMdf || '',
        modeleFrigo: evaluatedProfile?.modeleMdf || 'FRIGO VITRINE DANONE',
        obsFrigo: obs,
        latitude: evaluatedProfile?.latitude,
        longitude: evaluatedProfile?.longitude,
      })

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('salges_mdf_updated', { detail: { clientCode, actionType } })
        )
      }

      const respCfg = await getMdfResponsibleConfig().catch(() => null)
      const dispatch = generateMdfDispatchUrls({
        clientCode,
        clientNom: evaluatedProfile?.Nom || selectedClient?.nom || 'Client Danone',
        clientTel: evaluatedProfile?.Tel || selectedClient?.tel || '',
        secteur: evaluatedProfile?.secteur || selectedClient?.secteur || '',
        vendeur: evaluatedProfile?.Vendeur || selectedClient?.vendeur || '',
        codeMdf: evaluatedProfile?.codeMdf || '',
        serialMdf: evaluatedProfile?.frigo || '',
        modeleMdf: evaluatedProfile?.modeleMdf,
        actionType,
        obs,
        gpsLink: evaluatedProfile?.gpsLink,
        responsablePhone: respCfg?.responsablePhone || '',
      })

      if (isDmd) {
        toast.success(`Demande de nouvelle Frigo/MDF enregistrée pour ${clientCode} !`, {
          description: 'Enregistrée dans le parc MDF. Partager directement avec le responsable :',
          action: {
            label: 'WhatsApp',
            onClick: () => window.open(dispatch.whatsappUrl, '_blank'),
          },
        })
      } else {
        toast.warning(`Demande SAV Frigoriste enregistrée pour ${clientCode} !`, {
          description: 'Transmise au tableau MDF. Partager avec le technicien de garde :',
          action: {
            label: 'WhatsApp',
            onClick: () => window.open(dispatch.whatsappUrl, '_blank'),
          },
        })
      }
    } catch (err) {
      console.error('Erreur handleRequestMdfAction:', err)
      toast.error("Erreur lors de l'enregistrement de l'intervention MDF")
    }
  }

  // GPS analyzer
  const handleAnalyzeGpsText = async (textToAnalyze?: string) => {
    const text = (textToAnalyze ?? pastedGpsText).trim()
    if (!text) {
      setParseGpsError('Veuillez coller un lien ou du texte contenant une localisation GPS')
      setParsedGpsResult(null)
      return
    }

    setIsParsingGps(true)
    setParseGpsError(null)

    const local = parseGpsClientSide(text)
    if (local) {
      setParsedGpsResult(local)
      setIsParsingGps(false)
      return
    }

    if (text.startsWith('http://') || text.startsWith('https://')) {
      try {
        const res = await fetch('/api/resolve-maps-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: text }),
        })
        const data = await res.json()
        if (data.success && typeof data.latitude === 'number') {
          setParsedGpsResult({
            lat: data.latitude,
            lng: data.longitude,
            source: 'Lien Résolu (Google Maps Court)',
            resolvedUrl: data.resolvedUrl,
          })
          setIsParsingGps(false)
          return
        }
      } catch (err) {
        console.warn('API resolve error', err)
      }
    }

    setParsedGpsResult(null)
    setParseGpsError(
      "Aucune coordonnée GPS reconnue. Assurez-vous d'inclure un lien Google Maps valide ou des coordonnées (ex: 35.1687, -2.9335)."
    )
    setIsParsingGps(false)
  }

  const handleQuickPasteFromClipboard = async () => {
    try {
      let clipText = ''
      if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
        clipText = await navigator.clipboard.readText()
      }
      if (clipText && clipText.trim()) {
        setPastedGpsText(clipText.trim())
        setCollerGpsModalOpen(true)
        await handleAnalyzeGpsText(clipText.trim())
      } else {
        setCollerGpsModalOpen(true)
      }
    } catch {
      setCollerGpsModalOpen(true)
    }
  }

  // Clear form for new client
  const handleNouveau = () => {
    const nextCode = String(1000 + clients.length)
    setShowListView(false)
    setActiveTab('clients')
    setSelectedId('NEW')
    setFormNom('')
    setFormTel('')
    setFormCommercial(commerciauxList[0] || 'CAT 050-200')
    setFormAdresse('')
    setFormType(clientTypes[0] || 'Standard')
    setFormQrCode('')
    setFormIce('')
    setFormFridge('')
    setFormEmail('')
    setFormPrixType('1')
    setFormPlafond('0')
    setFormCin('')
    setFormSoldePoint('0')
    setFormSecteur(secteursList[0] || 'Clients Camion')
    setFormIf('')
    setFormPhotoUrl('')
    setFormDefaultPos(false)
    setFormComptant(true)
    setFormEcheance('0')
    setFormPlafonner(false)
    setFormDesactGps(false)
    setFormStatutMagasin('ACTIF')
    setFormMotifFermeture('')
    setFormDateFermeture('')
    setFormLatitude('35.1687')
    setFormLongitude('-2.9335')
    toast.info(`Formulaire vierge prêt pour la saisie (Prochain Code: #${nextCode})`)
  }

  // Add client
  const handleAjouter = async () => {
    if (!formNom.trim()) {
      toast.error("Veuillez renseigner le nom du client avant d'ajouter")
      return
    }
    const newCode = String(1000 + clients.length)
    const newClient: ClientRow = {
      id: String(Date.now()),
      code: newCode,
      qrCode: formQrCode,
      nom: formNom.trim(),
      prixType: formPrixType || '1',
      tel: formTel.trim(),
      adresse: formAdresse.trim(),
      ifCode: formIf.trim(),
      secteur: formSecteur,
      commerciale: formCommercial,
      cin: formCin.trim(),
      ice: formIce.trim(),
      fridge_number: formFridge.trim() || null,
      email: formEmail.trim(),
      plafond: parseFloat(formPlafond) || 0,
      soldePoint: parseInt(formSoldePoint) || 0,
      clientComptant: formComptant,
      clientPlafonner: formPlafonner,
      clientDefaultPOS: formDefaultPos,
      echeanceJours: parseInt(formEcheance) || 0,
      desactRestrictionsGPS: formDesactGps,
      statutMagasin: formStatutMagasin,
      active: formStatutMagasin === 'ACTIF',
      motifFermeture: formStatutMagasin === 'FERME' ? formMotifFermeture.trim() : '',
      dateFermeture:
        formStatutMagasin === 'FERME'
          ? formDateFermeture || new Date().toLocaleDateString('fr-FR')
          : '',
      dateCreation: new Date().toLocaleDateString('fr-FR'),
      selected: true,
      soldeActuel: 0,
      soldeCasiers: 0,
      updated_at: new Date().toISOString(),
      photoUrl: formPhotoUrl,
      latitude: parseFloat(formLatitude) || 35.1687,
      longitude: parseFloat(formLongitude) || -2.9335,
      tourneeJours: {
        lundi: true,
        mardi: false,
        mercredi: true,
        jeudi: false,
        vendredi: true,
        samedi: false,
        dimanche: false,
      },
    }

    await saveClientFromAdmin({
      code: newClient.code,
      name: newClient.nom,
      phone: newClient.tel,
      address: newClient.adresse,
      ice: newClient.ice,
      fridge_number: newClient.fridge_number ?? null,
      email: newClient.email,
      qr_code: newClient.qrCode,
    }).catch((err: Error) => {
      toast.error(`Supabase: ${err?.message || 'échec de création'}`)
      throw err
    })

    const updated = [newClient, ...clients]
    saveClientsToStorage(updated)
    setSelectedId(newClient.id)
    toast.success(`Client ${newClient.nom} (#${newCode}) ajouté avec succès !`)
  }

  // Update client
  const handleModifier = async () => {
    if (!selectedClient || selectedId === 'NEW') {
      toast.error('Veuillez sélectionner un client existant à modifier ou cliquer sur Ajouter')
      return
    }
    const updated = clients.map((c) =>
      c.id === selectedId
        ? {
            ...c,
            nom: formNom.trim(),
            tel: formTel.trim(),
            commerciale: formCommercial,
            adresse: formAdresse.trim(),
            qrCode: formQrCode.trim(),
            ice: formIce.trim(),
            fridge_number: formFridge.trim() || null,
            email: formEmail.trim(),
            prixType: formPrixType,
            plafond: parseFloat(formPlafond) || 0,
            cin: formCin.trim(),
            soldePoint: parseInt(formSoldePoint) || 0,
            secteur: formSecteur,
            ifCode: formIf.trim(),
            clientDefaultPOS: formDefaultPos,
            clientComptant: formComptant,
            echeanceJours: parseInt(formEcheance) || 0,
            clientPlafonner: formPlafonner,
            desactRestrictionsGPS: formDesactGps,
            statutMagasin: formStatutMagasin,
            active: formStatutMagasin === 'ACTIF',
            motifFermeture: formStatutMagasin === 'FERME' ? formMotifFermeture.trim() : '',
            dateFermeture:
              formStatutMagasin === 'FERME'
                ? formDateFermeture || new Date().toLocaleDateString('fr-FR')
                : '',
            photoUrl: formPhotoUrl,
            updated_at: new Date().toISOString(),
            latitude: parseFloat(formLatitude) || c.latitude,
            longitude: parseFloat(formLongitude) || c.longitude,
          }
        : c
    )

    await saveClientFromAdmin({
      code: selectedClient.code,
      name: formNom.trim(),
      phone: formTel.trim(),
      address: formAdresse.trim(),
      ice: formIce.trim(),
      fridge_number: formFridge.trim() || null,
      email: formEmail.trim(),
      qr_code: formQrCode.trim(),
    }).catch((err: Error) => {
      toast.error(`Supabase: ${err?.message || 'échec de mise à jour'}`)
      throw err
    })

    saveClientsToStorage(updated)
    toast.success(`Client ${formNom} mis à jour avec succès !`)
  }

  // Toggle shop status (ACTIF / FERME)
  const handleToggleClientShopStatus = async (target?: ClientRow | null, customMotif?: string) => {
    const c = target || selectedClient
    if (!c || selectedId === 'NEW') {
      toast.error(isAr ? 'يرجى اختيار زبون أولاً' : 'Veuillez sélectionner un client existant')
      return
    }
    const nextClosed = !isClientClosed(c)
    const nextStatus: 'ACTIF' | 'FERME' = nextClosed ? 'FERME' : 'ACTIF'
    const dateFr = new Date().toLocaleDateString('fr-FR')
    const motifVal = nextClosed
      ? (customMotif ?? (formMotifFermeture.trim() || 'Magasin fermé définitivement'))
      : ''
    const updated = clients.map((item) =>
      item.id === c.id
        ? {
            ...item,
            statutMagasin: nextStatus,
            active: !nextClosed,
            motifFermeture: motifVal,
            dateFermeture: nextClosed ? dateFr : '',
            updated_at: new Date().toISOString(),
          }
        : item
    )
    if (selectedId === c.id) {
      setFormStatutMagasin(nextStatus)
      setFormMotifFermeture(motifVal)
      setFormDateFermeture(nextClosed ? dateFr : '')
    }

    await saveClientFromAdmin({
      code: c.code,
      name: c.nom,
      phone: c.tel,
      address: c.adresse,
      ice: c.ice,
      fridge_number: c.fridge_number ?? null,
      email: c.email,
      qr_code: c.qrCode,
    }).catch((err: Error) => {
      toast.error(`Supabase: ${err?.message || 'échec de mise à jour statut'}`)
      throw err
    })

    saveClientsToStorage(updated)
    toast.success(
      nextClosed
        ? isAr
          ? `🔒 تم تصنيف المحل "${c.nom}" كمغلق نهائياً وفصله عن الزبناء النشطين`
          : `🔒 "${c.nom}" marqué Fermé et séparé des clients actifs`
        : isAr
          ? `🟢 تم إعادة فتح المحل "${c.nom}" وإرجاعه لقائمة الزبناء النشطين`
          : `🟢 "${c.nom}" réactivé dans les clients actifs`
    )
  }

  // Delete client
  const handleSupprimer = async () => {
    if (!selectedClient || selectedId === 'NEW') {
      toast.error('Aucun client sélectionné à supprimer')
      return
    }
    if (
      await salgesConfirm(
        `Voulez-vous vraiment supprimer le client ${formNom} (#${selectedClient.code}) ?`,
        { variant: 'danger' }
      )
    ) {
      await deleteClientFromSupabase(selectedClient.code).catch((err: Error) => {
        toast.error(`Supabase: ${err?.message || 'échec de suppression'}`)
        throw err
      })

      const updated = clients.filter((c) => c.id !== selectedId)
      saveClientsToStorage(updated)
      if (updated.length > 0) {
        handleSelectClient(updated[0])
      } else {
        handleNouveau()
      }
      toast.success('Client supprimé avec succès !')
    }
  }

  // Photo upload / remove
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Veuillez sélectionner un fichier image valide (JPG, PNG, WebP)')
      return
    }
    const reader = new FileReader()
    reader.onload = (evt) => {
      const result = evt.target?.result as string
      setFormPhotoUrl(result)
      if (selectedClient && selectedId !== 'NEW') {
        const updated = clients.map((c) => (c.id === selectedId ? { ...c, photoUrl: result } : c))
        saveClientsToStorage(updated)
      }
      toast.success('Photo du client enregistrée avec succès !')
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const handleRemovePhoto = (e: React.MouseEvent) => {
    e.stopPropagation()
    setFormPhotoUrl('')
    if (selectedClient && selectedId !== 'NEW') {
      const updated = clients.map((c) => (c.id === selectedId ? { ...c, photoUrl: '' } : c))
      saveClientsToStorage(updated)
    }
    toast.info('Photo du client retirée.')
  }

  // Inline [+] master data handlers
  const handleSaveNewType = () => {
    if (!newTypeName.trim()) {
      toast.error('Veuillez saisir un nom de type')
      return
    }
    const trimmed = newTypeName.trim()
    if (!effectiveClientTypes.includes(trimmed)) {
      const updated = [...clientTypes, trimmed]
      setClientTypes(updated)
      const currentMaster = getClientTypesList()
      if (!currentMaster.some((ct) => ct.nom.toLowerCase() === trimmed.toLowerCase())) {
        saveClientTypesListAsync([
          ...currentMaster,
          {
            id: `ct-${Date.now()}`,
            code:
              trimmed.toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 20) ||
              `CT_${Date.now()}`,
            nom: trimmed,
            nomAr: trimmed,
            tarifTier: 'detail',
            active: true,
          },
        ]).catch(() => {})
      }
    }
    setFormType(trimmed)
    setNewTypeName('')
    setAddTypeModalOpen(false)
    toast.success(`Nouveau type client "${trimmed}" ajouté et synchronisé !`)
  }

  const handleSaveNewSecteur = () => {
    if (!newSecteurNom.trim()) {
      toast.error('Veuillez saisir le nom du secteur')
      return
    }
    const fullName = newSecteurCode.trim()
      ? `${newSecteurCode.trim().toUpperCase()} - ${newSecteurNom.trim()}`
      : newSecteurNom.trim()
    if (!secteursList.includes(fullName)) {
      const updated = [...secteursList, fullName]
      setSecteursList(updated)
      try {
        safeLocalStorageSetItem('salges_client_secteurs', JSON.stringify(updated))
      } catch {}
      const masterSectors = getSectorsList()
      const secCode = newSecteurCode.trim().toUpperCase() || `S${masterSectors.length + 1}`
      if (
        !masterSectors.some(
          (s) =>
            s.nom.toLowerCase() === fullName.toLowerCase() ||
            s.code.toLowerCase() === secCode.toLowerCase()
        )
      ) {
        void saveSectorsListAsync([
          ...masterSectors,
          { id: `sec-${Date.now()}`, code: secCode, nom: fullName, active: true },
        ])
      }
    }
    setFormSecteur(fullName)
    if (newSecteurCommercial) {
      setFormCommercial(newSecteurCommercial)
    }
    setNewSecteurCode('')
    setNewSecteurNom('')
    setNewSecteurCommercial('')
    setAddSecteurModalOpen(false)
    toast.success(`Nouveau secteur "${fullName}" créé et sélectionné !`)
  }

  const handleSaveNewVilleZone = () => {
    if (!newVilleZoneNom.trim()) {
      toast.error('Veuillez saisir le nom de la ville ou zone')
      return
    }
    const trimmed = newVilleZoneNom.trim()
    if (!villesZonesList.includes(trimmed)) {
      const updated = [...villesZonesList, trimmed]
      setVillesZonesList(updated)
      try {
        safeLocalStorageSetItem('salges_client_villes', JSON.stringify(updated))
      } catch {}
    }
    if (!formAdresse.trim()) {
      setFormAdresse(trimmed)
    }
    setNewVilleZoneNom('')
    setAddVilleZoneModalOpen(false)
    toast.success(`Ville/Zone "${trimmed}" enregistrée avec succès !`)
  }

  const handleSaveNewCommercial = () => {
    if (!newCommercialNom.trim()) {
      toast.error('Veuillez renseigner le nom du commercial ou catégorie')
      return
    }
    const entry = newCommercialCode.trim()
      ? `${newCommercialCode.trim()}:${newCommercialNom.trim()}`
      : newCommercialNom.trim()
    if (!commerciauxList.includes(entry)) {
      const updated = [...commerciauxList, entry]
      setCommerciauxList(updated)
      try {
        safeLocalStorageSetItem('salges_client_commerciaux', JSON.stringify(updated))
      } catch {}
      const vCode =
        newCommercialCode.trim() || newCommercialNom.trim().replace(/\s+/g, '_').slice(0, 10)
      const masterVendeurs = getVendeursList()
      if (!masterVendeurs.some((v) => (v.code || '').toLowerCase() === vCode.toLowerCase())) {
        void saveVendeursListAsync([
          ...masterVendeurs,
          {
            id: `vnd-${vCode.toLowerCase()}`,
            code: vCode,
            nom: newCommercialNom.trim(),
            displayLabel: entry,
            telephone: newCommercialTel.trim(),
            type: 'vendeur_tournee',
            active: true,
            defaultAgency: entry,
          },
        ])
      }
    }
    setFormCommercial(entry)
    setNewCommercialCode('')
    setNewCommercialNom('')
    setNewCommercialTel('')
    setAddCommercialModalOpen(false)
    toast.success(`Commercial/Catégorie "${entry}" ajouté et sélectionné !`)
  }

  // GPS share & external map links
  const generateShareMessage = () => {
    const lat = selectedClient?.latitude || parseFloat(formLatitude) || 35.1687
    const lng = selectedClient?.longitude || parseFloat(formLongitude) || -2.9335
    return generateClientGpsShareMessage({
      nom: selectedClient?.nom || formNom,
      code: selectedClient?.code || '999',
      tel: selectedClient?.tel || formTel,
      adresse: selectedClient?.adresse || formAdresse,
      secteur: selectedClient?.secteur || formSecteur,
      commerciale: selectedClient?.commerciale || formCommercial,
      lat,
      lng,
    })
  }

  const handleOpenWhatsAppShare = () => {
    const text = encodeURIComponent(generateShareMessage())
    window.open(`https://wa.me/?text=${text}`, '_blank')
    toast.success('Partage WhatsApp initié !')
  }

  const handleCopyShareMessage = () => {
    navigator.clipboard?.writeText?.(generateShareMessage())
    toast.success('Message et lien GPS copiés dans le presse-papier !')
  }

  const handleOpenGoogleMapsExternal = () => {
    const lat = selectedClient?.latitude || parseFloat(formLatitude) || 35.1687
    const lng = selectedClient?.longitude || parseFloat(formLongitude) || -2.9335
    window.open(`https://www.google.com/maps?q=${lat},${lng}`, '_blank')
  }

  const handleOpenGoogleNavigation = () => {
    const lat = selectedClient?.latitude || parseFloat(formLatitude) || 35.1687
    const lng = selectedClient?.longitude || parseFloat(formLongitude) || -2.9335
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, '_blank')
  }

  const handleOpenGoogleSatellite = () => {
    const lat = selectedClient?.latitude || parseFloat(formLatitude) || 35.1687
    const lng = selectedClient?.longitude || parseFloat(formLongitude) || -2.9335
    window.open(`https://www.google.com/maps/@${lat},${lng},18z/data=!3m1!1e3`, '_blank')
  }

  const handleOpenGoogleStreetView = () => {
    const lat = formLatitude || String(selectedClient?.latitude || 34.97213)
    const lng = formLongitude || String(selectedClient?.longitude || -3.15237)
    window.open(
      `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`,
      '_blank'
    )
  }

  const handleCopyGpsCoords = () => {
    const lat = formLatitude || String(selectedClient?.latitude || 35.1687)
    const lng = formLongitude || String(selectedClient?.longitude || -2.9335)
    navigator.clipboard?.writeText?.(`${lat}, ${lng}`)
    toast.success(`Coordonnées GPS [${lat}, ${lng}] copiées !`)
  }

  const handleApplyCityPreset = (preset: { name: string; lat: string; lng: string }) => {
    setFormLatitude(preset.lat)
    setFormLongitude(preset.lng)
    toast.info(`Position centrée sur ${preset.name} [${preset.lat}, ${preset.lng}]`)
  }

  // Derived agency-scoped & filtered lists
  const agencyScopedClients = useMemo(() => {
    if (!selectedAgence || selectedAgence === '(Toutes les agences)') return clients
    return clients.filter((c) => isClientInAgency(c, selectedAgence))
  }, [clients, selectedAgence])

  const clientDistinctValuesMap = useMemo(
    () =>
      computeClientDistinctValuesMap(
        agencyScopedClients,
        (c) => computeClientVisitStats(c),
        getCachedClientVisitEval
      ),
    [agencyScopedClients]
  )

  const clientActiveFiltersCount = useMemo(() => {
    let count = 0
    Object.values(clientColumnFilters).forEach((v) => {
      if (v !== null) count++
    })
    if (clientSortState) count++
    return count
  }, [clientColumnFilters, clientSortState])

  const shopStatusCounts = useMemo(
    () => computeShopStatusCounts(agencyScopedClients),
    [agencyScopedClients]
  )

  const matchingClosedInSearchCount = useMemo(
    () => computeMatchingClosedInSearchCount(agencyScopedClients, shopStatusFilter, searchQuery),
    [agencyScopedClients, shopStatusFilter, searchQuery]
  )

  const filteredClients = useMemo(
    () =>
      filterAndSortClients(clients, {
        shopStatusFilter,
        selectedAgence,
        searchQuery,
        searchSecteur,
        searchVendeur,
        mdfFilter,
        columnFilters: clientColumnFilters,
        sortState: clientSortState,
        getVisitStats: (c) => computeClientVisitStatsPure(c, accessStatsMap, false),
        getVisitEval: getCachedClientVisitEval,
        matchesMdfFilter: (c, filter) => {
          const prof = buildCompleteClientsTrackingAndScoring(c, controlVentesArchive)
          if (filter === 'mdf_eligible') return Boolean(prof.isEligibleForNewMdf)
          if (filter === 'mdf_contrat_non_rendu') return prof.contratStatus === 'CONTRAT_NON_RENDU'
          if (filter === 'inactive_7j') return prof.Periode > 7
          return true
        },
      }),
    [
      clients,
      accessStatsMap,
      controlVentesArchive,
      shopStatusFilter,
      mdfFilter,
      selectedAgence,
      searchQuery,
      searchSecteur,
      searchVendeur,
      clientColumnFilters,
      clientSortState,
    ]
  )

  const matchingOtherAgenciesCount = useMemo(
    () =>
      computeMatchingOtherAgenciesCount(
        clients,
        selectedAgence,
        searchQuery,
        clientColumnFilters.code
      ),
    [clients, selectedAgence, searchQuery, clientColumnFilters.code]
  )

  // Auto-sync selected client when filters change
  useEffect(() => {
    if (filteredClients.length > 0) {
      const stillSelected = filteredClients.find((c) => c.id === selectedId)
      if (!stillSelected) {
        handleSelectClient(filteredClients[0])
      }
    }
  }, [filteredClients, selectedId, handleSelectClient])

  // Excel import / export / template
  const handleDownloadModeleClients = () => {
    const headers = [
      'Code',
      'Nom',
      'Telephone',
      'Adresse',
      'Ville',
      'Secteur',
      'TypePrix',
      'ICE',
      'NFrigo',
      'PlafondCredit',
      'Solde',
    ]
    const sample = [
      ['4456', 'MOURAD CHAALA', '0661234567', 'Al Aaroui', 'Nador', 'ART.N', '1', '', '', 5000, 0],
      ['4458', 'ABDELKADER EL MAJDOUB', '0662345678', 'Selouane', 'Nador', 'BACH-1', '1', '', '', 3000, 0],
    ]
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sample])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Clients')
    XLSX.writeFile(wb, 'modele_clients.xlsx')
    toast.success('Modèle Excel Clients téléchargé avec succès !')
  }

  const handleExportClientsExcel = () => {
    const rows = buildClientExportRows(filteredClients, (c) => computeClientVisitStats(c))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Liste Clients')
    XLSX.writeFile(wb, `clients_salges_${new Date().toISOString().slice(0, 10)}.xlsx`)
    toast.success(`${rows.length} clients exportés dans le fichier Excel !`)
  }

  const handleImportExcelClients = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer)
        const wb = XLSX.read(data, { type: 'array' })
        const wsName = wb.SheetNames[0]
        const ws = wb.Sheets[wsName]
        const json: unknown[] = XLSX.utils.sheet_to_json(ws)
        if (json && json.length > 0) {
          const imported: ClientRow[] = json.map(
            (row, idx) => mapAccessClientRow(row as Record<string, unknown>, idx) as ClientRow
          )
          const updated = [...imported, ...clients]
          saveClientsToStorage(updated)
          toast.success(
            `${imported.length} clients importés avec succès (mapping automatique actif) !`
          )
        } else {
          toast.warning('Le fichier Excel ne contient aucune ligne valide.')
        }
      } catch {
        toast.error("Erreur lors de l'importation du fichier Excel Clients.")
      }
    }
    reader.readAsArrayBuffer(file)
    e.target.value = ''
  }

  // Excel table interactions
  const handleClientResizeColumn = (columnId: string, newWidth: number) => {
    setClientColWidths((prev) => {
      const next = { ...prev, [columnId]: newWidth }
      try {
        safeLocalStorageSetItem('salges_clients_col_widths', JSON.stringify(next))
      } catch {}
      return next
    })
  }

  const handleClientSort = (columnId: string) => {
    setClientSortState((prev) => {
      if (!prev || prev.columnId !== columnId) {
        return { columnId, direction: 'asc' }
      }
      if (prev.direction === 'asc') {
        return { columnId, direction: 'desc' }
      }
      return null
    })
  }

  const handleClientApplyFilter = (columnId: string, values: string[] | null) => {
    setClientColumnFilters((prev) => ({
      ...prev,
      [columnId]: values,
    }))
  }

  const handleClientResetAllFilters = () => {
    setClientColumnFilters(EMPTY_CLIENT_COLUMN_FILTERS)
    setClientSortState(null)
    setSearchQuery('')
    toast.info('Filtres et tris clients réinitialisés')
  }

  const clientBls = useMemo(() => buildClientMockBls(selectedClient), [selectedClient])
  const clientDeliveries = useMemo(() => buildClientMockDeliveries(), [])

  return {
    isAr,
    clients,
    setClients,
    visibleClientsLimit,
    setVisibleClientsLimit,
    selectedId,
    selectedClient,
    evaluatedProfile,
    activeTab,
    setActiveTab,
    showListView,
    setShowListView,
    mdfFilter,
    setMdfFilter,
    shopStatusFilter,
    setShopStatusFilter,
    clientTypes,
    effectiveClientTypes,
    effectiveSecteursList,
    commerciauxList,
    villesZonesList,
    selectedClientVisitStats,
    // Form fields
    formNom,
    setFormNom,
    formTel,
    setFormTel,
    formCommercial,
    setFormCommercial,
    formAdresse,
    setFormAdresse,
    formType,
    setFormType,
    formQrCode,
    setFormQrCode,
    formIce,
    setFormIce,
    formFridge,
    setFormFridge,
    formEmail,
    setFormEmail,
    formPrixType,
    setFormPrixType,
    formPlafond,
    setFormPlafond,
    formCin,
    setFormCin,
    formSoldePoint,
    setFormSoldePoint,
    formSecteur,
    setFormSecteur,
    formIf,
    setFormIf,
    formPhotoUrl,
    setFormPhotoUrl,
    formDefaultPos,
    setFormDefaultPos,
    formComptant,
    setFormComptant,
    formEcheance,
    setFormEcheance,
    formPlafonner,
    setFormPlafonner,
    formDesactGps,
    setFormDesactGps,
    formStatutMagasin,
    setFormStatutMagasin,
    formMotifFermeture,
    setFormMotifFermeture,
    formDateFermeture,
    setFormDateFermeture,
    // GPS & Map
    formLatitude,
    setFormLatitude,
    formLongitude,
    setFormLongitude,
    mapZoomLevel,
    setMapZoomLevel,
    mapProvider,
    setMapProvider,
    // Search & Agency
    searchQuery,
    setSearchQuery,
    searchSecteur,
    setSearchSecteur,
    searchVendeur,
    setSearchVendeur,
    isADetail,
    setIsADetail,
    selectedAgence,
    setSelectedAgence,
    availableAgencies,
    // Avance tab
    plafondTousRadio,
    setPlafondTousRadio,
    plafondTousVal,
    setPlafondTousVal,
    echeanceTousVal,
    setEcheanceTousVal,
    plafondGlobalVal,
    setPlafondGlobalVal,
    // Modals
    situationDialogOpen,
    setSituationDialogOpen,
    livraisonsModalOpen,
    setLivraisonsModalOpen,
    listeBlModalOpen,
    setListeBlModalOpen,
    partagerGpsModalOpen,
    setPartagerGpsModalOpen,
    arabicModalOpen,
    setArabicModalOpen,
    photoViewerOpen,
    setPhotoViewerOpen,
    collerGpsModalOpen,
    setCollerGpsModalOpen,
    pastedGpsText,
    setPastedGpsText,
    parsedGpsResult,
    setParsedGpsResult,
    isParsingGps,
    parseGpsError,
    setParseGpsError,
    addTypeModalOpen,
    setAddTypeModalOpen,
    newTypeName,
    setNewTypeName,
    addSecteurModalOpen,
    setAddSecteurModalOpen,
    newSecteurCode,
    setNewSecteurCode,
    newSecteurNom,
    setNewSecteurNom,
    newSecteurCommercial,
    setNewSecteurCommercial,
    addVilleZoneModalOpen,
    setAddVilleZoneModalOpen,
    newVilleZoneNom,
    setNewVilleZoneNom,
    addCommercialModalOpen,
    setAddCommercialModalOpen,
    newCommercialCode,
    setNewCommercialCode,
    newCommercialNom,
    setNewCommercialNom,
    newCommercialTel,
    setNewCommercialTel,
    // Refs
    excelClientsInputRef,
    photoInputRef,
    mapIframeRef,
    // Excel Grid state
    clientColWidths,
    clientSortState,
    setClientSortState,
    clientColumnFilters,
    clientDistinctValuesMap,
    clientActiveFiltersCount,
    shopStatusCounts,
    matchingClosedInSearchCount,
    matchingOtherAgenciesCount,
    filteredClients,
    clientBls,
    clientDeliveries,
    // Handlers
    saveClientsToStorage,
    handleSelectClient,
    handleRequestMdfAction,
    handleAnalyzeGpsText,
    handleQuickPasteFromClipboard,
    handleNouveau,
    handleAjouter,
    handleModifier,
    handleToggleClientShopStatus,
    handleSupprimer,
    handlePhotoUpload,
    handleRemovePhoto,
    handleSaveNewType,
    handleSaveNewSecteur,
    handleSaveNewVilleZone,
    handleSaveNewCommercial,
    generateShareMessage,
    handleOpenWhatsAppShare,
    handleCopyShareMessage,
    handleOpenGoogleMapsExternal,
    handleOpenGoogleNavigation,
    handleOpenGoogleSatellite,
    handleOpenGoogleStreetView,
    handleCopyGpsCoords,
    handleApplyCityPreset,
    handleDownloadModeleClients,
    handleExportClientsExcel,
    handleImportExcelClients,
    handleClientResizeColumn,
    handleClientSort,
    handleClientApplyFilter,
    handleClientResetAllFilters,
  }
}

export type AdminClientsController = ReturnType<typeof useAdminClientsController>
