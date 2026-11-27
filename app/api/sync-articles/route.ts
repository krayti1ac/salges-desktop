import { NextResponse } from 'next/server'
import { getSharedFilePath, readJsonSafely } from '@/lib/shared-paths'
import { SEED_T00_FAMILLES } from '@/lib/msAccessFamillesEngine'
import { SEED_T01_ARTICLES } from '@/lib/msAccessT01ArticlesEngine'

export interface SyncArticleItem {
  code: string
  ref: string
  codeFrns: string
  ordre: number
  designation: string
  pu: number
  packaging_qty: number
  category: string
  stock: number
  supplierId: string | null
  supplierName: string | null
}

export async function GET() {
  try {
    const filePath = getSharedFilePath('shared-article-images.json')
    const store = await readJsonSafely<Record<string, any>>(filePath, {})

    const map = new Map<string, SyncArticleItem>()

    for (const art of SEED_T01_ARTICLES) {
      const code = String(art.CodeArticle || '').trim()
      if (!code) continue
      map.set(code, {
        code,
        ref: code,
        codeFrns: code,
        ordre: Number(art.ord || 999),
        designation: art.Article,
        pu: Number(art.PrixUnitaire || 0),
        packaging_qty: Number(art.UniteEmballage || 1),
        category: art.CodeCategorie || art.CodeFamille || 'LAIT',
        stock: 0,
        supplierId: null,
        supplierName: art.Codefournisseur || null,
      })
    }

    if (store && typeof store === 'object') {
      for (const item of Object.values(store)) {
        if (!item) continue
        const code = String(item.code || item.ref || '').trim()
        if (!code) continue
        const existing = map.get(code)
        map.set(code, {
          code,
          ref: String(item.ref || existing?.ref || code).trim(),
          codeFrns: String(item.codeFrns || existing?.codeFrns || item.ref || code).trim(),
          ordre: item.ordre !== undefined ? Number(item.ordre) : (existing?.ordre ?? (parseFloat(code) || 999999)),
          designation: String(item.designation || existing?.designation || code).trim(),
          pu: item.pu !== undefined ? Number(item.pu) : (existing?.pu ?? 0),
          packaging_qty: Number(item.packaging_qty || existing?.packaging_qty || 1),
          category: String(item.category || existing?.category || 'LAIT').trim(),
          stock: Number(item.stock ?? existing?.stock ?? 0),
          supplierId: item.supplierId ?? existing?.supplierId ?? null,
          supplierName: item.supplierName ?? existing?.supplierName ?? null,
        })
      }
    }

    const articles = Array.from(map.values()).sort((a, b) => {
      if (a.ordre !== b.ordre) return a.ordre - b.ordre
      return a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' })
    })

    const familySet = new Set<string>()
    for (const f of SEED_T00_FAMILLES) {
      if (f.Famille) familySet.add(f.Famille)
    }
    for (const a of articles) {
      if (a.category) familySet.add(a.category)
    }

    return NextResponse.json({
      success: true,
      articles,
      families: Array.from(familySet),
      count: articles.length,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to load articles' }, { status: 500 })
  }
}
