import * as XLSX from 'xlsx'
import { extractField, ARTICLE_ALIASES, CLIENT_ALIASES } from '@/lib/msAccessMapper'

const xlsxMod: any = (XLSX as any).default || XLSX

export interface ExcelParseResult {
  rows: Array<Record<string, unknown>>
  columns: string[]
  sheetName: string
  rowCount: number
}

export interface ColumnDetection {
  code: string | null
  name: string | null
  ref: string | null
  price: string | null
  category: string | null
  packaging: string | null
}

export interface ImportPreview {
  rowCount: number
  sampleRows: Array<Record<string, unknown>>
  detectedColumns: ColumnDetection | Record<string, string | null>
  columns: string[]
}

const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50 MB
const ALLOWED_EXTENSIONS = ['.xlsx', '.xls', '.csv']

export function validateExcelFile(file: { name: string; size: number }): { valid: boolean; error?: string } {
  const lowerName = file.name.toLowerCase()
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
  if (!hasValidExt) {
    return { valid: false, error: 'Format non supporté. Utilisez .xlsx, .xls ou .csv' }
  }
  if (file.size === 0) {
    return { valid: false, error: 'Le fichier est vide' }
  }
  if (file.size > MAX_FILE_SIZE) {
    return { valid: false, error: 'Le fichier dépasse 50 Mo' }
  }
  return { valid: true }
}

export function parseExcelBuffer(buffer: ArrayBuffer): ExcelParseResult {
  const workbook = xlsxMod.read(buffer, { type: 'array' })
  const sheetName = workbook.SheetNames[0]
  if (!sheetName) {
    return { rows: [], columns: [], sheetName: '', rowCount: 0 }
  }
  const worksheet = workbook.Sheets[sheetName]
  const rows = (xlsxMod.utils.sheet_to_json as any)(worksheet, { defval: '' })
  const columns = rows.length > 0 ? Object.keys(rows[0]) : []
  return { rows, columns, sheetName, rowCount: rows.length }
}

export function detectProductColumns(columns: string[]): ColumnDetection {
  const result: ColumnDetection = {
    code: null,
    name: null,
    ref: null,
    price: null,
    category: null,
    packaging: null,
  }
  const normalizedMap = new Map<string, string>()
  for (const col of columns) {
    normalizedMap.set(col.toLowerCase().trim(), col)
  }
  const findAlias = (aliases: string[]): string | null => {
    for (const alias of aliases) {
      const norm = alias.toLowerCase().trim()
      if (normalizedMap.has(norm)) return normalizedMap.get(norm)!
    }
    for (const col of columns) {
      const normCol = col.toLowerCase().trim()
      for (const alias of aliases) {
        if (normCol.includes(alias.toLowerCase().trim())) return col
      }
    }
    return null
  }

  result.code = findAlias(ARTICLE_ALIASES.ref.slice(0, 5))
  result.name = findAlias(ARTICLE_ALIASES.nom.slice(0, 5))
  result.ref = findAlias(ARTICLE_ALIASES.ref.slice(0, 3))
  result.price = findAlias(ARTICLE_ALIASES.prixVente.slice(0, 3))
  result.category = findAlias(ARTICLE_ALIASES.marque.slice(0, 3))
  result.packaging = findAlias(ARTICLE_ALIASES.sousColisage.slice(0, 3))
  return result
}

export function detectClientColumns(columns: string[]): Record<string, string | null> {
  const result: Record<string, string | null> = {
    code: null,
    name: null,
    phone: null,
    address: null,
    type: null,
    priceType: null,
  }
  const normalizedMap = new Map<string, string>()
  for (const col of columns) {
    normalizedMap.set(col.toLowerCase().trim(), col)
  }
  const findAlias = (aliases: string[]): string | null => {
    for (const alias of aliases) {
      const norm = alias.toLowerCase().trim()
      if (normalizedMap.has(norm)) return normalizedMap.get(norm)!
    }
    for (const col of columns) {
      const normCol = col.toLowerCase().trim()
      for (const alias of aliases) {
        if (normCol.includes(alias.toLowerCase().trim())) return col
      }
    }
    return null
  }

  result.code = findAlias(CLIENT_ALIASES.code.slice(0, 5))
  result.name = findAlias(CLIENT_ALIASES.nom.slice(0, 5))
  result.phone = findAlias(CLIENT_ALIASES.tel.slice(0, 5))
  result.address = findAlias(CLIENT_ALIASES.adresse.slice(0, 3))
  result.priceType = findAlias(CLIENT_ALIASES.typePrix.slice(0, 3))
  return result
}

export function buildImportPreview(
  rows: Array<Record<string, unknown>>,
  columns: string[],
  type: 'products' | 'clients'
): ImportPreview {
  const detectedColumns =
    type === 'products' ? detectProductColumns(columns) : detectClientColumns(columns)
  const sampleRows = rows.slice(0, 5)
  return {
    rowCount: rows.length,
    sampleRows,
    detectedColumns,
    columns,
  }
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      const base64 = result.split(',')[1] || result
      resolve(base64)
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes.buffer
}
