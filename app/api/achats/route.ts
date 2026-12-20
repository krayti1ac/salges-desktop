import { NextResponse } from 'next/server'
import { getCandidateFilePaths, getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'
import { createClient } from '@/lib/supabase/server'
import { ensureArticleExistsFromPurchaseLine } from '@/lib/actions/shared-articles'
import { DANONE_SUPPLIER_CATALOG } from '@/lib/danone-supplier-catalog'

export interface PurchaseLineRecord {
  id: string
  articleCode: string
  ref?: string
  codeFrns?: string
  articleName: string
  prixUnitaire: number
  emballage: string
  qteEmb: number
  manque: number
  uniteEmb: number
  qteTotal: number
  remise: number
  montant: number
}

export interface EmballageTracking {
  casier24: number
  d40Haut: number
  cPlf: number
  casierTetra: number
  paletteBois: number
  cALait: number
}

export interface PurchaseDocumentRecord {
  id: string
  docType: 'BL_ACHAT' | 'RECEPTION_IMP' | 'AVOIR_FOURN' | 'FACTURE_ACHAT' | 'BC_FOURN'
  bonReception: string
  nFacture: string
  fournisseur: string
  chauffeur: string
  dateAchat: string
  due_date?: string | null
  agency: string
  lines: PurchaseLineRecord[]
  embRecus: EmballageTracking
  embManque: EmballageTracking
  prixEmballage?: {
    prix1?: number
    prix2?: number
    prix3?: number
    prix4?: number
    prix5?: number
    prix6?: number
    prix7?: number
  }
  totalQte: number
  totalRemise: number
  totalMontant: number
  createdAt: string
  updatedAt: string
}

const ACHATS_FILE = 'shared-achats-data.json'

const SEED_ACHATS: PurchaseDocumentRecord[] = [
  {
    id: 'ACH-2026-001',
    docType: 'RECEPTION_IMP',
    bonReception: '26/1584445',
    nFacture: '26/9256358',
    fournisseur: 'Centrale laitiére',
    chauffeur: 'NADOR .IHADDADENE',
    dateAchat: '2026-10-30',
    agency: 'DEPOT',
    lines: [
      {
        id: 'L-1',
        articleCode: '1040',
        articleName: 'LAIT UHT ENTIER SALIM 1L SQUARE',
        prixUnitaire: 10.1,
        emballage: 'Pack',
        qteEmb: 3520,
        manque: 0,
        uniteEmb: 6,
        qteTotal: 21120,
        remise: 33063.36,
        montant: 180248.64,
      },
    ],
    embRecus: {
      casier24: 0,
      d40Haut: 0,
      cPlf: 0,
      casierTetra: 0,
      paletteBois: 22,
      cALait: 0,
    },
    embManque: {
      casier24: 0,
      d40Haut: 0,
      cPlf: 0,
      casierTetra: 0,
      paletteBois: 0,
      cALait: 0,
    },
    totalQte: 21120,
    totalRemise: 33063.36,
    totalMontant: 180248.64,
    createdAt: '2026-10-30T08:00:00.000Z',
    updatedAt: '2026-10-30T08:00:00.000Z',
  },
]

const CATALOG_BY_CODE = new Map(DANONE_SUPPLIER_CATALOG.map((c) => [c.codeInterne, c]))
const CATALOG_BY_DESIG = new Map(DANONE_SUPPLIER_CATALOG.map((c) => [c.designation, c]))
const CATALOG_BY_REF = new Map(DANONE_SUPPLIER_CATALOG.map((c) => [c.refUsine.toLowerCase(), c]))

function formatRefCode(val?: string): string {
  if (!val) return ''
  const trimmed = val.trim()
  if (/^\d{4,5}$/.test(trimmed)) {
    return `C${trimmed}`
  }
  return trimmed
}

export async function GET() {
  const paths = getCandidateFilePaths(ACHATS_FILE)
  const rawRecords = await readJsonSafely<PurchaseDocumentRecord[]>(paths, SEED_ACHATS)
  const records = rawRecords.map((r) => ({
    ...r,
    lines: (r.lines || []).map((l) => {
      const cat =
        (l.articleCode ? CATALOG_BY_CODE.get(l.articleCode) : undefined) ||
        (l.articleName ? CATALOG_BY_DESIG.get(l.articleName) : undefined)
      const rawRef = l.ref || l.codeFrns || cat?.refUsine || l.articleCode || ''
      const ref = formatRefCode(rawRef)
      return {
        ...l,
        ref,
        codeFrns: ref,
      }
    }),
  }))
  return NextResponse.json({ records })
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<PurchaseDocumentRecord>

    if (!body.bonReception?.trim()) {
      return NextResponse.json(
        { error: 'رقم وصل الاستلام (N° Bon Réception) إجباري' },
        { status: 400 }
      )
    }

    const paths = getCandidateFilePaths(ACHATS_FILE)
    const current = await readJsonSafely<PurchaseDocumentRecord[]>(paths, SEED_ACHATS)

    const now = new Date().toISOString()
    const cleanLines: PurchaseLineRecord[] = (body.lines || [])
      .filter((l) => l.articleName && l.articleName.trim() !== '')
      .map((l, i) => {
        const qteEmb = Number(l.qteEmb) || 0
        const uniteEmb = Number(l.uniteEmb) || 1
        const manque = Number(l.manque) || 0
        const prixUnitaire = Number(l.prixUnitaire) || 0
        const remise = Number(l.remise) || 0
        const qteTotal = qteEmb * uniteEmb + manque
        const montant = Number((qteTotal * prixUnitaire - remise).toFixed(2))
        const cat =
          (l.articleCode ? CATALOG_BY_CODE.get(l.articleCode) : undefined) ||
          (l.articleName ? CATALOG_BY_DESIG.get(l.articleName) : undefined) ||
          (l.ref ? CATALOG_BY_REF.get(l.ref.toLowerCase()) : undefined)
        const resolvedCode = l.articleCode || cat?.codeInterne || ''
        const rawRef = l.ref || l.codeFrns || cat?.refUsine || resolvedCode || ''
        const resolvedRef = formatRefCode(rawRef)
        return {
          id: l.id || `L-${Date.now()}-${i}`,
          articleCode: resolvedCode,
          ref: resolvedRef,
          codeFrns: resolvedRef,
          articleName: l.articleName,
          prixUnitaire,
          emballage: l.emballage || 'Pack',
          qteEmb,
          manque,
          uniteEmb,
          qteTotal,
          remise,
          montant,
        }
      })

    // إضافة الأصناف الجديدة الواردة في الوصل أو الفاتورة تلقائياً إلى جدول المواد (Articles)
    for (const line of cleanLines) {
      try {
        await ensureArticleExistsFromPurchaseLine(
          {
            articleCode: line.articleCode,
            ref: line.ref,
            codeFrns: line.ref,
            articleName: line.articleName,
            prixUnitaire: line.prixUnitaire,
            uniteEmb: line.uniteEmb,
            qteTotal: line.qteTotal,
          },
          body.fournisseur
        )
      } catch {}
    }

    const totalQte = cleanLines.reduce((acc, l) => acc + l.qteTotal, 0)
    const totalRemise = Number(cleanLines.reduce((acc, l) => acc + l.remise, 0).toFixed(2))
    const totalMontant = Number(cleanLines.reduce((acc, l) => acc + l.montant, 0).toFixed(2))

    const targetBon = body.bonReception.trim()
    const targetFac = (body.nFacture || '').trim()

    // 1. فحص هل يتم تعديل سجل قائم تم فتحه بالنموذج مسبقاً (حسب المعرف الصريح ID)
    const existingByIdIdx = body.id ? current.findIndex((r) => r.id === body.id) : -1

    if (existingByIdIdx >= 0) {
      // تعديل الوثيقة القائمة نفسها
      const record: PurchaseDocumentRecord = {
        ...current[existingByIdIdx],
        docType: body.docType || current[existingByIdIdx].docType,
        bonReception: targetBon,
        nFacture: targetFac,
        fournisseur: body.fournisseur || current[existingByIdIdx].fournisseur,
        chauffeur: body.chauffeur || current[existingByIdIdx].chauffeur,
        dateAchat: body.dateAchat || current[existingByIdIdx].dateAchat,
        due_date: body.due_date ?? current[existingByIdIdx].due_date ?? null,
        agency: body.agency || current[existingByIdIdx].agency,
        lines: cleanLines,
        embRecus: body.embRecus || current[existingByIdIdx].embRecus,
        embManque: body.embManque || current[existingByIdIdx].embManque,
        prixEmballage: body.prixEmballage || current[existingByIdIdx].prixEmballage,
        totalQte,
        totalRemise,
        totalMontant,
        updatedAt: now,
      }
      current[existingByIdIdx] = record
      await writeJsonAtomically(getSharedFilePath(ACHATS_FILE), current)
      return NextResponse.json({ success: true, record, records: current })
    }

    // 2. إذا كانت وثيقة محملة مسبقاً (نفس رقم الفاتورة أو وصل التسليم):
    // التعديل والتحديث بدلاً من التجاهل، وتثبيت التعديل في السجل القائم
    const dupIdx = current.findIndex((r) => {
      const matchBon = targetBon !== '' && r.bonReception && r.bonReception.trim().toLowerCase() === targetBon.toLowerCase()
      const matchFac = targetFac !== '' && r.nFacture && r.nFacture.trim().toLowerCase() === targetFac.toLowerCase()
      return matchBon || matchFac
    })

    if (dupIdx >= 0) {
      const existing = current[dupIdx]
      const updatedRecord: PurchaseDocumentRecord = {
        ...existing,
        docType: body.docType || existing.docType,
        bonReception: targetBon || existing.bonReception,
        nFacture: targetFac || existing.nFacture,
        fournisseur: body.fournisseur || existing.fournisseur,
        chauffeur: body.chauffeur || existing.chauffeur,
        dateAchat: body.dateAchat || existing.dateAchat,
        due_date: body.due_date ?? existing.due_date ?? null,
        agency: body.agency || existing.agency,
        lines: cleanLines.length > 0 ? cleanLines : existing.lines,
        embRecus: body.embRecus || existing.embRecus,
        embManque: body.embManque || existing.embManque,
        prixEmballage: body.prixEmballage || existing.prixEmballage,
        totalQte: cleanLines.length > 0 ? totalQte : existing.totalQte,
        totalRemise: cleanLines.length > 0 ? totalRemise : existing.totalRemise,
        totalMontant: cleanLines.length > 0 ? totalMontant : existing.totalMontant,
        updatedAt: now,
      }
      current[dupIdx] = updatedRecord
      await writeJsonAtomically(getSharedFilePath(ACHATS_FILE), current)
      return NextResponse.json({
        success: true,
        updated: true,
        message: `تم تحديث وتعديل بيانات الفاتورة/الوصل المسجل مسبقاً (${updatedRecord.bonReception || updatedRecord.nFacture}) بنجاح`,
        record: updatedRecord,
        records: current,
      })
    }

    const record: PurchaseDocumentRecord = {
      id: body.id || `ACH-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      docType: body.docType || 'RECEPTION_IMP',
      bonReception: targetBon,
      nFacture: targetFac,
      fournisseur: body.fournisseur || 'Centrale laitiére',
      chauffeur: body.chauffeur || 'NADOR .IHADDADENE',
      dateAchat: body.dateAchat || now.split('T')[0],
      due_date: body.due_date || null,
      agency: body.agency || 'DEPOT',
      lines: cleanLines,
      embRecus: body.embRecus || {
        casier24: 0,
        d40Haut: 0,
        cPlf: 0,
        casierTetra: 0,
        paletteBois: 0,
        cALait: 0,
      },
      embManque: body.embManque || {
        casier24: 0,
        d40Haut: 0,
        cPlf: 0,
        casierTetra: 0,
        paletteBois: 0,
        cALait: 0,
      },
      prixEmballage: body.prixEmballage,
      totalQte,
      totalRemise,
      totalMontant,
      createdAt: now,
      updatedAt: now,
    }

    current.unshift(record)

    await writeJsonAtomically(getSharedFilePath(ACHATS_FILE), current)

    try {
      const supabase = await createClient()
      for (const line of cleanLines) {
        if (!line.articleCode) continue
        const { data: prod } = await supabase
          .from('products')
          .select('id, stock')
          .eq('code', line.articleCode)
          .single()

        if (prod) {
          const prevStock = Number(prod.stock) || 0
          const delta = record.docType === 'AVOIR_FOURN' ? -line.qteTotal : line.qteTotal
          const newStock = Math.max(0, prevStock + delta)

          await supabase
            .from('products')
            .update({ stock: newStock, updated_at: now })
            .eq('id', prod.id)
        }
      }
    } catch {
      // في حال العمل في الوضع المحلي Offline يستمر الحفظ في JSON بنجاح
    }

    return NextResponse.json({ success: true, record, records: current })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : ' خطأ أثناء حفظ فاتورة الشراء' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) {
    return NextResponse.json({ error: 'المعرف مطلوب' }, { status: 400 })
  }

  const paths = getCandidateFilePaths(ACHATS_FILE)
  const current = await readJsonSafely<PurchaseDocumentRecord[]>(paths, SEED_ACHATS)
  const filtered = current.filter((r) => r.id !== id)

  await writeJsonAtomically(getSharedFilePath(ACHATS_FILE), filtered)
  return NextResponse.json({ success: true, records: filtered })
}
