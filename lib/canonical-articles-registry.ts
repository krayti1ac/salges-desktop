import fs from 'fs'
import { getSharedFilePath } from '@/lib/shared-paths'
import { DANONE_SUPPLIER_CATALOG } from '@/lib/danone-supplier-catalog'
import { T01_ARTICLES_COMMANDE_CATALOG } from '@/lib/msAccessCommandesTourneesEngine'
import { SEED_T01_ARTICLES } from '@/lib/msAccessT01ArticlesEngine'

export interface CanonicalArticleInfo {
  code: string
  ref: string
  designation: string
  pu: number
  packagingQty: number
  category: string
}

export interface CanonicalArticleMasterRecord extends CanonicalArticleInfo {
  altRefs?: string[]
  posName?: string
  pa?: number
  pmp?: number
  tva?: number
  codeEmballage?: string
  ordre?: number
  supplierId?: string | null
  supplierName?: string | null
}

interface BuiltRegistry {
  cacheKey: string
  byCode: Map<string, CanonicalArticleMasterRecord>
  refToCode: Map<string, string>
}

const BASELINE_ACCESS_ARTICLES: CanonicalArticleMasterRecord[] = [
  { code: '1010', ref: 'C1035', altRefs: ['C103', 'C1031'], designation: 'LP SALIM ELO 47CL', pu: 3.7, packagingQty: 24, category: 'LAIT', codeEmballage: 'CASIER 24' },
  { code: '1011', ref: 'C1102', altRefs: ['C110', 'C1104'], designation: 'LAIT DEMI-ECREME 200ML', pu: 2.25, packagingQty: 24, category: 'LAIT', codeEmballage: 'Casier Tetra' },
  { code: '1022', ref: 'C1180', altRefs: ['C118', 'C1182'], designation: 'CENTRALE JIBI *24', pu: 3.55, packagingQty: 24, category: 'LAIT', codeEmballage: 'Casier Tetra' },
  { code: '1030', ref: 'C1005', altRefs: ['C100', 'C1003'], designation: 'LAIT DE CROISSANCE 500ML', pu: 8.3572, packagingQty: 24, category: 'UHT', codeEmballage: 'Casier Tetra' },
  { code: '1040', ref: 'C1187', altRefs: ['C1192'], designation: 'SALIM 1L ENTIER', pu: 10.1, packagingQty: 6, category: 'UHT', codeEmballage: 'Pack' },
  { code: '1041', ref: 'C1192', altRefs: ['C1190'], designation: 'LAIT UHT ENTIER SALIM 1L SQUAR', pu: 10.1, packagingQty: 6, category: 'UHT', codeEmballage: 'Pack' },
  { code: '1050', ref: 'C1189', altRefs: ['C1181'], designation: 'SALIM 1/2L ENTIER', pu: 5.5, packagingQty: 12, category: 'UHT', codeEmballage: 'Pack' },
  { code: '1070', ref: 'C1267', altRefs: ['C1260'], designation: 'DANONE MAX 250G', pu: 3.47, packagingQty: 24, category: 'YAOURT', codeEmballage: 'D40 HAUT' },
  { code: '1080', ref: 'C1223', altRefs: ['C1222', 'C1303'], designation: 'DANONE A BOIRE 170G', pu: 3.05, packagingQty: 24, category: 'YAOURT', codeEmballage: 'D40 HAUT' },
  { code: '1111', ref: 'C1111', altRefs: [], designation: 'DANAO 240ML', pu: 3.05, packagingQty: 12, category: 'BOISSON' },
  { code: '1160', ref: 'C2001', altRefs: [], designation: 'JAMILA GRENADINE 165G', pu: 2.2, packagingQty: 24, category: 'YAOURT', codeEmballage: 'CASIER 24' },
  { code: '1161', ref: 'C2041', altRefs: ['C2040'], designation: 'JAMILA ELOPAK 440G', pu: 5.2, packagingQty: 12, category: 'LAIT', codeEmballage: 'CASIER 24' },
  { code: '1170', ref: 'C1170', altRefs: [], designation: 'JAMILA CUP 220G', pu: 3.47, packagingQty: 12, category: 'YAOURT' },
  { code: '1180', ref: 'C2043', altRefs: [], designation: 'JAMILA MINI 75G', pu: 1.3, packagingQty: 30, category: 'YAOURT' },
  { code: '1191', ref: 'C1191', altRefs: [], designation: 'DANONE ASSIL 110G', pu: 2.2, packagingQty: 16, category: 'YAOURT' },
  { code: '1200', ref: 'C3493', altRefs: ['C1200', 'C3490'], designation: 'RAIBI JAMILA 170G', pu: 2.5, packagingQty: 24, category: 'YAOURT' },
  { code: '1210', ref: 'C3484', altRefs: ['C1210'], designation: 'YAWMI FRAISE 110G', pu: 2.0, packagingQty: 16, category: 'YAOURT' },
  { code: '1220', ref: 'C3102', altRefs: ['C1220'], designation: 'YAWMI BANANE 110G', pu: 2.0, packagingQty: 16, category: 'YAOURT' },
  { code: '1230', ref: 'C3331', altRefs: ['C1230', 'C3330'], designation: 'ACTIVIA 110G', pu: 2.6, packagingQty: 16, category: 'YAOURT', codeEmballage: 'D40 HAUT' },
  { code: '1251', ref: 'C3366', altRefs: ['C1251', 'C3360'], designation: 'ACTIVIA A BOIRE 240ML', pu: 4.3, packagingQty: 12, category: 'BOISSON' },
  { code: '1290', ref: 'C6505', altRefs: ['C1290', 'C6500'], designation: 'DANETTE CREME CHOC 80G', pu: 2.2, packagingQty: 16, category: 'DESSERT', codeEmballage: 'C.PLF' },
  { code: '1300', ref: 'C6528', altRefs: ['C1300'], designation: 'DANETTE FLAN CARA 80G', pu: 2.2, packagingQty: 16, category: 'DESSERT' },
  { code: '1340', ref: 'C7033', altRefs: ['C1340', 'C7070'], designation: 'DANINO FRAISE 45G', pu: 1.33, packagingQty: 24, category: 'YAOURT' },
  { code: '1380', ref: 'C8018', altRefs: ['C1380'], designation: 'SALIM LBEN SACHET 440G', pu: 3.5, packagingQty: 20, category: 'LAIT', codeEmballage: 'C. A LAIT' },
  { code: '1420', ref: 'F9220', altRefs: ['C1420'], designation: 'JEBLI 190G 12', pu: 13.0, packagingQty: 12, category: 'FROMAGE', codeEmballage: 'D40 HAUT' },
]

let cachedRegistry: BuiltRegistry | null = null

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function stripCodePrefix(designation: string, code: string): string {
  const raw = String(designation || '').trim()
  if (!raw || !code) return raw
  const stripped = raw.replace(new RegExp(`^${escapeRegExp(code)}\\s+`), '').trim()
  return stripped || raw
}

function getFileSignature(filePath: string): { exists: boolean; mtimeMs: number } {
  try {
    if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
      return { exists: false, mtimeMs: -1 }
    }
    const stat = fs.statSync(/*turbopackIgnore: true*/ filePath)
    return { exists: true, mtimeMs: stat.mtimeMs }
  } catch {
    return { exists: false, mtimeMs: -1 }
  }
}

function registerRef(
  refToCode: Map<string, string>,
  rawRef: string | undefined | null,
  code: string,
  overwrite = false
): void {
  const upper = String(rawRef || '').trim().toUpperCase()
  if (!upper || !code) return
  if (overwrite || !refToCode.has(upper)) {
    refToCode.set(upper, code)
  }
}

function getOrBuildRegistry(): BuiltRegistry {
  const imagesPath = getSharedFilePath('shared-article-images.json')
  const yocomPath = getSharedFilePath('shared-articles-yocom.json')
  const imagesSig = getFileSignature(imagesPath)
  const yocomSig = getFileSignature(yocomPath)
  const cacheKey = `${imagesPath}:${imagesSig.mtimeMs}|${yocomPath}:${yocomSig.mtimeMs}`

  if (cachedRegistry && cachedRegistry.cacheKey === cacheKey) {
    return cachedRegistry
  }

  const byCode = new Map<string, CanonicalArticleMasterRecord>()
  const refToCode = new Map<string, string>()

  // Layer 2a: Danone supplier catalog
  for (const entry of DANONE_SUPPLIER_CATALOG) {
    const code = String(entry.codeInterne || '').trim()
    const ref = String(entry.refUsine || '').trim()
    if (!code) continue
    const altRefs = entry.altRefUsine ? [entry.altRefUsine] : []
    byCode.set(code, {
      code,
      ref: ref || code,
      altRefs,
      designation: entry.designation,
      pu: Number(entry.puBrut || 0),
      packagingQty: Number(entry.uniteEmb || 1) > 0 ? Number(entry.uniteEmb) : 12,
      category: entry.codeEmballage === '335' ? 'LAIT' : 'DANONE',
      tva: Number(entry.tauxTva || 0),
      codeEmballage: entry.emballageAccess,
      supplierName: 'Centrale laitiére',
    })
    registerRef(refToCode, ref, code, true)
    if (entry.altRefUsine) {
      registerRef(refToCode, entry.altRefUsine, code, false)
    }
  }

  // Layer 2b: T01 Commandes & Articles seeds (fills any gaps without overriding full C-codes)
  for (const item of T01_ARTICLES_COMMANDE_CATALOG) {
    const ref = String(item.codeArticle || '').trim()
    if (!ref) continue
    const mappedCode = refToCode.get(ref.toUpperCase())
    if (!mappedCode && !byCode.has(ref)) {
      byCode.set(ref, {
        code: ref,
        ref,
        altRefs: [],
        designation: item.article,
        pu: Number(item.prixUnitaire || 0),
        pa: Number(item.prixAchat || 0),
        packagingQty: Number(item.uniteEmballage || 1) > 0 ? Number(item.uniteEmballage) : 12,
        category: item.nomCategorie || item.codeCategorie || 'DANONE',
        codeEmballage: item.codeEmballage,
        ordre: item.ord,
      })
      registerRef(refToCode, ref, ref, false)
    }
  }

  for (const item of SEED_T01_ARTICLES) {
    const ref = String(item.CodeArticle || '').trim()
    if (!ref) continue
    const mappedCode = refToCode.get(ref.toUpperCase())
    if (!mappedCode && !byCode.has(ref)) {
      byCode.set(ref, {
        code: ref,
        ref,
        altRefs: [],
        designation: item.Article,
        pu: Number(item.PrixUnitaire || 0),
        pa: Number(item.PrixAchat || 0),
        packagingQty: Number(item.UniteEmballage || 1) > 0 ? Number(item.UniteEmballage) : 12,
        category: item.CodeCategorie || item.CodeFamille || 'DANONE',
        tva: Number(item.TauxTVA || 0),
        codeEmballage: item.CodeEmballage,
        ordre: item.ord,
        supplierName: item.Codefournisseur,
      })
      registerRef(refToCode, ref, ref, false)
    }
  }

  // Layer 4/2 Canonical Baseline MS Access / Factory defaults
  for (const base of BASELINE_ACCESS_ARTICLES) {
    const existing = byCode.get(base.code)
    const mergedAltRefs = Array.from(
      new Set([
        ...(existing?.altRefs || []),
        ...(base.altRefs || []),
      ])
    )
    byCode.set(base.code, {
      ...existing,
      ...base,
      altRefs: mergedAltRefs,
      codeEmballage: base.codeEmballage || existing?.codeEmballage,
      tva: existing?.tva,
    })
    registerRef(refToCode, base.ref, base.code, true)
    for (const alt of mergedAltRefs) {
      // Only register alt if it doesn't collide with another SKU's primary ref
      const currentOwner = refToCode.get(alt.toUpperCase())
      if (!currentOwner || byCode.get(currentOwner)?.ref.toUpperCase() !== alt.toUpperCase()) {
        registerRef(refToCode, alt, base.code, false)
      }
    }
  }

  // Layer 3: YCOM catalog (shared-articles-yocom.json)
  if (yocomSig.exists) {
    try {
      const raw = fs.readFileSync(/*turbopackIgnore: true*/ yocomPath, 'utf8')
      const parsed = JSON.parse(raw.replace(/^\uFEFF/, ''))
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const code = String(item?.code || '').trim()
          const rawRef = String(item?.ref || '').trim().toUpperCase()
          if (!code) continue
          const existing = byCode.get(code)
          const yocomPkg = Number(item?.packagingQty || 0)
          if (existing) {
            existing.posName = existing.posName || String(item.posName || '')
            existing.pmp = existing.pmp ?? (Number(item.pmp) || undefined)
            existing.tva = existing.tva ?? (Number(item.tva) || undefined)
            if (existing.packagingQty <= 1 && yocomPkg > 1) {
              existing.packagingQty = yocomPkg
            }
            if (!existing.pu && Number(item.pu) > 0) {
              existing.pu = Number(item.pu)
            }
            if (rawRef && rawRef !== existing.ref.toUpperCase()) {
              existing.altRefs = Array.from(new Set([...(existing.altRefs || []), rawRef]))
              registerRef(refToCode, rawRef, code, false)
            }
          } else {
            const ref = rawRef || `C${code}`
            byCode.set(code, {
              code,
              ref,
              altRefs: [],
              designation: stripCodePrefix(String(item.designation || `Article ${code}`), code),
              posName: String(item.posName || ''),
              pu: Number(item.pu || 0),
              pmp: Number(item.pmp || 0) || undefined,
              tva: Number(item.tva || 0) || undefined,
              packagingQty: yocomPkg > 0 ? yocomPkg : 12,
              category: String(item.category || 'DANONE'),
            })
            registerRef(refToCode, ref, code, false)
          }
        }
      }
    } catch {
      // Non-fatal fallback
    }
  }

  // Layer 1: Live Articles Screen (shared-article-images.json)
  if (imagesSig.exists) {
    try {
      const raw = fs.readFileSync(/*turbopackIgnore: true*/ imagesPath, 'utf8')
      const parsed = JSON.parse(raw.replace(/^\uFEFF/, ''))
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const [entryKey, item] of Object.entries<Record<string, any>>(parsed)) {
          if (!item || typeof item !== 'object') continue
          const code = String(item.code || entryKey || '').trim()
          if (!code) continue
          const existing = byCode.get(code)
          const itemRef = String(item.ref || existing?.ref || code).trim()
          const itemCodeFrns = String(item.codeFrns || '').trim()
          const itemPkg = Number(item.packaging_qty || 0)
          const itemPu = Number(item.pu)
          const cleanDesig = stripCodePrefix(String(item.designation || existing?.designation || `Article ${code}`), code)

          // Preserve real MS Access / Danone multi-unit packagingQty (> 1) over legacy SQL DEFAULT 1
          const resolvedPackagingQty =
            itemPkg > 1
              ? itemPkg
              : existing && existing.packagingQty > 1
                ? existing.packagingQty
                : itemPkg > 0
                  ? itemPkg
                  : 1

          const nextRecord: CanonicalArticleMasterRecord = {
            ...existing,
            code,
            ref: itemRef || existing?.ref || code,
            altRefs: Array.from(
              new Set([
                ...(existing?.altRefs || []),
                ...(itemCodeFrns && itemCodeFrns.toUpperCase() !== itemRef.toUpperCase() ? [itemCodeFrns.toUpperCase()] : []),
              ])
            ),
            designation: cleanDesig,
            pu: Number.isFinite(itemPu) && itemPu > 0 ? itemPu : (existing?.pu ?? 0),
            packagingQty: resolvedPackagingQty,
            category: String(item.category || existing?.category || 'DANONE').trim(),
            ordre: item.ordre !== undefined ? Number(item.ordre) : existing?.ordre,
            supplierId: item.supplierId ?? existing?.supplierId ?? null,
            supplierName: item.supplierName ?? existing?.supplierName ?? null,
          }

          byCode.set(code, nextRecord)

          // Register ref without hijacking another canonical SKU's primary ref
          for (const candidateRef of [itemRef, itemCodeFrns]) {
            const upperRef = candidateRef.toUpperCase()
            if (!upperRef) continue
            const currentOwner = refToCode.get(upperRef)
            if (!currentOwner || currentOwner === code || currentOwner === upperRef) {
              refToCode.set(upperRef, code)
            }
          }
        }
      }
    } catch {
      // Non-fatal fallback
    }
  }

  cachedRegistry = { cacheKey, byCode, refToCode }
  return cachedRegistry
}

export function resolveCanonicalArticle(
  codeOrRef?: string | null,
  designationHint?: string
): CanonicalArticleInfo {
  const { byCode, refToCode } = getOrBuildRegistry()
  const clean = String(codeOrRef || '').trim().replace(/^prod-/i, '').replace(/^trk-/i, '')
  const upper = clean.toUpperCase()

  const direct = byCode.get(clean) || byCode.get(upper)
  if (direct) {
    return {
      code: direct.code,
      ref: direct.ref,
      designation: direct.designation,
      pu: direct.pu,
      packagingQty: direct.packagingQty,
      category: direct.category,
    }
  }

  const mappedCode = refToCode.get(upper)
  if (mappedCode) {
    const mapped = byCode.get(mappedCode)
    if (mapped) {
      return {
        code: mapped.code,
        ref: mapped.ref,
        designation: mapped.designation,
        pu: mapped.pu,
        packagingQty: mapped.packagingQty,
        category: mapped.category,
      }
    }
  }

  const fallbackCode = /^\d{4}$/.test(clean) ? clean : clean.replace(/^C/i, '')
  const fallbackRef = upper.startsWith('C') || upper.startsWith('F') ? upper : `C${fallbackCode}`

  return {
    code: fallbackCode || fallbackRef,
    ref: fallbackRef || fallbackCode,
    designation: designationHint || `Article ${clean}`,
    pu: 0,
    packagingQty: 12,
    category: 'DANONE',
  }
}

export function getCanonicalArticlesList(): CanonicalArticleMasterRecord[] {
  const { byCode } = getOrBuildRegistry()
  return Array.from(byCode.values()).sort((a, b) => {
    const oa = a.ordre ?? (parseFloat(a.code) || 999999)
    const ob = b.ordre ?? (parseFloat(b.code) || 999999)
    if (oa !== ob) return oa - ob
    return a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' })
  })
}

export function resetCanonicalArticlesRegistryCache(): void {
  cachedRegistry = null
}
