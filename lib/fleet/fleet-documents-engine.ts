/**
 * SALGES Fleet — Moteur pur d'évaluation des échéances documentaires & entretien des camions.
 *
 * Pure TypeScript (sans React, sans DOM, sans accès disque/réseau).
 * Calculs strictement basés sur le calendrier UTC (YYYY-MM-DD) pour éviter tout décalage horaire.
 */

export type FleetDocumentType =
  | 'ASSURANCE'
  | 'VISITE_TECHNIQUE'
  | 'VIGNETTE'
  | 'AGREMENT_FRIGO'
  | 'VIDANGE'

export type FleetDocumentStatus = 'EXPIRED' | 'CRITICAL' | 'WARNING' | 'OK' | 'MISSING'

export interface FleetDocumentDefinition {
  type: FleetDocumentType
  field:
    | 'assurance_expiry_date'
    | 'visite_technique_expiry_date'
    | 'vignette_expiry_date'
    | 'agrement_frigo_expiry_date'
    | 'vidange_next_date'
  labelFr: string
  labelAr: string
}

export const FLEET_DOCUMENT_DEFINITIONS: readonly FleetDocumentDefinition[] = [
  {
    type: 'ASSURANCE',
    field: 'assurance_expiry_date',
    labelFr: 'Assurance',
    labelAr: 'التأمين',
  },
  {
    type: 'VISITE_TECHNIQUE',
    field: 'visite_technique_expiry_date',
    labelFr: 'Visite technique',
    labelAr: 'الفحص التقني',
  },
  {
    type: 'VIGNETTE',
    field: 'vignette_expiry_date',
    labelFr: 'Vignette',
    labelAr: 'الضريبة السنوية',
  },
  {
    type: 'AGREMENT_FRIGO',
    field: 'agrement_frigo_expiry_date',
    labelFr: 'Agrément Frigo',
    labelAr: 'رخصة التبريد',
  },
  {
    type: 'VIDANGE',
    field: 'vidange_next_date',
    labelFr: 'Vidange / Entretien',
    labelAr: 'تغيير الزيت / الصيانة',
  },
] as const

export interface FleetVehicleDocumentsRecord {
  id: string
  matricule: string
  label: string
  vehicle_type?: string | null
  status?: string | null
  agency_code?: string | null
  seller_code?: string | null
  seller_name?: string | null
  assurance_expiry_date?: string | null
  visite_technique_expiry_date?: string | null
  vignette_expiry_date?: string | null
  agrement_frigo_expiry_date?: string | null
  vidange_next_date?: string | null
  documents_notes?: string | null
}

export interface DocumentExpiryClassification {
  status: FleetDocumentStatus
  daysRemaining: number | null
  expiryDate: string | null
}

export interface FleetDocumentAlertItem {
  vehicleId: string
  matricule: string
  vehicleLabel: string
  agencyCode: string | null
  documentType: FleetDocumentType
  labelFr: string
  labelAr: string
  expiryDate: string
  daysRemaining: number
  status: Exclude<FleetDocumentStatus, 'MISSING'>
}

export interface EvaluatedVehicleDocuments {
  vehicleId: string
  matricule: string
  label: string
  agencyCode: string | null
  worstStatus: FleetDocumentStatus
  documents: Record<FleetDocumentType, DocumentExpiryClassification>
}

export interface FleetDocumentsEvaluationSummary {
  todayIso: string
  totalVehicles: number
  expiredCount: number
  criticalCount: number
  warningCount: number
  okCount: number
  missingCount: number
  alerts: FleetDocumentAlertItem[]
  vehicleWorstStatus: Record<string, FleetDocumentStatus>
  vehicles: EvaluatedVehicleDocuments[]
}

export interface FleetDocumentsTelegramPayload {
  type: 'FLEET_DOCUMENTS'
  severity: 'critical' | 'warning' | 'info'
  title: string
  message: string
  agency: string
  user: string
  urgentCount: number
  expiredCount: number
  criticalCount: number
}

const MS_PER_DAY = 86_400_000

const STATUS_SEVERITY_ORDER: Record<FleetDocumentStatus, number> = {
  EXPIRED: 0,
  CRITICAL: 1,
  WARNING: 2,
  OK: 3,
  MISSING: 4,
}

function parseUtcDateToMs(isoDate: string | null | undefined): {
  ms: number
  normalized: string
} | null {
  if (!isoDate || typeof isoDate !== 'string') return null
  const trimmed = isoDate.trim()
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (!Number.isInteger(year) || month < 1 || month > 12 || day < 1 || day > 31) {
    return null
  }
  const ms = Date.UTC(year, month - 1, day)
  const check = new Date(ms)
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null
  }
  return {
    ms,
    normalized: `${match[1]}-${match[2]}-${match[3]}`,
  }
}

export function getTodayUtcIso(now: Date = new Date()): string {
  const y = now.getUTCFullYear()
  const m = String(now.getUTCMonth() + 1).padStart(2, '0')
  const d = String(now.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Classe une date d'échéance par rapport à `todayIso` en calendrier UTC pur :
 * - MISSING : date absente ou invalide
 * - EXPIRED : daysRemaining <= 0
 * - CRITICAL : 1 <= daysRemaining <= 15
 * - WARNING : 16 <= daysRemaining <= 30
 * - OK : daysRemaining > 30
 */
export function classifyDocumentExpiry(
  expiryDateIso: string | null | undefined,
  todayIso: string = getTodayUtcIso()
): DocumentExpiryClassification {
  const parsedExpiry = parseUtcDateToMs(expiryDateIso)
  if (!parsedExpiry) {
    return { status: 'MISSING', daysRemaining: null, expiryDate: null }
  }
  const parsedToday = parseUtcDateToMs(todayIso) ?? parseUtcDateToMs(getTodayUtcIso())!
  const daysRemaining = Math.round((parsedExpiry.ms - parsedToday.ms) / MS_PER_DAY)

  let status: FleetDocumentStatus
  if (daysRemaining <= 0) {
    status = 'EXPIRED'
  } else if (daysRemaining <= 15) {
    status = 'CRITICAL'
  } else if (daysRemaining <= 30) {
    status = 'WARNING'
  } else {
    status = 'OK'
  }

  return {
    status,
    daysRemaining,
    expiryDate: parsedExpiry.normalized,
  }
}

function resolveVehicleWorstStatus(statuses: FleetDocumentStatus[]): FleetDocumentStatus {
  if (statuses.includes('EXPIRED')) return 'EXPIRED'
  if (statuses.includes('CRITICAL')) return 'CRITICAL'
  if (statuses.includes('WARNING')) return 'WARNING'
  if (statuses.includes('OK')) return 'OK'
  return 'MISSING'
}

export function evaluateFleetDocuments(
  vehicles: FleetVehicleDocumentsRecord[],
  todayIso: string = getTodayUtcIso()
): FleetDocumentsEvaluationSummary {
  const list = Array.isArray(vehicles) ? vehicles : []
  const normalizedToday = parseUtcDateToMs(todayIso)?.normalized ?? getTodayUtcIso()

  let expiredCount = 0
  let criticalCount = 0
  let warningCount = 0
  let okCount = 0
  let missingCount = 0

  const alerts: FleetDocumentAlertItem[] = []
  const vehicleWorstStatus: Record<string, FleetDocumentStatus> = {}
  const evaluatedVehicles: EvaluatedVehicleDocuments[] = []

  for (const vehicle of list) {
    const docMap = {} as Record<FleetDocumentType, DocumentExpiryClassification>
    const docStatuses: FleetDocumentStatus[] = []

    for (const def of FLEET_DOCUMENT_DEFINITIONS) {
      const rawDate = vehicle[def.field]
      const classification = classifyDocumentExpiry(rawDate, normalizedToday)
      docMap[def.type] = classification
      docStatuses.push(classification.status)

      if (classification.status === 'EXPIRED') expiredCount += 1
      else if (classification.status === 'CRITICAL') criticalCount += 1
      else if (classification.status === 'WARNING') warningCount += 1
      else if (classification.status === 'OK') okCount += 1
      else missingCount += 1

      if (
        (classification.status === 'EXPIRED' ||
          classification.status === 'CRITICAL' ||
          classification.status === 'WARNING') &&
        classification.expiryDate &&
        classification.daysRemaining !== null
      ) {
        alerts.push({
          vehicleId: vehicle.id,
          matricule: vehicle.matricule,
          vehicleLabel: vehicle.label,
          agencyCode: vehicle.agency_code ?? null,
          documentType: def.type,
          labelFr: def.labelFr,
          labelAr: def.labelAr,
          expiryDate: classification.expiryDate,
          daysRemaining: classification.daysRemaining,
          status: classification.status,
        })
      }
    }

    const worstStatus = resolveVehicleWorstStatus(docStatuses)
    vehicleWorstStatus[vehicle.id] = worstStatus

    evaluatedVehicles.push({
      vehicleId: vehicle.id,
      matricule: vehicle.matricule,
      label: vehicle.label,
      agencyCode: vehicle.agency_code ?? null,
      worstStatus,
      documents: docMap,
    })
  }

  alerts.sort((a, b) => {
    const rankDiff = STATUS_SEVERITY_ORDER[a.status] - STATUS_SEVERITY_ORDER[b.status]
    if (rankDiff !== 0) return rankDiff
    if (a.daysRemaining !== b.daysRemaining) return a.daysRemaining - b.daysRemaining
    return a.matricule.localeCompare(b.matricule)
  })

  return {
    todayIso: normalizedToday,
    totalVehicles: list.length,
    expiredCount,
    criticalCount,
    warningCount,
    okCount,
    missingCount,
    alerts,
    vehicleWorstStatus,
    vehicles: evaluatedVehicles,
  }
}

export function buildFleetDocumentsTelegramPayload(
  summary: FleetDocumentsEvaluationSummary
): FleetDocumentsTelegramPayload {
  const urgentAlerts = summary.alerts.filter(
    (a) => a.status === 'EXPIRED' || a.status === 'CRITICAL'
  )
  const urgentCount = urgentAlerts.length

  if (urgentCount === 0) {
    return {
      type: 'FLEET_DOCUMENTS',
      severity: 'info',
      title: '✅ Flotte SALGES — Documents camions conformes',
      message: `Aucun document expiré ou critique (≤ 15j) au ${summary.todayIso}. (${summary.warningCount} avertissement(s) ≤ 30j sur ${summary.totalVehicles} véhicule(s)).`,
      agency: 'FLOTTE',
      user: 'Gestion Parc',
      urgentCount: 0,
      expiredCount: summary.expiredCount,
      criticalCount: summary.criticalCount,
    }
  }

  const lines = urgentAlerts.slice(0, 12).map((a) => {
    const tag = a.status === 'EXPIRED' ? '🔴 EXPIRÉ' : `🟠 J-${a.daysRemaining}`
    return `• ${a.matricule} (${a.vehicleLabel}) — ${a.labelFr}: ${tag} (${a.expiryDate})`
  })
  if (urgentAlerts.length > 12) {
    lines.push(`… +${urgentAlerts.length - 12} autre(s) alerte(s)`)
  }

  return {
    type: 'FLEET_DOCUMENTS',
    severity: summary.expiredCount > 0 ? 'critical' : 'warning',
    title: `🚨 Alerte Documents Flotte : ${summary.expiredCount} expiré(s), ${summary.criticalCount} critique(s) ≤ 15j`,
    message: `Contrôle du ${summary.todayIso} (${summary.totalVehicles} camions) :\n${lines.join('\n')}`,
    agency: 'FLOTTE',
    user: 'Gestion Parc',
    urgentCount,
    expiredCount: summary.expiredCount,
    criticalCount: summary.criticalCount,
  }
}

function escapeCsvCell(value: string | number | null | undefined, delimiter: string): string {
  const str = String(value ?? '')
  if (
    str.includes(delimiter) ||
    str.includes('"') ||
    str.includes('\n') ||
    str.includes('\r')
  ) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function formatDocCsvStatus(c: DocumentExpiryClassification): string {
  if (c.status === 'MISSING') return 'NON RENSEIGNE'
  if (c.status === 'EXPIRED') return `EXPIRE (${c.daysRemaining}j)`
  return `${c.status} (J-${c.daysRemaining})`
}

export function exportFleetDocumentsToCsv(
  vehicles: FleetVehicleDocumentsRecord[],
  todayIso: string = getTodayUtcIso(),
  options?: { delimiter?: string }
): string {
  const delimiter = options?.delimiter || ';'
  const evaluation = evaluateFleetDocuments(vehicles, todayIso)
  const vehicleById = new Map(vehicles.map((v) => [v.id, v]))

  const headers = [
    'Matricule',
    'Véhicule',
    'Type',
    'Agence',
    'Statut Global',
    'Assurance (Date)',
    'Assurance (Statut)',
    'Visite Technique (Date)',
    'Visite Technique (Statut)',
    'Vignette (Date)',
    'Vignette (Statut)',
    'Agrément Frigo (Date)',
    'Agrément Frigo (Statut)',
    'Vidange (Date)',
    'Vidange (Statut)',
    'Notes Documents',
  ]

  const encode = (cells: Array<string | number | null | undefined>) =>
    cells.map((c) => escapeCsvCell(c, delimiter)).join(delimiter)

  const lines = [encode(headers)]

  for (const ev of evaluation.vehicles) {
    const raw = vehicleById.get(ev.vehicleId)
    lines.push(
      encode([
        ev.matricule,
        ev.label,
        raw?.vehicle_type || '',
        ev.agencyCode || '',
        ev.worstStatus,
        ev.documents.ASSURANCE.expiryDate || '',
        formatDocCsvStatus(ev.documents.ASSURANCE),
        ev.documents.VISITE_TECHNIQUE.expiryDate || '',
        formatDocCsvStatus(ev.documents.VISITE_TECHNIQUE),
        ev.documents.VIGNETTE.expiryDate || '',
        formatDocCsvStatus(ev.documents.VIGNETTE),
        ev.documents.AGREMENT_FRIGO.expiryDate || '',
        formatDocCsvStatus(ev.documents.AGREMENT_FRIGO),
        ev.documents.VIDANGE.expiryDate || '',
        formatDocCsvStatus(ev.documents.VIDANGE),
        raw?.documents_notes || '',
      ])
    )
  }

  return `\uFEFF${lines.join('\r\n')}`
}
