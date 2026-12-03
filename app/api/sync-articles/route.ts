import { NextResponse } from 'next/server'
import { getSharedFilePath, readJsonSafely } from '@/lib/shared-paths'
import { SEED_T00_FAMILLES } from '@/lib/msAccessFamillesEngine'
import { SEED_T01_ARTICLES } from '@/lib/msAccessT01ArticlesEngine'
import { DANONE_SUPPLIER_CATALOG } from '@/lib/danone-supplier-catalog'
import { resolveCanonicalArticle } from '@/lib/canonical-articles-registry'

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
    const yocomPath = getSharedFilePath('shared-articles-yocom.json')
    const [store, yocomList] = await Promise.all([
      readJsonSafely<Record<string, any>>(filePath, {}),
      readJsonSafely<Array<Record<string, any>>>(yocomPath, []),
    ])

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

    for (const d of DANONE_SUPPLIER_CATALOG) {
      const code = String(d.codeInterne || '').trim()
      if (!code) continue
      const canonical = resolveCanonicalArticle(code, d.designation)
      const existing = map.get(code)
      map.set(code, {
        code,
        ref: canonical.ref || d.refUsine || code,
        codeFrns: d.refUsine || canonical.ref || code,
        ordre: existing?.ordre ?? (parseFloat(code) || 999999),
        designation: canonical.designation || d.designation,
        pu: canonical.pu || Number(d.puBrut || 0),
        packaging_qty: Math.max(Number(d.uniteEmb || 1), canonical.packagingQty || 1),
        category: canonical.category || existing?.category || 'LAIT',
        stock: existing?.stock ?? 0,
        supplierId: existing?.supplierId ?? 'sup-danone',
        supplierName: existing?.supplierName ?? 'CENTRALE DANONE',
      })
    }

    if (Array.isArray(yocomList)) {
      for (const y of yocomList) {
        if (!y) continue
        const code = String(y.code || '').trim()
        if (!code) continue
        const existing = map.get(code)
        const canonical = resolveCanonicalArticle(code, String(y.designation || ''))
        const rawPkg = Number(y.packagingQty || 0)
        const bestPkg =
          existing && existing.packaging_qty > 1
            ? existing.packaging_qty
            : canonical.packagingQty > 1
              ? canonical.packagingQty
              : rawPkg > 0
                ? rawPkg
                : 1
        map.set(code, {
          code,
          ref: String(y.ref || existing?.ref || canonical.ref || code).trim(),
          codeFrns: String(existing?.codeFrns || y.ref || canonical.ref || code).trim(),
          ordre: existing?.ordre ?? (parseFloat(code) || 999999),
          designation: String(existing?.designation || y.designation || canonical.designation || code).trim(),
          pu: Number(existing?.pu || y.pu || canonical.pu || 0),
          packaging_qty: bestPkg,
          category: String(existing?.category || y.category || canonical.category || 'LAIT').trim(),
          stock: existing?.stock ?? 0,
          supplierId: existing?.supplierId ?? null,
          supplierName: existing?.supplierName ?? null,
        })
      }
    }

    if (store && typeof store === 'object') {
      for (const item of Object.values(store)) {
        if (!item) continue
        const code = String(item.code || item.ref || '').trim()
        if (!code) continue
        const existing = map.get(code)
        const canonical = resolveCanonicalArticle(code, String(item.designation || ''))
        const rawPkg = Number(item.packaging_qty || 0)
        const resolvedPkg =
          rawPkg > 1
            ? rawPkg
            : existing && existing.packaging_qty > 1
              ? existing.packaging_qty
              : canonical.packagingQty > 1
                ? canonical.packagingQty
                : rawPkg > 0
                  ? rawPkg
                  : 1
        map.set(code, {
          code,
          ref: String(item.ref || existing?.ref || canonical.ref || code).trim(),
          codeFrns: String(item.codeFrns || existing?.codeFrns || item.ref || canonical.ref || code).trim(),
          ordre: item.ordre !== undefined ? Number(item.ordre) : (existing?.ordre ?? (parseFloat(code) || 999999)),
          designation: String(item.designation || existing?.designation || canonical.designation || code).trim(),
          pu: item.pu !== undefined ? Number(item.pu) : (existing?.pu ?? canonical.pu ?? 0),
          packaging_qty: resolvedPkg,
          category: String(item.category || existing?.category || canonical.category || 'LAIT').trim(),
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
