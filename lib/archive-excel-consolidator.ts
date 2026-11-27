import fs from 'fs'
import * as XLSX from 'xlsx'
import {
  getSharedFilePath,
  readJsonSafely,
  writeJsonAtomically,
} from '@/lib/shared-paths'
import { DEFAULT_CHARGES } from '@/lib/user-charges'
import { DEFAULT_OPS_BANQUE, DEFAULT_PAYMENT_MODES } from '@/lib/user-ops-banque'
import { DEFAULT_MOTIFS_AVARIES, DEFAULT_REMARQUES_VISITES } from '@/lib/user-remarques'
import { DEFAULT_CLIENT_TYPES } from '@/lib/user-client-types'

const xlsxMod: any = (XLSX as any).default || XLSX

export const YOCOM_ARTICLES_FILE = 'shared-articles-yocom.json'
export const DEPOSITAIRE_COMMANDES_FILE = 'shared-achats-commandes.json'

export interface YocomCatalogArticle {
  code: string
  ref: string
  designation: string
  posName: string
  pu: number
  pmp: number
  prixMin: number
  tva: number
  category: string
  packagingQty: number
  info: string
  isMobile: boolean
  isActive: boolean
}

export async function consolidateYocomArticlesExcel(forceRebuild = false): Promise<YocomCatalogArticle[]> {
  const targetPath = getSharedFilePath(YOCOM_ARTICLES_FILE)
  if (!forceRebuild && fs.existsSync(/*turbopackIgnore: true*/ targetPath)) {
    const cached = await readJsonSafely<YocomCatalogArticle[]>(targetPath, [])
    if (Array.isArray(cached) && cached.length > 0) {
      return cached
    }
  }

  const xlsxPath = getSharedFilePath('articles.xlsx')
  if (!fs.existsSync(/*turbopackIgnore: true*/ xlsxPath)) {
    return []
  }

  const buf = fs.readFileSync(/*turbopackIgnore: true*/ xlsxPath)
  const wb = xlsxMod.read(buf, { type: 'buffer' })
  const sheetName = wb.SheetNames.includes('Articles') ? 'Articles' : wb.SheetNames[0]
  if (!sheetName) return []

  const rawRows = xlsxMod.utils.sheet_to_json(wb.Sheets[sheetName]) as Array<Record<string, any>>
  const articles: YocomCatalogArticle[] = []
  const seenCodes = new Set<string>()

  for (const row of rawRows) {
    const rawCode = String(row.Numero ?? '').trim()
    const rawRef = String(row.Ref ?? '').trim()
    const rawNom = String(row.Nom ?? '').trim()
    const fallbackCodeMatch = rawNom.match(/^(\d{3,5}(?:\.\d+)?)\b/)
    const code = rawCode || (fallbackCodeMatch ? fallbackCodeMatch[1] : rawRef)
    const ref = rawRef || (code ? `C${code}` : '')
    if (!code || seenCodes.has(code)) continue
    seenCodes.add(code)

    const cleanDesignation = rawNom.replace(new RegExp(`^${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+`), '').trim() || rawNom || `Article ${code}`
    const posName = String(row.POSName ?? '').trim()
    const pu = Number(row.PrixVente ?? 0) || 0
    const pmp = Number(row.PMP ?? row.PrixVente ?? 0) || pu
    const prixMin = Number(row.PrixMin ?? 0) || 0
    const tva = Number(row.TVA ?? 0) || 0
    const category = String(row.Marque ?? 'LAIT').trim() || 'LAIT'
    const sousColisage = Number(row.sous_colisage ?? 1) || 1
    const packagingQty = sousColisage > 1 ? sousColisage : 12
    const info = String(row.Info ?? '').trim()
    const isMobile = String(row.IsMobile ?? 'True').trim().toLowerCase() !== 'false'
    const isActive = String(row.Activer ?? 'True').trim().toLowerCase() !== 'false'

    articles.push({
      code,
      ref,
      designation: cleanDesignation,
      posName,
      pu,
      pmp,
      prixMin,
      tva,
      category,
      packagingQty,
      info,
      isMobile,
      isActive,
    })
  }

  if (articles.length > 0) {
    await writeJsonAtomically(targetPath, articles)
  }

  return articles
}

export async function consolidateDepositaireCommandesExcel(
  forceRebuild = false
): Promise<Array<Record<string, any>>> {
  const targetPath = getSharedFilePath(DEPOSITAIRE_COMMANDES_FILE)
  if (!forceRebuild && fs.existsSync(/*turbopackIgnore: true*/ targetPath)) {
    const cached = await readJsonSafely<Array<Record<string, any>>>(targetPath, [])
    if (Array.isArray(cached) && cached.length > 0) {
      return cached
    }
  }

  const xlsxPath = getSharedFilePath('commande dépositaire   nador 11-2026.xlsx')
  if (!fs.existsSync(/*turbopackIgnore: true*/ xlsxPath)) {
    return []
  }

  const buf = fs.readFileSync(/*turbopackIgnore: true*/ xlsxPath)
  const wb = xlsxMod.read(buf, { type: 'buffer' })
  const orders: Array<Record<string, any>> = []

  for (const sheetName of ['1', '2', '3']) {
    if (!wb.SheetNames.includes(sheetName)) continue
    const sheet = wb.Sheets[sheetName]
    const rows = xlsxMod.utils.sheet_to_json(sheet, { header: 1 }) as Array<Array<any>>

    let currentFamille = 'Lait'
    let currentType = 'Lait Frais'
    const lines: Array<Record<string, any>> = []
    let rowNum = 10
    let totalPalettes = 0
    let totalHt = 0

    for (let idx = 8; idx < rows.length; idx++) {
      const row = rows[idx]
      if (!Array.isArray(row)) continue

      if (typeof row[0] === 'string' && row[0].trim()) {
        currentFamille = row[0].trim()
      }
      if (typeof row[1] === 'string' && row[1].trim()) {
        currentType = row[1].trim()
      }

      const ref = String(row[2] ?? '').trim()
      const nom = String(row[3] ?? '').trim()
      if (!/^C\d+/i.test(ref) || !nom) continue

      const uvCasier = Number(row[4] || 24) || 24
      const casierPal = Number(row[5] || 80) || 80
      const totalUvPal = Number(row[6] || uvCasier * casierPal) || uvCasier * casierPal
      const pu = Number(row[7] || 3.5) || 3.5

      let qtCarton = Number(row[9] || 0) || 0
      if (qtCarton <= 0) {
        for (const colIdx of [15, 21, 27, 33, 39]) {
          const candidate = Number(row[colIdx] || 0) || 0
          if (candidate > 0) {
            qtCarton = candidate
            break
          }
        }
      }
      if (qtCarton <= 0) continue

      const qt = qtCarton * uvCasier
      const palettes = Number((qt / (totalUvPal || 1)).toFixed(2))
      const ht = Number((qt * pu).toFixed(2))

      totalPalettes = Number((totalPalettes + palettes).toFixed(2))
      totalHt = Number((totalHt + ht).toFixed(2))

      lines.push({
        id: String(lines.length + 1),
        rowNum: rowNum++,
        famille: currentFamille,
        typeProduit: currentType,
        reference: ref,
        nom,
        uvCasier,
        casierPal,
        totalUvPal,
        pu,
        qtCarton,
        qt,
        palettes,
        ht,
        total: ht,
      })
    }

    if (lines.length > 0) {
      const dayNum = Number(sheetName)
      const dayStr = String(dayNum).padStart(2, '0')
      const nextDayStr = String(dayNum + 1).padStart(2, '0')
      orders.push({
        id: `CMD-NADOR-2611-${sheetName}`,
        cmdNumber: `33-26110${sheetName}`,
        date: `2026-11-${dayStr}`,
        dateLivraison: `2026-11-${nextDayStr}`,
        depositaire: 'NADOR',
        fournisseur: 'CENTRALE DANONE',
        impDirect: false,
        sPrix: false,
        lines,
        emballages: {
          tetraBas: 0,
          tetraHaut: 0,
          casierLait: 0,
          casierBleu: 0,
          caisseBleuCiel: 0,
          carton: 0,
          totalPalettes,
        },
        totalHt,
        totalTtc: totalHt,
      })
    }
  }

  if (orders.length > 0) {
    await writeJsonAtomically(targetPath, orders)
  }

  return orders
}

export async function ensureAllRemainingSharedFilesOnDisk(): Promise<string[]> {
  const staticRemaining: Array<[string, unknown]> = [
    ['shared-loading-requests.json', []],
    ['shared-permissions.json', {}],
    ['shared-system-settings.json', {}],
    ['shared-achats-avoirs.json', []],
    ['shared-ventes-commandes.json', []],
    ['shared-ventes-devis.json', []],
    ['shared-charges.json', DEFAULT_CHARGES],
    ['shared-operations-bancaires.json', { operations: DEFAULT_OPS_BANQUE, paymentModes: DEFAULT_PAYMENT_MODES }],
    ['shared-remarques-visites.json', { visiteRemarques: DEFAULT_REMARQUES_VISITES, motifsAvaries: DEFAULT_MOTIFS_AVARIES }],
    ['shared-client-types.json', DEFAULT_CLIENT_TYPES],
    ['danone-suivi-09-2026.json', {}],
  ]

  const created: string[] = []
  for (const [filename, defaultValue] of staticRemaining) {
    const filePath = getSharedFilePath(filename)
    if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
      await writeJsonAtomically(filePath, defaultValue)
      created.push(filename)
    }
  }

  return created
}
