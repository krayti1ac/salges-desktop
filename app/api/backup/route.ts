import { NextResponse } from 'next/server'
import { APP_VERSION } from '@/lib/app-version'
import { getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'

const BACKUP_FILES: Record<string, string> = {
  agencies: 'shared-agencies.json',
  suppliers: 'shared-suppliers.json',
  chauffeurs: 'shared-chauffeurs.json',
  sectors: 'shared-sectors.json',
  emballages: 'shared-emballages.json',
  emballagesSaisie: 'shared-emballages-saisie.json',
  caisses: 'shared-caisses.json',
  banques: 'shared-banks.json',
  clients: 'shared-clients-data.json',
  purchases: 'shared-achats-data.json',
  affectations: 'shared-affectations.json',
  articleImages: 'shared-article-images.json',
  promotions: 'shared-promotions.json',
  userAgencies: 'shared-user-agencies.json',
  frigoBreakdowns: 'shared-frigo-breakdowns.json',
  loadingRequests: 'shared-loading-requests.json',
  permissions: 'shared-permissions.json',
  systemSettings: 'shared-system-settings.json',
  achatsCommandes: 'shared-achats-commandes.json',
  achatsAvoirs: 'shared-achats-avoirs.json',
  ventesCommandes: 'shared-ventes-commandes.json',
  ventesDevis: 'shared-ventes-devis.json',
  posSales: 'shared-pos-sales.json',
  commandesTournees: 'shared-commandes-tournees.json',
  truckInventory: 'shared-truck-inventory.json',
  stockDaily: 'shared-stock-daily.json',
  cloturesVendeurs: 'shared-clotures-vendeurs.json',
  rrecupCarryover: 'shared-rrecup-carryover.json',
  posOperations: 'shared-pos-operations.json',
  frigoH15: 'shared-frigo-h15.json',
  abimesT46: 'shared-abimes-t46.json',
  redressementsT47: 'shared-redressements-t47.json',
  yocomVentesSummary: 'shared-yocom-ventes-summary.json',
  articlesYocom: 'shared-articles-yocom.json',
  charges: 'shared-charges.json',
  operationsBancaires: 'shared-operations-bancaires.json',
  remarquesVisites: 'shared-remarques-visites.json',
  clientTypes: 'shared-client-types.json',
  danoneSuivi: 'danone-suivi-09-2026.json',
}

interface BackupPayload {
  app: string
  version: string
  exportedAt: string
  tables: Record<string, unknown>
}

export async function GET() {
  try {
    const backupData: BackupPayload = {
      app: 'SALGES ERP',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      tables: {},
    }

    for (const [key, filename] of Object.entries(BACKUP_FILES)) {
      const filePath = getSharedFilePath(filename)
      const data = await readJsonSafely<unknown>(filePath, null)
      backupData.tables[key] = data ?? []
    }

    return NextResponse.json({
      success: true,
      backup: backupData,
    })
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Erreur lors de la génération de la sauvegarde' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { backup?: { tables?: Record<string, unknown> } }
    const { backup } = body

    if (!backup || !backup.tables || typeof backup.tables !== 'object' || Array.isArray(backup.tables)) {
      return NextResponse.json(
        { success: false, error: 'Structure de fichier de sauvegarde invalide.' },
        { status: 400 }
      )
    }

    const restoredKeys: string[] = []
    const tables = backup.tables

    for (const [key, filename] of Object.entries(BACKUP_FILES)) {
      const altKey = key === 'banques' ? 'banks' : key === 'purchases' ? 'achats' : null
      const candidate =
        key in tables && tables[key] !== null
          ? tables[key]
          : altKey && altKey in tables && tables[altKey] !== null
          ? tables[altKey]
          : undefined

      if (candidate !== undefined) {
        const filePath = getSharedFilePath(filename)
        await writeJsonAtomically(filePath, candidate)
        restoredKeys.push(key)
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Sauvegarde restaurée avec succès',
      restoredKeys,
      restoredAt: new Date().toISOString(),
    })
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Erreur lors de la restauration' },
      { status: 500 }
    )
  }
}
