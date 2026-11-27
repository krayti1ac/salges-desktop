import { NextResponse } from 'next/server'
import { getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'
import {
  SEED_BONS_EMBALLAGE,
  SEED_EMBALLAGE_DOCUMENTS,
  type BonEmballageItem,
  type EmballageGeneralDocument,
} from '@/lib/msAccessEmballageRetourEngine'

const FILE_NAME = 'shared-emballages-saisie.json'

interface StoredEmballageSaisie {
  documents: EmballageGeneralDocument[]
  bonsEmballage: BonEmballageItem[]
  updatedAt?: string
}

export async function GET() {
  try {
    const filePath = getSharedFilePath(FILE_NAME)
    const raw = await readJsonSafely<StoredEmballageSaisie | EmballageGeneralDocument[]>(
      filePath,
      {
        documents: SEED_EMBALLAGE_DOCUMENTS,
        bonsEmballage: SEED_BONS_EMBALLAGE,
      }
    )

    // Compatibilité avec l'ancien format tableau ou un fichier MVP à 4 documents
    if (Array.isArray(raw)) {
      const documents = raw.length >= SEED_EMBALLAGE_DOCUMENTS.length ? raw : SEED_EMBALLAGE_DOCUMENTS
      return NextResponse.json({
        success: true,
        documents,
        bonsEmballage: SEED_BONS_EMBALLAGE,
      })
    }

    const documents =
      Array.isArray(raw?.documents) && raw.documents.length > 0
        ? raw.documents
        : SEED_EMBALLAGE_DOCUMENTS

    const bonsEmballage =
      Array.isArray(raw?.bonsEmballage) && raw.bonsEmballage.length > 0
        ? raw.bonsEmballage
        : SEED_BONS_EMBALLAGE

    return NextResponse.json({
      success: true,
      documents,
      bonsEmballage,
      updatedAt: raw?.updatedAt || null,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to read' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const documents = body?.documents
    const bonsEmballage = body?.bonsEmballage

    if (!Array.isArray(documents)) {
      return NextResponse.json({ error: 'Array of documents required' }, { status: 400 })
    }

    const filePath = getSharedFilePath(FILE_NAME)
    let existingBons: BonEmballageItem[] = SEED_BONS_EMBALLAGE
    if (!Array.isArray(bonsEmballage)) {
      const prev = await readJsonSafely<StoredEmballageSaisie | EmballageGeneralDocument[]>(filePath, {
        documents: SEED_EMBALLAGE_DOCUMENTS,
        bonsEmballage: SEED_BONS_EMBALLAGE,
      })
      if (!Array.isArray(prev) && Array.isArray(prev?.bonsEmballage)) {
        existingBons = prev.bonsEmballage
      }
    }

    const payload: StoredEmballageSaisie = {
      documents,
      bonsEmballage: Array.isArray(bonsEmballage) ? bonsEmballage : existingBons,
      updatedAt: new Date().toISOString(),
    }

    await writeJsonAtomically(filePath, payload)

    return NextResponse.json({
      success: true,
      count: documents.length,
      bonsCount: payload.bonsEmballage.length,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to save' }, { status: 500 })
  }
}
