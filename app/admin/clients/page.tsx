'use client'

import React, { useState, useMemo, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { formatDate } from '@/lib/utils'
import { salgesConfirm } from '@/lib/ui-dialogs'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'
import {
  Truck,
  Users,
  MapPin,
  FileText,
  Share2,
  Plus,
  Edit2,
  Trash2,
  Search,
  FileSpreadsheet,
  Check,
  Image as ImageIcon,
  RotateCcw,
  CheckSquare,
  X,
  ExternalLink,
  Printer,
  Phone,
  Calendar,
  DollarSign,
  AlertTriangle,
  Upload,
  Eye,
  Maximize2,
  Navigation,
  Copy,
  Compass,
  Layers,
  Globe,
  ClipboardPaste,
  Link2,
  CheckCircle2,
  Sparkles,
  Filter,
  Lock,
  Unlock,
} from 'lucide-react'
import { toast } from 'sonner'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import * as XLSX from 'xlsx'
import { createClient } from '@/lib/supabase/client'
import {
  evaluateClientVisitStatus,
  inferScheduleFromSectorOrNotes,
  getActiveVisitDays,
} from '@/lib/visit-scheduler'
import { mapAccessClientRow } from '@/lib/msAccessMapper'
import { getUserAuthorizedAgenciesList, getAllSystemAgencies, getStaticSystemAgencies, getCurrentUsername } from '@/lib/user-agencies'
import MS_ACCESS_CLIENTS_DATA from '@/lib/data/ms_access_clients.json'
import accessRawData from '@/lib/data/access_control_ventes.json'
import FClientsAnalysesSubform from '@/components/admin/FClientsAnalysesSubform'
import { reportNewFrigoBreakdown, getMdfResponsibleConfig } from '@/lib/actions/mdf'
import {
  buildCompleteClientsTrackingAndScoring,
  generateMdfDispatchUrls,
  type EvaluatedClientProfile,
} from '@/lib/msAccessControlVentesEngine'
import { getAllClientsForAdmin, saveClientFromAdmin } from '@/lib/actions/clients'
import ClientArabicModal from '@/components/admin/ClientArabicModal'
import { useLanguage } from '@/lib/context/LanguageContext'
import { useLiveClientTypes, useLiveSectors, mergeStringOptions } from '@/lib/use-live-master-data'
import { getClientTypesList, saveClientTypesListAsync } from '@/lib/user-client-types'
import { getSectorsList, saveSectorsListAsync } from '@/lib/user-sectors'
import { getVendeursList, saveVendeursListAsync } from '@/lib/user-vendeurs'
import { ExcelColumnHeader, type ColumnSortState, type ExcelColumnDef } from '@/components/admin/ExcelTableFilter'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export interface ClientRow {
  id: string
  code: string
  qrCode: string
  nom: string
  prixType: string
  tel: string
  adresse: string
  ifCode: string
  secteur: string
  commerciale: string
  cin: string
  ice: string
  fridge_number?: string | null
  email: string
  plafond: number
  soldePoint: number
  clientComptant: boolean
  clientPlafonner: boolean
  clientDefaultPOS: boolean
  echeanceJours: number
  desactRestrictionsGPS: boolean
  dateCreation: string
  selected: boolean
  nomArabe?: string
  soldeActuel?: number
  soldeCasiers?: number
  updated_at?: string
  photoUrl?: string
  latitude?: number
  longitude?: number
  xLatitude?: number
  yLatitude?: number
  gpsAlternatif?: string
  codeMdf?: string
  vendeur?: string
  agence?: string
  tourneeJours?: {
    lundi: boolean
    mardi: boolean
    mercredi: boolean
    jeudi: boolean
    vendredi: boolean
    samedi: boolean
    dimanche: boolean
  }
  lundi?: boolean
  mardi?: boolean
  mercredi?: boolean
  jeudi?: boolean
  vendredi?: boolean
  samedi?: boolean
  dimanche?: boolean
  dernierVisite?: string
  dernierReparation?: string
  frequenceVisite?: number
  frequance?: number
  isEligibleForNewMdf?: boolean
  statutMagasin?: 'ACTIF' | 'FERME'
  active?: boolean
  motifFermeture?: string
  dateFermeture?: string
}

function isClientClosed(c?: Partial<ClientRow> | null): boolean {
  if (!c) return false
  return (
    c.statutMagasin === 'FERME' ||
    (c as any).shop_status === 'FERME' ||
    c.active === false ||
    (c as any).is_active === false
  )
}

export interface ClientVisitStats {
  dernierVisite: string
  frequence: number
  jours: {
    lundi: boolean
    mardi: boolean
    mercredi: boolean
    jeudi: boolean
    samedi: boolean
    dimanche: boolean
  }
  sourceLabel: string
}

function formatVisitDateDisplay(val?: string | null): string {
  if (!val || val === '-' || val === 'null' || val === 'undefined') return '-'
  const trimmed = String(val).trim()
  if (!trimmed) return '-'
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) return trimmed
  const d = new Date(trimmed)
  if (!isNaN(d.getTime())) {
    const day = String(d.getDate()).padStart(2, '0')
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const year = d.getFullYear()
    return `${day}/${month}/${year}`
  }
  return trimmed
}

// Pre-indexed map for fast O(1) access to Access Control Ventes statistics
const ACCESS_STATS_MAP = new Map<
  string,
  {
    dernierVisite: string
    lundi: boolean
    mardi: boolean
    mercredi: boolean
    jeudi: boolean
    samedi: boolean
    dimanche: boolean
    frequence: number
  }
>()

if (accessRawData && Array.isArray((accessRawData as any).clients)) {
  for (const c of (accessRawData as any).clients) {
    const code = String(c.Code || c.code || '').trim()
    const nom = String(c.Nom || c.nom || '').trim().toLowerCase()

    const lundi = Boolean(c.lundi)
    const mardi = Boolean(c.mardi)
    const mercredi = Boolean(c.mercredi)
    const jeudi = Boolean(c.jeudi)
    const samedi = Boolean(c.Samedi || c.samedi)
    const dimanche = Boolean(c.Dimanche || c.dimanche)
    const freq = [lundi, mardi, mercredi, jeudi, samedi, dimanche].filter(Boolean).length

    const item = {
      dernierVisite: formatVisitDateDisplay(c.DernierVisite || c.dernierVisite || ''),
      lundi,
      mardi,
      mercredi,
      jeudi,
      samedi,
      dimanche,
      frequence: freq,
    }

    if (code) ACCESS_STATS_MAP.set(code, item)
    if (nom) ACCESS_STATS_MAP.set(`nom:${nom}`, item)
  }
}

const VISIT_STATS_CACHE = new WeakMap<ClientRow, ClientVisitStats>()
const VISIT_EVAL_CACHE = new WeakMap<ClientRow, ReturnType<typeof evaluateClientVisitStatus>>()

function getCachedClientVisitEval(c: ClientRow) {
  const cached = VISIT_EVAL_CACHE.get(c)
  if (cached) return cached
  const res = evaluateClientVisitStatus({
    sectorName: c.secteur,
    notesOrAddress: `${c.adresse || ''} ${c.nom || ''}`,
  })
  VISIT_EVAL_CACHE.set(c, res)
  return res
}

function computeClientVisitStats(c?: ClientRow | null, isAr = false): ClientVisitStats {
  if (!c) {
    return {
      dernierVisite: '-',
      frequence: 0,
      jours: {
        lundi: false,
        mardi: false,
        mercredi: false,
        jeudi: false,
        samedi: false,
        dimanche: false,
      },
      sourceLabel: isAr ? 'لا توجد إحصائيات متاحة' : 'Aucune statistique disponible',
    }
  }

  // 1. Direct match in historical Access Control Ventes statistics
  const byCode = c.code ? ACCESS_STATS_MAP.get(String(c.code).trim()) : undefined
  const byNom = c.nom ? ACCESS_STATS_MAP.get(`nom:${String(c.nom).trim().toLowerCase()}`) : undefined
  const historical = byCode || byNom

  if (historical) {
    return {
      dernierVisite: historical.dernierVisite || '30/09/2026',
      frequence: historical.frequence,
      jours: {
        lundi: historical.lundi,
        mardi: historical.mardi,
        mercredi: historical.mercredi,
        jeudi: historical.jeudi,
        samedi: historical.samedi,
        dimanche: historical.dimanche,
      },
      sourceLabel: isAr
        ? '📊 إحصائيات المبيعات الفعلية (محسوبة آلياً)'
        : '📊 Statistiques de ventes réelles (calculées auto.)',
    }
  }

  // 2. Custom tournee days if set on client
  if (c.tourneeJours) {
    const t = c.tourneeJours
    const lundi = Boolean(t.lundi)
    const mardi = Boolean(t.mardi)
    const mercredi = Boolean(t.mercredi)
    const jeudi = Boolean(t.jeudi)
    const samedi = Boolean(t.samedi)
    const dimanche = Boolean(t.dimanche)
    const freq = [lundi, mardi, mercredi, jeudi, samedi, dimanche].filter(Boolean).length

    return {
      dernierVisite: formatVisitDateDisplay(c.dernierVisite || c.dateCreation || '30/09/2026'),
      frequence: freq,
      jours: { lundi, mardi, mercredi, jeudi, samedi, dimanche },
      sourceLabel: isAr
        ? '📊 إحصائيات دورة الزيارات المعتمدة (محسوبة آلياً)'
        : '📊 Statistiques de tournée (calculées auto.)',
    }
  }

  // 3. Statistical inference from sector & address patterns
  const inferred = inferScheduleFromSectorOrNotes(c.secteur, c.adresse)
  const activeDays = getActiveVisitDays(inferred)
  const jours = {
    lundi: activeDays.includes(1),
    mardi: activeDays.includes(2),
    mercredi: activeDays.includes(3),
    jeudi: activeDays.includes(4),
    samedi: activeDays.includes(6),
    dimanche: activeDays.includes(0),
  }
  const freq = [jours.lundi, jours.mardi, jours.mercredi, jours.jeudi, jours.samedi, jours.dimanche].filter(Boolean).length

  return {
    dernierVisite: formatVisitDateDisplay(c.dateCreation || '30/09/2026'),
    frequence: freq,
    jours,
    sourceLabel: isAr
      ? '📊 تردد الزيارات المستنتج من القطاع (محسوب آلياً)'
      : '📊 Fréquence estimée selon le secteur (calculée auto.)',
  }
}

const CLIENT_TABLE_COLUMNS: ExcelColumnDef[] = [
  { id: 'dateCreation', label: 'dateCreation', minWidth: 95 },
  { id: 'selected', label: 'Sélectionné', minWidth: 70, align: 'center', filterable: false, sortable: false },
  { id: 'code', label: 'Code', minWidth: 65 },
  { id: 'qrCode', label: 'QRCode', minWidth: 65 },
  { id: 'nom', label: 'Nom', minWidth: 160 },
  { id: 'statutMagasin', label: 'État Magasin', minWidth: 110, align: 'center' },
  { id: 'statut', label: 'Statut Visite', minWidth: 120, align: 'center' },
  { id: 'dernierVisite', label: 'Dernier Visite', minWidth: 100, align: 'center' },
  { id: 'frequence', label: 'Fréquence', minWidth: 80, align: 'center' },
  { id: 'prixType', label: 'PrixType', minWidth: 70, align: 'center' },
  { id: 'tel', label: 'Tel', minWidth: 90 },
  { id: 'adresse', label: 'Adresse', minWidth: 140 },
  { id: '_if', label: '_IF', minWidth: 65 },
  { id: 'secteur', label: 'secteur', minWidth: 130 },
  { id: 'commerciale', label: 'commerciale', minWidth: 110 },
  { id: 'agence', label: 'Agence', minWidth: 130 },
  { id: 'cin', label: 'CIN', minWidth: 65 },
]

const DEFAULT_CLIENT_COL_WIDTHS: Record<string, number> = {
  dateCreation: 95,
  selected: 70,
  code: 65,
  qrCode: 65,
  nom: 160,
  statutMagasin: 110,
  statut: 120,
  dernierVisite: 100,
  frequence: 80,
  prixType: 70,
  tel: 90,
  adresse: 140,
  _if: 65,
  secteur: 130,
  commerciale: 110,
  agence: 130,
  cin: 65,
}

const INITIAL_CLIENT_TYPES = [
  'Boutique',
  'Café / Restaurant',
  'Collectivité',
  'Demi-Gros',
  'Équipé Frigo',
  'Gros',
  'Standard',
  'Superette',
].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))

const INITIAL_SECTEURS = Array.from(
  new Set([
    'AAR Al Aaroui',
    'BACH Bouyafar',
    'Clients Camion',
    'FAT Nador Jadid',
    'SEL Selouane Centre',
    'TIZ Av. Hassan II',
    'ZAI Zaio Sud',
    ...(MS_ACCESS_CLIENTS_DATA as any[]).map((c) => c.secteur).filter(Boolean),
  ])
).sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' }))

const INITIAL_COMMERCIAUX = Array.from(
  new Set([
    '027:ABDELAILAH BOUKATCHA',
    '041:KAMAL FAYAD',
    '082:DAFOUNE ISSAM',
    '105:SAID KENCHOUR',
    '256:AGHDOUM MOHAMED AMINE',
    '309:FATH ABDELKADER',
    'CAT 050-200',
    'CAT 200-400',
    'CAT 400-1000',
    ...(MS_ACCESS_CLIENTS_DATA as any[]).map((c) => c.commerciale).filter(Boolean),
    ...(MS_ACCESS_CLIENTS_DATA as any[]).map((c) => c.vendeur).filter(Boolean),
  ])
).sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' }))

const INITIAL_VILLES_ZONES = [
  'Al Aaroui',
  'Bni Ensar',
  'Bouyafar',
  'Nador Centre',
  'Nador Jadid',
  'Selouane',
  'Tiztoutine',
  'Zaio',
].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))

const SEED_CLIENTS: ClientRow[] = (MS_ACCESS_CLIENTS_DATA as unknown as ClientRow[])

const normalizeAgencyStr = (str: string) => (str || '').replace(/\s+/g, ' ').trim().toLowerCase()

function isClientInAgency(client: ClientRow, selectedAg: string): boolean {
  if (!selectedAg || selectedAg === '(Toutes les agences)') return true

  const normSelected = normalizeAgencyStr(selectedAg)
  const codeSelected = selectedAg.includes(':') ? selectedAg.split(':')[0].trim() : ''

  const clientAg = normalizeAgencyStr(client.agence || client.vendeur || '')
  if (!clientAg) {
    if (client.commerciale && codeSelected && client.commerciale.includes(codeSelected)) {
      return true
    }
    return false
  }

  // 1. Exact or normalized match
  if (clientAg === normSelected) return true

  // 2. Code prefix match (e.g. "256" matches "256:AGHDOUM MOHAMED AMINE")
  if (codeSelected) {
    if (
      clientAg.startsWith(codeSelected + ':') ||
      clientAg.startsWith(codeSelected + ' ') ||
      clientAg === codeSelected
    ) {
      return true
    }
  }

  // 3. Substring match
  if (normSelected.length > 3 && (clientAg.includes(normSelected) || normSelected.includes(clientAg))) {
    return true
  }

  return false
}

export default function AdminClientsPage() {
  const router = useRouter()
  const { isAr } = useLanguage()
  const [clients, setClients] = useState<ClientRow[]>(SEED_CLIENTS)
  const [visibleClientsLimit, setVisibleClientsLimit] = useState<number>(120)
  const [selectedId, setSelectedId] = useState<string>('1')
  const [activeTab, setActiveTab] = useState<'clients' | 'avance' | 'maps' | 'mobile' | 'analyses'>('clients')
  const [showListView, setShowListView] = useState<boolean>(false)
  const [mdfFilter, setMdfFilter] = useState<'all' | 'mdf_eligible' | 'mdf_contrat_non_rendu' | 'inactive_7j'>('all')
  const [shopStatusFilter, setShopStatusFilter] = useState<'ACTIF' | 'FERME' | 'ALL'>('ACTIF')

    // Selected client
  const selectedClient = clients.find((c) => c.id === selectedId) || clients[0]

  const evaluatedProfile: EvaluatedClientProfile | null = useMemo(() => {
    if (!selectedClient) return null
    return buildCompleteClientsTrackingAndScoring(selectedClient)
  }, [selectedClient])

  const handleRequestMdfAction = async (clientCode: string, actionType: 'DMD_MDF' | 'SAV_REPARATION') => {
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
        window.dispatchEvent(new CustomEvent('salges_mdf_updated', { detail: { clientCode, actionType } }))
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

  // Lists for dropdowns with state to allow adding new ones via inline [+] buttons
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

  
  // Visit & Frequency statistics for the selected client (automatically calculated, read-only)
  const selectedClientVisitStats = useMemo(() => computeClientVisitStats(selectedClient, isAr), [selectedClient, isAr])

  // Form States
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

  // GPS Coordinates & Map Provider for selected client
  const [formLatitude, setFormLatitude] = useState(String(selectedClient?.latitude || 35.1687))
  const [formLongitude, setFormLongitude] = useState(String(selectedClient?.longitude || -2.9335))
  const [mapZoomLevel, setMapZoomLevel] = useState<'magasin' | 'proche' | 'quartier' | 'ville'>('proche')
  const [mapProvider, setMapProvider] = useState<'google_hybrid' | 'google_roadmap' | 'google_satellite' | 'google_terrain' | 'osm' | 'esri_satellite'>('google_hybrid')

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
        const found = clients.find((c) => c.id === event.data.clientId || c.code === event.data.clientCode)
        if (found) {
          handleSelectClient(found)
        }
      }
    }
    window.addEventListener('message', handleMapMessage)
    return () => window.removeEventListener('message', handleMapMessage)
  }, [clients])

  // Search Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [searchSecteur, setSearchSecteur] = useState('')
  const [searchVendeur, setSearchVendeur] = useState('')
  const [isADetail, setIsADetail] = useState(false)
  const [selectedAgence, setSelectedAgence] = useState('')
  const [availableAgencies, setAvailableAgencies] = useState<string[]>(() => getStaticSystemAgencies())
  useEffect(() => {
    const handleAgSync = () => {
      setAvailableAgencies(getUserAuthorizedAgenciesList(getCurrentUsername()).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })))
    }
    handleAgSync()
    window.addEventListener('salges_agences_updated', handleAgSync)
    window.addEventListener('storage', handleAgSync)
    return () => {
      window.removeEventListener('salges_agences_updated', handleAgSync)
      window.removeEventListener('storage', handleAgSync)
    }
  }, [])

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

  // Coller GPS Modal States & Handlers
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

  // Smart GPS Parser: client-side regex + redirect resolver
  const parseGpsClientSide = (text: string): { lat: number; lng: number; source: string } | null => {
    if (!text) return null
    const trimmed = text.trim()

    // 1. Google Maps /@lat,lng
    const atMatch = trimmed.match(/@(-?\d+\.\d{3,}),(-?\d+\.\d{3,})/)
    if (atMatch) {
      return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]), source: 'Google Maps (@lat,lng)' }
    }

    // 2. Query param ?q=lat,lng or ?query=lat,lng or ?ll=lat,lng or ?destination=lat,lng or loc:lat,lng
    const qMatch = trimmed.match(/[?&](?:q|query|ll|destination|center)=(?:loc:)?(-?\d+\.\d{3,})[,+](-?\d+\.\d{3,})/)
    if (qMatch) {
      return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]), source: 'Lien Google Maps / WhatsApp' }
    }

    // 3. Google Maps data format: !3d<lat>!4d<lng>
    const dataMatch = trimmed.match(/!3d(-?\d+\.\d{3,})!4d(-?\d+\.\d{3,})/)
    if (dataMatch) {
      return { lat: parseFloat(dataMatch[1]), lng: parseFloat(dataMatch[2]), source: 'Google Maps Embed' }
    }

    // 4. OpenStreetMap ?mlat=...&mlon=... or #map=zoom/lat/lng
    const osmMatch = trimmed.match(/[?&]mlat=(-?\d+\.\d{3,})&mlon=(-?\d+\.\d{3,})/)
    if (osmMatch) {
      return { lat: parseFloat(osmMatch[1]), lng: parseFloat(osmMatch[2]), source: 'OpenStreetMap' }
    }
    const osmHashMatch = trimmed.match(/#map=\d+\/(-?\d+\.\d{3,})\/(-?\d+\.\d{3,})/)
    if (osmHashMatch) {
      return { lat: parseFloat(osmHashMatch[1]), lng: parseFloat(osmHashMatch[2]), source: 'OpenStreetMap' }
    }

    // 5. Waze: ?ll=lat,lng or ?lat=...&lon=...
    const wazeMatch = trimmed.match(/[?&]lat=(-?\d+\.\d{3,})&lon=(-?\d+\.\d{3,})/)
    if (wazeMatch) {
      return { lat: parseFloat(wazeMatch[1]), lng: parseFloat(wazeMatch[2]), source: 'Waze' }
    }

    // 6. DMS format: e.g. 35°10'07.3"N 2°56'00.6"W
    const dmsRegex = /(\d{1,2})[°\s]+(\d{1,2})['\s]+([\d.]+)?["\s]*([NSEWnsew])\s*[,;\s]\s*(\d{1,3})[°\s]+(\d{1,2})['\s]+([\d.]+)?["\s]*([NSEWnsew])/
    const dmsMatch = trimmed.match(dmsRegex)
    if (dmsMatch) {
      const latDeg = parseFloat(dmsMatch[1])
      const latMin = parseFloat(dmsMatch[2])
      const latSec = parseFloat(dmsMatch[3] || '0')
      const latDir = dmsMatch[4].toUpperCase()

      const lngDeg = parseFloat(dmsMatch[5])
      const lngMin = parseFloat(dmsMatch[6])
      const lngSec = parseFloat(dmsMatch[7] || '0')
      const lngDir = dmsMatch[8].toUpperCase()

      let lat = latDeg + latMin / 60 + latSec / 3600
      if (latDir === 'S') lat = -lat

      let lng = lngDeg + lngMin / 60 + lngSec / 3600
      if (lngDir === 'W') lng = -lng

      return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), source: 'Coordonnées DMS' }
    }

    // 7. Raw lat, lng in text: e.g. "35.16870, -2.93350" or "35.16870 -2.93350"
    const rawMatch = trimmed.match(/(-?\d{1,2}\.\d{3,})\s*[,;\s]\s*(-?\d{1,3}\.\d{3,})/)
    if (rawMatch) {
      const lat = parseFloat(rawMatch[1])
      const lng = parseFloat(rawMatch[2])
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat, lng, source: 'Coordonnées GPS Brutes' }
      }
    }

    return null
  }

  const handleAnalyzeGpsText = async (textToAnalyze?: string) => {
    const text = (textToAnalyze ?? pastedGpsText).trim()
    if (!text) {
      setParseGpsError('Veuillez coller un lien ou du texte contenant une localisation GPS')
      setParsedGpsResult(null)
      return
    }

    setIsParsingGps(true)
    setParseGpsError(null)

    // 1. Direct local parse
    const local = parseGpsClientSide(text)
    if (local) {
      setParsedGpsResult(local)
      setIsParsingGps(false)
      return
    }

    // 2. If it's a web link, try resolving redirect via API route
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
    setParseGpsError('Aucune coordonnée GPS reconnue. Assurez-vous d\'inclure un lien Google Maps valide ou des coordonnées (ex: 35.1687, -2.9335).')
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

  // Load clients: Supabase as primary source, localStorage as offline fallback
  useEffect(() => {
    let mounted = true

    // Load custom lists from localStorage (these are UI-only, not from Supabase)
    try {
      const storedTypes = localStorage.getItem('salges_client_types')
      if (storedTypes) {
        const parsedTypes = JSON.parse(storedTypes)
        if (Array.isArray(parsedTypes)) {
          setClientTypes(
            Array.from(
              new Set(
                parsedTypes
                  .map((t: any) => (typeof t === 'string' ? t : t?.nom || t?.name || ''))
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
    } catch {
      // ignore
    }

    // 1. Fetch from Supabase (primary source)
    getAllClientsForAdmin()
      .then((rows) => {
        if (!mounted) return
        if (rows.length > 0) {
          const mapped: ClientRow[] = rows.map((r: any) => ({
            id: String(r.id),
            code: String(r.code),
            qrCode: r.qr_code || '',
            nom: r.name || '',
            prixType: r.prix_type === 'gros' ? '3' : r.prix_type === 'demi_gros' ? '2' : '1',
            tel: r.phone || '',
            adresse: r.address || '',
            ifCode: '',
            secteur: '',
            commerciale: '',
            cin: '',
            ice: r.ice || '',
            fridge_number: r.fridge_number ?? null,
            email: r.email || '',
            plafond: 0,
            soldePoint: 0,
            clientComptant: false,
            clientPlafonner: false,
            clientDefaultPOS: false,
            echeanceJours: 0,
            desactRestrictionsGPS: false,
            dateCreation: r.created_at ? new Date(r.created_at).toLocaleDateString('fr-FR') : '',
            selected: false,
            nomArabe: undefined,
            soldeActuel: 0,
            soldeCasiers: 0,
            updated_at: r.updated_at,
            photoUrl: undefined,
            latitude: undefined,
            longitude: undefined,
            xLatitude: undefined,
            yLatitude: undefined,
            gpsAlternatif: undefined,
            codeMdf: undefined,
            vendeur: undefined,
            agence: undefined,
            tourneeJours: { lundi: true, mardi: false, mercredi: true, jeudi: false, vendredi: true, samedi: false, dimanche: false },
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
          }))
          setClients(mapped)
          // Cache to localStorage for offline use
          try {
            const payload = JSON.stringify(mapped)
            safeLocalStorageSetItem('salges_clients_list', payload)
            safeLocalStorageSetItem('salges_clients_data', payload)
          } catch {}
          return
        }
      })
      .catch(() => {
        // ignore, will fall through to localStorage
      })

    // 2. Fallback: load from localStorage if Supabase empty or failed
    // (runs after the async fetch above settles)
    const loadFromLocalStorage = () => {
      try {
        const stored = localStorage.getItem('salges_clients_list') || localStorage.getItem('salges_clients_data')
        if (stored) {
          const parsed = JSON.parse(stored)
          const hasGps = Array.isArray(parsed) && parsed.some((c: any) => c.latitude && c.longitude)
          if (Array.isArray(parsed) && parsed.length >= 100 && hasGps) {
            if (mounted) setClients(parsed)
            return
          }
        }
        if (mounted) setClients(SEED_CLIENTS)
      } catch {
        if (mounted) setClients(SEED_CLIENTS)
      }
    }

    // Give the Supabase fetch a moment, then fall back
    setTimeout(loadFromLocalStorage, 1500)

    // 3. Listen for cross-tab / POS updates (localStorage events)
    const handleClientsSync = (e: Event) => {
      try {
        const ce = e as CustomEvent
        if (Array.isArray(ce?.detail)) {
          setClients((prev) => (prev === ce.detail ? prev : ce.detail))
          return
        }
        const raw = localStorage.getItem('salges_clients_list') || localStorage.getItem('salges_clients_data')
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
      window.removeEventListener('salges_clients_updated', handleClientsSync)
      window.removeEventListener('storage', handleClientsSync)
    }
  }, [])

  // Persist client to Supabase (primary write)
  const persistClientToSupabase = (c: ClientRow) => {
    saveClientFromAdmin({
      code: c.code, name: c.nom, phone: c.tel, address: c.adresse, ice: c.ice,
      fridge_number: c.fridge_number ?? null, email: c.email, qr_code: c.qrCode,
    }).catch((err) => toast.error(`Supabase: ${err?.message || 'échec de sauvegarde'} (modification locale conservée)`))
  }

  // Delete client from Supabase
  const deleteClientFromSupabase = async (code: string) => {
    const supabase = createClient()
    const { error } = await supabase.from('clients').delete().eq('code', code)
    if (error) throw error
  }

  // Persist clients list to localStorage only (cache/offline fallback)
  const saveClientsToStorage = (updated: ClientRow[], deletedId?: string) => {
    setClients(updated)
    try {
      const payload = JSON.stringify(updated)
      safeLocalStorageSetItem('salges_clients_list', payload)
      safeLocalStorageSetItem('salges_clients_data', payload)
      window.dispatchEvent(new CustomEvent('salges_clients_updated', { detail: updated }))
      window.dispatchEvent(new Event('storage'))
    } catch {
      // storage quota or private mode
    }
  }

  // Handle Client Selection
  const handleSelectClient = (c: ClientRow) => {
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
    setFormMotifFermeture(c.motifFermeture || (c as any).closed_reason || '')
    setFormDateFermeture(c.dateFermeture || (c as any).closed_at || '')
    setFormPhotoUrl(c.photoUrl || '')
    const latStr = c.latitude ? String(c.latitude) : ''
    const lngStr = c.longitude ? String(c.longitude) : ''
    setFormLatitude(latStr)
    setFormLongitude(lngStr)

    // Notify live map iframe with smooth camera transition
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
  }

  // Clear Form for New Entry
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

  // Add Client
  const handleAjouter = async () => {
    if (!formNom.trim()) {
      toast.error('Veuillez renseigner le nom du client avant d\'ajouter')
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
      tourneeJours: { lundi: true, mardi: false, mercredi: true, jeudi: false, vendredi: true, samedi: false, dimanche: false },
    }

    // 1. Save to Supabase first (primary)
    await saveClientFromAdmin({
      code: newClient.code, name: newClient.nom, phone: newClient.tel, address: newClient.adresse, ice: newClient.ice,
      fridge_number: newClient.fridge_number ?? null, email: newClient.email, qr_code: newClient.qrCode,
    }).catch((err) => {
      toast.error(`Supabase: ${err?.message || 'échec de création'}`)
      throw err
    })

    // 2. Update local cache
    const updated = [newClient, ...clients]
    saveClientsToStorage(updated)
    setSelectedId(newClient.id)
    toast.success(`Client ${newClient.nom} (#${newCode}) ajouté avec succès !`)
  }

  // Update Client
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

    // 1. Save to Supabase first (primary)
    await saveClientFromAdmin({
      code: selectedClient.code, name: formNom.trim(), phone: formTel.trim(), address: formAdresse.trim(), ice: formIce.trim(),
      fridge_number: formFridge.trim() || null, email: formEmail.trim(), qr_code: formQrCode.trim(),
    }).catch((err) => {
      toast.error(`Supabase: ${err?.message || 'échec de mise à jour'}`)
      throw err
    })

    // 2. Update local cache
    saveClientsToStorage(updated)
    toast.success(`Client ${formNom} mis à jour avec succès !`)
  }

  const handleToggleClientShopStatus = async (target?: ClientRow | null, customMotif?: string) => {
    const c = target || selectedClient
    if (!c || selectedId === 'NEW') {
      toast.error(isAr ? 'يرجى اختيار زبون أولاً' : 'Veuillez sélectionner un client existant')
      return
    }
    const nextClosed = !isClientClosed(c)
    const nextStatus: 'ACTIF' | 'FERME' = nextClosed ? 'FERME' : 'ACTIF'
    const dateFr = new Date().toLocaleDateString('fr-FR')
    const motifVal = nextClosed ? (customMotif ?? (formMotifFermeture.trim() || 'Magasin fermé définitivement')) : ''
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

    // 1. Save to Supabase first (primary) - update the client with new status
    await saveClientFromAdmin({
      code: c.code, name: c.nom, phone: c.tel, address: c.adresse, ice: c.ice,
      fridge_number: c.fridge_number ?? null, email: c.email, qr_code: c.qrCode,
    }).catch((err) => {
      toast.error(`Supabase: ${err?.message || 'échec de mise à jour statut'}`)
      throw err
    })

    // 2. Update local cache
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

  // Delete Client
  const handleSupprimer = async () => {
    if (!selectedClient || selectedId === 'NEW') {
      toast.error('Aucun client sélectionné à supprimer')
      return
    }
    if (await salgesConfirm(`Voulez-vous vraiment supprimer le client ${formNom} (#${selectedClient.code}) ?`, { variant: 'danger' })) {
      // 1. Delete from Supabase first (primary)
      await deleteClientFromSupabase(selectedClient.code).catch((err) => {
        toast.error(`Supabase: ${err?.message || 'échec de suppression'}`)
        throw err
      })

      // 2. Update local cache
      const updated = clients.filter((c) => c.id !== selectedId)
      saveClientsToStorage(updated, selectedId)
      if (updated.length > 0) {
        handleSelectClient(updated[0])
      } else {
        handleNouveau()
      }
      toast.success('Client supprimé avec succès !')
    }
  }

  // Photo Upload Handler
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

  // Add Type Modal Handler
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
            code: trimmed.toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 20) || `CT_${Date.now()}`,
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

  // Add Secteur Modal Handler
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
      if (!masterSectors.some((s) => s.nom.toLowerCase() === fullName.toLowerCase() || s.code.toLowerCase() === secCode.toLowerCase())) {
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

  // Add Ville / Zone Modal Handler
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
    // Also append as an address suggestion or update address if blank
    if (!formAdresse.trim()) {
      setFormAdresse(trimmed)
    }
    setNewVilleZoneNom('')
    setAddVilleZoneModalOpen(false)
    toast.success(`Ville/Zone "${trimmed}" enregistrée avec succès !`)
  }

  // Add Commercial Modal Handler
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
      const vCode = newCommercialCode.trim() || newCommercialNom.trim().replace(/\s+/g, '_').slice(0, 10)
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

  // WhatsApp / Share GPS Location Message Generator
  const generateShareMessage = () => {
    const lat = selectedClient?.latitude || parseFloat(formLatitude) || 35.1687
    const lng = selectedClient?.longitude || parseFloat(formLongitude) || -2.9335
    const mapsLink = `https://www.google.com/maps?q=${lat},${lng}`
    return `📍 *LOCALISATION CLIENT SALGES*\n` +
      `👤 *Client :* ${selectedClient?.nom || formNom} (Code: #${selectedClient?.code || '999'})\n` +
      `📞 *Tél :* ${selectedClient?.tel || formTel || 'Non renseigné'}\n` +
      `🏢 *Adresse :* ${selectedClient?.adresse || formAdresse || 'Nador'}\n` +
      `🚛 *Secteur :* ${selectedClient?.secteur || formSecteur}\n` +
      `👨‍💼 *Commercial :* ${selectedClient?.commerciale || formCommercial}\n` +
      `🗺️ *Lien Google Maps :* ${mapsLink}`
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
    window.open(`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`, '_blank')
  }

  const handleCopyGpsCoords = () => {
    const lat = formLatitude || String(selectedClient?.latitude || 35.1687)
    const lng = formLongitude || String(selectedClient?.longitude || -2.9335)
    navigator.clipboard?.writeText?.(`${lat}, ${lng}`)
    toast.success(`Coordonnées GPS [${lat}, ${lng}] copiées !`)
  }

  const CITY_GPS_PRESETS = [
    { name: 'Tiztoutine', lat: '34.97213', lng: '-3.15237' },
    { name: 'Nador Centre', lat: '35.16870', lng: '-2.93350' },
    { name: 'Nador Jadid', lat: '35.17420', lng: '-2.92840' },
    { name: 'Selouane', lat: '35.07410', lng: '-2.94670' },
    { name: 'Al Aaroui', lat: '35.01120', lng: '-3.01820' },
    { name: 'Bouyafar', lat: '35.30500', lng: '-3.07800' },
    { name: 'Zaio', lat: '34.94050', lng: '-2.73350' },
    { name: 'Béni Ensar', lat: '35.25890', lng: '-2.93120' },
    { name: 'Driouch', lat: '34.97820', lng: '-3.38830' },
    { name: 'Midar', lat: '34.93510', lng: '-3.53870' },
    { name: 'Berkane', lat: '34.92000', lng: '-2.32000' },
  ]

  const handleApplyCityPreset = (preset: { name: string; lat: string; lng: string }) => {
    setFormLatitude(preset.lat)
    setFormLongitude(preset.lng)
    toast.info(`Position centrée sur ${preset.name} [${preset.lat}, ${preset.lng}]`)
  }

  // Excel Handlers
  const handleDownloadModeleClients = () => {
    const headers = ['Code', 'Nom', 'Telephone', 'Adresse', 'Ville', 'Secteur', 'TypePrix', 'ICE', 'NFrigo', 'PlafondCredit', 'Solde']
    const sample = [
      ['4456', 'MOURAD CHAALA', '0661234567', 'Al Aaroui', 'Nador', 'ART.N', '1', '', 5000, 0],
      ['4458', 'ABDELKADER EL MAJDOUB', '0662345678', 'Selouane', 'Nador', 'BACH-1', '1', '', 3000, 0],
    ]
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sample])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Clients')
    XLSX.writeFile(wb, 'modele_clients.xlsx')
    toast.success('Modèle Excel Clients téléchargé avec succès !')
  }

  const handleExportClientsExcel = () => {
    const rows = filteredClients.map((c) => {
      const stats = computeClientVisitStats(c)
      return {
        Code: c.code,
        QRCode: c.qrCode,
        Nom: c.nom,
        StatutMagasin: isClientClosed(c) ? 'Fermé' : 'Actif',
        MotifFermeture: c.motifFermeture || '',
        DateFermeture: c.dateFermeture || '',
        Telephone: c.tel,
        Adresse: c.adresse,
        Secteur: c.secteur,
        Commercial: c.commerciale,
        CIN: c.cin,
        ICE: c.ice,
        NFrigo: c.fridge_number || '',
        DernierVisite: stats.dernierVisite,
        FrequenceHebdo: stats.frequence,
        Plafond: c.plafond,
        SoldeActuel: c.soldeActuel || 0,
        SoldePoint: c.soldePoint,
        EcheanceJours: c.echeanceJours,
        DateCreation: c.dateCreation,
      }
    })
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
        const json: any[] = XLSX.utils.sheet_to_json(ws)
        if (json && json.length > 0) {
          const imported: ClientRow[] = json.map((row, idx) => mapAccessClientRow(row, idx) as ClientRow)
          const updated = [...imported, ...clients]
          saveClientsToStorage(updated)
          toast.success(`${imported.length} clients importés avec succès (mapping automatique actif) !`)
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

  // Excel Column Resizing state for Clients Table (SSR hydration safe)
  const [clientColWidths, setClientColWidths] = useState<Record<string, number>>(DEFAULT_CLIENT_COL_WIDTHS)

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

  const handleClientResizeColumn = (columnId: string, newWidth: number) => {
    setClientColWidths((prev) => {
      const next = { ...prev, [columnId]: newWidth }
      try {
        safeLocalStorageSetItem('salges_clients_col_widths', JSON.stringify(next))
      } catch {}
      return next
    })
  }

  // Excel Sorting state: clicking on header toggles AZ -> ZA -> reset
  const [clientSortState, setClientSortState] = useState<ColumnSortState | null>(null)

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

  // Excel Column Filtering state
  const [clientColumnFilters, setClientColumnFilters] = useState<Record<string, string[] | null>>({
    dateCreation: null,
    code: null,
    qrCode: null,
    nom: null,
    statutMagasin: null,
    statut: null,
    dernierVisite: null,
    frequence: null,
    prixType: null,
    tel: null,
    adresse: null,
    _if: null,
    secteur: null,
    commerciale: null,
    agence: null,
    cin: null,
  })

  const handleClientApplyFilter = (columnId: string, values: string[] | null) => {
    setClientColumnFilters((prev) => ({
      ...prev,
      [columnId]: values,
    }))
  }

  const handleClientResetAllFilters = () => {
    setClientColumnFilters({
      dateCreation: null,
      code: null,
      qrCode: null,
      nom: null,
      statutMagasin: null,
      statut: null,
      dernierVisite: null,
      frequence: null,
      prixType: null,
      tel: null,
      adresse: null,
      _if: null,
      secteur: null,
      commerciale: null,
      agence: null,
      cin: null,
    })
    setClientSortState(null)
    setSearchQuery('')
    toast.info('Filtres et tris clients réinitialisés')
  }

  // Clients scoped to selected agency (for accurate distinct filter values & counts)
  const agencyScopedClients = useMemo(() => {
    if (!selectedAgence || selectedAgence === '(Toutes les agences)') {
      return clients
    }
    return clients.filter((c) => isClientInAgency(c, selectedAgence))
  }, [clients, selectedAgence])

  // Distinct values and counts for each column in Clients table
  const clientDistinctValuesMap = useMemo(() => {
    const map: Record<string, { values: string[]; counts: Record<string, number> }> = {
      dateCreation: { values: [], counts: {} },
      code: { values: [], counts: {} },
      qrCode: { values: [], counts: {} },
      nom: { values: [], counts: {} },
      statutMagasin: { values: ['Actif', 'Fermé'], counts: {} },
      statut: { values: [], counts: {} },
      dernierVisite: { values: [], counts: {} },
      frequence: { values: [], counts: {} },
      prixType: { values: [], counts: {} },
      tel: { values: [], counts: {} },
      adresse: { values: [], counts: {} },
      _if: { values: [], counts: {} },
      secteur: { values: [], counts: {} },
      commerciale: { values: [], counts: {} },
      agence: { values: [], counts: {} },
      cin: { values: [], counts: {} },
    }

    agencyScopedClients.forEach((c) => {
      const stats = computeClientVisitStats(c)
      const freqLabel = `${stats.frequence}j/sem`
      const dateLabel = stats.dernierVisite

      const inc = (col: string, val: string) => {
        if (!map[col]) map[col] = { values: [], counts: {} }
        if (!map[col].counts[val]) {
          map[col].counts[val] = 1
          map[col].values.push(val)
        } else {
          map[col].counts[val]++
        }
      }

      inc('dernierVisite', dateLabel)
      inc('frequence', freqLabel)

      const keys: Array<'dateCreation' | 'code' | 'qrCode' | 'nom' | 'prixType' | 'tel' | 'adresse' | 'secteur' | 'commerciale' | 'agence' | 'cin'> = [
        'dateCreation',
        'code',
        'qrCode',
        'nom',
        'prixType',
        'tel',
        'adresse',
        'secteur',
        'commerciale',
        'agence',
        'cin',
      ]
      keys.forEach((k) => {
        const val = String(c[k] || '').trim()
        if (map[k]) {
          map[k].counts[val] = (map[k].counts[val] || 0) + 1
        }
      })
      const ifVal = String(c.ifCode || '').trim()
      map._if.counts[ifVal] = (map._if.counts[ifVal] || 0) + 1

      const shopLabel = isClientClosed(c) ? 'Fermé' : 'Actif'
      map.statutMagasin.counts[shopLabel] = (map.statutMagasin.counts[shopLabel] || 0) + 1

      // Visit Status
      const visitEval = getCachedClientVisitEval(c)
      let statusStr = 'Non planifié'
      if (isClientClosed(c)) statusStr = 'Magasin fermé'
      else if (visitEval.isVisitedToday) statusStr = 'Visité'
      else if (visitEval.isOverdue) statusStr = `Retard (${visitEval.daysSinceLastVisit}j)`
      else if (visitEval.isScheduledToday) statusStr = 'Aujourd’hui'
      else if (visitEval.scheduledDaysLabelsFr.length > 0) statusStr = visitEval.scheduledDaysLabelsFr.join(', ')

      map.statut.counts[statusStr] = (map.statut.counts[statusStr] || 0) + 1
    })

    Object.keys(map).forEach((k) => {
      map[k].values = Object.keys(map[k].counts).sort((a, b) => a.localeCompare(b))
    })

    return map
  }, [agencyScopedClients])

  const clientActiveFiltersCount = useMemo(() => {
    let count = 0
    Object.values(clientColumnFilters).forEach((v) => {
      if (v !== null) count++
    })
    if (clientSortState) count++
    return count
  }, [clientColumnFilters, clientSortState])

  const shopStatusCounts = useMemo(() => {
    let actif = 0
    let ferme = 0
    agencyScopedClients.forEach((c) => {
      if (isClientClosed(c)) ferme++
      else actif++
    })
    return { actif, ferme, total: agencyScopedClients.length }
  }, [agencyScopedClients])

  const matchingClosedInSearchCount = useMemo(() => {
    if (shopStatusFilter !== 'ACTIF' || !searchQuery.trim()) return 0
    const q = searchQuery.trim().toLowerCase()
    return agencyScopedClients.filter((c) => {
      if (!isClientClosed(c)) return false
      return (
        (c.nom?.toLowerCase() || '').includes(q) ||
        (c.code?.toLowerCase() || '').includes(q) ||
        (c.adresse?.toLowerCase() || '').includes(q) ||
        (c.tel?.toLowerCase() || '').includes(q) ||
        (c.secteur?.toLowerCase() || '').includes(q)
      )
    }).length
  }, [agencyScopedClients, shopStatusFilter, searchQuery])

  // Filtered Clients Table (Full YOCOM Agence & Multi-Criteria Filtering + Excel Filters & Sort)
  const filteredClients = useMemo(() => {
    let list = clients.filter((c) => {
      // 0. Shop Status Separation (Actif vs Fermé)
      if (shopStatusFilter === 'ACTIF' && isClientClosed(c)) return false
      if (shopStatusFilter === 'FERME' && !isClientClosed(c)) return false

      // 1. Agence Filter (Exact YOCOM agency logic)
      if (selectedAgence && selectedAgence !== '(Toutes les agences)') {
        if (!isClientInAgency(c, selectedAgence)) {
          return false
        }
      }

      // 2. Text Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matches =
          (c.nom?.toLowerCase() || '').includes(q) ||
          (c.code?.toLowerCase() || '').includes(q) ||
          (c.adresse?.toLowerCase() || '').includes(q) ||
          (c.cin?.toLowerCase() || '').includes(q) ||
          (c.tel?.toLowerCase() || '').includes(q) ||
          (c.secteur?.toLowerCase() || '').includes(q) ||
          (c.vendeur && c.vendeur.toLowerCase().includes(q)) ||
          (c.agence && c.agence.toLowerCase().includes(q)) ||
          (c.commerciale && c.commerciale.toLowerCase().includes(q))
        if (!matches) return false
      }

      // 3. Secteur Filter
      if (searchSecteur && !(c.secteur?.toLowerCase() || '').includes(searchSecteur.toLowerCase())) {
        return false
      }

      // 4.5 MDF & Evaluation Filter
      if (mdfFilter !== 'all') {
        const prof = buildCompleteClientsTrackingAndScoring(c)
        if (mdfFilter === 'mdf_eligible' && !prof.isEligibleForNewMdf) return false
        if (mdfFilter === 'mdf_contrat_non_rendu' && prof.contratStatus !== 'CONTRAT_NON_RENDU') return false
        if (mdfFilter === 'inactive_7j' && prof.Periode <= 7) return false
      }

      // 4. Vendeurs Filter
      if (searchVendeur) {
        const sv = searchVendeur.toLowerCase()
        const matchComm = c.commerciale && c.commerciale.toLowerCase().includes(sv)
        const matchVend = c.vendeur && c.vendeur.toLowerCase().includes(sv)
        const matchAg = c.agence && c.agence.toLowerCase().includes(sv)
        if (!matchComm && !matchVend && !matchAg) {
          return false
        }
      }

      return true
    })

    // 5. Excel Column Filters
    Object.entries(clientColumnFilters).forEach(([colId, filterValues]) => {
      if (!filterValues) return
      const filterSet = new Set(filterValues)
      list = list.filter((c) => {
        let val = ''
        if (colId === '_if') {
          val = String(c.ifCode || '').trim()
        } else if (colId === 'statutMagasin') {
          val = isClientClosed(c) ? 'Fermé' : 'Actif'
        } else if (colId === 'statut') {
          const visitEval = getCachedClientVisitEval(c)
          if (isClientClosed(c)) val = 'Magasin fermé'
          else if (visitEval.isVisitedToday) val = 'Visité'
          else if (visitEval.isOverdue) val = `Retard (${visitEval.daysSinceLastVisit}j)`
          else if (visitEval.isScheduledToday) val = 'Aujourd’hui'
          else if (visitEval.scheduledDaysLabelsFr.length > 0) val = visitEval.scheduledDaysLabelsFr.join(', ')
          else val = 'Non planifié'
        } else if (colId === 'dernierVisite') {
          val = computeClientVisitStats(c).dernierVisite
        } else if (colId === 'frequence') {
          val = `${computeClientVisitStats(c).frequence}j/sem`
        } else {
          val = String((c as any)[colId] || '').trim()
        }
        return filterSet.has(val)
      })
    })

    // 6. Excel Sorting AZ / ZA
    if (clientSortState) {
      const { columnId, direction } = clientSortState
      const mult = direction === 'asc' ? 1 : -1
      list = [...list].sort((a, b) => {
        let valA = ''
        let valB = ''
        if (columnId === '_if') {
          valA = String(a.ifCode || '').trim()
          valB = String(b.ifCode || '').trim()
        } else if (columnId === 'statutMagasin') {
          valA = isClientClosed(a) ? 'Fermé' : 'Actif'
          valB = isClientClosed(b) ? 'Fermé' : 'Actif'
        } else if (columnId === 'statut') {
          const evalA = evaluateClientVisitStatus({ sectorName: a.secteur, notesOrAddress: `${a.adresse || ''} ${a.nom || ''}` })
          const evalB = evaluateClientVisitStatus({ sectorName: b.secteur, notesOrAddress: `${b.adresse || ''} ${b.nom || ''}` })
          valA = evalA.isVisitedToday ? 'Visité' : evalA.isOverdue ? 'Retard' : evalA.isScheduledToday ? 'Aujourd’hui' : evalA.scheduledDaysLabelsFr.join(', ') || 'Non planifié'
          valB = evalB.isVisitedToday ? 'Visité' : evalB.isOverdue ? 'Retard' : evalB.isScheduledToday ? 'Aujourd’hui' : evalB.scheduledDaysLabelsFr.join(', ') || 'Non planifié'
        } else if (columnId === 'dernierVisite') {
          valA = computeClientVisitStats(a).dernierVisite
          valB = computeClientVisitStats(b).dernierVisite
        } else if (columnId === 'frequence') {
          valA = String(computeClientVisitStats(a).frequence)
          valB = String(computeClientVisitStats(b).frequence)
        } else {
          valA = String((a as any)[columnId] || '').trim()
          valB = String((b as any)[columnId] || '').trim()
        }

        const numA = parseFloat(valA)
        const numB = parseFloat(valB)
        if (!isNaN(numA) && !isNaN(numB) && valA === String(numA) && valB === String(numB)) {
          return (numA - numB) * mult
        }

        return valA.localeCompare(valB, undefined, { numeric: true, sensitivity: 'base' }) * mult
      })
    }

    return list
  }, [clients, shopStatusFilter, mdfFilter, selectedAgence, searchQuery, searchSecteur, searchVendeur, clientColumnFilters, clientSortState])

  // Check if search query or code filter matches clients in other agencies
  const matchingOtherAgenciesCount = (() => {
    if (!selectedAgence || selectedAgence === '(Toutes les agences)') return 0
    if (!searchQuery.trim() && !clientColumnFilters.code) return 0

    const q = searchQuery.trim().toLowerCase()
    const codeFilter = clientColumnFilters.code ? new Set(clientColumnFilters.code) : null

    return clients.filter((c) => {
      if (isClientInAgency(c, selectedAgence)) return false
      if (codeFilter && codeFilter.has(String(c.code).trim())) return true
      if (q) {
        return (
          (c.nom?.toLowerCase() || '').includes(q) ||
          (c.code?.toLowerCase() || '').includes(q) ||
          (c.adresse?.toLowerCase() || '').includes(q) ||
          (c.cin?.toLowerCase() || '').includes(q) ||
          (c.tel?.toLowerCase() || '').includes(q) ||
          (c.secteur?.toLowerCase() || '').includes(q)
        )
      }
      return false
    }).length
  })()

  // Auto-sync selected client when agence or search filter changes
  useEffect(() => {
    if (filteredClients.length > 0) {
      const stillSelected = filteredClients.find((c) => c.id === selectedId)
      if (!stillSelected) {
        handleSelectClient(filteredClients[0])
      }
    }
  }, [filteredClients, selectedId])

  // Mock BLs for selected client
  const clientBls = useMemo(() => {
    const codeNum = parseInt(selectedClient?.code || '1000') || 1000
    return [
      {
        id: 'bl-1',
        numero: `BL-2026-${codeNum + 10}`,
        date: '28/10/2026',
        montantHt: 2850.0,
        tva: 285.0,
        montantTtc: 3135.0,
        paiement: selectedClient?.clientComptant ? 'Comptant' : `Crédit ${selectedClient?.echeanceJours || 30}j`,
        statut: selectedClient?.clientComptant ? 'Payé' : 'Non payé',
        vendeur: selectedClient?.commerciale || 'CAT 050-200',
      },
      {
        id: 'bl-2',
        numero: `BL-2026-${codeNum + 4}`,
        date: '21/10/2026',
        montantHt: 1420.0,
        tva: 142.0,
        montantTtc: 1562.0,
        paiement: 'Chèque',
        statut: 'Payé',
        vendeur: selectedClient?.commerciale || 'CAT 050-200',
      },
      {
        id: 'bl-3',
        numero: `BL-2026-${codeNum - 2}`,
        date: '14/10/2026',
        montantHt: 4200.0,
        tva: 420.0,
        montantTtc: 4620.0,
        paiement: 'Crédit',
        statut: (selectedClient?.soldeActuel || 0) > 0 ? 'Partiellement payé' : 'Payé',
        vendeur: selectedClient?.commerciale || 'CAT 050-200',
      },
    ]
  }, [selectedClient])

  // Mock Deliveries for selected client
  const clientDeliveries = useMemo(() => {
    return [
      {
        id: 'liv-1',
        bonNum: `BL-2026-1089`,
        date: 'Aujourd\'hui (29/10/2026)',
        chauffeur: 'Said Kenchour (Camion 105)',
        statut: 'En cours de tournée',
        packaging: '18 صناديق (Danone UHT + Yaourt)',
        montantTtc: 1840.0,
      },
      {
        id: 'liv-2',
        bonNum: `BL-2026-1042`,
        date: '26/10/2026',
        chauffeur: 'Abdelailah Boukatcha (Camion 027)',
        statut: 'Livré & Émargé',
        packaging: '24 صناديق (Raibi + Moufid)',
        montantTtc: 2450.0,
      },
      {
        id: 'liv-3',
        bonNum: `BL-2026-0995`,
        date: '22/10/2026',
        chauffeur: 'Fath Abdelkader (Camion 309)',
        statut: 'Livré & Émargé',
        packaging: '12 صناديق (Lait pasteurisé)',
        montantTtc: 1120.0,
      },
    ]
  }, [selectedClient])

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[#c9dbe9] p-1 select-none font-sans text-xs">
      {/* Hidden File Input for Client Photo */}
      <input
        type="file"
        ref={photoInputRef}
        onChange={handlePhotoUpload}
        accept="image/*"
        className="hidden"
      />

      {/* Main Window Frame */}
      <div className="bg-[#f0f4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
        {/* Title Bar */}
        <div data-legacy-window-bar="true" className="bg-white border-b border-[#a8c6df] px-3 py-1.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-800 text-sm">Clients</span>
            <span className="text-[11px] text-slate-500 font-mono">
              ({clients.length} clients enregistrés)
            </span>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-slate-500">
            <button
              onClick={handleNouveau}
              className="px-2 py-0.5 bg-[#e0f2fe] hover:bg-[#bae6fd] text-sky-900 border border-sky-300 rounded-xs font-semibold mr-2 flex items-center gap-1"
              title="Réinitialiser le formulaire pour un nouveau client"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Nouveau</span>
            </button>
            <button className="px-2 hover:bg-slate-100 border border-transparent hover:border-slate-300">🗕</button>
            <button className="px-2 hover:bg-slate-100 border border-transparent hover:border-slate-300">🗖</button>
            <button className="px-2 hover:bg-red-500 hover:text-white border border-transparent">✕</button>
          </div>
        </div>

        {/* Top Utility Button Bar */}
        <div className="bg-[#f8fafc] p-1.5 border-b border-[#c2d7ea] flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNouveau}
              className="h-8 px-3 bg-[#e0f2fe] hover:bg-[#bae6fd] text-sky-900 border border-sky-300 rounded-xs font-semibold flex items-center gap-1.5 shadow-2xs cursor-pointer transition"
              title="Réinitialiser le formulaire pour un nouveau client"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Nouveau</span>
            </button>
            <ModeSaisieListeToggle
              isListMode={showListView}
              onToggle={() => setShowListView((v) => !v)}
              saisieLabel="Mode Saisie"
              listLabel="Mode Liste"
              count={filteredClients.length}
              className="h-8"
            />
            <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] text-slate-600 font-mono font-semibold">
              {selectedClient ? `${selectedClient.code} — ${selectedClient.nom}` : `${clients.length} clients`}
            </span>
          </div>
          <div className="flex items-center justify-center gap-2.5 flex-wrap">
          <button
            onClick={() => setLivraisonsModalOpen(true)}
            className="h-8 px-4 bg-white hover:bg-amber-50 active:scale-95 border border-slate-300 rounded-xs flex items-center gap-2 font-semibold text-slate-800 shadow-xs cursor-pointer transition"
            title="Consulter les tournées et bons de livraison du client"
          >
            <Truck className="w-4 h-4 text-amber-600" />
            <span>Liste Livraison</span>
          </button>

          <button
            onClick={() => setSituationDialogOpen(true)}
            className="h-8 px-4 bg-white hover:bg-emerald-50 active:scale-95 border border-slate-300 rounded-xs flex items-center gap-2 font-semibold text-slate-800 shadow-xs cursor-pointer transition"
            title="Consulter l'extrait de compte, solde débiteur et historique de règlement"
          >
            <Users className="w-4 h-4 text-emerald-600" />
            <span>Situation Client</span>
          </button>

          <button
            onClick={() => {
              setShowListView(false)
              setActiveTab('maps')
              const lat = selectedClient?.latitude || parseFloat(formLatitude) || 35.1687
              const lng = selectedClient?.longitude || parseFloat(formLongitude) || -2.9335
              toast.info(`Localisation GPS: [${lat.toFixed(5)}, ${lng.toFixed(5)}]`)
            }}
            className={`h-8 px-5 border rounded-xs flex items-center gap-2 font-bold shadow-xs cursor-pointer transition active:scale-95 ${
              activeTab === 'maps'
                ? 'bg-[#0284c7] text-white border-[#0284c7]'
                : 'bg-[#e0f2fe] hover:bg-[#bae6fd] text-sky-900 border-sky-300'
            }`}
            title="Afficher la position GPS sur la carte"
          >
            <MapPin className="w-4 h-4 text-sky-700" />
            <span>GPS</span>
          </button>

          <button
            onClick={() => setListeBlModalOpen(true)}
            className="h-8 px-4 bg-white hover:bg-amber-50 active:scale-95 border border-slate-300 rounded-xs flex items-center gap-2 font-semibold text-slate-800 shadow-xs cursor-pointer transition"
            title="Afficher tous les bons de livraison (BL) de ce client"
          >
            <FileText className="w-4 h-4 text-amber-500" />
            <span>Liste BL</span>
          </button>

          <button
            onClick={() => setPartagerGpsModalOpen(true)}
            className="h-8 px-4 bg-white hover:bg-rose-50 active:scale-95 border border-slate-300 rounded-xs flex items-center gap-2 font-semibold text-slate-800 shadow-xs cursor-pointer transition"
            title="Partager la localisation GPS du magasin via WhatsApp"
          >
            <Share2 className="w-4 h-4 text-rose-600" />
            <span>Partager la localisation</span>
          </button>

          <button
            onClick={handleQuickPasteFromClipboard}
            className="h-8 px-4 bg-white hover:bg-sky-50 active:scale-95 border border-sky-300 rounded-xs flex items-center gap-2 font-semibold text-sky-900 shadow-xs cursor-pointer transition"
            title="Définir la position GPS depuis un lien Google Maps ou message WhatsApp copié"
          >
            <ClipboardPaste className="w-4 h-4 text-sky-600" />
            <span>Coller Lien GPS</span>
          </button>
          </div>
        </div>

        {/* Tab Strip (Mode Saisie uniquement) */}
        {!showListView && (
          <div className="bg-[#e2edf7] border-b border-[#a8c6df] px-4 flex items-center gap-1 text-xs">
            {[
              { id: 'clients', label: 'Clients' },
              { id: 'avance', label: 'Avance' },
              { id: 'maps', label: 'Maps' },
              { id: 'mobile', label: 'Application Mobile' },
              { id: 'analyses', label: 'Analyses Commerciales & MDF' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`px-8 py-1.5 font-semibold transition border-t border-l border-r ${
                  activeTab === t.id
                    ? 'bg-white text-[#0369a1] border-[#88a9c7] border-b-2 border-b-white z-10'
                    : 'bg-[#d8e4f0] text-slate-700 hover:bg-slate-100 border-transparent'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* Main Content Area */}
        <div className="p-2 space-y-2 flex-1 overflow-y-auto">
          {!showListView && (
          <>
          {/* TAB 1: CLIENTS FORM (Exact layout from YOCOM screenshot) */}
          {activeTab === 'clients' && (
            <div>
              <fieldset className="border border-[#a0bcd4] bg-[#f8fafc] p-3 rounded-xs relative">
                <legend className="px-1 text-xs font-semibold text-slate-800">Clients</legend>

                <div className="grid grid-cols-12 gap-x-4 gap-y-2 text-xs">
                  {/* Col 1 */}
                  <div className="col-span-3 space-y-2">
                    <div className="flex items-center gap-1">
                      <span className="w-16 text-slate-700">Nom :</span>
                      <input
                        type="text"
                        value={formNom ?? ''}
                        onChange={(e) => setFormNom(e.target.value)}
                        placeholder="Nom du client / Magasin"
                        className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-bold text-sky-950"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-16 text-slate-700">Adresse:</span>
                      <textarea
                        rows={2}
                        value={formAdresse ?? ''}
                        onChange={(e) => setFormAdresse(e.target.value)}
                        placeholder="Adresse ou repère"
                        className="flex-1 px-1.5 py-0.5 border border-[#8faec7] bg-white rounded-xs resize-none"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-16 text-slate-700">ICE:</span>
                      <input
                        type="text"
                        value={formIce ?? ''}
                        onChange={(e) => setFormIce(e.target.value)}
                        placeholder="15 chiffres ICE"
                        className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-16 text-slate-700">N° Frigo:</span>
                      <input
                        type="text"
                        value={formFridge ?? ''}
                        onChange={(e) => setFormFridge(e.target.value)}
                        placeholder="ex: UGUR6850"
                        className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-16 text-slate-700">Plafond:</span>
                      <input
                        type="text"
                        value={formPlafond ?? '0'}
                        onChange={(e) => setFormPlafond(e.target.value)}
                        className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono text-right"
                      />
                    </div>
                  </div>

                  {/* Col 2 */}
                  <div className="col-span-3 space-y-2">
                    <div className="flex items-center gap-1">
                      <span className="w-16 text-slate-700">Tel:</span>
                      <input
                        type="text"
                        value={formTel ?? ''}
                        onChange={(e) => setFormTel(e.target.value)}
                        placeholder="06XXXXXXXX"
                        className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-16 text-slate-700">Type :</span>
                      <select
                        value={formType ?? 'Standard'}
                        onChange={(e) => setFormType(e.target.value)}
                        className="flex-1 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
                      >
                        {effectiveClientTypes.map((t) => (
                          <option key={t} value={t}>
                            {isAr && t === 'Boutique' ? 'Boutique حانوت' : t}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setAddTypeModalOpen(true)}
                        className="w-6 h-6 bg-white hover:bg-slate-100 border border-[#8faec7] rounded-xs font-bold text-sky-800 cursor-pointer active:scale-95"
                        title="Ajouter un nouveau type de client"
                      >
                        +
                      </button>
                      <Link
                        href="/admin/finance/types-clients"
                        className="text-[10px] font-semibold text-sky-700 hover:underline px-1 whitespace-nowrap"
                        title="Gérer les types de clients"
                      >
                        Gérer ↗
                      </Link>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-16 text-slate-700">Email :</span>
                      <input
                        type="text"
                        value={formEmail ?? ''}
                        onChange={(e) => setFormEmail(e.target.value)}
                        placeholder="client@domaine.ma"
                        className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-16 text-slate-700">CIN :</span>
                      <input
                        type="text"
                        value={formCin ?? ''}
                        onChange={(e) => setFormCin(e.target.value)}
                        placeholder="CIN gérant"
                        className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-16 text-slate-700">Secteur :</span>
                      <select
                        value={formSecteur ?? 'Clients Camion'}
                        onChange={(e) => setFormSecteur(e.target.value)}
                        className="flex-1 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
                      >
                        {effectiveSecteursList.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setAddSecteurModalOpen(true)}
                        className="w-6 h-6 bg-white hover:bg-slate-100 border border-[#8faec7] rounded-xs font-bold text-sky-800 cursor-pointer active:scale-95"
                        title="Ajouter un secteur / tournée"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddVilleZoneModalOpen(true)}
                        className="w-6 h-6 bg-white hover:bg-slate-100 border border-[#8faec7] rounded-xs font-bold text-sky-800 cursor-pointer active:scale-95"
                        title="Gestion des Villes & Zones géographiques"
                      >
                        +
                      </button>
                    </div>
                    <label className="flex items-center gap-1 cursor-pointer pl-16">
                      <input
                        type="checkbox"
                        checked={formPlafonner}
                        onChange={(e) => setFormPlafonner(e.target.checked)}
                        className="accent-sky-600"
                      />
                      <span className="text-slate-700 font-medium">Client plafonner</span>
                    </label>
                  </div>

                  {/* Col 3 */}
                  <div className="col-span-3 space-y-2">
                    <div className="flex items-center gap-1">
                      <span className="w-24 text-slate-700">Commercial :</span>
                      <select
                        value={formCommercial ?? 'CAT 050-200'}
                        onChange={(e) => setFormCommercial(e.target.value)}
                        className="flex-1 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
                      >
                        {commerciauxList.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setAddCommercialModalOpen(true)}
                        className="w-6 h-6 bg-white hover:bg-slate-100 border border-[#8faec7] rounded-xs font-bold text-sky-800 cursor-pointer active:scale-95"
                        title="Ajouter un commercial ou catégorie"
                      >
                        +
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-24 text-slate-700">QRCODE :</span>
                      <input
                        type="text"
                        value={formQrCode ?? ''}
                        onChange={(e) => setFormQrCode(e.target.value)}
                        placeholder="Scan QR"
                        className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-24 text-slate-700">PrixType :</span>
                      <select
                        value={formPrixType ?? '1'}
                        onChange={(e) => setFormPrixType(e.target.value)}
                        className="flex-1 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
                      >
                        <option value="1">1 (Détail standard)</option>
                        <option value="2">2 (Demi-gros)</option>
                        <option value="3">3 (Gros)</option>
                        <option value="4">4 (Superette / GMS)</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-24 text-slate-700">Solde Point :</span>
                      <input
                        type="text"
                        value={formSoldePoint ?? '0'}
                        onChange={(e) => setFormSoldePoint(e.target.value)}
                        className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono text-right"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-24 text-slate-700">IF :</span>
                      <input
                        type="text"
                        value={formIf ?? ''}
                        onChange={(e) => setFormIf(e.target.value)}
                        placeholder="Identifiant fiscal"
                        className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
                      />
                    </div>
                  </div>

                  {/* Col 4: Boîte Statistiques Visites (DernierVisite, Frequance, Jours) & Photo */}
                  <div className="col-span-3 flex flex-col gap-2 p-0.5">
                    {/* Boîte Fréquence & DernierVisite (Exact match with MS Access / YOCOM screenshot) */}
                    <div className="bg-white border border-[#94a3b8] rounded-xs p-2 shadow-2xs">
                      {/* Header row with badges */}
                      <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-slate-200">
                        <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-sky-600" />
                          <span>Fréquence des Visites</span>
                        </span>
                        <span
                          className="text-[9px] font-bold px-1.5 py-0.5 bg-sky-50 text-sky-700 border border-sky-200 rounded-xs cursor-help"
                          title={
                            isAr
                              ? 'بيانات إحصائية محسوبة تلقائياً من سجلات المبيعات والزيارات الفعلية - غير مسجلة يدوياً'
                              : 'Statistiques calculées automatiquement depuis les ventes et visites réelles — non saisies manuellement'
                          }
                        >
                          {isAr ? '📊 إحصائيات آلية' : '📊 Stats auto'}
                        </span>
                      </div>

                      {/* Row: DernierVisite & Frequance */}
                      <div className="flex items-center justify-between gap-1 mb-2.5 text-xs">
                        <div className="flex items-center gap-1.5">
                          <label
                            className="font-semibold text-slate-800 text-[11px] whitespace-nowrap cursor-default"
                            title={
                              isAr
                                ? 'Dernière date de visite du vendeur (تاريخ آخر زيارة للبائع)'
                                : 'Dernière date de visite du vendeur'
                            }
                          >
                            DernierVisite
                          </label>
                          <input
                            type="text"
                            readOnly
                            value={selectedClientVisitStats?.dernierVisite || '-'}
                            title={
                              isAr
                                ? 'تاريخ آخر زيارة للبائع للزبون (محسوبة من الإحصائيات وليست يدوية)'
                                : 'Dernière visite du vendeur chez le client (calculée automatiquement)'
                            }
                            placeholder="JJ/MM/AAAA"
                            className="w-24 h-6 px-1 border border-[#94a3b8] bg-[#f8fafc] text-center font-bold text-slate-900 rounded-xs text-[11px] cursor-default select-all"
                          />
                        </div>

                        <div className="flex items-center gap-1.5">
                          <label
                            className="font-semibold text-slate-800 text-[11px] whitespace-nowrap cursor-default"
                            title={
                              isAr
                                ? 'Fréquence hebdomadaire des visites (تردد الزيارات الأسبوعي)'
                                : 'Fréquence hebdomadaire des visites'
                            }
                          >
                            Frequance
                          </label>
                          <input
                            type="text"
                            readOnly
                            value={String(selectedClientVisitStats?.frequence ?? 0)}
                            title={
                              isAr
                                ? 'تردد الزيارات الأسبوعي (عدد أيام الزيارة المنتظمة أسبوعياً)'
                                : 'Fréquence hebdomadaire des visites (nombre de jours réguliers par semaine)'
                            }
                            className="w-9 h-6 px-1 border border-[#94a3b8] bg-[#f8fafc] text-center font-bold text-sky-900 rounded-xs text-[11px] cursor-default"
                          />
                        </div>
                      </div>

                      {/* Days Checkboxes (2 columns matching screenshot layout) */}
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs pt-1 border-t border-slate-100">
                        {/* Column 1: lundi, mercredi, Samedi */}
                        <div className="space-y-1.5">
                          <label className="flex items-center justify-between pr-2 cursor-default select-none group">
                            <span className="text-slate-700 font-medium group-hover:text-slate-950">lundi</span>
                            <input
                              type="checkbox"
                              checked={selectedClientVisitStats.jours.lundi}
                              disabled
                              className="w-4 h-4 accent-sky-600 rounded-xs cursor-default disabled:opacity-100"
                            />
                          </label>
                          <label className="flex items-center justify-between pr-2 cursor-default select-none group">
                            <span className="text-slate-700 font-medium group-hover:text-slate-950">mercredi</span>
                            <input
                              type="checkbox"
                              checked={selectedClientVisitStats.jours.mercredi}
                              disabled
                              className="w-4 h-4 accent-sky-600 rounded-xs cursor-default disabled:opacity-100"
                            />
                          </label>
                          <label className="flex items-center justify-between pr-2 cursor-default select-none group">
                            <span className="text-slate-700 font-medium group-hover:text-slate-950">Samedi</span>
                            <input
                              type="checkbox"
                              checked={selectedClientVisitStats.jours.samedi}
                              disabled
                              className="w-4 h-4 accent-sky-600 rounded-xs cursor-default disabled:opacity-100"
                            />
                          </label>
                        </div>

                        {/* Column 2: mardi, jeudi, Dimanche */}
                        <div className="space-y-1.5">
                          <label className="flex items-center justify-between pr-2 cursor-default select-none group">
                            <span className="text-slate-700 font-medium group-hover:text-slate-950">mardi</span>
                            <input
                              type="checkbox"
                              checked={selectedClientVisitStats.jours.mardi}
                              disabled
                              className="w-4 h-4 accent-sky-600 rounded-xs cursor-default disabled:opacity-100"
                            />
                          </label>
                          <label className="flex items-center justify-between pr-2 cursor-default select-none group">
                            <span className="text-slate-700 font-medium group-hover:text-slate-950">jeudi</span>
                            <input
                              type="checkbox"
                              checked={selectedClientVisitStats.jours.jeudi}
                              disabled
                              className="w-4 h-4 accent-sky-600 rounded-xs cursor-default disabled:opacity-100"
                            />
                          </label>
                          <label className="flex items-center justify-between pr-2 cursor-default select-none group">
                            <span className="text-slate-700 font-medium group-hover:text-slate-950">Dimanche</span>
                            <input
                              type="checkbox"
                              checked={selectedClientVisitStats.jours.dimanche}
                              disabled
                              className="w-4 h-4 accent-sky-600 rounded-xs cursor-default disabled:opacity-100"
                            />
                          </label>
                        </div>
                      </div>

                      <div className="mt-2 pt-1 text-[9px] text-slate-400 text-center italic border-t border-slate-100">
                        {selectedClientVisitStats.sourceLabel}
                      </div>
                    </div>

                    {/* Interactive Client Photo Box */}
                    <div
                      onClick={() => photoInputRef.current?.click()}
                      className="w-full h-16 border border-dashed border-[#8faec7] bg-slate-50 hover:bg-slate-100 rounded-xs flex items-center justify-center gap-2.5 text-slate-400 relative overflow-hidden group cursor-pointer transition shadow-2xs"
                      title="Cliquer pour importer ou voir une photo du magasin ou façade"
                    >
                      {formPhotoUrl ? (
                        <>
                          <img
                            src={formPhotoUrl}
                            alt="Photo Client"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setPhotoViewerOpen(true)
                              }}
                              className="p-1 bg-white/90 hover:bg-white rounded-full text-slate-800"
                              title="Agrandir la photo"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                photoInputRef.current?.click()
                              }}
                              className="p-1 bg-white/90 hover:bg-white rounded-full text-sky-800"
                              title="Changer de photo"
                            >
                              <Upload className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={handleRemovePhoto}
                              className="p-1 bg-white/90 hover:bg-white rounded-full text-rose-700"
                              title="Supprimer la photo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="flex items-center gap-2 text-slate-500">
                          <ImageIcon className="w-5 h-5 text-slate-400 group-hover:scale-110 transition" />
                          <div className="text-left">
                            <div className="text-[10px] font-semibold text-slate-700">Photo Magasin / Façade</div>
                            <div className="text-[9px] text-slate-400">Cliquer pour importer</div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Checkbox Row Below Form */}
                  <div className="col-span-12 flex flex-wrap items-center gap-6 pt-2 border-t border-slate-200">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formDefaultPos}
                        onChange={(e) => setFormDefaultPos(e.target.checked)}
                        className="accent-sky-600"
                      />
                      <span className="text-slate-700">Client Par default (POS)</span>
                    </label>

                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formComptant}
                        onChange={(e) => setFormComptant(e.target.checked)}
                        className="accent-sky-600"
                      />
                      <span className="text-slate-700">Client Comptant</span>
                    </label>

                    <div className="flex items-center gap-1">
                      <span className="text-slate-700">Échéance :</span>
                      <input
                        type="number"
                        value={formEcheance}
                        onChange={(e) => setFormEcheance(e.target.value)}
                        className="w-14 h-6 px-1 border border-[#8faec7] bg-white rounded-xs text-center font-mono"
                      />
                      <span className="text-slate-700">Jour</span>
                    </div>

                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formDesactGps}
                        onChange={(e) => setFormDesactGps(e.target.checked)}
                        className="accent-sky-600"
                      />
                      <span className="text-slate-700">Désact. restrictions GPS</span>
                    </label>

                    <div
                      className={`flex items-center gap-1.5 px-2 py-0.5 border rounded-xs ${
                        formStatutMagasin === 'FERME'
                          ? 'bg-rose-50 border-rose-300 text-rose-900'
                          : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      }`}
                    >
                      <span className="font-bold text-[11px]">
                        {isAr ? 'حالة المحل :' : 'État Magasin :'}
                      </span>
                      <select
                        value={formStatutMagasin}
                        onChange={(e) => {
                          const val = e.target.value as 'ACTIF' | 'FERME'
                          setFormStatutMagasin(val)
                          if (val === 'FERME' && !formDateFermeture) {
                            setFormDateFermeture(new Date().toLocaleDateString('fr-FR'))
                          }
                        }}
                        className="h-6 px-1 border border-slate-300 bg-white rounded-xs font-bold text-xs cursor-pointer"
                      >
                        <option value="ACTIF">{isAr ? '🟢 نشط (مفتوح)' : '🟢 Actif (Ouvert)'}</option>
                        <option value="FERME">{isAr ? '🔒 محل مغلق نهائياً' : '🔒 Fermé définitivement'}</option>
                      </select>
                      {formStatutMagasin === 'FERME' && (
                        <input
                          type="text"
                          value={formMotifFermeture}
                          onChange={(e) => setFormMotifFermeture(e.target.value)}
                          placeholder={isAr ? 'سبب الإغلاق...' : 'Motif fermeture...'}
                          className="h-6 w-36 px-1.5 border border-rose-300 bg-white rounded-xs text-[11px] text-slate-800"
                        />
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleQuickPasteFromClipboard}
                      className="px-2.5 py-1 bg-sky-50 hover:bg-sky-100 border border-sky-300 rounded text-sky-800 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition active:scale-95 shadow-2xs"
                      title="Définir la position GPS du client en collant un lien WhatsApp ou Google Maps"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5 text-sky-600" />
                      <span>Coller Lien GPS (Presse-papier)</span>
                    </button>
                  </div>
                </div>

                {/* Quick Indicators Bar [r00] & MDF */}
                {selectedClient && evaluatedProfile && (
                  <div className="mt-3 p-2 bg-gradient-to-r from-blue-50 to-amber-50 border border-blue-200 rounded-xs flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3 flex-wrap font-mono">
                      <span className="font-sans font-bold text-slate-800 flex items-center gap-1">
                        {isAr ? '📊 مؤشرات السحب التجاري:' : '📊 Indicateurs de Tirage Commercial :'}
                      </span>
                      <span className="bg-yellow-100 text-[#800000] px-2 py-0.5 rounded border border-yellow-300 font-bold">
                        Derivé: {evaluatedProfile.monthlyAnalyses[0]?.Derive || 0} DH/j
                      </span>
                      <span className="bg-blue-100 text-blue-900 px-2 py-0.5 rounded border border-blue-300 font-bold">
                        UHT: {evaluatedProfile.monthlyAnalyses[0]?.UHT || 0} P/sem
                      </span>
                      <span className="bg-pink-100 text-pink-900 px-2 py-0.5 rounded border border-pink-300 font-bold">
                        Raibi: {evaluatedProfile.monthlyAnalyses[0]?.Raibi || 0} P/sem
                      </span>
                      <span className="bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded border border-emerald-300 font-bold">
                        LP: {evaluatedProfile.monthlyAnalyses[0]?.LP || 0} U/j
                      </span>
                      <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded border border-amber-300 font-bold">
                        FDD: {evaluatedProfile.monthlyAnalyses[0]?.FDD || 0} U/m
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="bg-white px-2 py-0.5 border border-slate-300 font-bold text-slate-700">
                        🧊 {evaluatedProfile.codeMdff || (isAr ? 'بدون ثلاجة مسجلة' : 'Sans frigo enregistré')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('analyses')}
                        className="px-3 py-1 bg-blue-700 hover:bg-blue-600 text-white font-bold rounded-xs flex items-center gap-1 cursor-pointer transition shadow-xs"
                      >
                        <span>{isAr ? 'عرض التقييم الكامل و MDF ↗' : 'Voir évaluation complète & MDF ↗'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Action Buttons (+ Ajouter, Modifier, Supprimer) */}
                <div className="flex items-center justify-center gap-6 pt-4">
                  <button
                    onClick={handleAjouter}
                    className="w-36 h-8 bg-white hover:bg-sky-50 active:scale-95 border border-slate-300 rounded-xs flex items-center justify-center gap-2 font-bold text-sky-800 shadow-xs cursor-pointer transition"
                    title="Enregistrer comme nouveau client"
                  >
                    <Plus className="w-4 h-4 text-sky-600" />
                    <span>Ajouter</span>
                  </button>
                  <button
                    onClick={handleModifier}
                    className="w-36 h-8 bg-white hover:bg-slate-50 active:scale-95 border border-slate-300 rounded-xs flex items-center justify-center gap-2 font-bold text-sky-800 shadow-xs cursor-pointer transition"
                    title="Mettre à jour les informations du client sélectionné"
                  >
                    <Edit2 className="w-4 h-4 text-sky-600" />
                    <span>Modifier</span>
                  </button>
                  <button
                    onClick={handleSupprimer}
                    className="w-36 h-8 bg-white hover:bg-amber-50 active:scale-95 border border-slate-300 rounded-xs flex items-center justify-center gap-2 font-bold text-amber-800 shadow-xs cursor-pointer transition"
                    title="Supprimer ce client"
                  >
                    <Trash2 className="w-4 h-4 text-amber-600" />
                    <span>Supprimer</span>
                  </button>
                  {selectedClient && selectedId !== 'NEW' && (
                    <button
                      type="button"
                      onClick={() => handleToggleClientShopStatus(selectedClient)}
                      className={`px-4 h-8 active:scale-95 border rounded-xs flex items-center justify-center gap-2 font-bold shadow-xs cursor-pointer transition ${
                        isClientClosed(selectedClient)
                          ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-400 text-emerald-800'
                          : 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-800'
                      }`}
                      title={
                        isClientClosed(selectedClient)
                          ? isAr
                            ? 'إعادة تفعيل المحل وإرجاعه للزبناء النشطين'
                            : 'Réactiver ce client dans les magasins actifs'
                          : isAr
                            ? 'تصنيف المحل كمغلق وفصله عن الزبناء النشطين'
                            : 'Marquer ce magasin comme fermé définitivement'
                      }
                    >
                      {isClientClosed(selectedClient) ? (
                        <Unlock className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Lock className="w-4 h-4 text-rose-600" />
                      )}
                      <span>
                        {isClientClosed(selectedClient)
                          ? isAr
                            ? 'إعادة تفعيل المحل'
                            : 'Réactiver Magasin'
                          : isAr
                            ? 'تصنيف كمحل مغلق'
                            : 'Marquer Fermé'}
                      </span>
                    </button>
                  )}
                </div>
              </fieldset>
            </div>
          )}

          {/* TAB 2: AVANCE */}
          {activeTab === 'avance' && (
            <div className="space-y-3">
              <div className="grid grid-cols-12 gap-3">
                {/* Box 1: Activer le Plafonne Tous Les Clients */}
                <fieldset className="col-span-3 border border-slate-300 bg-white p-3 rounded-xs shadow-xs">
                  <legend className="px-1 text-xs font-semibold text-slate-700">
                    Activer le Plafonne Tous Les Clients
                  </legend>
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="plfTous"
                          checked={plafondTousRadio === 'oui'}
                          onChange={() => setPlafondTousRadio('oui')}
                          className="accent-sky-600"
                        />
                        <span>oui</span>
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="radio"
                          name="plfTous"
                          checked={plafondTousRadio === 'non'}
                          onChange={() => setPlafondTousRadio('non')}
                          className="accent-sky-600"
                        />
                        <span>non</span>
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-600">Plafond :</span>
                      <input
                        type="text"
                        value={plafondTousVal}
                        onChange={(e) => setPlafondTousVal(e.target.value)}
                        placeholder="ex: 5000"
                        className="flex-1 h-6 px-1.5 border border-slate-300 rounded font-mono"
                      />
                    </div>
                    <button
                      onClick={() => {
                        const val = parseFloat(plafondTousVal) || 0
                        const isPlafonne = plafondTousRadio === 'oui'
                        const updated = clients.map((c) => ({
                          ...c,
                          clientPlafonner: isPlafonne,
                          plafond: isPlafonne && val > 0 ? val : c.plafond,
                        }))
                        saveClientsToStorage(updated)
                        toast.success(`Plafond (${isPlafonne ? val + ' DH' : 'Désactivé'}) appliqué à tous les clients !`)
                      }}
                      className="w-20 h-7 bg-white hover:bg-slate-50 border border-slate-300 rounded text-slate-700 font-bold block mx-auto shadow-xs active:scale-95"
                    >
                      ok
                    </button>
                  </div>
                </fieldset>

                {/* Box 2: jours echeance Tous Les Clients */}
                <fieldset className="col-span-3 border border-slate-300 bg-white p-3 rounded-xs shadow-xs">
                  <legend className="px-1 text-xs font-semibold text-slate-700">
                    jours echeance Tous Les Clients
                  </legend>
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-600">Échéance :</span>
                      <input
                        type="number"
                        value={echeanceTousVal}
                        onChange={(e) => setEcheanceTousVal(e.target.value)}
                        className="w-20 h-6 px-1.5 border border-slate-300 rounded text-center font-mono"
                      />
                      <span className="text-slate-600">Jour</span>
                    </div>
                    <button
                      onClick={() => {
                        const days = parseInt(echeanceTousVal) || 0
                        const updated = clients.map((c) => ({ ...c, echeanceJours: days }))
                        saveClientsToStorage(updated)
                        toast.success(`Échéance de ${days} jours appliquée à tous les clients !`)
                      }}
                      className="w-20 h-7 bg-white hover:bg-slate-50 border border-slate-300 rounded text-slate-700 font-bold block mx-auto shadow-xs active:scale-95"
                    >
                      ok
                    </button>
                  </div>
                </fieldset>

                {/* Box 3: Désignation Arabic */}
                <div className="col-span-2 flex items-center justify-center">
                  <button
                    onClick={() => setArabicModalOpen(true)}
                    className="p-3 bg-white hover:bg-sky-50 border border-slate-300 rounded shadow-xs text-xs font-semibold text-slate-800 transition active:scale-95"
                    title="Ouvrir la gestion des noms en arabe des clients"
                  >
                    désignation Arabic
                  </button>
                </div>

                {/* Box 4: Plafond Credit Globale */}
                <fieldset className="col-span-4 border border-slate-300 bg-white p-3 rounded-xs shadow-xs">
                  <legend className="px-1 text-xs font-semibold text-slate-700">
                    Plafond Credit Globale
                  </legend>
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-600">Plafond Globale:</span>
                      <input
                        type="text"
                        value={plafondGlobalVal}
                        onChange={(e) => setPlafondGlobalVal(e.target.value)}
                        placeholder="ex: 500000"
                        className="flex-1 h-6 px-1.5 border border-slate-300 rounded font-mono"
                      />
                    </div>
                    <button
                      onClick={() => {
                        toast.success(`Plafond crédit global (${plafondGlobalVal || '0'} DH) enregistré !`)
                      }}
                      className="w-24 h-7 bg-[#dbeafe] hover:bg-[#bfdbfe] border border-sky-300 rounded text-sky-900 font-bold flex items-center justify-center gap-1 shadow-xs active:scale-95"
                    >
                      <Check className="w-3.5 h-3.5 text-sky-700" />
                      <span>ok</span>
                    </button>
                  </div>
                </fieldset>

                {/* Box 5: Importation */}
                <fieldset className="col-span-6 border border-slate-300 bg-white p-3 rounded-xs shadow-xs">
                  <legend className="px-1 text-xs font-semibold text-slate-700">Importation</legend>
                  <div className="flex items-center gap-8">
                    <button
                      onClick={handleDownloadModeleClients}
                      className="flex flex-col items-center gap-1 hover:opacity-80 active:scale-95 cursor-pointer"
                      title="Télécharger Modèle Excel Clients"
                    >
                      <span className="text-[11px] text-slate-600">Modele</span>
                      <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
                    </button>

                    <button
                      onClick={() => excelClientsInputRef.current?.click()}
                      className="flex flex-col items-center gap-1 hover:opacity-80 active:scale-95 cursor-pointer"
                      title="Importer fichier Excel de clients"
                    >
                      <span className="text-[11px] text-slate-600">Importé</span>
                      <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
                    </button>
                    <input
                      type="file"
                      ref={excelClientsInputRef}
                      onChange={handleImportExcelClients}
                      accept=".xlsx,.xls,.csv"
                      className="hidden"
                    />

                    <div className="flex-1 h-7 bg-slate-200 border border-slate-300 rounded flex items-center px-2 text-slate-500 text-[11px]">
                      Prêt pour importation Excel...
                    </div>
                  </div>
                </fieldset>
              </div>
            </div>
          )}

          {/* TAB 3: MAPS (Multi-Provider Google Maps, Satellite, Esri & OSM Interactive Map) */}
          {activeTab === 'maps' && (() => {
            const clientHasGps = Boolean(selectedClient?.latitude && selectedClient?.longitude)
            const currentMapLat = parseFloat(formLatitude) || selectedClient?.latitude || 34.97213
            const currentMapLng = parseFloat(formLongitude) || selectedClient?.longitude || -3.15237
            const zoomNumeric =
              mapZoomLevel === 'magasin' ? 18 : mapZoomLevel === 'proche' ? 16 : mapZoomLevel === 'quartier' ? 14 : 12

            const MAP_PROVIDERS_CONFIG = [
              {
                id: 'google_hybrid' as const,
                label: 'Google Hybride',
                badge: 'Satellite + Rues',
                icon: '🏙️',
                desc: 'Vue satellite Google haute résolution avec noms de rues et boulevards (recommandé)',
              },
              {
                id: 'google_roadmap' as const,
                label: 'Google Maps',
                badge: 'Plan Routier',
                icon: '🗺️',
                desc: 'Plan vectoriel standard Google Maps avec routes, commerces et axes principaux',
              },
              {
                id: 'google_satellite' as const,
                label: 'Google Satellite',
                badge: 'Aérien Pur',
                icon: '🛰️',
                desc: 'Imagerie aérienne satellite pure Google Earth sans étiquettes',
              },
              {
                id: 'google_terrain' as const,
                label: 'Google Relief',
                badge: 'Topographie',
                icon: '⛰️',
                desc: 'Carte Google relief avec dénivelés, collines et pistes',
              },
              {
                id: 'osm' as const,
                label: 'OpenStreetMap',
                badge: 'Carte Libre',
                icon: '🌍',
                desc: 'Base cartographique mondiale ouverte OpenStreetMap',
              },
              {
                id: 'esri_satellite' as const,
                label: 'Esri Satellite',
                badge: 'ArcGIS HD',
                icon: '🔭',
                desc: 'Imagerie satellite mondiale haute fidélité Esri World Imagery',
              },
            ]

            // Nearby clients from the filtered list who have coordinates (to display on the same map)
            const nearbyClients = filteredClients
              .filter((c) => c.id !== selectedClient?.id && c.latitude && c.longitude)
              .slice(0, 150)
              .map((c) => ({
                id: c.id,
                code: c.code,
                nom: c.nom,
                lat: c.latitude as number,
                lng: c.longitude as number,
                adresse: c.adresse || '',
                secteur: c.secteur || '',
              }))

            const nearbyClientsJson = JSON.stringify(nearbyClients)
            const initialClientJson = JSON.stringify({
              id: selectedClient?.id || '',
              code: selectedClient?.code || '999',
              nom: selectedClient?.nom || formNom || 'Client',
              lat: currentMapLat,
              lng: currentMapLng,
              hasGps: clientHasGps,
              adresse: selectedClient?.adresse || formAdresse || 'Adresse non renseignée',
              secteur: selectedClient?.secteur || formSecteur || 'Clients Camion',
            })

            const leafletMapHtml = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>SALGES Interactive Map</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
  <style>
    html, body, #map {
      height: 100%;
      width: 100%;
      margin: 0;
      padding: 0;
      background: #e2e8f0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    }
    .leaflet-popup-content-wrapper {
      border-radius: 6px;
      padding: 2px;
      box-shadow: 0 4px 15px rgba(0,0,0,0.3);
      border: 1px solid #0284c7;
    }
    .leaflet-popup-content {
      font-size: 11px;
      line-height: 1.4;
      margin: 8px 12px;
    }
    .custom-pin {
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .pin-pulse {
      position: absolute;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: rgba(220, 38, 38, 0.45);
      animation: pulse-ring 2s infinite;
      top: 16px;
      left: 3px;
    }
    @keyframes pulse-ring {
      0% { transform: scale(0.4); opacity: 1; }
      100% { transform: scale(2.2); opacity: 0; }
    }
    .badge-pos {
      display: inline-block;
      background: #0369a1;
      color: white;
      padding: 2px 6px;
      border-radius: 3px;
      font-size: 10px;
      font-family: monospace;
      font-weight: bold;
      margin-top: 4px;
    }
    .other-pin {
      background: #0284c7;
      color: #ffffff;
      padding: 1px 5px;
      border-radius: 3px;
      font-weight: bold;
      font-size: 9px;
      font-family: monospace;
      border: 1.5px solid #ffffff;
      box-shadow: 0 2px 4px rgba(0,0,0,0.35);
      white-space: nowrap;
      cursor: pointer;
      transition: transform 0.15s ease, background 0.15s ease;
    }
    .other-pin:hover {
      background: #0369a1;
      transform: scale(1.18);
      z-index: 9999 !important;
    }
    .bottom-hint {
      position: absolute;
      bottom: 8px;
      left: 10px;
      z-index: 1000;
      background: rgba(255,255,255,0.95);
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 4px 10px;
      font-size: 11px;
      color: #1e293b;
      box-shadow: 0 2px 6px rgba(0,0,0,0.15);
      pointer-events: none;
    }
    #no-gps-banner {
      display: none;
      position: absolute;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 1000;
      background: #fef3c7;
      border: 1.5px solid #f59e0b;
      color: #92400e;
      border-radius: 6px;
      padding: 6px 14px;
      font-size: 11px;
      font-weight: bold;
      box-shadow: 0 4px 12px rgba(0,0,0,0.18);
      align-items: center;
      gap: 6px;
      animation: bounce 1s infinite alternate;
    }
    @keyframes bounce {
      0% { transform: translate(-50%, 0); }
      100% { transform: translate(-50%, -4px); }
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <div id="no-gps-banner">
    <span>⚠️</span>
    <span id="no-gps-text">Position GPS non définie. Cliquez sur la carte pour positionner ce client.</span>
  </div>
  <div class="bottom-hint">
    📍 <b>Glissez le repère rouge</b> ou cliquez n'importe où pour ajuster la position. Les repères bleus sont les autres clients.
  </div>
  <script>
    var currentData = ${initialClientJson};
    var otherClients = ${nearbyClientsJson};
    var zoom = ${zoomNumeric};

    var map = L.map('map', {
      center: [currentData.lat, currentData.lng],
      zoom: zoom,
      zoomControl: true,
      attributionControl: true
    });

    // Layer definitions
    var googleHybrid = L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
      maxZoom: 22,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
      attribution: '&copy; Google Maps'
    });
    var googleRoadmap = L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
      maxZoom: 22,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
      attribution: '&copy; Google Maps'
    });
    var googleSat = L.tileLayer('https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
      maxZoom: 22,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
      attribution: '&copy; Google Maps'
    });
    var googleTerrain = L.tileLayer('https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}', {
      maxZoom: 22,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
      attribution: '&copy; Google Maps'
    });
    var osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    });
    var esriSat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: '&copy; Esri World Imagery'
    });

    var baseLayers = {
      "🏙️ Google Hybride (Satellite + Rues)": googleHybrid,
      "🗺️ Google Maps (Plan Routier)": googleRoadmap,
      "🛰️ Google Satellite (Aérien)": googleSat,
      "⛰️ Google Relief (Terrain)": googleTerrain,
      "🌍 OpenStreetMap": osm,
      "🔭 Esri Satellite HD": esriSat
    };

    var currentProvider = '${mapProvider}';
    if (currentProvider === 'google_roadmap') {
      googleRoadmap.addTo(map);
    } else if (currentProvider === 'google_satellite') {
      googleSat.addTo(map);
    } else if (currentProvider === 'google_terrain') {
      googleTerrain.addTo(map);
    } else if (currentProvider === 'osm') {
      osm.addTo(map);
    } else if (currentProvider === 'esri_satellite') {
      esriSat.addTo(map);
    } else {
      googleHybrid.addTo(map);
    }

    L.control.layers(baseLayers, null, { position: 'topright' }).addTo(map);

    // SVG Red Pin for Active Client
    var svgPinHtml = '<div style="position:relative; width:34px; height:42px; transform:translate(-17px, -40px);">' +
      '<div class="pin-pulse"></div>' +
      '<svg viewBox="0 0 24 24" width="34" height="42" fill="none" style="filter: drop-shadow(0 3px 6px rgba(0,0,0,0.45));">' +
        '<path d="M12 0C7.58 0 4 3.58 4 8C4 13.54 11.05 21.36 11.35 21.69C11.7 22.08 12.3 22.08 12.65 21.69C12.95 21.36 20 13.54 20 8C20 3.58 16.42 0 12 0Z" fill="#dc2626" stroke="#ffffff" stroke-width="1.5"/>' +
        '<circle cx="12" cy="8" r="3.5" fill="#ffffff"/>' +
      '</svg>' +
    '</div>';

    var activePinIcon = L.divIcon({
      className: 'custom-pin',
      html: svgPinHtml,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
      popupAnchor: [0, -36]
    });

    function createPopupContent(cLat, cLng, nom, code, adresse, secteur) {
      return '<div style="font-size:12px; font-weight:bold; color:#0f172a;">' + nom + ' <span style="font-weight:normal; color:#64748b;">(#' + code + ')</span></div>' +
        '<div style="font-size:11px; color:#475569; margin-top:2px;">' + (adresse || 'Adresse non renseignée') + '</div>' +
        '<div style="font-size:10px; color:#64748b;">Secteur: ' + (secteur || 'Camion') + '</div>' +
        '<div class="badge-pos">GPS: [' + cLat.toFixed(5) + ', ' + cLng.toFixed(5) + ']</div>';
    }

    var activeMarker = null;
    if (currentData.hasGps || currentData.lat) {
      activeMarker = L.marker([currentData.lat, currentData.lng], { draggable: true, icon: activePinIcon }).addTo(map);
      activeMarker.bindPopup(createPopupContent(currentData.lat, currentData.lng, currentData.nom, currentData.code, currentData.adresse, currentData.secteur));
      if (currentData.hasGps) {
        activeMarker.openPopup();
      }
      activeMarker.on('dragend', function(e) {
        var p = e.target.getLatLng();
        notifyPositionChanged(p.lat, p.lng);
      });
    }

    if (!currentData.hasGps) {
      document.getElementById('no-gps-banner').style.display = 'flex';
      document.getElementById('no-gps-text').innerText = 'Client #' + currentData.code + ' ' + currentData.nom + ' : Aucune coordonnée GPS. Cliquez sur la carte pour positionner.';
    }

    // Other Clients Markers Layer
    var otherMarkersLayer = L.layerGroup().addTo(map);
    function renderOtherMarkers(list, skipId) {
      otherMarkersLayer.clearLayers();
      list.forEach(function(c) {
        if (c.id === skipId || !c.lat || !c.lng) return;
        var iconHtml = '<div class="other-pin">#' + c.code + '</div>';
        var oIcon = L.divIcon({
          className: 'other-pin-container',
          html: iconHtml,
          iconSize: [0, 0],
          iconAnchor: [16, 10]
        });
        var m = L.marker([c.lat, c.lng], { icon: oIcon }).addTo(otherMarkersLayer);
        m.bindTooltip('<b>#' + c.code + ' ' + c.nom + '</b><br/>' + (c.adresse || c.secteur || ''), { direction: 'top' });
        m.on('click', function() {
          try {
            window.parent.postMessage({ type: 'SALGES_MAP_SELECT_CLIENT', clientId: c.id, clientCode: c.code }, '*');
          } catch(e) {}
        });
      });
    }
    renderOtherMarkers(otherClients, currentData.id);

    function notifyPositionChanged(newLat, newLng) {
      if (activeMarker) {
        activeMarker.setLatLng([newLat, newLng]);
        activeMarker.setPopupContent(createPopupContent(newLat, newLng, currentData.nom, currentData.code, currentData.adresse, currentData.secteur)).openPopup();
      }
      document.getElementById('no-gps-banner').style.display = 'none';
      try {
        window.parent.postMessage({ type: 'SALGES_MAP_COORD_CHANGE', lat: newLat, lng: newLng }, '*');
      } catch (err) {}
    }

    map.on('click', function(e) {
      if (!activeMarker) {
        activeMarker = L.marker([e.latlng.lat, e.latlng.lng], { draggable: true, icon: activePinIcon }).addTo(map);
        activeMarker.on('dragend', function(ev) {
          var p = ev.target.getLatLng();
          notifyPositionChanged(p.lat, p.lng);
        });
      }
      notifyPositionChanged(e.latlng.lat, e.latlng.lng);
    });

    // Handle messages from parent React component
    window.addEventListener('message', function(ev) {
      var d = ev.data;
      if (!d) return;
      if (d.type === 'SALGES_FOCUS_CLIENT') {
        currentData = d;
        renderOtherMarkers(otherClients, d.id);
        if (d.hasGps && typeof d.lat === 'number' && typeof d.lng === 'number' && !isNaN(d.lat) && !isNaN(d.lng)) {
          document.getElementById('no-gps-banner').style.display = 'none';
          if (!activeMarker) {
            activeMarker = L.marker([d.lat, d.lng], { draggable: true, icon: activePinIcon }).addTo(map);
            activeMarker.on('dragend', function(e) {
              var p = e.target.getLatLng();
              notifyPositionChanged(p.lat, p.lng);
            });
          } else {
            activeMarker.setLatLng([d.lat, d.lng]);
          }
          activeMarker.setPopupContent(createPopupContent(d.lat, d.lng, d.nom, d.code, d.adresse, d.secteur)).openPopup();
          map.flyTo([d.lat, d.lng], 17, { animate: true, duration: 1.0 });
        } else {
          // No GPS
          document.getElementById('no-gps-banner').style.display = 'flex';
          document.getElementById('no-gps-text').innerText = 'Client #' + d.code + ' ' + d.nom + ' : Aucune coordonnée GPS. Cliquez sur la carte pour positionner.';
        }
      }
    });
  </script>
</body>
</html>`;

            return (
              <fieldset className="border border-[#a0bcd4] bg-[#f8fafc] p-2.5 rounded-xs space-y-2">
                {/* Header Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-rose-600 shrink-0" />
                    <legend className="px-1 text-xs font-bold text-slate-900">
                      Localisation GPS : {selectedClient?.nom} (#{selectedClient?.code})
                    </legend>
                    {clientHasGps ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                        ✅ GPS Enregistré
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
                        ⚠️ Sans GPS
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500 font-sans hidden sm:inline">
                      {selectedClient?.adresse} — {selectedClient?.secteur}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {/* Real-time Lat/Lng Inputs */}
                    <div className="flex items-center gap-1 bg-white px-2 py-0.5 border border-slate-300 rounded font-mono text-[11px] shadow-2xs">
                      <span className="text-slate-500 font-semibold">Lat:</span>
                      <input
                        type="text"
                        value={formLatitude}
                        onChange={(e) => setFormLatitude(e.target.value)}
                        placeholder="35.xxxx"
                        className="w-20 text-center font-bold text-sky-950 focus:outline-none"
                        title="Latitude GPS"
                      />
                      <span className="text-slate-300">|</span>
                      <span className="text-slate-500 font-semibold">Lng:</span>
                      <input
                        type="text"
                        value={formLongitude}
                        onChange={(e) => setFormLongitude(e.target.value)}
                        placeholder="-2.xxxx"
                        className="w-20 text-center font-bold text-sky-950 focus:outline-none"
                        title="Longitude GPS"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (selectedClient && selectedId !== 'NEW') {
                          const updated = clients.map((c) =>
                            c.id === selectedId
                              ? {
                                  ...c,
                                  latitude: parseFloat(formLatitude) || c.latitude,
                                  longitude: parseFloat(formLongitude) || c.longitude,
                                }
                              : c
                          )
                          saveClientsToStorage(updated)
                          toast.success(`Coordonnées GPS enregistrées pour ${selectedClient.nom} !`)
                        }
                      }}
                      className="px-2.5 py-1 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded text-[11px] font-bold shadow-xs active:scale-95 cursor-pointer flex items-center gap-1"
                      title="Enregistrer ces coordonnées dans la fiche client"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Enregistrer GPS</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleQuickPasteFromClipboard}
                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-bold shadow-xs active:scale-95 cursor-pointer flex items-center gap-1.5"
                      title="Coller un lien Google Maps ou message WhatsApp depuis le presse-papier pour positionner ce client"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5 text-emerald-100" />
                      <span>Coller Lien GPS</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (selectedClient?.latitude && selectedClient?.longitude) {
                          mapIframeRef.current?.contentWindow?.postMessage(
                            {
                              type: 'SALGES_FOCUS_CLIENT',
                              id: selectedClient.id,
                              code: selectedClient.code,
                              nom: selectedClient.nom,
                              lat: selectedClient.latitude,
                              lng: selectedClient.longitude,
                              hasGps: true,
                              adresse: selectedClient.adresse || '',
                              secteur: selectedClient.secteur || '',
                            },
                            '*'
                          )
                        } else {
                          toast.info("Ce client n'a pas de coordonnées GPS enregistrées.")
                        }
                      }}
                      className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-sky-800 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-95"
                      title="Recentrer la carte sur ce client"
                    >
                      <Navigation className="w-3 h-3 text-sky-700" />
                      <span>Recentrer</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyGpsCoords}
                      className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      title="Copier les coordonnées GPS dans le presse-papier"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copier</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenGoogleMapsExternal}
                      className="px-2 py-1 bg-[#e0f2fe] hover:bg-[#bae6fd] text-[#0369a1] border border-sky-300 rounded text-[11px] font-bold flex items-center gap-1 shadow-xs cursor-pointer active:scale-95"
                      title="Ouvrir la fiche de ce client directement sur Google Maps"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Google Maps</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenGoogleSatellite}
                      className="px-2 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded text-[11px] font-bold flex items-center gap-1 shadow-xs cursor-pointer active:scale-95"
                      title="Ouvrir la vue satellite haute résolution dans Google Maps"
                    >
                      <Compass className="w-3 h-3" />
                      <span>Satellite</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenGoogleStreetView}
                      className="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[11px] font-bold flex items-center gap-1 shadow-xs cursor-pointer active:scale-95"
                      title="Ouvrir Google Street View à 360°"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Street View</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenGoogleNavigation}
                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-bold flex items-center gap-1 shadow-xs cursor-pointer active:scale-95"
                      title="Calculer l'itinéraire du camion de livraison vers ce client"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>Itinéraire Camion</span>
                    </button>
                  </div>
                </div>

                {/* Sub-toolbar 1: Map Provider Selector (Google Maps, Satellite, Hybride, Relief, OSM, Esri) */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 bg-[#f1f5f9] rounded border border-slate-300 text-xs">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-slate-800 flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5 text-sky-700" />
                      <span>Type de Carte :</span>
                    </span>

                    {MAP_PROVIDERS_CONFIG.map((prov) => {
                      const isActive = mapProvider === prov.id
                      return (
                        <button
                          key={prov.id}
                          type="button"
                          onClick={() => setMapProvider(prov.id)}
                          title={prov.desc}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs ${
                            isActive
                              ? 'bg-[#0284c7] text-white border border-[#0369a1] shadow-xs scale-102'
                              : 'bg-white hover:bg-sky-50 text-slate-700 border border-slate-300'
                          }`}
                        >
                          <span>{prov.icon}</span>
                          <span>{prov.label}</span>
                          <span
                            className={`text-[9px] px-1 py-0.2 rounded font-normal ${
                              isActive ? 'bg-sky-900/40 text-sky-100' : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {prov.badge}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  <div className="flex items-center gap-1 text-[11px]">
                    <span className="text-slate-600 font-semibold">Échelle :</span>
                    {[
                      { id: 'magasin', label: 'Magasin (x18)' },
                      { id: 'proche', label: 'Proche (x16)' },
                      { id: 'quartier', label: 'Quartier (x14)' },
                      { id: 'ville', label: 'Secteur (x12)' },
                    ].map((z) => (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => setMapZoomLevel(z.id as any)}
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold transition cursor-pointer border ${
                          mapZoomLevel === z.id
                            ? 'bg-[#0284c7] text-white border-[#0284c7] shadow-2xs font-bold'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {z.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sub-toolbar 2: Quick City Presets (Nador & Oriental Region) */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 px-2 py-1 bg-white rounded border border-slate-200 text-[11px]">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-slate-600 font-semibold flex items-center gap-1">
                      <Globe className="w-3 h-3 text-slate-500" />
                      <span>Repères Rapides (Région Nador & Oriental) :</span>
                    </span>
                    {CITY_GPS_PRESETS.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => handleApplyCityPreset(p)}
                        className="px-1.5 py-0.5 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 border border-slate-300 rounded text-[10px] text-slate-700 font-medium cursor-pointer transition"
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>

                  <div className="text-[10px] text-slate-500">
                    <span className="mr-2">
                      📍 <b>{nearbyClients.length + (clientHasGps ? 1 : 0)}</b> clients géolocalisés affichés
                    </span>
                    Fournisseur : <b className="text-sky-800">{MAP_PROVIDERS_CONFIG.find((p) => p.id === mapProvider)?.label}</b>
                  </div>
                </div>

                {/* Real Map Container with Multi-Provider Live Interactive Map */}
                <div className="relative w-full h-[450px] bg-[#f2efe9] border border-slate-300 overflow-hidden rounded-xs shadow-inner">
                  <iframe
                    ref={mapIframeRef}
                    key={`${mapProvider}-${mapZoomLevel}`}
                    title="Carte Interactive Client SALGES"
                    srcDoc={leafletMapHtml}
                    className="w-full h-full border-0 select-auto"
                  />

                  {/* Floating Info Box on Top-Left */}
                  <div className="absolute top-2 left-2 bg-white/95 backdrop-blur-xs border border-slate-400 rounded-sm px-2.5 py-1.5 shadow-md max-w-sm pointer-events-none z-10">
                    <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse inline-block" />
                      <span>{selectedClient?.nom}</span>
                      <span className="text-slate-500 font-normal">({selectedClient?.code})</span>
                    </div>
                    <div className="text-[10px] text-slate-600 mt-0.5 leading-tight">
                      {selectedClient?.adresse} — {selectedClient?.secteur}
                    </div>
                    <div className="text-[10px] font-mono text-sky-800 font-bold mt-0.5 flex items-center justify-between gap-3">
                      <span>
                        GPS: {clientHasGps ? `[${currentMapLat.toFixed(5)}, ${currentMapLng.toFixed(5)}]` : 'Non défini'}
                      </span>
                      <span className="text-[9px] font-sans text-emerald-700 font-semibold bg-emerald-50 px-1 rounded border border-emerald-200">
                        {MAP_PROVIDERS_CONFIG.find((p) => p.id === mapProvider)?.label}
                      </span>
                    </div>
                  </div>

                  {/* Floating Bottom Navigation Bar */}
                  <div className="absolute bottom-1 right-2 bg-white/95 border border-slate-300 rounded px-2.5 py-0.5 text-[10px] text-slate-600 flex items-center gap-2.5 shadow-xs z-10">
                    <span className="font-semibold text-slate-700">SALGES Cartographie Live</span>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={handleOpenGoogleMapsExternal}
                      className="text-sky-700 hover:underline font-bold flex items-center gap-0.5 cursor-pointer"
                    >
                      <ExternalLink className="w-2.5 h-2.5" />
                      <span>Google Maps Plein Écran</span>
                    </button>
                  </div>
                </div>
              </fieldset>
            )
          })()}

          {/* TAB 4: APPLICATION MOBILE */}
          {activeTab === 'mobile' && (
            <div className="bg-white border border-[#a0bcd4] rounded-xs p-4">
              <div className="grid grid-cols-12 gap-6 text-xs">
                {/* Left Column: Client Mobile Credentials */}
                <div className="col-span-5 space-y-3 pt-2">
                  <div className="flex items-center gap-3">
                    <span className="w-24 text-right text-slate-700">Client :</span>
                    <input
                      type="text"
                      readOnly
                      value={`${selectedClient?.nom || formNom} /${selectedClient?.ifCode || formIf || 'EVR1200'}`}
                      className="w-56 h-7 px-2 border border-slate-300 bg-[#eaedf1] rounded-xs text-slate-600 font-medium"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="w-24 text-right text-slate-700">identifiant :</span>
                    <input
                      type="text"
                      readOnly
                      value={`[CodeSTE].${selectedClient?.code || '999'}`}
                      className="w-56 h-7 px-2 border border-slate-300 bg-[#eaedf1] rounded-xs text-slate-500 font-mono"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="w-24 text-right text-slate-700">Mot de passe :</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="••••••"
                        className="w-56 h-7 px-2 border border-slate-300 bg-[#f1f5f9] rounded-xs font-mono"
                      />
                      <button
                        onClick={() =>
                          toast.success(
                            'Nouveau mot de passe généré : ' + Math.floor(100000 + Math.random() * 900000)
                          )
                        }
                        className="text-red-600 hover:text-red-700 font-bold text-base px-1 cursor-pointer"
                        title="Générer un mot de passe aléatoire"
                      >
                        🔀
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="w-24 text-right text-slate-700">Agence :</span>
                    <select
                      value={selectedAgence}
                      onChange={(e) => setSelectedAgence(e.target.value)}
                      className="w-56 h-7 px-2 border border-slate-300 bg-white rounded-xs text-slate-700 font-semibold cursor-pointer"
                    >
                      {availableAgencies.map((ag) => (
                        <option key={ag} value={ag}>
                          {ag}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pl-28 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" defaultChecked className="accent-sky-600" />
                      <span className="text-slate-700">autorisez accès mobile</span>
                    </label>
                  </div>

                  <div className="pl-12 pt-2">
                    <button
                      onClick={() => toast.success(`Accès mobile mis à jour pour ${selectedClient?.nom}`)}
                      className="w-64 h-9 bg-[#f1f5f9] hover:bg-slate-200 border border-slate-300 rounded-xs flex items-center justify-center gap-3 text-slate-600 font-semibold shadow-xs cursor-pointer active:scale-95"
                    >
                      <Edit2 className="w-4 h-4 text-sky-600" />
                      <span>Modifier</span>
                    </button>
                  </div>
                </div>

                {/* Right Column: Push Notifications */}
                <div className="col-span-7 space-y-2">
                  <span className="text-slate-700 font-medium block">Notifications :</span>
                  <textarea
                    rows={7}
                    placeholder="Saisissez le message de notification à envoyer sur l'application mobile du client..."
                    className="w-96 h-40 p-2 border border-slate-300 bg-[#e9eff5] rounded-xs resize-none focus:bg-white focus:outline-none"
                  />
                  <div className="pl-16 pt-1">
                    <button
                      onClick={() =>
                        toast.success('Notification envoyée avec succès à l\'application mobile client !')
                      }
                      className="w-64 h-9 bg-[#f1f5f9] hover:bg-slate-200 border border-slate-300 rounded-xs flex items-center justify-center gap-2 text-slate-600 font-semibold shadow-xs cursor-pointer active:scale-95"
                    >
                      <span className="w-4 h-4 rounded-full bg-slate-400 text-white flex items-center justify-center text-[10px] font-bold">
                        !
                      </span>
                      <span>Envoyer les notifications</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: ANALYSES [r00] & SUIVI MDF */}
          {activeTab === 'analyses' && (
            <div>
              {evaluatedProfile ? (
                <FClientsAnalysesSubform
                  profile={evaluatedProfile}
                  onRequestMdfAction={handleRequestMdfAction}
                />
              ) : (
                <div className="p-8 text-center text-slate-500 font-bold bg-white border border-slate-300">
                  {isAr
                    ? 'يرجى اختيار زبون من الجدول لعرض تقييم مسحوباته الشهرية وحظيرة الثلاجات'
                    : 'Veuillez sélectionner un client dans le tableau pour afficher son évaluation mensuelle et son parc frigos.'}
                </div>
              )}
            </div>
          )}
          </>
          )}

          {/* LOWER SECTION: RECHERCHE BOX + DATAGRID (Mode Liste uniquement) */}
          {showListView && (
          <div className="space-y-2 pt-1">
            {/* Groupbox: Recherche */}
            <fieldset className="border border-[#a0bcd4] bg-[#f8fafc] p-2 rounded-xs">
              <legend className="px-1 text-xs font-semibold text-slate-800">Recherche</legend>

              <div className="grid grid-cols-12 gap-2 text-xs">
                {/* Search Row 1 */}
                <div className="col-span-12 flex items-center gap-4 flex-wrap">
                  <div className="flex items-center gap-1">
                    <span className="text-slate-700">Nom/Adresse/CIN/Secteur :</span>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filtrer..."
                      className="w-48 h-6 px-2 border border-[#8faec7] bg-white rounded-xs font-bold text-sky-950"
                    />
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-slate-700">Secteur :</span>
                    <select
                      value={searchSecteur}
                      onChange={(e) => setSearchSecteur(e.target.value)}
                      className="w-40 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
                    >
                      <option value="">(Tous les secteurs)</option>
                      {effectiveSecteursList.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-slate-700">Vendeurs :</span>
                    <select
                      value={searchVendeur}
                      onChange={(e) => setSearchVendeur(e.target.value)}
                      className="w-40 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
                    >
                      <option value="">(Tous les vendeurs)</option>
                      {commerciauxList.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* MDF Smart Filter */}
                  <div className="flex items-center gap-1 bg-amber-50 px-2 py-0.5 border border-amber-300 rounded-xs">
                    <span className="font-bold text-amber-900 text-[11px]">🧊 Frigo / MDF :</span>
                    <select
                      value={mdfFilter}
                      onChange={(e) => setMdfFilter(e.target.value as any)}
                      className="h-6 px-1 border border-amber-400 bg-white rounded-xs font-semibold text-amber-950 text-xs cursor-pointer"
                    >
                      <option value="all">(Tous les clients)</option>
                      <option value="mdf_eligible">
                        {isAr ? '⭐ مؤهل لثلاجة جديدة (mdf_Avoir_Autres)' : '⭐ Éligible nouveau frigo (mdf_Avoir_Autres)'}
                      </option>
                      <option value="mdf_contrat_non_rendu">
                        {isAr ? '⚠️ عقد غير مستلم (Contrat Non Rendu)' : '⚠️ Contrat Non Rendu'}
                      </option>
                      <option value="inactive_7j">
                        {isAr ? '⏳ منقطع > 7 أيام (Période > 7j)' : '⏳ Inactif > 7 jours (Période > 7j)'}
                      </option>
                    </select>
                  </div>

                  {/* Salmon Pink Search Action Bar with Big Magnifier */}
                  <div
                    onClick={() =>
                      toast.info(`Recherche actualisée : ${filteredClients.length} clients trouvés.`)
                    }
                    className="flex-1 min-w-[60px] h-8 bg-[#f87171] hover:bg-[#ef4444] rounded-xs flex items-center justify-center cursor-pointer shadow-xs transition active:scale-95"
                    title="Lancer la recherche"
                  >
                    <Search className="w-5 h-5 text-slate-900" />
                  </div>
                </div>
              </div>
            </fieldset>

            {/* Separated Utility Action Bar (outside Recherche fieldset) */}
            <div className="bg-[#f8fafc] border border-[#a0bcd4] px-2.5 py-1 flex items-center justify-between gap-2 flex-wrap rounded-xs text-xs">
              <span className="text-[11px] font-semibold text-slate-600">
                Outils &amp; Actions Liste Clients
              </span>
              <div className="flex items-center gap-2.5">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isADetail}
                    onChange={(e) => setIsADetail(e.target.checked)}
                    className="accent-sky-600"
                  />
                  <span className="text-slate-700 text-[11px]">A.Detail</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('maps')
                    setShowListView(false)
                  }}
                  className="px-2 py-0.5 bg-white hover:bg-slate-50 border border-slate-300 rounded text-[11px] font-semibold text-slate-700 shadow-xs active:scale-95 cursor-pointer"
                >
                  Carte(GPS)
                </button>

                <button
                  type="button"
                  onClick={handleExportClientsExcel}
                  className="hover:opacity-80 px-2 py-0.5 bg-white hover:bg-emerald-50 border border-emerald-300 rounded flex items-center gap-1 text-[11px] font-semibold text-emerald-700 cursor-pointer active:scale-95"
                  title="Exporter la liste des clients vers Excel"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  <span>Excel</span>
                </button>
              </div>
            </div>

            {/* Segmented Shop Status Separation Bar (Actifs vs Fermés) */}
            <div className="bg-white border border-[#8faec7] px-2 py-1.5 flex items-center justify-between gap-2 flex-wrap rounded-xs text-xs shadow-2xs">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-slate-700 mr-1">
                  {isAr ? 'فرز المحلات :' : 'Tri Magasins :'}
                </span>
                <button
                  type="button"
                  onClick={() => setShopStatusFilter('ACTIF')}
                  className={`px-2.5 py-1 rounded-xs font-bold border transition cursor-pointer flex items-center gap-1 ${
                    shopStatusFilter === 'ACTIF'
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                      : 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  <span>✅ {isAr ? 'الزبناء النشطون' : 'Clients Actifs'}</span>
                  <span className="font-mono text-[11px] opacity-90">({shopStatusCounts.actif})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShopStatusFilter('FERME')}
                  className={`px-2.5 py-1 rounded-xs font-bold border transition cursor-pointer flex items-center gap-1 ${
                    shopStatusFilter === 'FERME'
                      ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                      : 'bg-rose-50 text-rose-900 border-rose-300 hover:bg-rose-100'
                  }`}
                >
                  <Lock className="w-3 h-3" />
                  <span>{isAr ? 'محلات مغلقة' : 'Magasins Fermés'}</span>
                  <span className="font-mono text-[11px] opacity-90">({shopStatusCounts.ferme})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShopStatusFilter('ALL')}
                  className={`px-2.5 py-1 rounded-xs font-bold border transition cursor-pointer flex items-center gap-1 ${
                    shopStatusFilter === 'ALL'
                      ? 'bg-sky-700 text-white border-sky-800 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <span>🌐 {isAr ? 'الكل' : 'Tous'}</span>
                  <span className="font-mono text-[11px] opacity-90">({shopStatusCounts.total})</span>
                </button>
              </div>
              {shopStatusFilter === 'ACTIF' && shopStatusCounts.ferme > 0 && (
                <span className="text-[11px] font-semibold text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-xs">
                  🔒 {shopStatusCounts.ferme}{' '}
                  {isAr ? 'محل مغلق مفروز ومستبعد من الزبناء النشطين' : 'client(s) fermé(s) séparé(s) des actifs'}
                </span>
              )}
            </div>

            {matchingClosedInSearchCount > 0 && (
              <div className="bg-rose-50 border border-rose-300 text-rose-900 px-3 py-1 rounded-xs flex items-center justify-between gap-2 text-xs font-medium">
                <span>
                  🔒 <strong>{matchingClosedInSearchCount}</strong>{' '}
                  {isAr
                    ? 'محل مغلق يطابق بحثك في قائمة المحلات المغلقة'
                    : 'client(s) fermé(s) correspondent à votre recherche'}
                </span>
                <button
                  type="button"
                  onClick={() => setShopStatusFilter('FERME')}
                  className="px-2.5 py-0.5 bg-rose-700 hover:bg-rose-800 text-white rounded-xs font-bold cursor-pointer"
                >
                  {isAr ? 'عرض المحلات المغلقة' : 'Voir Magasins Fermés'}
                </button>
              </div>
            )}

            {/* Agence Selector Bar */}
            <div className="bg-[#fecdd3] border border-red-200 px-2 py-1 flex items-center justify-between rounded-xs text-xs">
              <span className="text-[11px] text-slate-700">
                {filteredClients.length} clients affichés sur {clients.length} au total
              </span>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-800">Agence :</span>
                <select
                  value={selectedAgence}
                  onChange={(e) => setSelectedAgence(e.target.value)}
                  className="bg-white border border-[#8faec7] px-2 py-0.5 rounded-xs text-xs font-bold text-sky-950 cursor-pointer"
                >
                  <option value="">(Toutes les agences)</option>
                  {availableAgencies.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Notification when results exist in other agencies */}
            {matchingOtherAgenciesCount > 0 && (
              <div className="bg-amber-100 border border-amber-300 text-amber-900 px-3 py-1.5 rounded-xs flex items-center justify-between gap-2 text-xs font-medium">
                <span>
                  💡 <strong>{matchingOtherAgenciesCount} client(s)</strong> correspondant à votre recherche se trouvent dans d'autres agences.
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedAgence('')}
                  className="px-2.5 py-0.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded text-[11px] cursor-pointer shadow-xs transition active:scale-95 shrink-0"
                >
                  Afficher (Toutes les agences)
                </button>
              </div>
            )}

            {/* Active Filters & Sorts Bar */}
            {clientActiveFiltersCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200 rounded-xs mb-1 text-xs">
                <span className="font-bold text-amber-900 flex items-center gap-1">
                  <Filter className="w-3 h-3 fill-amber-600 text-amber-600" />
                  Filtres actifs ({clientActiveFiltersCount}) :
                </span>

                {clientSortState && (
                  <span className="inline-flex items-center gap-1 bg-white border border-amber-300 rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    Tri: {CLIENT_TABLE_COLUMNS.find((c) => c.id === clientSortState.columnId)?.label || clientSortState.columnId} ({clientSortState.direction === 'asc' ? 'A-Z' : 'Z-A'})
                    <button
                      type="button"
                      onClick={() => setClientSortState(null)}
                      className="hover:text-red-600 font-bold ml-0.5"
                    >
                      ✕
                    </button>
                  </span>
                )}

                {Object.entries(clientColumnFilters).map(([k, v]) => {
                  if (!v) return null
                  const colDef = CLIENT_TABLE_COLUMNS.find((c) => c.id === k)
                  return (
                    <span
                      key={k}
                      className="inline-flex items-center gap-1 bg-white border border-amber-300 rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-700"
                    >
                      {colDef?.label || k} : {v.length} valeur(s)
                      <button
                        type="button"
                        onClick={() => handleClientApplyFilter(k, null)}
                        className="hover:text-red-600 font-bold ml-0.5"
                      >
                        ✕
                      </button>
                    </span>
                  )
                })}

                <button
                  type="button"
                  onClick={handleClientResetAllFilters}
                  className="flex items-center gap-1 text-[11px] font-bold text-red-600 hover:text-red-800 hover:underline ml-auto cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Effacer tous les filtres
                </button>
              </div>
            )}

            {/* DataGrid */}
            <div className="border border-[#8faec7] bg-white rounded-xs overflow-auto max-h-[300px]">
              <table className="w-full text-left border-collapse text-xs font-mono" suppressHydrationWarning>
                <thead className="bg-[#e2ecf5] border-b border-[#8faec7] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="w-6 border-r border-[#cbd5e1] p-1 text-center bg-[#e2ecf5]" suppressHydrationWarning></th>
                    {CLIENT_TABLE_COLUMNS.map((col) => (
                      <ExcelColumnHeader
                        key={col.id}
                        column={col}
                        width={clientColWidths[col.id] || DEFAULT_CLIENT_COL_WIDTHS[col.id] || col.minWidth || 100}
                        onResize={handleClientResizeColumn}
                        sortState={clientSortState}
                        onSort={handleClientSort}
                        distinctValues={clientDistinctValuesMap[col.id]?.values || []}
                        valueCounts={clientDistinctValuesMap[col.id]?.counts || {}}
                        selectedFilterValues={clientColumnFilters[col.id]}
                        onApplyFilter={col.filterable !== false ? handleClientApplyFilter : undefined}
                        align={col.align}
                      />
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredClients.length === 0 ? (
                    <tr>
                      <td colSpan={CLIENT_TABLE_COLUMNS.length + 1} className="py-8 text-center text-slate-500 font-sans">
                        {shopStatusFilter === 'FERME'
                          ? isAr
                            ? 'لا توجد محلات مصنفة كمغلقة حالياً.'
                            : 'Aucun magasin fermé enregistré dans cette sélection.'
                          : isAr
                            ? 'لا توجد نتائج مطابقة للبحث.'
                            : 'Aucun client ne correspond aux filtres sélectionnés.'}
                      </td>
                    </tr>
                  ) : (
                    filteredClients.slice(0, visibleClientsLimit).map((c) => {
                    const isSelected = c.id === selectedId
                    const getWidth = (id: string) => `${clientColWidths[id] || DEFAULT_CLIENT_COL_WIDTHS[id] || 100}px`
                    return (
                      <tr
                        key={c.id}
                        onClick={() => {
                          handleSelectClient(c)
                          setShowListView(false)
                        }}
                        className={`cursor-pointer transition ${
                          isSelected
                            ? isClientClosed(c)
                              ? 'bg-rose-100 font-bold text-rose-950'
                              : 'bg-[#dbeafe] font-bold text-sky-950'
                            : isClientClosed(c)
                              ? 'bg-rose-50/45 hover:bg-rose-50 text-slate-500'
                              : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <td className="border-r border-[#cbd5e1] p-1 text-center text-[10px] text-sky-700">
                          {isSelected ? '▶' : ''}
                        </td>
                        <td style={{ width: getWidth('dateCreation') }} className="border-r border-[#cbd5e1] px-2 py-1 font-sans text-slate-500 truncate">
                          {c.dateCreation}
                        </td>
                        <td style={{ width: getWidth('selected') }} className="border-r border-[#cbd5e1] px-1 py-1 text-center">
                          <input
                            type="checkbox"
                            checked={c.selected}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                              const checked = e.target.checked
                              const updated = clients.map((item) =>
                                item.id === c.id ? { ...item, selected: checked } : item
                              )
                              saveClientsToStorage(updated)
                            }}
                            className="accent-sky-600"
                          />
                        </td>
                        <td style={{ width: getWidth('code') }} className="border-r border-[#cbd5e1] px-2 py-1 font-bold text-sky-900 truncate">{c.code}</td>
                        <td style={{ width: getWidth('qrCode') }} className="border-r border-[#cbd5e1] px-2 py-1 text-slate-600 truncate">{c.qrCode || '-'}</td>
                        <td style={{ width: getWidth('nom') }} className={`border-r border-[#cbd5e1] px-2 py-1 font-sans font-bold truncate ${isClientClosed(c) ? 'line-through text-rose-800' : 'text-slate-900'}`}>
                          {c.nom}
                          {c.fridge_number && (
                            <span className="ml-1 px-1 rounded-xs bg-cyan-100 text-cyan-800 text-[10px] font-mono font-normal">🧊 {c.fridge_number}</span>
                          )}
                        </td>
                        <td style={{ width: getWidth('statutMagasin') }} className="border-r border-[#cbd5e1] px-1.5 py-1 text-center font-sans">
                          {isClientClosed(c) ? (
                            <span
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300"
                              title={c.motifFermeture || (isAr ? 'محل مغلق نهائياً' : 'Magasin fermé')}
                            >
                              <Lock className="w-2.5 h-2.5" />
                              {isAr ? 'مغلق' : 'Fermé'}
                            </span>
                          ) : (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                              {isAr ? '🟢 نشط' : '🟢 Actif'}
                            </span>
                          )}
                        </td>
                        <td style={{ width: getWidth('statut') }} className="border-r border-[#cbd5e1] px-1.5 py-1 text-center font-sans">
                          {(() => {
                            if (isClientClosed(c)) {
                              return (
                                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                  🔒 {isAr ? 'مغلق' : 'Fermé'}
                                </span>
                              )
                            }
                            const visitEval = getCachedClientVisitEval(c)
                            if (visitEval.isVisitedToday) {
                              return (
                                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                  ✅ Visité
                                </span>
                              )
                            }
                            if (visitEval.isOverdue) {
                              return (
                                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800 border border-red-300 animate-pulse">
                                  🚨 Retard ({visitEval.daysSinceLastVisit}j)
                                </span>
                              )
                            }
                            if (visitEval.isScheduledToday) {
                              return (
                                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                  📅 Aujourd’hui
                                </span>
                              )
                            }
                            return (
                              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] text-slate-500 bg-slate-100">
                                {visitEval.scheduledDaysLabelsFr.join(', ')}
                              </span>
                            )
                          })()}
                        </td>
                        <td style={{ width: getWidth('dernierVisite') }} className="border-r border-[#cbd5e1] px-1.5 py-1 text-center font-mono text-[11px] font-semibold text-slate-800">
                          {computeClientVisitStats(c).dernierVisite}
                        </td>
                        <td style={{ width: getWidth('frequence') }} className="border-r border-[#cbd5e1] px-1.5 py-1 text-center font-sans">
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                            {computeClientVisitStats(c).frequence}j/sem
                          </span>
                        </td>
                        <td style={{ width: getWidth('prixType') }} className="border-r border-[#cbd5e1] px-1.5 py-1 text-center">{c.prixType}</td>
                        <td style={{ width: getWidth('tel') }} className="border-r border-[#cbd5e1] px-2 py-1 text-slate-600 truncate">{c.tel}</td>
                        <td style={{ width: getWidth('adresse') }} className="border-r border-[#cbd5e1] px-2 py-1 font-sans text-slate-700 truncate">{c.adresse}</td>
                        <td style={{ width: getWidth('_if') }} className="border-r border-[#cbd5e1] px-2 py-1 text-slate-500 truncate">{c.ifCode}</td>
                        <td style={{ width: getWidth('secteur') }} className="border-r border-[#cbd5e1] px-2 py-1 font-sans text-slate-700 truncate">{c.secteur}</td>
                        <td style={{ width: getWidth('commerciale') }} className="border-r border-[#cbd5e1] px-2 py-1 font-sans text-slate-600 truncate">
                          {c.commerciale}
                        </td>
                        <td style={{ width: getWidth('agence') }} className="border-r border-[#cbd5e1] px-2 py-1 font-sans font-semibold text-sky-900 truncate">
                          {c.agence || c.vendeur || '-'}
                        </td>
                        <td style={{ width: getWidth('cin') }} className="px-2 py-1 text-slate-500 truncate">{c.cin}</td>
                      </tr>
                    )
                  }))}
                </tbody>
              </table>
              {filteredClients.length > visibleClientsLimit && (
                <div className="bg-[#e2ecf5] border-t border-[#8faec7] px-3 py-1.5 flex items-center justify-between text-xs font-sans">
                  <span className="text-slate-700 font-semibold">
                    Affichage rapide : <b>{visibleClientsLimit}</b> sur <b>{filteredClients.length}</b> clients
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setVisibleClientsLimit((prev) => prev + 250)}
                      className="px-2.5 py-0.5 bg-white hover:bg-sky-50 border border-[#8faec7] rounded-xs font-bold text-sky-900 shadow-2xs cursor-pointer"
                    >
                      Afficher +250 clients
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibleClientsLimit(filteredClients.length)}
                      className="px-2.5 py-0.5 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-xs font-bold shadow-2xs cursor-pointer"
                    >
                      Tout afficher ({filteredClients.length})
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: LISTE LIVRAISON (Active, connected to tournées & orders)           */}
      {/* ========================================================================= */}
      <Dialog open={livraisonsModalOpen} onOpenChange={setLivraisonsModalOpen}>
        <DialogContent className="max-w-3xl bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-amber-600" />
                <span>Tournée & Liste des Livraisons - {selectedClient?.nom} (#{selectedClient?.code})</span>
              </div>
              <span className="text-xs font-mono font-normal text-slate-500">{selectedClient?.secteur}</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 bg-white p-3 border border-slate-300 rounded text-xs">
            {/* Delivery Days Matrix */}
            <div className="bg-amber-50/60 p-2.5 border border-amber-200 rounded">
              <div className="font-semibold text-slate-800 mb-1.5 flex items-center justify-between">
                <span>Jours de passage de la tournée de livraison :</span>
                <span className="text-[11px] text-amber-800 font-normal">Vendeur: {selectedClient?.commerciale || 'Vendeur assigné'}</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { key: 'lundi', label: 'Lundi' },
                  { key: 'mardi', label: 'Mardi' },
                  { key: 'mercredi', label: 'Mercredi' },
                  { key: 'jeudi', label: 'Jeudi' },
                  { key: 'vendredi', label: 'Vendredi' },
                  { key: 'samedi', label: 'Samedi' },
                  { key: 'dimanche', label: 'Dimanche' },
                ].map((d) => {
                  const isActive = (selectedClient?.tourneeJours as any)?.[d.key] ?? false
                  return (
                    <button
                      key={d.key}
                      onClick={() => {
                        if (selectedClient && selectedId !== 'NEW') {
                          const currentT = selectedClient.tourneeJours || {
                            lundi: false,
                            mardi: false,
                            mercredi: false,
                            jeudi: false,
                            vendredi: false,
                            samedi: false,
                            dimanche: false,
                          }
                          const updated = clients.map((c) =>
                            c.id === selectedId
                              ? { ...c, tourneeJours: { ...currentT, [d.key]: !isActive } }
                              : c
                          )
                          saveClientsToStorage(updated)
                          toast.success(`Jour ${d.label} ${!isActive ? 'activé' : 'désactivé'} pour ce client !`)
                        }
                      }}
                      className={`px-3 py-1 rounded-xs font-bold transition text-xs border cursor-pointer ${
                        isActive
                          ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                          : 'bg-slate-100 text-slate-400 border-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {isActive ? '✓ ' : ''}{d.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Deliveries Table */}
            <div className="border rounded overflow-hidden">
              <div className="bg-slate-100 px-3 py-1.5 font-bold text-slate-700 border-b flex justify-between items-center">
                <span>Historique & Livraisons en cours :</span>
                <span className="text-[11px] font-normal text-slate-500 font-mono">{clientDeliveries.length} livraisons répertoriées</span>
              </div>
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="bg-[#e9eff5] border-b text-slate-700 font-sans">
                  <tr>
                    <th className="p-2">N° Bon</th>
                    <th className="p-2">Date</th>
                    <th className="p-2">Vendeur / Véhicule</th>
                    <th className="p-2">التغليف / Colisage</th>
                    <th className="p-2 text-right">Montant TTC</th>
                    <th className="p-2 text-center">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {clientDeliveries.map((liv) => (
                    <tr key={liv.id} className="hover:bg-slate-50">
                      <td className="p-2 font-bold text-sky-800">{liv.bonNum}</td>
                      <td className="p-2 font-sans">{formatDate(liv.date)}</td>
                      <td className="p-2 font-sans text-slate-700">{liv.chauffeur}</td>
                      <td className="p-2 font-sans text-slate-600">{liv.packaging}</td>
                      <td className="p-2 text-right font-bold text-slate-900">{liv.montantTtc.toFixed(2)} DH</td>
                      <td className="p-2 text-center font-sans">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            liv.statut.includes('Livré')
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800 animate-pulse'
                          }`}
                        >
                          {liv.statut}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={() => {
                  toast.success(`Feuille de livraison client #${selectedClient?.code} imprimée !`)
                  setLivraisonsModalOpen(false)
                }}
                className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded flex items-center gap-1.5 shadow-xs"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimer Feuille de Livraison</span>
              </button>
              <button
                onClick={() => setLivraisonsModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Fermer
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 4.5: COLLER LA LOCALISATION GPS (WhatsApp / Google Maps / Coordonnées) */}
      {/* ========================================================================= */}
      <Dialog open={collerGpsModalOpen} onOpenChange={setCollerGpsModalOpen}>
        <DialogContent className="max-w-xl bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardPaste className="w-5 h-5 text-sky-600" />
                <span>Définir la position GPS depuis un lien ou le presse-papier</span>
              </div>
              <span className="text-[10px] font-normal text-slate-500 font-mono bg-white px-2 py-0.5 rounded border">
                {selectedClient?.nom || formNom} (#{selectedClient?.code || '999'})
              </span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 bg-white p-4 border border-slate-300 rounded text-xs">
            <div className="text-slate-600 leading-relaxed">
              Collez ci-dessous le <b>lien Google Maps</b> (court ou long), le message <b>WhatsApp</b> reçu du client, ou des <b>coordonnées GPS brutes</b> :
              <div className="text-[11px] text-slate-500 mt-1 font-sans">
                💡 <span className="font-semibold text-slate-700">Formats reconnus automatiquement :</span>
                <span className="text-sky-800 ml-1">
                  maps.app.goo.gl, google.com/maps?q=..., WhatsApp loc:..., 35.1687, -2.9335, ou DMS (35°10&apos;07&quot;N 2°56&apos;00&quot;W).
                </span>
              </div>
            </div>

            <div className="relative">
              <textarea
                rows={3}
                value={pastedGpsText ?? ''}
                onChange={(e) => {
                  const val = e.target.value
                  setPastedGpsText(val)
                  if (val.trim()) {
                    handleAnalyzeGpsText(val)
                  } else {
                    setParsedGpsResult(null)
                    setParseGpsError(null)
                  }
                }}
                placeholder="Collez ici le lien ou le message du client (Ctrl+V)...
ex: https://maps.app.goo.gl/... ou https://maps.google.com/?q=35.1687,-2.9335"
                className="w-full p-2.5 border border-slate-300 bg-slate-50 rounded font-mono text-[11px] focus:bg-white focus:outline-sky-600 leading-relaxed resize-none"
                autoFocus
              />

              <button
                type="button"
                onClick={async () => {
                  try {
                    if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
                      const text = await navigator.clipboard.readText()
                      if (text && text.trim()) {
                        setPastedGpsText(text.trim())
                        handleAnalyzeGpsText(text.trim())
                        toast.success('Texte collé depuis le presse-papier !')
                      } else {
                        toast.info('Le presse-papier est vide.')
                      }
                    }
                  } catch {
                    toast.error('Accès au presse-papier non autorisé par le navigateur. Collez avec Ctrl+V.')
                  }
                }}
                className="absolute top-2 right-2 px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded text-[10px] font-bold text-slate-700 shadow-2xs flex items-center gap-1 cursor-pointer transition active:scale-95"
                title="Lire le presse-papier automatiquement"
              >
                <ClipboardPaste className="w-3.5 h-3.5 text-sky-600" />
                <span>Coller du Presse-papier</span>
              </button>
            </div>

            {/* Parsing in progress */}
            {isParsingGps && (
              <div className="p-2.5 bg-sky-50 border border-sky-200 rounded text-sky-800 text-[11px] flex items-center gap-2">
                <span className="w-3.5 h-3.5 border-2 border-sky-600 border-t-transparent rounded-full animate-spin" />
                <span>Analyse et résolution du lien Google Maps en cours...</span>
              </div>
            )}

            {/* Error Message */}
            {parseGpsError && !isParsingGps && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded text-rose-800 text-[11px] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{parseGpsError}</span>
              </div>
            )}

            {/* Success Parsed Result Card */}
            {parsedGpsResult && !isParsingGps && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-sm space-y-2">
                <div className="flex items-center justify-between text-emerald-900 font-bold text-xs">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Position GPS Détectée avec Succès !</span>
                  </div>
                  <span className="text-[10px] bg-emerald-200/80 text-emerald-950 px-2 py-0.5 rounded font-mono font-bold">
                    {parsedGpsResult.source}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-white p-2.5 rounded border border-emerald-200 shadow-2xs">
                  <div>
                    <span className="text-slate-500 font-sans text-[10px]">Latitude : </span>
                    <b className="text-sky-950 font-bold text-xs">{parsedGpsResult.lat.toFixed(6)}</b>
                  </div>
                  <div>
                    <span className="text-slate-500 font-sans text-[10px]">Longitude : </span>
                    <b className="text-sky-950 font-bold text-xs">{parsedGpsResult.lng.toFixed(6)}</b>
                  </div>
                </div>

                <div className="text-[10px] text-slate-600 flex items-center justify-between pt-1">
                  <span>
                    Affecter à : <b>{selectedClient?.nom || formNom}</b> (#{selectedClient?.code || '999'})
                  </span>
                  <a
                    href={`https://www.google.com/maps?q=${parsedGpsResult.lat},${parsedGpsResult.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-700 hover:underline font-bold flex items-center gap-0.5"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Vérifier sur Google Maps</span>
                  </a>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => setCollerGpsModalOpen(false)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-xs cursor-pointer"
              >
                Annuler
              </button>

              <button
                type="button"
                disabled={!parsedGpsResult || isParsingGps}
                onClick={() => {
                  if (parsedGpsResult) {
                    const newLat = parsedGpsResult.lat.toFixed(6)
                    const newLng = parsedGpsResult.lng.toFixed(6)
                    setFormLatitude(newLat)
                    setFormLongitude(newLng)

                    if (selectedClient && selectedId !== 'NEW') {
                      const updated = clients.map((c) =>
                        c.id === selectedId
                          ? { ...c, latitude: parsedGpsResult.lat, longitude: parsedGpsResult.lng }
                          : c
                      )
                      saveClientsToStorage(updated)
                    }

                    setActiveTab('maps')
                    setCollerGpsModalOpen(false)
                    toast.success(`Position GPS [${newLat}, ${newLng}] enregistrée et affichée sur la carte !`)
                  }
                }}
                className={`px-4 py-1.5 rounded text-xs font-bold text-white shadow-xs transition flex items-center gap-1.5 ${
                  parsedGpsResult && !isParsingGps
                    ? 'bg-emerald-600 hover:bg-emerald-700 active:scale-95 cursor-pointer'
                    : 'bg-slate-400 cursor-not-allowed opacity-60'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>Appliquer au client & Voir sur la carte</span>
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 2: SITUATION CLIENT (Enhanced statement & live balance)              */}
      {/* ========================================================================= */}
      <Dialog open={situationDialogOpen} onOpenChange={setSituationDialogOpen}>
        <DialogContent className="max-w-3xl bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-600" />
                <span>Situation & Relevé de Compte - {selectedClient?.nom} (#{selectedClient?.code})</span>
              </div>
              <span className="text-xs font-mono font-normal text-slate-500">ICE: {selectedClient?.ice || 'N/A'}</span>
<span className="text-xs font-mono font-normal text-slate-500">N° Frigo: {selectedClient?.fridge_number || 'N/A'}</span>
            </DialogTitle>
          </DialogHeader>

          <div className="p-4 bg-white border border-slate-300 rounded space-y-4 text-xs">
            {/* KPI Cards */}
            <div className="grid grid-cols-4 gap-3">
              <div className="bg-slate-50 p-2.5 border rounded">
                <span className="text-slate-500 block text-[11px]">Plafond Crédit:</span>
                <span className="text-sm font-bold text-slate-800 font-mono">
                  {(selectedClient?.plafond || 0).toFixed(2)} DH
                </span>
              </div>
              <div className="bg-rose-50/70 p-2.5 border border-rose-200 rounded">
                <span className="text-rose-600 block text-[11px]">Solde Actuel Débiteur:</span>
                <span className="text-sm font-bold text-rose-700 font-mono">
                  {(selectedClient?.soldeActuel || 0).toFixed(2)} DH
                </span>
              </div>
              <div className="bg-emerald-50/70 p-2.5 border border-emerald-200 rounded">
                <span className="text-emerald-700 block text-[11px]">Points de Fidélité:</span>
                <span className="text-sm font-bold text-emerald-700 font-mono">
                  {selectedClient?.soldePoint || 0} pts
                </span>
              </div>
              <div className="bg-sky-50/70 p-2.5 border border-sky-200 rounded">
                <span className="text-sky-700 block text-[11px]">Délai Accordé:</span>
                <span className="text-sm font-bold text-sky-800 font-mono">
                  {selectedClient?.echeanceJours || 0} Jours
                </span>
              </div>
            </div>

            {/* Over-limit warning */}
            {(selectedClient?.soldeActuel || 0) > (selectedClient?.plafond || 0) && (selectedClient?.plafond || 0) > 0 && (
              <div className="p-2 bg-red-100 border border-red-300 rounded text-red-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  <strong>Alerte Plafond :</strong> Le solde débiteur dépasse le plafond de crédit autorisé de{' '}
                  {((selectedClient?.soldeActuel || 0) - (selectedClient?.plafond || 0)).toFixed(2)} DH !
                </span>
              </div>
            )}

            {/* Chronological Statement Table */}
            <div className="border rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="bg-slate-100 border-b">
                  <tr>
                    <th className="p-2">Date</th>
                    <th className="p-2">Type Pièce</th>
                    <th className="p-2">Réf Pièce</th>
                    <th className="p-2 text-right">Débit (BL)</th>
                    <th className="p-2 text-right">Crédit (Règlement)</th>
                    <th className="p-2 text-right">Solde Cumulé</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="p-2">08/10/2026</td>
                    <td className="p-2 font-sans">BL Vente</td>
                    <td className="p-2 text-sky-800">BL-2026-10492</td>
                    <td className="p-2 text-right font-bold">3,500.00</td>
                    <td className="p-2 text-right">0.00</td>
                    <td className="p-2 text-right font-bold text-rose-700">3,500.00</td>
                  </tr>
                  <tr>
                    <td className="p-2">15/10/2026</td>
                    <td className="p-2 font-sans">Encaissement Chèque</td>
                    <td className="p-2 text-sky-800">CHQ-88201</td>
                    <td className="p-2 text-right">0.00</td>
                    <td className="p-2 text-right font-bold text-emerald-700">2,000.00</td>
                    <td className="p-2 text-right font-bold text-rose-700">1,500.00</td>
                  </tr>
                  <tr>
                    <td className="p-2">22/10/2026</td>
                    <td className="p-2 font-sans">BL Vente Produits Frais</td>
                    <td className="p-2 text-sky-800">BL-2026-10811</td>
                    <td className="p-2 text-right font-bold">950.50</td>
                    <td className="p-2 text-right">0.00</td>
                    <td className="p-2 text-right font-bold text-rose-700">2,450.50</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-between items-center pt-2 border-t">
              <button
                onClick={() => {
                  const msg = encodeURIComponent(
                    `Bonjour ${selectedClient?.nom},\nVotre solde actuel chez SALGES est de ${(selectedClient?.soldeActuel || 0).toFixed(2)} DH.\nMerci pour votre fidélité.`
                  )
                  window.open(`https://wa.me/?text=${msg}`, '_blank')
                }}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded flex items-center gap-1.5 shadow-xs"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Envoyer Situation WhatsApp</span>
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    toast.success(`Extrait de compte #${selectedClient?.code} envoyé à l'impression !`)
                    setSituationDialogOpen(false)
                  }}
                  className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded shadow-xs flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimer Extrait de Compte</span>
                </button>
                <button
                  onClick={() => setSituationDialogOpen(false)}
                  className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 3: LISTE BL (Dedicated modal for Delivery Notes)                     */}
      {/* ========================================================================= */}
      <Dialog open={listeBlModalOpen} onOpenChange={setListeBlModalOpen}>
        <DialogContent className="max-w-3xl bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-500" />
                <span>Bons de Livraison (BL) - {selectedClient?.nom} (#{selectedClient?.code})</span>
              </div>
              <span className="text-xs font-mono font-normal text-slate-500">{clientBls.length} BL répertoriés</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 bg-white p-3 border border-slate-300 rounded text-xs">
            {/* KPI Summary */}
            <div className="grid grid-cols-3 gap-3 bg-slate-50 p-2.5 border rounded">
              <div>
                <span className="text-slate-500 text-[11px] block">Total Facturé (TTC) :</span>
                <span className="font-bold text-slate-900 font-mono text-sm">
                  {clientBls.reduce((sum, b) => sum + b.montantTtc, 0).toFixed(2)} DH
                </span>
              </div>
              <div>
                <span className="text-emerald-600 text-[11px] block">Total Réglé :</span>
                <span className="font-bold text-emerald-700 font-mono text-sm">
                  {(clientBls.reduce((sum, b) => sum + b.montantTtc, 0) - (selectedClient?.soldeActuel || 0)).toFixed(2)} DH
                </span>
              </div>
              <div>
                <span className="text-rose-600 text-[11px] block">Reste Dû :</span>
                <span className="font-bold text-rose-700 font-mono text-sm">
                  {(selectedClient?.soldeActuel || 0).toFixed(2)} DH
                </span>
              </div>
            </div>

            {/* BL Table */}
            <div className="border rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="bg-[#e9eff5] border-b text-slate-700 font-sans">
                  <tr>
                    <th className="p-2">N° BL</th>
                    <th className="p-2">Date</th>
                    <th className="p-2 text-right">Montant HT</th>
                    <th className="p-2 text-right">Montant TTC</th>
                    <th className="p-2">Mode Paiement</th>
                    <th className="p-2">Commercial</th>
                    <th className="p-2 text-center">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {clientBls.map((bl) => (
                    <tr key={bl.id} className="hover:bg-slate-50">
                      <td className="p-2 font-bold text-sky-800">{bl.numero}</td>
                      <td className="p-2 font-sans">{formatDate(bl.date)}</td>
                      <td className="p-2 text-right">{bl.montantHt.toFixed(2)}</td>
                      <td className="p-2 text-right font-bold text-slate-900">{bl.montantTtc.toFixed(2)}</td>
                      <td className="p-2 font-sans">{bl.paiement}</td>
                      <td className="p-2 font-sans text-slate-600">{bl.vendeur}</td>
                      <td className="p-2 text-center font-sans">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            bl.statut === 'Payé'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {bl.statut}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={() => {
                  toast.success(`Exportation des BL du client #${selectedClient?.code} effectuée !`)
                }}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded flex items-center gap-1.5 shadow-xs"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Exporter vers Excel</span>
              </button>
              <button
                onClick={() => {
                  toast.success(`Liste des BL imprimée !`)
                  setListeBlModalOpen(false)
                }}
                className="px-3 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded flex items-center gap-1.5 shadow-xs"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimer Liste BL</span>
              </button>
              <button
                onClick={() => setListeBlModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Fermer
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 4: PARTAGER LA LOCALISATION (WhatsApp & Google Maps link generator)  */}
      {/* ========================================================================= */}
      <Dialog open={partagerGpsModalOpen} onOpenChange={setPartagerGpsModalOpen}>
        <DialogContent className="max-w-lg bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Share2 className="w-5 h-5 text-rose-600" />
              <span>Partager la Localisation GPS</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 bg-white p-4 border border-slate-300 rounded text-xs">
            <div className="text-slate-600">
              Message formaté prêt pour envoi aux vendeurs, livreurs ou commerciaux :
            </div>

            <textarea
              readOnly
              rows={7}
              value={generateShareMessage() ?? ''}
              className="w-full p-2.5 border border-slate-300 bg-slate-50 rounded font-mono text-[11px] select-all leading-relaxed"
            />

            <div className="flex flex-col gap-2 pt-2 border-t">
              <button
                onClick={handleOpenWhatsAppShare}
                className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded flex items-center justify-center gap-2 shadow-xs transition active:scale-95"
              >
                <Share2 className="w-4 h-4" />
                <span>Ouvrir dans WhatsApp (Envoyer au Vendeur)</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleCopyShareMessage}
                  className="py-1.5 bg-[#f1f5f9] hover:bg-slate-200 text-slate-800 font-bold border border-slate-300 rounded flex items-center justify-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Copier le texte</span>
                </button>
                <button
                  onClick={handleOpenGoogleMapsExternal}
                  className="py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 font-bold border border-sky-300 rounded flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Ouvrir Google Maps</span>
                </button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 5: AJOUTER UN TYPE DE CLIENT (+)                                     */}
      {/* ========================================================================= */}
      <Dialog open={addTypeModalOpen} onOpenChange={setAddTypeModalOpen}>
        <DialogContent className="max-w-md bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Plus className="w-4 h-4 text-sky-600" />
              <span>Ajouter un Type de Client</span>
            </DialogTitle>
          </DialogHeader>
          <div className="p-3 bg-white border border-slate-300 rounded space-y-3 text-xs">
            <div>
              <span className="text-slate-700 font-medium block mb-1">Nom du Type :</span>
              <input
                type="text"
                value={newTypeName}
                onChange={(e) => setNewTypeName(e.target.value)}
                placeholder="ex: Kiosque, Patisserie, Station-Service"
                className="w-full h-7 px-2 border border-[#8faec7] rounded"
                autoFocus
              />
            </div>
            <div>
              <span className="text-slate-500 block text-[11px] mb-1">Types existants :</span>
              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                {clientTypes.map((t) => (
                  <span key={t} className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[11px] border">
                    {isAr && t === 'Boutique' ? 'Boutique حانوت' : t}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={handleSaveNewType}
                className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded shadow-xs"
              >
                Enregistrer
              </button>
              <button
                onClick={() => setAddTypeModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Annuler
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 6: AJOUTER UN SECTEUR (+)                                            */}
      {/* ========================================================================= */}
      <Dialog open={addSecteurModalOpen} onOpenChange={setAddSecteurModalOpen}>
        <DialogContent className="max-w-md bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Plus className="w-4 h-4 text-sky-600" />
              <span>Ajouter un Secteur / Tournée</span>
            </DialogTitle>
          </DialogHeader>
          <div className="p-3 bg-white border border-slate-300 rounded space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <span className="text-slate-700 font-medium block mb-1">Code :</span>
                <input
                  type="text"
                  value={newSecteurCode}
                  onChange={(e) => setNewSecteurCode(e.target.value)}
                  placeholder="ex: DRI"
                  className="w-full h-7 px-2 border border-[#8faec7] rounded font-mono uppercase"
                />
              </div>
              <div className="col-span-2">
                <span className="text-slate-700 font-medium block mb-1">Nom du Secteur / Tournée :</span>
                <input
                  type="text"
                  value={newSecteurNom}
                  onChange={(e) => setNewSecteurNom(e.target.value)}
                  placeholder="ex: Driouch Centre"
                  className="w-full h-7 px-2 border border-[#8faec7] rounded"
                  autoFocus
                />
              </div>
            </div>
            <div>
              <span className="text-slate-700 font-medium block mb-1">Commercial / Vendeur associé :</span>
              <select
                value={newSecteurCommercial}
                onChange={(e) => setNewSecteurCommercial(e.target.value)}
                className="w-full h-7 px-2 border border-[#8faec7] rounded"
              >
                <option value="">(Sélectionner un commercial)</option>
                {commerciauxList.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={handleSaveNewSecteur}
                className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded shadow-xs"
              >
                Enregistrer
              </button>
              <button
                onClick={() => setAddSecteurModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Annuler
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 7: GESTION DES VILLES & ZONES (Second + next to Secteur)             */}
      {/* ========================================================================= */}
      <Dialog open={addVilleZoneModalOpen} onOpenChange={setAddVilleZoneModalOpen}>
        <DialogContent className="max-w-md bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-sky-600" />
              <span>Gestion des Villes & Zones Géographiques</span>
            </DialogTitle>
          </DialogHeader>
          <div className="p-3 bg-white border border-slate-300 rounded space-y-3 text-xs">
            <div>
              <span className="text-slate-700 font-medium block mb-1">Nouvelle Ville / Zone :</span>
              <input
                type="text"
                value={newVilleZoneNom}
                onChange={(e) => setNewVilleZoneNom(e.target.value)}
                placeholder="ex: Karia Arkmane, Midar, Ben Taieb"
                className="w-full h-7 px-2 border border-[#8faec7] rounded"
                autoFocus
              />
            </div>
            <div>
              <span className="text-slate-500 block text-[11px] mb-1">Villes / Zones enregistrées :</span>
              <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                {villesZonesList.map((v) => (
                  <span key={v} className="px-2 py-0.5 bg-sky-50 text-sky-900 rounded text-[11px] border border-sky-200">
                    {v}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={handleSaveNewVilleZone}
                className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded shadow-xs"
              >
                Ajouter
              </button>
              <button
                onClick={() => setAddVilleZoneModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Fermer
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 8: AJOUTER UN COMMERCIAL (+)                                         */}
      {/* ========================================================================= */}
      <Dialog open={addCommercialModalOpen} onOpenChange={setAddCommercialModalOpen}>
        <DialogContent className="max-w-md bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Plus className="w-4 h-4 text-sky-600" />
              <span>Ajouter un Commercial / Vendeur</span>
            </DialogTitle>
          </DialogHeader>
          <div className="p-3 bg-white border border-slate-300 rounded space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <span className="text-slate-700 font-medium block mb-1">Code / Matr :</span>
                <input
                  type="text"
                  value={newCommercialCode}
                  onChange={(e) => setNewCommercialCode(e.target.value)}
                  placeholder="ex: 112"
                  className="w-full h-7 px-2 border border-[#8faec7] rounded font-mono"
                />
              </div>
              <div className="col-span-2">
                <span className="text-slate-700 font-medium block mb-1">Nom du Vendeur / Catégorie :</span>
                <input
                  type="text"
                  value={newCommercialNom}
                  onChange={(e) => setNewCommercialNom(e.target.value)}
                  placeholder="ex: MOHAMED ALAMI"
                  className="w-full h-7 px-2 border border-[#8faec7] rounded"
                  autoFocus
                />
              </div>
            </div>
            <div>
              <span className="text-slate-700 font-medium block mb-1">Téléphone portable :</span>
              <input
                type="text"
                value={newCommercialTel}
                onChange={(e) => setNewCommercialTel(e.target.value)}
                placeholder="06XXXXXXXX"
                className="w-full h-7 px-2 border border-[#8faec7] rounded font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={handleSaveNewCommercial}
                className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded shadow-xs"
              >
                Enregistrer
              </button>
              <button
                onClick={() => setAddCommercialModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Annuler
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 9: PHOTO VIEWER (Zoom in on client storefront)                       */}
      {/* ========================================================================= */}
      <Dialog open={photoViewerOpen} onOpenChange={setPhotoViewerOpen}>
        <DialogContent className="max-w-2xl bg-slate-900 border border-slate-700 text-white">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-white flex items-center justify-between">
              <span>Photo - {selectedClient?.nom} (#{selectedClient?.code})</span>
              <button
                onClick={() => setPhotoViewerOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center p-2">
            {formPhotoUrl && (
              <img
                src={formPhotoUrl}
                alt="Photo Client Agrandie"
                className="max-h-[70vh] max-w-full object-contain rounded"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Désignation Arabe Clients */}
      <ClientArabicModal
        isOpen={arabicModalOpen}
        onClose={() => setArabicModalOpen(false)}
        clients={clients}
        onSave={(updated) => {
          setClients((prev) =>
            prev.map((c) => {
              const match = updated.find((u) => u.id === c.id)
              return match ? { ...c, nomArabe: match.nomArabe } : c
            })
          )
        }}
      />
    </div>
  )
}
