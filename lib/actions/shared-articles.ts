'use server'

import fs from 'fs/promises'
import path from 'path'
import { createClient } from '@/lib/supabase/server'
import { getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'
import { resolveCanonicalArticle } from '@/lib/canonical-articles-registry'

export interface SharedArticleRecord {
  code: string
  ref: string
  codeFrns?: string // كود المورد (CODE_Frns) مثل C1005 لـ LAIT DE CROISSANCE 500ML
  ordre?: number
  designation: string
  pu: number
  packaging_qty: number
  category: string
  stock: number
  imageUrl?: string | null
  /** Fournisseur principal de l'article (utilisé pour filtrer les articles dans les BL d'achat) */
  supplierId?: string | null
  supplierName?: string | null
  updatedAt: string
}

const SHARED_FILE_PATH = getSharedFilePath('shared-article-images.json')

async function readSharedStore(): Promise<Record<string, SharedArticleRecord>> {
  const store = await readJsonSafely<Record<string, SharedArticleRecord>>(SHARED_FILE_PATH, {})
  if (Object.keys(store || {}).length > 0) return store
  // Fallback: public file (Vercel deployment where shared dir is /tmp)
  try {
    const publicPath = path.join(process.cwd(), 'public', 'shared-article-images.json')
    const raw = await fs.readFile(publicPath, 'utf8')
    if (raw && raw.trim()) {
      const clean = raw.replace(/^\uFEFF/, '').trim()
      const parsed = JSON.parse(clean) as Record<string, SharedArticleRecord>
      if (Object.keys(parsed).length > 0) return parsed
    }
  } catch {}
  return store
}

async function writeSharedStore(store: Record<string, SharedArticleRecord>): Promise<void> {
  await writeJsonAtomically(SHARED_FILE_PATH, store)
}

export async function getSharedArticlesMap(): Promise<Record<string, SharedArticleRecord>> {
  return await readSharedStore()
}

export async function saveSharedArticle(input: {
  code: string
  ref: string
  codeFrns?: string
  ordre?: number
  designation: string
  pu: number
  packaging_qty: number
  category: string
  stock: number
  imageUrl?: string | null
  supplierId?: string | null
  supplierName?: string | null
}): Promise<{ success: boolean }> {
  const codeKey = (input.code || input.ref || '').trim()
  if (!codeKey) return { success: false }

  const store = await readSharedStore()
  const existing = store[codeKey]

  const parsedOrdre =
    input.ordre !== undefined
      ? input.ordre
      : existing?.ordre !== undefined
      ? existing.ordre
      : parseFloat(codeKey) || 999999

  store[codeKey] = {
    code: codeKey,
    ref: input.ref || existing?.ref || '',
    codeFrns: input.codeFrns || existing?.codeFrns || input.ref || '',
    ordre: parsedOrdre,
    designation: input.designation || existing?.designation || '',
    pu: input.pu ?? existing?.pu ?? 0,
    packaging_qty: input.packaging_qty || existing?.packaging_qty || 1,
    category: input.category || existing?.category || 'LAIT',
    stock: input.stock ?? existing?.stock ?? 50,
    imageUrl: input.imageUrl !== undefined ? input.imageUrl : existing?.imageUrl || null,
    supplierId: input.supplierId !== undefined ? input.supplierId : existing?.supplierId || null,
    supplierName: input.supplierName !== undefined ? input.supplierName : existing?.supplierName || null,
    updatedAt: new Date().toISOString(),
  }

  await writeSharedStore(store)

  // Also try updating Supabase products table (non-blocking with fast timeout)
  try {
    const supabase = await createClient()
    const cleanDesignation = input.designation.replace(new RegExp(`^${codeKey}\\s+`), '').trim()
    await Promise.race([
      supabase
        .from('products')
        .update({
          image_url: input.imageUrl || null,
          designation: cleanDesignation || input.designation,
          pu: input.pu,
          ref: input.ref,
          packaging_qty: input.packaging_qty,
          category: input.category,
        })
        .eq('code', codeKey),
      new Promise((resolve) => setTimeout(resolve, 800)),
    ])
  } catch {
    // Ignore Supabase errors; shared JSON file is already updated
  }

  return { success: true }
}

/**
 * فحص وإضافة الصنف تلقائياً إلى جدول المواد (Articles) عند استيراد Bon de Livraison أو Facture
 * إذا ظهر صنف جديد لم يكن مسجلاً، يتم إنشاؤه وحفظه تلقائياً
 */
export async function ensureArticleExistsFromPurchaseLine(
  line: {
    articleCode?: string
    ref?: string
    codeFrns?: string
    articleName: string
    prixUnitaire?: number
    uniteEmb?: number
    qteTotal?: number
  },
  supplierName?: string
): Promise<{ created: boolean; code: string }> {
  const store = await readSharedStore()
  const supplierRef = (line.ref || line.codeFrns || '').trim()
  const articleCode = (line.articleCode || '').trim()
  const articleName = (line.articleName || '').trim()

  if (!articleName && !articleCode && !supplierRef) {
    return { created: false, code: '' }
  }

  // 1. فحص هل الصنف موجود مسبقاً بالكود الداخلي أو كود المورد (REF) أو الاسم
  const existingKey = Object.keys(store).find((k) => {
    const item = store[k]
    if (articleCode && (item.code === articleCode || k === articleCode)) return true
    if (supplierRef && (item.ref === supplierRef || item.codeFrns === supplierRef)) return true
    if (articleName && item.designation.trim().toLowerCase() === articleName.toLowerCase()) return true
    return false
  })

  if (existingKey) {
    // الصنف موجود: نقوم بتحديث الرمز المرجعي REF إذا لم يكن مسجلاً
    if (supplierRef && (!store[existingKey].ref || store[existingKey].ref.startsWith('C1099'))) {
      store[existingKey].ref = supplierRef
      store[existingKey].updatedAt = new Date().toISOString()
      await writeSharedStore(store)
    }
    return { created: false, code: store[existingKey].code }
  }

  // 2. صنف جديد تماماً: إضافة الصنف تلقائياً إلى جدول المواد بالاعتماد على المرجع الموحد
  const canonical = resolveCanonicalArticle(articleCode || supplierRef, articleName)
  const newCode = articleCode || canonical.code || (supplierRef ? supplierRef.replace(/^C/i, '') : `10${Math.floor(10 + Math.random() * 89)}`)
  const linePkg = Number(line.uniteEmb) || 0
  const packagingQty = linePkg > 1 ? linePkg : (canonical.packagingQty > 1 ? canonical.packagingQty : 1)
  const pu = Number(line.prixUnitaire) || canonical.pu || 0
  const stock = Number(line.qteTotal) || 0

  await saveSharedArticle({
    code: newCode,
    ref: supplierRef || canonical.ref || `C${newCode}`,
    ordre: parseFloat(newCode) || 999999,
    designation: articleName || canonical.designation || `Article ${newCode}`,
    pu,
    packaging_qty: packagingQty,
    category: articleName.toUpperCase().includes('LAIT') ? 'LAIT' : (canonical.category || 'FROMAGE'),
    stock,
    supplierName: supplierName || 'Centrale laitiére',
  })

  return { created: true, code: newCode }
}

/**
 * Affecte en masse un fournisseur à une liste d'articles.
 * Les articles inexistants dans le store partagé sont créés avec les infos fournies.
 */
export async function assignArticlesSupplier(
  items: Array<{
    code: string
    ref: string
    ordre?: number
    designation: string
    pu: number
    packaging_qty: number
    category: string
    stock: number
  }>,
  supplierId: string,
  supplierName: string
): Promise<{ success: boolean; count: number }> {
  if (!supplierId) return { success: false, count: 0 }
  const store = await readSharedStore()
  const now = new Date().toISOString()
  let count = 0
  for (const it of items) {
    const key = (it.code || it.ref || '').trim()
    if (!key) continue
    const existing = store[key]
    store[key] = {
      code: key,
      ref: existing?.ref || it.ref || '',
      ordre: existing?.ordre ?? it.ordre ?? (parseFloat(key) || 999999),
      designation: existing?.designation || it.designation || '',
      pu: existing?.pu ?? it.pu ?? 0,
      packaging_qty: existing?.packaging_qty || it.packaging_qty || 1,
      category: existing?.category || it.category || 'LAIT',
      stock: existing?.stock ?? it.stock ?? 0,
      imageUrl: existing?.imageUrl || null,
      supplierId,
      supplierName,
      updatedAt: now,
    }
    count++
  }
  await writeSharedStore(store)
  return { success: true, count }
}

export async function saveArticlesOrder(
  orders: Array<{ code: string; ref?: string; ordre: number }>
): Promise<{ success: boolean }> {
  const store = await readSharedStore()
  for (const item of orders) {
    const key = (item.code || item.ref || '').trim()
    if (key && store[key]) {
      store[key].ordre = item.ordre
    }
  }
  await writeSharedStore(store)
  return { success: true }
}
