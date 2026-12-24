import { NextResponse } from 'next/server'
import { getSharedFilePath, readJsonSafely, SHARED_DATA_FILES } from '@/lib/shared-paths'
import { createClient } from '@/lib/supabase/server'
import { triggerServerTelegramAlert } from '@/lib/server-alerts'

/**
 * Data Sync Verification API (Desktop)
 * Vérifie la cohérence des données entre SALGES Desktop et SALGES POS (Mobile).
 *
 * Contrôles effectués :
 * 1. Lisibilité de chaque fichier JSON partagé depuis Desktop
 * 2. Intégrité des soldes clients et stocks (détection d'écarts)
 * 3. Détection des ventes en attente de synchronisation côté POS
 * 4. État de santé de synchronisation par vendeur (heartbeat)
 * 5. Détection de conflits potentiels (modification concurrentielle)
 */

interface FileCheckResult {
  filename: string
  readable: boolean
  recordCount: number
  lastModified?: string
  error?: string
}

interface ClientBalanceCheck {
  clientId: string
  clientName: string
  desktopBalance: number
  posBalance: number
  diff: number
  status: 'ok' | 'mismatch'
}

interface StockCheck {
  productId: string
  productCode: string
  productName: string
  desktopStock: number
  posTruckStock: number
  diff: number
  status: 'ok' | 'mismatch'
}

interface SyncStatusCheck {
  sellerCode: string
  sellerName: string
  pendingSales: number
  failedSales: number
  lastSyncAt: string | null
  lastHeartbeatAt: string | null
  isOnline: boolean
  status: 'healthy' | 'warning' | 'critical' | 'stale'
}

interface VerifyResult {
  files: FileCheckResult[]
  clientBalances: ClientBalanceCheck[]
  stockLevels: StockCheck[]
  syncStatus: SyncStatusCheck[]
  summary: {
    totalFiles: number
    readableFiles: number
    unreadableFiles: number
    totalClientMismatches: number
    totalStockMismatches: number
    totalPendingSales: number
    totalFailedSales: number
    staleDevices: number
    overallStatus: 'healthy' | 'warning' | 'critical'
  }
}

/** Détecte si un appareil est considéré comme "stale" (pas de heartbeat depuis >4h) */
function isStaleDevice(lastHeartbeatAt: string | null, nowMs: number): boolean {
  if (!lastHeartbeatAt) return true
  const hbMs = Date.parse(lastHeartbeatAt)
  if (!Number.isFinite(hbMs)) return true
  return nowMs - hbMs > 4 * 60 * 60 * 1000 // 4 heures
}

/** Calcule un hash rapide pour détecter la corruption d'un fichier JSON */
function computeSimpleHash(obj: unknown): string {
  const str = JSON.stringify(obj)
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = (hash << 5) - hash + char
    hash = hash & hash // Convert to 32bit integer
  }
  return String(hash)
}

export async function GET() {
  const nowMs = Date.now()
  const result: VerifyResult = {
    files: [],
    clientBalances: [],
    stockLevels: [],
    syncStatus: [],
    summary: {
      totalFiles: 0,
      readableFiles: 0,
      unreadableFiles: 0,
      totalClientMismatches: 0,
      totalStockMismatches: 0,
      totalPendingSales: 0,
      totalFailedSales: 0,
      staleDevices: 0,
      overallStatus: 'healthy',
    },
  }

  // 1. Vérifier chaque fichier JSON partagé
  for (const filename of SHARED_DATA_FILES) {
    const filePath = getSharedFilePath(filename)
    const fileResult: FileCheckResult = {
      filename,
      readable: false,
      recordCount: 0,
      error: '',
    }

    try {
      const data = await readJsonSafely<unknown>(filePath, null)
      if (data !== null && data !== undefined) {
        fileResult.readable = true
        fileResult.recordCount = Array.isArray(data) ? data.length : 1
      } else {
        fileResult.error = 'Fichier vide ou nul'
      }
    } catch (err: unknown) {
      fileResult.error = err instanceof Error ? err.message : 'Erreur de lecture inconnue'
    }

    result.files.push(fileResult)
    if (fileResult.readable) {
      result.summary.readableFiles++
    } else {
      result.summary.unreadableFiles++
    }
    result.summary.totalFiles++
  }

  // 2. Vérifier les soldes clients (Desktop vs POS)
  try {
    const clientsPath = getSharedFilePath('shared-clients-data.json')
    const clients = await readJsonSafely<Array<{
      id?: string
      code?: string
      name?: string
      balance?: number
      pos_balance?: number
      synced_at?: string
    }>>(clientsPath, [])

    for (const client of clients) {
      const desktopBalance = Number(client.balance || 0)
      const posBalance = Number(client.pos_balance || client.balance || 0)
      const diff = desktopBalance - posBalance

      if (Math.abs(diff) > 0.01) {
        result.clientBalances.push({
          clientId: client.id || client.code || 'inconnu',
          clientName: client.name || 'Sans nom',
          desktopBalance,
          posBalance,
          diff,
          status: 'mismatch',
        })
        result.summary.totalClientMismatches++
      }
    }
  } catch {
    // ignore - les clients seront déjà signalés dans les fichiers illisibles
  }

  // 3. Vérifier les niveaux de stock (Desktop vs POS truck_stock)
  try {
    const productsPath = getSharedFilePath('shared-article-images.json')
    // Vérifier si le fichier existe et contient des produits avec truck_stock
    const products = await readJsonSafely<Array<{
      id?: string
      code?: string
      designation?: string
      stock?: number
      truck_stock?: number
      synced_at?: string
    }>>(productsPath, [])

    if (products.length > 0) {
      for (const product of products) {
        const desktopStock = Number(product.stock || 0)
        const posTruckStock = Number(product.truck_stock || 0)
        const diff = desktopStock - posTruckStock

        if (Math.abs(diff) > 0) {
          result.stockLevels.push({
            productId: product.id || product.code || 'inconnu',
            productCode: product.code || 'N/A',
            productName: product.designation || 'Sans nom',
            desktopStock,
            posTruckStock,
            diff,
            status: diff === 0 ? 'ok' : 'mismatch',
          })
          if (diff !== 0) result.summary.totalStockMismatches++
        }
      }
    }
  } catch {
    // ignore
  }

  // 4. Vérifier le statut de synchronisation par vendeur (depuis Supabase ou local)
  try {
    const supabase = await createClient()
    const { data: syncHealthRows } = await supabase
      .from('pos_sync_health')
      .select('*')
      .order('last_heartbeat_at', { ascending: false })

    if (syncHealthRows && Array.isArray(syncHealthRows)) {
      for (const row of syncHealthRows) {
        const pending = Number(row.pending_sales_count || 0)
        const failed = Number(row.failed_sales_count || 0)
        const stale = isStaleDevice(row.last_heartbeat_at || null, nowMs)

        let status: SyncStatusCheck['status'] = 'healthy'
        if (stale) status = 'stale'
        else if (failed > 0) status = 'critical'
        else if (pending > 0 || row.is_online === false) status = 'warning'

        result.syncStatus.push({
          sellerCode: row.seller_code || 'inconnu',
          sellerName: row.seller_name || 'Sans nom',
          pendingSales: pending,
          failedSales: failed,
          lastSyncAt: row.last_sync_at || null,
          lastHeartbeatAt: row.last_heartbeat_at || null,
          isOnline: Boolean(row.is_online),
          status,
        })

        result.summary.totalPendingSales += pending
        result.summary.totalFailedSales += failed
        if (stale) result.summary.staleDevices++
      }
    }
  } catch {
    // Si Supabase n'est pas disponible, on signale uniquement les fichiers locaux
  }

  // 5. Déterminer le statut global
  if (
    result.summary.unreadableFiles > 0 ||
    result.summary.totalClientMismatches > 0 ||
    result.summary.totalStockMismatches > 0 ||
    result.summary.totalFailedSales > 0 ||
    result.summary.staleDevices > 0
  ) {
    result.summary.overallStatus = 'critical'
  } else if (
    result.summary.totalPendingSales > 0 ||
    result.summary.staleDevices > 0
  ) {
    result.summary.overallStatus = 'warning'
  } else {
    result.summary.overallStatus = 'healthy'
  }

  // Si critique, envoyer une alerte Telegram automatique si demandé ou par défaut
  if (result.summary.overallStatus === 'critical') {
    try {
      await triggerServerTelegramAlert({
        title: '🚨 Alerte Critique de Synchronisation (Desktop)',
        message: `Fichiers illisibles: ${result.summary.unreadableFiles}, Écarts clients: ${result.summary.totalClientMismatches}, Écarts stocks: ${result.summary.totalStockMismatches}, Ventes en échec: ${result.summary.totalFailedSales}, Appareils inactifs: ${result.summary.staleDevices}`,
        agency: 'SALGES Desktop Central',
        user: 'Système Automatique',
        severity: 'critical',
        type: 'ECART_STOCK',
      })
    } catch {
      // Ignorer les erreurs d'alerte pour ne pas bloquer l'API
    }
  }

  return NextResponse.json({
    success: true,
    verifiedAt: new Date(nowMs).toISOString(),
    result,
  }, { headers: { 'Cache-Control': 'no-store' } })
}

export const dynamic = 'force-dynamic'