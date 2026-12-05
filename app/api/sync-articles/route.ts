import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  getCandidateFilePaths,
  getSharedFilePath,
  readJsonSafely,
  updateJsonAtomically,
  writeJsonAtomically,
} from '@/lib/shared-paths'
import { SEED_T00_FAMILLES, type T00FamilleRecord } from '@/lib/msAccessFamillesEngine'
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
  imageUrl?: string | null
  codeBare?: string | null
  prixAchat?: number
  prixAchatHT?: number
  prixGrossiste?: number
  tauxTVA?: number
  suspendu?: boolean
}

interface StoredFamillesDoc {
  famillesT00?: T00FamilleRecord[]
  families?: string[]
  updatedAt?: string
}

export async function GET() {
  try {
    const filePath = getSharedFilePath('shared-article-images.json')
    const yocomPath = getSharedFilePath('shared-articles-yocom.json')
    const famillesPaths = getCandidateFilePaths('shared-familles.json')
    const [store, yocomList, famillesDoc] = await Promise.all([
      readJsonSafely<Record<string, any>>(filePath, {}),
      readJsonSafely<Array<Record<string, any>>>(yocomPath, []),
      readJsonSafely<StoredFamillesDoc>(famillesPaths, {}),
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
        codeBare: art.codebare || null,
        prixAchat: Number(art.PrixAchat || 0),
        prixAchatHT: Number(art.PrixAchatHT || 0),
        prixGrossiste: Number(art.PrixUnitaireG || 0),
        tauxTVA: Number(art.TauxTVA || 0),
        suspendu: Boolean(art.CodeSusp),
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
        if (!y || y.isActive === false) continue
        const code = String(y.code || '').trim()
        if (!code) continue
        const existing = map.get(code)
        const canonical = resolveCanonicalArticle(code, String(y.designation || ''))
        const rawPkg = Number(y.packagingQty || y.packaging_qty || 0)
        const bestPkg =
          rawPkg > 1
            ? rawPkg
            : existing && existing.packaging_qty > 1
              ? existing.packaging_qty
              : canonical.packagingQty > 1
                ? canonical.packagingQty
                : rawPkg > 0
                  ? rawPkg
                  : 1
        const yPu = Number(y.pu ?? 0)
        map.set(code, {
          code,
          ref: String(y.ref || existing?.ref || canonical.ref || code).trim(),
          codeFrns: String(y.ref || existing?.codeFrns || canonical.ref || code).trim(),
          ordre: y.ordre !== undefined ? Number(y.ordre) : (existing?.ordre ?? (parseFloat(code) || 999999)),
          designation: String(y.designation || existing?.designation || canonical.designation || code).trim(),
          pu: yPu > 0 ? yPu : Number(existing?.pu || canonical.pu || 0),
          packaging_qty: bestPkg,
          category: String(y.category || existing?.category || canonical.category || 'LAIT').trim(),
          stock: Number(y.stock ?? existing?.stock ?? 0),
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
          imageUrl: item.imageUrl ?? existing?.imageUrl ?? null,
          codeBare: item.codeBare ?? existing?.codeBare ?? null,
          prixAchat: item.prixAchat !== undefined ? Number(item.prixAchat) : existing?.prixAchat,
          prixAchatHT: item.prixAchatHT !== undefined ? Number(item.prixAchatHT) : existing?.prixAchatHT,
          prixGrossiste: item.prixGrossiste !== undefined ? Number(item.prixGrossiste) : existing?.prixGrossiste,
          tauxTVA: item.tauxTVA !== undefined ? Number(item.tauxTVA) : existing?.tauxTVA,
          suspendu: item.suspendu !== undefined ? Boolean(item.suspendu) : existing?.suspendu,
        })
      }
    }

    const articles = Array.from(map.values())
      .filter((a) => !a.suspendu)
      .sort((a, b) => {
        if (a.ordre !== b.ordre) return a.ordre - b.ordre
        return a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' })
      })

    const savedFamillesT00 =
      Array.isArray(famillesDoc?.famillesT00) && famillesDoc.famillesT00.length > 0
        ? famillesDoc.famillesT00
        : SEED_T00_FAMILLES

    const familySet = new Set<string>()
    for (const f of savedFamillesT00) {
      if (f?.Famille) familySet.add(String(f.Famille).trim())
    }
    if (Array.isArray(famillesDoc?.families)) {
      for (const f of famillesDoc.families) {
        const clean = String(f || '').trim()
        if (clean && clean !== '#') familySet.add(clean)
      }
    }
    for (const a of articles) {
      if (a.category) familySet.add(a.category)
    }

    return NextResponse.json({
      success: true,
      articles,
      allArticlesIncludingSuspended: Array.from(map.values()),
      families: Array.from(familySet),
      famillesT00: savedFamillesT00,
      count: articles.length,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to load articles' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const now = new Date().toISOString()

    // 1. Sync families (T00 Familles / salges_familles)
    if (Array.isArray(body?.famillesT00) || Array.isArray(body?.families)) {
      const famillesPath = getSharedFilePath('shared-familles.json')
      await updateJsonAtomically<StoredFamillesDoc>(famillesPath, {}, (current) => {
        const nextT00 = Array.isArray(body.famillesT00)
          ? (body.famillesT00 as T00FamilleRecord[])
          : current?.famillesT00
        const explicitNames = Array.isArray(body.families)
          ? body.families.map((f: any) => String(typeof f === 'string' ? f : f?.nom || f?.Famille || '').trim()).filter(Boolean)
          : current?.families || []
        const t00Names = Array.isArray(nextT00)
          ? nextT00.map((f) => String(f?.Famille || '').trim()).filter(Boolean)
          : []
        return {
          famillesT00: nextT00,
          families: Array.from(new Set([...t00Names, ...explicitNames])),
          updatedAt: now,
        }
      })
    }

    // 2. Sync article(s) into shared-article-images.json (and best-effort Supabase mirror)
    const rawItems: Array<Record<string, any>> = Array.isArray(body?.articles)
      ? body.articles
      : body?.article && typeof body.article === 'object'
        ? [body.article]
        : []

    if (rawItems.length > 0) {
      const filePath = getSharedFilePath('shared-article-images.json')
      await updateJsonAtomically<Record<string, any>>(filePath, {}, (current) => {
        const nextStore = { ...(current || {}) }
        for (const raw of rawItems) {
          if (!raw) continue
          const code = String(raw.code || raw.CodeArticle || raw.ref || '').trim()
          if (!code) continue
          const existing = nextStore[code] || {}
          nextStore[code] = {
            ...existing,
            code,
            ref: String(raw.ref || raw.CodeArticle || existing.ref || code).trim(),
            codeFrns: String(raw.codeFrns || raw.ref || raw.CodeArticle || existing.codeFrns || code).trim(),
            ordre: raw.ordre ?? raw.ord ?? existing.ordre ?? (parseFloat(code) || 999999),
            designation: String(raw.designation || raw.Article || existing.designation || code).trim(),
            pu: Number(raw.pu ?? raw.PrixUnitaire ?? existing.pu ?? 0),
            packaging_qty: Number(raw.packaging_qty ?? raw.UniteEmballage ?? existing.packaging_qty ?? 1) || 1,
            category: String(raw.category || raw.CodeCategorie || raw.CodeFamille || existing.category || 'LAIT').trim(),
            stock: Number(raw.stock ?? existing.stock ?? 0),
            supplierId: raw.supplierId ?? existing.supplierId ?? null,
            supplierName: raw.supplierName ?? raw.Codefournisseur ?? existing.supplierName ?? null,
            imageUrl: raw.imageUrl !== undefined ? raw.imageUrl : existing.imageUrl ?? null,
            codeBare: raw.codeBare ?? raw.codebare ?? existing.codeBare ?? null,
            prixAchat: raw.prixAchat ?? raw.PrixAchat ?? existing.prixAchat,
            prixAchatHT: raw.prixAchatHT ?? raw.PrixAchatHT ?? existing.prixAchatHT,
            prixGrossiste: raw.prixGrossiste ?? raw.PrixUnitaireG ?? existing.prixGrossiste,
            tauxTVA: raw.tauxTVA ?? raw.TauxTVA ?? existing.tauxTVA,
            suspendu: raw.suspendu !== undefined ? Boolean(raw.suspendu) : raw.CodeSusp !== undefined ? Boolean(raw.CodeSusp) : Boolean(existing.suspendu),
            updatedAt: now,
          }
        }
        return nextStore
      })

      // Best-effort mirror for single-item or small batch updates to Supabase products
      if (!process.env.NODE_TEST_CONTEXT && rawItems.length <= 20) {
        try {
          const supabase = await createClient()
          for (const raw of rawItems) {
            const code = String(raw.code || raw.CodeArticle || raw.ref || '').trim()
            if (!code) continue
            const des = String(raw.designation || raw.Article || code).trim()
            const pu = Number(raw.pu ?? raw.PrixUnitaire ?? 0)
            const pkg = Number(raw.packaging_qty ?? raw.UniteEmballage ?? 1) || 1
            const cat = String(raw.category || raw.CodeCategorie || raw.CodeFamille || 'LAIT').trim()
            await Promise.race([
              supabase.from('products').upsert(
                {
                  code,
                  name: des,
                  designation: des,
                  unit_price: pu,
                  pu,
                  price: pu,
                  ref: String(raw.ref || raw.CodeArticle || code).trim(),
                  packaging_qty: pkg,
                  category: cat,
                  is_active: raw.suspendu !== undefined ? !raw.suspendu : raw.CodeSusp !== undefined ? !raw.CodeSusp : true,
                },
                { onConflict: 'code' }
              ),
              new Promise((resolve) => setTimeout(resolve, 600)),
            ])
          }
        } catch {}
      }
    }

    if (body?.action === 'delete' && body?.code) {
      const targetCode = String(body.code).trim()
      const filePath = getSharedFilePath('shared-article-images.json')
      await updateJsonAtomically<Record<string, any>>(filePath, {}, (current) => {
        const nextStore = { ...(current || {}) }
        if (nextStore[targetCode]) {
          nextStore[targetCode] = { ...nextStore[targetCode], suspendu: true, updatedAt: now }
        } else {
          nextStore[targetCode] = { code: targetCode, ref: targetCode, designation: targetCode, pu: 0, packaging_qty: 1, category: 'LAIT', stock: 0, suspendu: true, updatedAt: now }
        }
        return nextStore
      })
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to sync articles' }, { status: 500 })
  }
}
