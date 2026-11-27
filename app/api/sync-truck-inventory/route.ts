import { NextResponse } from 'next/server'
import {
  applyTruckLoadFromBon,
  findSellerLedger,
  normalizeSellerCode,
  resolveCanonicalArticle,
  TRUCK_INVENTORY_FILE,
  type SharedTruckInventoryStore,
} from '@/lib/operational-loop-service'
import { type T15CommandeEntete } from '@/lib/msAccessCommandesTourneesEngine'
import { getCandidateFilePaths, getSharedFilePath, readJsonSafely, updateJsonAtomically } from '@/lib/shared-paths'

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const sellerCode = searchParams.get('sellerCode')
    const store = await readJsonSafely<SharedTruckInventoryStore>(
      getCandidateFilePaths(TRUCK_INVENTORY_FILE),
      { updatedAt: '', sellers: {} }
    )
    const ledger = sellerCode ? findSellerLedger(store, sellerCode) : null
    return NextResponse.json({
      success: true,
      ledger,
      store,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur lecture stock camion' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      action?: 'apply_bon' | 'adjust_stock'
      bon?: T15CommandeEntete
      sellerCode?: string
      deltas?: Array<{
        codeOrRef: string
        designation?: string
        unitPrice?: number
        soldDelta?: number
        stockDelta?: number
        healthyReturnDelta?: number
        damagedDelta?: number
      }>
    }

    if (body?.action === 'apply_bon' && body?.bon) {
      const ledger = await applyTruckLoadFromBon(body.bon)
      return NextResponse.json({ success: true, ledger })
    }

    if (body?.action === 'adjust_stock' && body?.sellerCode && Array.isArray(body?.deltas)) {
      const sellerKey = normalizeSellerCode(body.sellerCode)
      const nextStore = await updateJsonAtomically<SharedTruckInventoryStore>(
        getSharedFilePath(TRUCK_INVENTORY_FILE),
        { updatedAt: new Date().toISOString(), sellers: {} },
        (current) => {
          const sellers = { ...(current?.sellers || {}) }
          const existing = findSellerLedger({ updatedAt: '', sellers }, sellerKey) || {
            sellerCode: sellerKey,
            sellerName: sellerKey,
            tourneeCode: sellerKey,
            vehicule: '',
            lastLoadNumber: 'POS-INIT',
            loadDateISO: new Date().toISOString().split('T')[0],
            updatedAt: new Date().toISOString(),
            items: [],
          }

          const items = [...existing.items]
          for (const d of body.deltas || []) {
            const canonical = resolveCanonicalArticle(d.codeOrRef, d.designation)
            const idx = items.findIndex(
              (it) =>
                it.code === canonical.code ||
                it.ref.toUpperCase() === canonical.ref.toUpperCase()
            )
            if (idx >= 0) {
              const cur = items[idx]
              items[idx] = {
                ...cur,
                stock: Math.max(0, cur.stock + (Number(d.stockDelta) || 0) - (Number(d.soldDelta) || 0)),
                soldQty: Math.max(0, cur.soldQty + (Number(d.soldDelta) || 0)),
                returnedHealthyQty: Math.max(0, cur.returnedHealthyQty + (Number(d.healthyReturnDelta) || 0)),
                damagedChangeQty: Math.max(0, cur.damagedChangeQty + (Number(d.damagedDelta) || 0)),
              }
            } else {
              const initStock = Math.max(0, Number(d.stockDelta) || 0)
              items.push({
                code: canonical.code,
                ref: canonical.ref,
                designation: d.designation || canonical.designation,
                pu: Number(d.unitPrice) || canonical.pu,
                packagingQty: canonical.packagingQty,
                category: canonical.category,
                stockMatin: initStock,
                stock: initStock,
                soldQty: Math.max(0, Number(d.soldDelta) || 0),
                returnedHealthyQty: Math.max(0, Number(d.healthyReturnDelta) || 0),
                damagedChangeQty: Math.max(0, Number(d.damagedDelta) || 0),
              })
            }
          }

          sellers[existing.sellerCode] = {
            ...existing,
            updatedAt: new Date().toISOString(),
            items,
          }
          return {
            updatedAt: new Date().toISOString(),
            sellers,
          }
        }
      )

      return NextResponse.json({
        success: true,
        ledger: findSellerLedger(nextStore, sellerKey),
      })
    }

    return NextResponse.json({ success: false, error: 'Action invalide' }, { status: 400 })
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur mise à jour stock camion' },
      { status: 500 }
    )
  }
}
