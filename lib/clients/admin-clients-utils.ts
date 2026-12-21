import {
  evaluateClientVisitStatus,
  inferScheduleFromSectorOrNotes,
  getActiveVisitDays,
} from '@/lib/visit-scheduler'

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

export interface AccessHistoricalVisitStat {
  dernierVisite: string
  lundi: boolean
  mardi: boolean
  mercredi: boolean
  jeudi: boolean
  samedi: boolean
  dimanche: boolean
  frequence: number
}

export type ShopStatusFilter = 'ACTIF' | 'FERME' | 'ALL'
export type MdfFilter = 'all' | 'mdf_eligible' | 'mdf_contrat_non_rendu' | 'inactive_7j'
export type AdminClientsTab = 'clients' | 'avance' | 'maps' | 'mobile' | 'analyses'
export type MapZoomLevel = 'magasin' | 'proche' | 'quartier' | 'ville'
export type MapProviderId =
  | 'google_hybrid'
  | 'google_roadmap'
  | 'google_satellite'
  | 'google_terrain'
  | 'osm'
  | 'esri_satellite'

export interface ClientSortState {
  columnId: string
  direction: 'asc' | 'desc'
}

export interface ClientColumnDefLite {
  id: string
  label: string
  minWidth?: number
  align?: 'left' | 'center' | 'right'
  filterable?: boolean
  sortable?: boolean
}

export const CLIENT_TABLE_COLUMNS: ClientColumnDefLite[] = [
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

export const DEFAULT_CLIENT_COL_WIDTHS: Record<string, number> = {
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

export const INITIAL_CLIENT_TYPES: string[] = [
  'Boutique',
  'Café / Restaurant',
  'Collectivité',
  'Demi-Gros',
  'Équipé Frigo',
  'Gros',
  'Standard',
  'Superette',
].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))

export const INITIAL_VILLES_ZONES: string[] = [
  'Al Aaroui',
  'Bni Ensar',
  'Bouyafar',
  'Nador Centre',
  'Nador Jadid',
  'Selouane',
  'Tiztoutine',
  'Zaio',
].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))

export const CITY_GPS_PRESETS = [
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
] as const

export const MAP_PROVIDERS_CONFIG: Array<{
  id: MapProviderId
  label: string
  badge: string
  icon: string
  desc: string
}> = [
  {
    id: 'google_hybrid',
    label: 'Google Hybride',
    badge: 'Satellite + Rues',
    icon: '🏙️',
    desc: 'Vue satellite Google haute résolution avec noms de rues et boulevards (recommandé)',
  },
  {
    id: 'google_roadmap',
    label: 'Google Maps',
    badge: 'Plan Routier',
    icon: '🗺️',
    desc: 'Plan vectoriel standard Google Maps avec routes, commerces et axes principaux',
  },
  {
    id: 'google_satellite',
    label: 'Google Satellite',
    badge: 'Aérien Pur',
    icon: '🛰️',
    desc: 'Imagerie aérienne satellite pure Google Earth sans étiquettes',
  },
  {
    id: 'google_terrain',
    label: 'Google Relief',
    badge: 'Topographie',
    icon: '⛰️',
    desc: 'Carte Google relief avec dénivelés, collines et pistes',
  },
  {
    id: 'osm',
    label: 'OpenStreetMap',
    badge: 'Carte Libre',
    icon: '🌍',
    desc: 'Base cartographique mondiale ouverte OpenStreetMap',
  },
  {
    id: 'esri_satellite',
    label: 'Esri Satellite',
    badge: 'ArcGIS HD',
    icon: '🔭',
    desc: 'Imagerie satellite mondiale haute fidélité Esri World Imagery',
  },
]

export const EMPTY_CLIENT_COLUMN_FILTERS: Record<string, string[] | null> = {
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
}

export function isClientClosed(c?: Partial<ClientRow> | null): boolean {
  if (!c) return false
  const raw = c as Partial<ClientRow> & { shop_status?: string; is_active?: boolean }
  return (
    raw.statutMagasin === 'FERME' ||
    raw.shop_status === 'FERME' ||
    raw.active === false ||
    raw.is_active === false
  )
}

export function formatVisitDateDisplay(val?: string | null): string {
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

export function normalizeAgencyStr(str: string): string {
  return (str || '').replace(/\s+/g, ' ').trim().toLowerCase()
}

export function isClientInAgency(client: ClientRow, selectedAg: string): boolean {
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

  if (clientAg === normSelected) return true

  if (codeSelected) {
    if (
      clientAg.startsWith(codeSelected + ':') ||
      clientAg.startsWith(codeSelected + ' ') ||
      clientAg === codeSelected
    ) {
      return true
    }
  }

  if (
    normSelected.length > 3 &&
    (clientAg.includes(normSelected) || normSelected.includes(clientAg))
  ) {
    return true
  }

  return false
}

export function buildAccessStatsMap(
  accessClients: Array<Record<string, unknown>>
): Map<string, AccessHistoricalVisitStat> {
  const map = new Map<string, AccessHistoricalVisitStat>()
  if (!Array.isArray(accessClients)) return map

  for (const c of accessClients) {
    const code = String(c.Code || c.code || '').trim()
    const nom = String(c.Nom || c.nom || '').trim().toLowerCase()

    const lundi = Boolean(c.lundi)
    const mardi = Boolean(c.mardi)
    const mercredi = Boolean(c.mercredi)
    const jeudi = Boolean(c.jeudi)
    const samedi = Boolean(c.Samedi || c.samedi)
    const dimanche = Boolean(c.Dimanche || c.dimanche)
    const frequence = [lundi, mardi, mercredi, jeudi, samedi, dimanche].filter(Boolean).length

    const item: AccessHistoricalVisitStat = {
      dernierVisite: formatVisitDateDisplay(
        String(c.DernierVisite || c.dernierVisite || '')
      ),
      lundi,
      mardi,
      mercredi,
      jeudi,
      samedi,
      dimanche,
      frequence,
    }

    if (code) map.set(code, item)
    if (nom) map.set(`nom:${nom}`, item)
  }

  return map
}

export function computeClientVisitStatsPure(
  c: ClientRow | null | undefined,
  accessStatsMap: Map<string, AccessHistoricalVisitStat>,
  isAr = false
): ClientVisitStats {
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

  const byCode = c.code ? accessStatsMap.get(String(c.code).trim()) : undefined
  const byNom = c.nom ? accessStatsMap.get(`nom:${String(c.nom).trim().toLowerCase()}`) : undefined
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

  if (c.tourneeJours) {
    const t = c.tourneeJours
    const lundi = Boolean(t.lundi)
    const mardi = Boolean(t.mardi)
    const mercredi = Boolean(t.mercredi)
    const jeudi = Boolean(t.jeudi)
    const samedi = Boolean(t.samedi)
    const dimanche = Boolean(t.dimanche)
    const frequence = [lundi, mardi, mercredi, jeudi, samedi, dimanche].filter(Boolean).length

    return {
      dernierVisite: formatVisitDateDisplay(c.dernierVisite || c.dateCreation || '30/09/2026'),
      frequence,
      jours: { lundi, mardi, mercredi, jeudi, samedi, dimanche },
      sourceLabel: isAr
        ? '📊 إحصائيات دورة الزيارات المعتمدة (محسوبة آلياً)'
        : '📊 Statistiques de tournée (calculées auto.)',
    }
  }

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
  const frequence = [
    jours.lundi,
    jours.mardi,
    jours.mercredi,
    jours.jeudi,
    jours.samedi,
    jours.dimanche,
  ].filter(Boolean).length

  return {
    dernierVisite: formatVisitDateDisplay(c.dateCreation || '30/09/2026'),
    frequence,
    jours,
    sourceLabel: isAr
      ? '📊 تردد الزيارات المستنتج من القطاع (محسوب آلياً)'
      : '📊 Fréquence estimée selon le secteur (calculée auto.)',
  }
}

/**
 * Pure client-side GPS coordinate parser supporting Google Maps, WhatsApp, OSM, Waze, DMS, and raw lat/lng.
 */
export function parseGpsClientSide(
  text: string
): { lat: number; lng: number; source: string } | null {
  if (!text) return null
  const trimmed = text.trim()

  // 1. Google Maps /@lat,lng
  const atMatch = trimmed.match(/@(-?\d+\.\d{3,}),(-?\d+\.\d{3,})/)
  if (atMatch) {
    return {
      lat: parseFloat(atMatch[1]),
      lng: parseFloat(atMatch[2]),
      source: 'Google Maps (@lat,lng)',
    }
  }

  // 2. Query param ?q=lat,lng or ?query=lat,lng or ?ll=lat,lng or ?destination=lat,lng or loc:lat,lng
  const qMatch = trimmed.match(
    /[?&](?:q|query|ll|destination|center)=(?:loc:)?(-?\d+\.\d{3,})[,+](-?\d+\.\d{3,})/
  )
  if (qMatch) {
    return {
      lat: parseFloat(qMatch[1]),
      lng: parseFloat(qMatch[2]),
      source: 'Lien Google Maps / WhatsApp',
    }
  }

  // 3. Google Maps data format: !3d<lat>!4d<lng>
  const dataMatch = trimmed.match(/!3d(-?\d+\.\d{3,})!4d(-?\d+\.\d{3,})/)
  if (dataMatch) {
    return {
      lat: parseFloat(dataMatch[1]),
      lng: parseFloat(dataMatch[2]),
      source: 'Google Maps Embed',
    }
  }

  // 4. OpenStreetMap ?mlat=...&mlon=... or #map=zoom/lat/lng
  const osmMatch = trimmed.match(/[?&]mlat=(-?\d+\.\d{3,})&mlon=(-?\d+\.\d{3,})/)
  if (osmMatch) {
    return {
      lat: parseFloat(osmMatch[1]),
      lng: parseFloat(osmMatch[2]),
      source: 'OpenStreetMap',
    }
  }
  const osmHashMatch = trimmed.match(/#map=\d+\/(-?\d+\.\d{3,})\/(-?\d+\.\d{3,})/)
  if (osmHashMatch) {
    return {
      lat: parseFloat(osmHashMatch[1]),
      lng: parseFloat(osmHashMatch[2]),
      source: 'OpenStreetMap',
    }
  }

  // 5. Waze: ?lat=...&lon=...
  const wazeMatch = trimmed.match(/[?&]lat=(-?\d+\.\d{3,})&lon=(-?\d+\.\d{3,})/)
  if (wazeMatch) {
    return {
      lat: parseFloat(wazeMatch[1]),
      lng: parseFloat(wazeMatch[2]),
      source: 'Waze',
    }
  }

  // 6. DMS format: e.g. 35°10'07.3"N 2°56'00.6"W
  const dmsRegex =
    /(\d{1,2})[°\s]+(\d{1,2})['\s]+([\d.]+)?["\s]*([NSEWnsew])\s*[,;\s]\s*(\d{1,3})[°\s]+(\d{1,2})['\s]+([\d.]+)?["\s]*([NSEWnsew])/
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

    return {
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      source: 'Coordonnées DMS',
    }
  }

  // 7. Raw lat, lng in text: e.g. "35.16870, -2.93350"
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

export function getVisitStatusLabelForFilter(
  c: ClientRow,
  visitEval = evaluateClientVisitStatus({
    sectorName: c.secteur,
    notesOrAddress: `${c.adresse || ''} ${c.nom || ''}`,
  })
): string {
  if (isClientClosed(c)) return 'Magasin fermé'
  if (visitEval.isVisitedToday) return 'Visité'
  if (visitEval.isOverdue) return `Retard (${visitEval.daysSinceLastVisit}j)`
  if (visitEval.isScheduledToday) return 'Aujourd’hui'
  if (visitEval.scheduledDaysLabelsFr.length > 0) {
    return visitEval.scheduledDaysLabelsFr.join(', ')
  }
  return 'Non planifié'
}

export function computeShopStatusCounts(clients: ClientRow[]): {
  actif: number
  ferme: number
  total: number
} {
  let actif = 0
  let ferme = 0
  for (const c of clients) {
    if (isClientClosed(c)) ferme++
    else actif++
  }
  return { actif, ferme, total: clients.length }
}

export function computeMatchingClosedInSearchCount(
  agencyScopedClients: ClientRow[],
  shopStatusFilter: ShopStatusFilter,
  searchQuery: string
): number {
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
}

export function computeMatchingOtherAgenciesCount(
  allClients: ClientRow[],
  selectedAgence: string,
  searchQuery: string,
  codeFilterValues: string[] | null | undefined
): number {
  if (!selectedAgence || selectedAgence === '(Toutes les agences)') return 0
  if (!searchQuery.trim() && !codeFilterValues) return 0

  const q = searchQuery.trim().toLowerCase()
  const codeFilter = codeFilterValues ? new Set(codeFilterValues) : null

  return allClients.filter((c) => {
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
}

export interface FilterAndSortClientsOptions {
  shopStatusFilter: ShopStatusFilter
  selectedAgence: string
  searchQuery: string
  searchSecteur: string
  searchVendeur: string
  mdfFilter: MdfFilter
  columnFilters: Record<string, string[] | null>
  sortState: ClientSortState | null
  getVisitStats: (c: ClientRow) => ClientVisitStats
  getVisitEval?: (c: ClientRow) => ReturnType<typeof evaluateClientVisitStatus>
  matchesMdfFilter?: (c: ClientRow, mdfFilter: MdfFilter) => boolean
}

export function filterAndSortClients(
  clients: ClientRow[],
  options: FilterAndSortClientsOptions
): ClientRow[] {
  const {
    shopStatusFilter,
    selectedAgence,
    searchQuery,
    searchSecteur,
    searchVendeur,
    mdfFilter,
    columnFilters,
    sortState,
    getVisitStats,
    getVisitEval,
    matchesMdfFilter,
  } = options

  const resolveEval = (c: ClientRow) =>
    getVisitEval
      ? getVisitEval(c)
      : evaluateClientVisitStatus({
          sectorName: c.secteur,
          notesOrAddress: `${c.adresse || ''} ${c.nom || ''}`,
        })

  let list = clients.filter((c) => {
    if (shopStatusFilter === 'ACTIF' && isClientClosed(c)) return false
    if (shopStatusFilter === 'FERME' && !isClientClosed(c)) return false

    if (selectedAgence && selectedAgence !== '(Toutes les agences)') {
      if (!isClientInAgency(c, selectedAgence)) return false
    }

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

    if (
      searchSecteur &&
      !(c.secteur?.toLowerCase() || '').includes(searchSecteur.toLowerCase())
    ) {
      return false
    }

    if (mdfFilter !== 'all' && matchesMdfFilter && !matchesMdfFilter(c, mdfFilter)) {
      return false
    }

    if (searchVendeur) {
      const sv = searchVendeur.toLowerCase()
      const matchComm = c.commerciale && c.commerciale.toLowerCase().includes(sv)
      const matchVend = c.vendeur && c.vendeur.toLowerCase().includes(sv)
      const matchAg = c.agence && c.agence.toLowerCase().includes(sv)
      if (!matchComm && !matchVend && !matchAg) return false
    }

    return true
  })

  // Excel Column Filters
  Object.entries(columnFilters).forEach(([colId, filterValues]) => {
    if (!filterValues) return
    const filterSet = new Set(filterValues)
    list = list.filter((c) => {
      let val = ''
      if (colId === '_if') {
        val = String(c.ifCode || '').trim()
      } else if (colId === 'statutMagasin') {
        val = isClientClosed(c) ? 'Fermé' : 'Actif'
      } else if (colId === 'statut') {
        val = getVisitStatusLabelForFilter(c, resolveEval(c))
      } else if (colId === 'dernierVisite') {
        val = getVisitStats(c).dernierVisite
      } else if (colId === 'frequence') {
        val = `${getVisitStats(c).frequence}j/sem`
      } else {
        val = String((c as unknown as Record<string, unknown>)[colId] || '').trim()
      }
      return filterSet.has(val)
    })
  })

  // Excel Sorting AZ / ZA
  if (sortState) {
    const { columnId, direction } = sortState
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
        const evalA = resolveEval(a)
        const evalB = resolveEval(b)
        valA = evalA.isVisitedToday
          ? 'Visité'
          : evalA.isOverdue
            ? 'Retard'
            : evalA.isScheduledToday
              ? 'Aujourd’hui'
              : evalA.scheduledDaysLabelsFr.join(', ') || 'Non planifié'
        valB = evalB.isVisitedToday
          ? 'Visité'
          : evalB.isOverdue
            ? 'Retard'
            : evalB.isScheduledToday
              ? 'Aujourd’hui'
              : evalB.scheduledDaysLabelsFr.join(', ') || 'Non planifié'
      } else if (columnId === 'dernierVisite') {
        valA = getVisitStats(a).dernierVisite
        valB = getVisitStats(b).dernierVisite
      } else if (columnId === 'frequence') {
        valA = String(getVisitStats(a).frequence)
        valB = String(getVisitStats(b).frequence)
      } else {
        valA = String((a as unknown as Record<string, unknown>)[columnId] || '').trim()
        valB = String((b as unknown as Record<string, unknown>)[columnId] || '').trim()
      }

      const numA = parseFloat(valA)
      const numB = parseFloat(valB)
      if (
        !isNaN(numA) &&
        !isNaN(numB) &&
        valA === String(numA) &&
        valB === String(numB)
      ) {
        return (numA - numB) * mult
      }

      return (
        valA.localeCompare(valB, undefined, { numeric: true, sensitivity: 'base' }) * mult
      )
    })
  }

  return list
}

export function computeClientDistinctValuesMap(
  agencyScopedClients: ClientRow[],
  getVisitStats: (c: ClientRow) => ClientVisitStats,
  getVisitEval: (c: ClientRow) => ReturnType<typeof evaluateClientVisitStatus>
): Record<string, { values: string[]; counts: Record<string, number> }> {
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
    const stats = getVisitStats(c)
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

    const keys: Array<
      | 'dateCreation'
      | 'code'
      | 'qrCode'
      | 'nom'
      | 'prixType'
      | 'tel'
      | 'adresse'
      | 'secteur'
      | 'commerciale'
      | 'agence'
      | 'cin'
    > = [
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

    const statusStr = getVisitStatusLabelForFilter(c, getVisitEval(c))
    map.statut.counts[statusStr] = (map.statut.counts[statusStr] || 0) + 1
  })

  Object.keys(map).forEach((k) => {
    map[k].values = Object.keys(map[k].counts).sort((a, b) => a.localeCompare(b))
  })

  return map
}

export function buildClientExportRows(
  clients: ClientRow[],
  getVisitStats: (c: ClientRow) => ClientVisitStats
) {
  return clients.map((c) => {
    const stats = getVisitStats(c)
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
}

export function generateClientGpsShareMessage(params: {
  nom: string
  code: string
  tel?: string
  adresse?: string
  secteur?: string
  commerciale?: string
  lat: number
  lng: number
}): string {
  const mapsLink = `https://www.google.com/maps?q=${params.lat},${params.lng}`
  return (
    `📍 *LOCALISATION CLIENT SALGES*\n` +
    `👤 *Client :* ${params.nom} (Code: #${params.code || '999'})\n` +
    `📞 *Tél :* ${params.tel || 'Non renseigné'}\n` +
    `🏢 *Adresse :* ${params.adresse || 'Nador'}\n` +
    `🚛 *Secteur :* ${params.secteur || ''}\n` +
    `👨‍💼 *Commercial :* ${params.commerciale || ''}\n` +
    `🗺️ *Lien Google Maps :* ${mapsLink}`
  )
}

export function computeClientsKpiSummary(clients: ClientRow[]): {
  total: number
  actifs: number
  fermes: number
  totalSoldeDebiteur: number
  totalPlafond: number
  overLimitCount: number
  withGpsCount: number
} {
  let actifs = 0
  let fermes = 0
  let totalSoldeDebiteur = 0
  let totalPlafond = 0
  let overLimitCount = 0
  let withGpsCount = 0

  for (const c of clients) {
    if (isClientClosed(c)) fermes++
    else actifs++
    const solde = Number(c.soldeActuel || 0)
    const plafond = Number(c.plafond || 0)
    if (solde > 0) totalSoldeDebiteur += solde
    if (plafond > 0) totalPlafond += plafond
    if (plafond > 0 && solde > plafond) overLimitCount++
    if (typeof c.latitude === 'number' && typeof c.longitude === 'number') withGpsCount++
  }

  return {
    total: clients.length,
    actifs,
    fermes,
    totalSoldeDebiteur: Math.round(totalSoldeDebiteur * 100) / 100,
    totalPlafond: Math.round(totalPlafond * 100) / 100,
    overLimitCount,
    withGpsCount,
  }
}

export interface ClientBlItem {
  id: string
  numero: string
  date: string
  montantHt: number
  tva: number
  montantTtc: number
  paiement: string
  statut: string
  vendeur: string
}

export interface ClientDeliveryItem {
  id: string
  bonNum: string
  date: string
  chauffeur: string
  statut: string
  packaging: string
  montantTtc: number
}

export function buildClientMockBls(selectedClient?: ClientRow | null): ClientBlItem[] {
  const codeNum = parseInt(selectedClient?.code || '1000') || 1000
  return [
    {
      id: 'bl-1',
      numero: `BL-2026-${codeNum + 10}`,
      date: '28/10/2026',
      montantHt: 2850.0,
      tva: 285.0,
      montantTtc: 3135.0,
      paiement: selectedClient?.clientComptant
        ? 'Comptant'
        : `Crédit ${selectedClient?.echeanceJours || 30}j`,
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
}

export function buildClientMockDeliveries(): ClientDeliveryItem[] {
  return [
    {
      id: 'liv-1',
      bonNum: 'BL-2026-1089',
      date: "Aujourd'hui (29/10/2026)",
      chauffeur: 'Said Kenchour (Camion 105)',
      statut: 'En cours de tournée',
      packaging: '18 صناديق (Danone UHT + Yaourt)',
      montantTtc: 1840.0,
    },
    {
      id: 'liv-2',
      bonNum: 'BL-2026-1042',
      date: '26/10/2026',
      chauffeur: 'Abdelailah Boukatcha (Camion 027)',
      statut: 'Livré & Émargé',
      packaging: '24 صناديق (Raibi + Moufid)',
      montantTtc: 2450.0,
    },
    {
      id: 'liv-3',
      bonNum: 'BL-2026-0995',
      date: '22/10/2026',
      chauffeur: 'Fath Abdelkader (Camion 309)',
      statut: 'Livré & Émargé',
      packaging: '12 صناديق (Lait pasteurisé)',
      montantTtc: 1120.0,
    },
  ]
}
