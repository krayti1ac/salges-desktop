'use server'

import { revalidatePath } from 'next/cache'
import {
  getCandidateFilePaths,
  getSharedFilePath,
  readJsonSafely,
  updateJsonAtomically,
} from '@/lib/shared-paths'
import { findUserCredentialRecord } from '@/lib/user-credentials-store'
import accessRawData from '@/lib/data/access_control_ventes.json'
import {
  MDF_SETTINGS_KEYS,
  extractFridgeCodeFromText,
  resolveMdfMapsLink,
  type MdfAuditStatus,
  type MdfResponsibleWhatsappConfig,
  type MdfTraitementStatus,
} from '@/lib/mdf-whatsapp'
import type { MdfActionItem } from '@/app/admin/mdf/page'

const FILENAME = 'shared-frigo-breakdowns.json'
const SETTINGS_FILE = 'shared-system-settings.json'

interface SharedSystemSettingsDoc {
  params: Record<string, boolean | string | number>
  updatedAt?: string
  updatedBy?: string
}

export async function getMdfResponsibleConfig(): Promise<MdfResponsibleWhatsappConfig> {
  try {
    const doc = await readJsonSafely<SharedSystemSettingsDoc>(
      getCandidateFilePaths(SETTINGS_FILE),
      { params: {} }
    )
    const p = doc?.params || {}
    return {
      responsablePhone: String(p[MDF_SETTINGS_KEYS.RESPONSABLE_PHONE] ?? '').trim(),
      responsableNom:
        String(p[MDF_SETTINGS_KEYS.RESPONSABLE_NOM] ?? '').trim() || 'Responsable Parc MDF',
      autoSendOnSave:
        p[MDF_SETTINGS_KEYS.AUTO_SEND_ON_SAVE] === undefined
          ? true
          : Boolean(p[MDF_SETTINGS_KEYS.AUTO_SEND_ON_SAVE]),
      webhookUrl: String(p[MDF_SETTINGS_KEYS.WEBHOOK_URL] ?? '').trim(),
      webhookApiKey: String(p[MDF_SETTINGS_KEYS.WEBHOOK_API_KEY] ?? '').trim(),
    }
  } catch {
    return {
      responsablePhone: '',
      responsableNom: 'Responsable Parc MDF',
      autoSendOnSave: true,
      webhookUrl: '',
      webhookApiKey: '',
    }
  }
}

export async function saveMdfResponsibleConfig(
  input: Partial<MdfResponsibleWhatsappConfig>
): Promise<{ success: boolean; config: MdfResponsibleWhatsappConfig }> {
  const targetPath = getSharedFilePath(SETTINGS_FILE)
  const now = new Date().toISOString()

  const updated = await updateJsonAtomically<SharedSystemSettingsDoc>(
    targetPath,
    { params: {} },
    (current) => {
      const nextParams: Record<string, boolean | string | number> = {
        ...(current?.params || {}),
      }
      if (input.responsablePhone !== undefined) {
        nextParams[MDF_SETTINGS_KEYS.RESPONSABLE_PHONE] = String(input.responsablePhone).trim()
      }
      if (input.responsableNom !== undefined) {
        nextParams[MDF_SETTINGS_KEYS.RESPONSABLE_NOM] =
          String(input.responsableNom).trim() || 'Responsable Parc MDF'
      }
      if (input.autoSendOnSave !== undefined) {
        nextParams[MDF_SETTINGS_KEYS.AUTO_SEND_ON_SAVE] = Boolean(input.autoSendOnSave)
      }
      if (input.webhookUrl !== undefined) {
        nextParams[MDF_SETTINGS_KEYS.WEBHOOK_URL] = String(input.webhookUrl).trim()
      }
      if (input.webhookApiKey !== undefined) {
        nextParams[MDF_SETTINGS_KEYS.WEBHOOK_API_KEY] = String(input.webhookApiKey).trim()
      }
      return {
        params: nextParams,
        updatedAt: now,
        updatedBy: 'Desktop_MDF',
      }
    }
  )

  const p = updated.params || {}
  const config: MdfResponsibleWhatsappConfig = {
    responsablePhone: String(p[MDF_SETTINGS_KEYS.RESPONSABLE_PHONE] ?? '').trim(),
    responsableNom:
      String(p[MDF_SETTINGS_KEYS.RESPONSABLE_NOM] ?? '').trim() || 'Responsable Parc MDF',
    autoSendOnSave:
      p[MDF_SETTINGS_KEYS.AUTO_SEND_ON_SAVE] === undefined
        ? true
        : Boolean(p[MDF_SETTINGS_KEYS.AUTO_SEND_ON_SAVE]),
    webhookUrl: String(p[MDF_SETTINGS_KEYS.WEBHOOK_URL] ?? '').trim(),
    webhookApiKey: String(p[MDF_SETTINGS_KEYS.WEBHOOK_API_KEY] ?? '').trim(),
  }

  revalidatePath('/admin/mdf')
  revalidatePath('/admin/settings')
  return { success: true, config }
}

function lookupClientFrigoAndSellerMeta(params: {
  refClient: string
  clientNom?: string
  codeFrigo?: string
  serialFrigo?: string
  vendeur?: string
  vendeurTel?: string
}): {
  codeFrigo: string
  serialFrigo: string
  modeleFrigo: string
  vendeurTel: string
} {
  const rawFrigos: Array<Record<string, any>> = (accessRawData as any)?.frigos || []
  const rawVendeurs: Array<Record<string, any>> = (accessRawData as any)?.vendeurs || []

  const cleanClientCode = String(params.refClient || '').trim()
  const embeddedCode =
    extractFridgeCodeFromText(params.codeFrigo) ||
    extractFridgeCodeFromText(params.clientNom) ||
    ''

  const matchedFrigo = rawFrigos.find((f) => {
    const fClient = String(f.CodeClient || '').trim()
    const fCode = String(f.code || '').trim()
    const fSerial = String(f.frigo || '').trim()
    if (cleanClientCode && fClient === cleanClientCode) return true
    if (embeddedCode && fCode.toLowerCase() === embeddedCode.toLowerCase()) return true
    if (params.serialFrigo && fSerial === params.serialFrigo.trim()) return true
    return false
  })

  const codeFrigo =
    String(params.codeFrigo || matchedFrigo?.code || embeddedCode || '').trim() ||
    `MDF-${cleanClientCode || '0000'}`
  const serialFrigo = String(params.serialFrigo || matchedFrigo?.frigo || '').trim()

  const upperCode = codeFrigo.toUpperCase()
  const modeleFrigo = upperCode.startsWith('EVR')
    ? 'EVR 2016 (1ère gén)'
    : upperCode.startsWith('UGUR')
    ? 'UGUR 2026 (Nouvelle gén)'
    : 'FRIGO DANONE VITRINE'

  let vendeurTel = String(params.vendeurTel || '').trim()
  if (!vendeurTel && params.vendeur) {
    const vClean = params.vendeur.trim().toLowerCase()
    const vCode = vClean.includes(':') ? vClean.split(':')[0].trim() : vClean
    const matchedVnd = rawVendeurs.find((v) => {
      const label = String(v.vendeur || '').trim().toLowerCase()
      if (!label) return false
      const lCode = label.includes(':') ? label.split(':')[0].trim() : label
      return label === vClean || (vCode && lCode === vCode) || label.includes(vClean)
    })
    if (matchedVnd?.TelVendeur) {
      vendeurTel = String(matchedVnd.TelVendeur).trim()
    }
  }

  return { codeFrigo, serialFrigo, modeleFrigo, vendeurTel }
}

export async function getMdfActions(): Promise<MdfActionItem[]> {
  try {
    const paths = getCandidateFilePaths(FILENAME, 'lib/data/shared-frigo-breakdowns.json')
    const list = await readJsonSafely<MdfActionItem[]>(paths, [])
    if (Array.isArray(list) && list.length > 0) {
      return list
    }
  } catch (err) {
    console.error('Error reading MDF actions from shared file:', err)
  }
  return []
}

export async function saveMdfAction(action: MdfActionItem): Promise<boolean> {
  try {
    const targetPath = getSharedFilePath(FILENAME)
    const existingSeed = await getMdfActions()

    await updateJsonAtomically<MdfActionItem[]>(targetPath, existingSeed, (current) => {
      const list = Array.isArray(current) && current.length > 0 ? [...current] : [...existingSeed]
      const idx = list.findIndex((a) => a.id === action.id)
      if (idx >= 0) {
        list[idx] = action
      } else {
        list.unshift(action)
      }
      return list
    })

    revalidatePath('/admin/mdf')
    return true
  } catch (err) {
    console.error('Error saving MDF action:', err)
    return false
  }
}

export async function updateMdfActionStatus(
  id: number,
  updates: Partial<MdfActionItem>
): Promise<boolean> {
  try {
    const targetPath = getSharedFilePath(FILENAME)
    const existingSeed = await getMdfActions()
    let found = false

    await updateJsonAtomically<MdfActionItem[]>(targetPath, existingSeed, (current) => {
      const list = Array.isArray(current) && current.length > 0 ? [...current] : [...existingSeed]
      const idx = list.findIndex((a) => a.id === id)
      if (idx === -1) return list
      found = true

      const nextTraite =
        updates.traite !== undefined
          ? updates.traite
          : updates.statutTraitement === 'TRAITE'
          ? true
          : updates.statutTraitement
          ? false
          : list[idx].traite

      const nextStatut: MdfTraitementStatus =
        updates.statutTraitement ||
        (nextTraite
          ? 'TRAITE'
          : updates.sendFrigoriste || list[idx].sendFrigoriste
          ? 'ENVOYE_RESPONSABLE'
          : list[idx].statutTraitement || 'NOUVEAU')

      list[idx] = {
        ...list[idx],
        ...updates,
        traite: nextTraite,
        statutTraitement: nextStatut,
      }

      if (nextTraite && !list[idx].dateReparation) {
        list[idx].dateReparation = new Date().toISOString().slice(0, 10)
      }

      return list
    })

    revalidatePath('/admin/mdf')
    return found
  } catch (err) {
    console.error('Error updating MDF action status:', err)
    return false
  }
}

export async function reportNewFrigoBreakdown(input: {
  refClient: string
  clientNom: string
  clientTel?: string
  clientAdresse?: string
  secteur?: string
  vendeur?: string
  vendeurTel?: string
  codeFrigo?: string
  serialFrigo?: string
  modeleFrigo?: string
  typePanne?: string
  obsFrigo: string
  tempC?: string
  auditStatus?: MdfAuditStatus
  latitude?: number
  longitude?: number
  gpsAlternatif?: string
}): Promise<MdfActionItem | null> {
  try {
    const meta = lookupClientFrigoAndSellerMeta({
      refClient: input.refClient,
      clientNom: input.clientNom,
      codeFrigo: input.codeFrigo,
      serialFrigo: input.serialFrigo,
      vendeur: input.vendeur,
      vendeurTel: input.vendeurTel,
    })

    let resolvedVendeurTel = meta.vendeurTel
    if (!resolvedVendeurTel && input.vendeur) {
      const cred = await findUserCredentialRecord(input.vendeur).catch(() => null)
      if (cred?.phone) resolvedVendeurTel = String(cred.phone).trim()
    }

    const gpsUrl = resolveMdfMapsLink({
      gpsLink: input.gpsAlternatif,
      address: input.clientAdresse,
      latitude: input.latitude,
      longitude: input.longitude,
    })

    const targetPath = getSharedFilePath(FILENAME)
    const existingSeed = await getMdfActions()
    let createdAction: MdfActionItem | null = null

    await updateJsonAtomically<MdfActionItem[]>(targetPath, existingSeed, (current) => {
      const list = Array.isArray(current) && current.length > 0 ? [...current] : [...existingSeed]
      const nextId = list.reduce((max, a) => Math.max(max, a.id || 0), 0) + 1

      const newAction: MdfActionItem = {
        id: nextId,
        dateAction: new Date().toISOString().slice(0, 10),
        createdAt: new Date().toISOString(),
        refClient: input.refClient,
        clientNom: input.clientNom,
        clientTel: input.clientTel || '',
        clientAdresse: input.clientAdresse || '',
        secteur: input.secteur || 'ART.N',
        vendeur: input.vendeur || '',
        vendeurTel: resolvedVendeurTel,
        codeFrigo: meta.codeFrigo,
        serialFrigo: meta.serialFrigo || undefined,
        modeleFrigo: input.modeleFrigo || meta.modeleFrigo,
        typePanne: input.typePanne || input.obsFrigo,
        obsFrigo: input.obsFrigo,
        tempC: input.tempC,
        auditStatus: input.auditStatus || 'PANNE',
        statutTraitement: 'NOUVEAU',
        source: 'DESKTOP',
        pbFrigo: input.auditStatus ? input.auditStatus !== 'CONFORME' : true,
        dmd: false,
        sendFrigoriste: false,
        sendSociete: false,
        traite: input.auditStatus === 'CONFORME',
        latitude: input.latitude,
        longitude: input.longitude,
        gpsAlternatif: gpsUrl || undefined,
        periodeJours: 0,
      }

      createdAction = newAction
      return [newAction, ...list]
    })

    revalidatePath('/admin/mdf')
    return createdAction
  } catch (err) {
    console.error('Error reporting new fridge breakdown:', err)
    return null
  }
}
