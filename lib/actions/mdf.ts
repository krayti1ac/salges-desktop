'use server'

import { revalidatePath } from 'next/cache'
import { getCandidateFilePaths, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'
import type { MdfActionItem } from '@/app/admin/mdf/page'

const FILENAME = 'shared-frigo-breakdowns.json'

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
    const list = await getMdfActions()
    const idx = list.findIndex((a) => a.id === action.id)
    if (idx >= 0) {
      list[idx] = action
    } else {
      list.unshift(action)
    }

    const paths = getCandidateFilePaths(FILENAME, 'lib/data/shared-frigo-breakdowns.json')
    for (const p of paths) {
      await writeJsonAtomically(p, list)
    }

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
    const list = await getMdfActions()
    const idx = list.findIndex((a) => a.id === id)
    if (idx === -1) return false

    list[idx] = {
      ...list[idx],
      ...updates,
      traite: updates.traite !== undefined ? updates.traite : list[idx].traite,
    }

    if (updates.traite && !list[idx].dateReparation) {
      list[idx].dateReparation = new Date().toISOString().slice(0, 10)
    }

    const paths = getCandidateFilePaths(FILENAME, 'lib/data/shared-frigo-breakdowns.json')
    for (const p of paths) {
      await writeJsonAtomically(p, list)
    }

    revalidatePath('/admin/mdf')
    return true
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
  modeleFrigo?: string
  obsFrigo: string
  latitude?: number
  longitude?: number
}): Promise<MdfActionItem | null> {
  try {
    const list = await getMdfActions()
    const nextId = list.reduce((max, a) => Math.max(max, a.id || 0), 0) + 1

    const newAction: MdfActionItem = {
      id: nextId,
      dateAction: new Date().toISOString().slice(0, 10),
      refClient: input.refClient,
      clientNom: input.clientNom,
      clientTel: input.clientTel || '',
      clientAdresse: input.clientAdresse || '',
      secteur: input.secteur || 'ART.N',
      vendeur: input.vendeur || '',
      vendeurTel: input.vendeurTel || '',
      codeFrigo: input.codeFrigo || `MDF-${String(Math.floor(1000 + Math.random() * 9000))}`,
      modeleFrigo: input.modeleFrigo || 'FRIGO DANONE VITRINE',
      obsFrigo: input.obsFrigo,
      pbFrigo: true,
      dmd: true,
      sendFrigoriste: false,
      sendSociete: false,
      traite: false,
      latitude: input.latitude,
      longitude: input.longitude,
      periodeJours: 0,
    }

    list.unshift(newAction)

    const paths = getCandidateFilePaths(FILENAME, 'lib/data/shared-frigo-breakdowns.json')
    for (const p of paths) {
      await writeJsonAtomically(p, list)
    }

    revalidatePath('/admin/mdf')
    return newAction
  } catch (err) {
    console.error('Error reporting new fridge breakdown:', err)
    return null
  }
}
