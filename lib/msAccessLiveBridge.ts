import { execFile } from 'child_process'
import fs from 'fs'
import { promisify } from 'util'
import {
  getCandidateFilePaths,
  getSharedFilePath,
  readJsonSafely,
  updateJsonAtomically,
  writeJsonAtomically,
} from '@/lib/shared-paths'
import { mapAccessClientRow } from '@/lib/msAccessMapper'

const execFileAsync = promisify(execFile)

export interface LegacyDatabaseInventoryItem {
  filename: string
  exists: boolean
  sizeBytes: number
  sizeFormatted: string
  role: string
}

export interface LiveAccessSyncResult {
  mode: 'LIVE_OLEDB' | 'JSON_SNAPSHOT'
  legacyDatabases: LegacyDatabaseInventoryItem[]
  liveTableCounts: {
    clients?: number
    frigos?: number
    vendeurs?: number
  }
  syncedNewClients: number
  updatedGpsCount: number
  emballageSeedConsolidated: boolean
  note?: string
}

const LEGACY_DATABASES: Array<{ filename: string; role: string }> = [
  { filename: 'CONTROL VENTES.accdb', role: 'Clients, GPS, Tournées & Parc Frigos (MDF)' },
  { filename: 'appCom2032.mdb', role: 'Articles [T01], Familles [T00], Réceptions [T32], Stock Frigo [H15]' },
  { filename: 'Comptoir_2030.mdb', role: 'Clôture Caisse Vendeur & Décharge [F16]' },
  { filename: 'EMBALAGE2025.mdb', role: 'Suivi Consignes & Emballages Vides' },
]

export function inspectLegacyAccessDatabases(): LegacyDatabaseInventoryItem[] {
  return LEGACY_DATABASES.map((item) => {
    const fullPath = getSharedFilePath(item.filename)
    try {
      if (fs.existsSync(/*turbopackIgnore: true*/ fullPath)) {
        const stat = fs.statSync(/*turbopackIgnore: true*/ fullPath)
        return {
          filename: item.filename,
          exists: true,
          sizeBytes: stat.size,
          sizeFormatted: `${(stat.size / (1024 * 1024)).toFixed(2)} Mo`,
          role: item.role,
        }
      }
    } catch {}
    return {
      filename: item.filename,
      exists: false,
      sizeBytes: 0,
      sizeFormatted: '0 Mo',
      role: item.role,
    }
  })
}

async function consolidateEmballageSeedIfMissing(): Promise<boolean> {
  const targetPath = getSharedFilePath('shared-emballages-saisie.json')
  if (fs.existsSync(/*turbopackIgnore: true*/ targetPath)) {
    return false
  }
  const seedCandidates = getCandidateFilePaths(
    'SALGES_Desktop/lib/emballage-2025-seed.json',
    'lib/emballage-2025-seed.json'
  )
  const seedData = await readJsonSafely<any>(seedCandidates, null)
  if (seedData) {
    await writeJsonAtomically(targetPath, seedData)
    return true
  }
  return false
}

/**
 * Safely probes CONTROL VENTES.accdb via read-only Microsoft.ACE.OLEDB.12.0 on Windows,
 * extracts missing clients and missing GPS coordinates non-destructively into shared-clients-data.json,
 * and falls back gracefully to JSON_SNAPSHOT on non-Windows or if Access/OLEDB is locked or unavailable.
 */
export async function probeAndExtractControlVentesLive(): Promise<LiveAccessSyncResult> {
  const legacyDatabases = inspectLegacyAccessDatabases()
  const emballageSeedConsolidated = await consolidateEmballageSeedIfMissing()
  const accdbPath = getSharedFilePath('CONTROL VENTES.accdb')

  if (process.platform !== 'win32' || !fs.existsSync(/*turbopackIgnore: true*/ accdbPath)) {
    return {
      mode: 'JSON_SNAPSHOT',
      legacyDatabases,
      liveTableCounts: {},
      syncedNewClients: 0,
      updatedGpsCount: 0,
      emballageSeedConsolidated,
      note: 'Extraction OLEDB ignorée (fichier absent ou plateforme non-Windows)',
    }
  }

  const psScript = `
$ErrorActionPreference = 'Stop'
$dbPath = $env:SALGES_ACCDB_PATH
$connStr = "Provider=Microsoft.ACE.OLEDB.12.0;Data Source=$dbPath;Mode=Read;Persist Security Info=False;"
$conn = New-Object System.Data.OleDb.OleDbConnection($connStr)
$conn.Open()
try {
  $counts = @{}
  foreach ($tbl in @('T_Clients', 'T_lISTEMDF', 'T_vendeur')) {
    try {
      $cmd = $conn.CreateCommand()
      $cmd.CommandText = "SELECT COUNT(*) FROM [$tbl]"
      $counts[$tbl] = [int]$cmd.ExecuteScalar()
    } catch {}
  }
  $dt = New-Object System.Data.DataTable
  $da = New-Object System.Data.OleDb.OleDbDataAdapter("SELECT * FROM [T_Clients]", $conn)
  [void]$da.Fill($dt)
  $rows = @()
  foreach ($r in $dt.Rows) {
    $obj = @{}
    foreach ($col in $dt.Columns) {
      $v = $r[$col.ColumnName]
      if ($v -is [System.DBNull]) { $v = $null }
      elseif ($v -is [DateTime]) { $v = $v.ToString("yyyy-MM-dd") }
      $obj[$col.ColumnName] = $v
    }
    $rows += $obj
  }
  @{ counts = $counts; clients = $rows } | ConvertTo-Json -Depth 4 -Compress
} finally {
  $conn.Close()
}
`

  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', psScript],
      {
        env: { ...process.env, SALGES_ACCDB_PATH: accdbPath },
        timeout: 15000,
        maxBuffer: 32 * 1024 * 1024,
      }
    )

    const trimmed = String(stdout || '').trim()
    if (!trimmed) {
      throw new Error('Empty OLEDB output')
    }
    const parsed = JSON.parse(trimmed) as {
      counts?: Record<string, number>
      clients?: Array<Record<string, any>>
    }

    const rawRows = Array.isArray(parsed?.clients) ? parsed.clients : []
    let syncedNewClients = 0
    let updatedGpsCount = 0

    if (rawRows.length > 0) {
      const targetClientsPath = getSharedFilePath('shared-clients-data.json')
      await updateJsonAtomically<Array<Record<string, any>>>(
        targetClientsPath,
        [],
        (current) => {
          const list = Array.isArray(current) ? [...current] : []
          const indexByCode = new Map<string, number>()
          list.forEach((c, idx) => {
            if (c?.code) indexByCode.set(String(c.code).trim(), idx)
          })

          rawRows.forEach((rawRow, idx) => {
            const mapped = mapAccessClientRow(rawRow, idx)
            const codeKey = String(mapped.code || '').trim()
            if (!codeKey) return
            const existingIdx = indexByCode.get(codeKey)
            if (existingIdx === undefined) {
              list.push(mapped)
              indexByCode.set(codeKey, list.length - 1)
              syncedNewClients++
            } else {
              const cur = list[existingIdx]
              const curLat = Number(cur.xLatitude ?? cur.latitude ?? 0)
              const curLng = Number(cur.yLatitude ?? cur.longitude ?? 0)
              if ((!curLat || !curLng) && mapped.xLatitude && mapped.yLatitude) {
                list[existingIdx] = {
                  ...cur,
                  xLatitude: mapped.xLatitude,
                  yLatitude: mapped.yLatitude,
                  latitude: mapped.xLatitude,
                  longitude: mapped.yLatitude,
                }
                updatedGpsCount++
              }
            }
          })

          return list
        }
      )
    }

    return {
      mode: 'LIVE_OLEDB',
      legacyDatabases,
      liveTableCounts: {
        clients: parsed?.counts?.T_Clients,
        frigos: parsed?.counts?.T_lISTEMDF,
        vendeurs: parsed?.counts?.T_vendeur,
      },
      syncedNewClients,
      updatedGpsCount,
      emballageSeedConsolidated,
    }
  } catch (err: unknown) {
    return {
      mode: 'JSON_SNAPSHOT',
      legacyDatabases,
      liveTableCounts: {},
      syncedNewClients: 0,
      updatedGpsCount: 0,
      emballageSeedConsolidated,
      note: err instanceof Error ? err.message : 'OLEDB fallback to JSON snapshot',
    }
  }
}
