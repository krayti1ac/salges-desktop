import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatAmount(value: number | string | undefined | null): string {
  const n = typeof value === "number" ? value : parseFloat(String(value || 0))
  if (Number.isNaN(n)) return "0,00"
  return n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/**
 * Formate une date en format standard unifié jj/mm/aaaa (DD/MM/YYYY)
 * Ex: "2026-11-02" -> "02/11/2026"
 */
export function formatDate(value: string | Date | undefined | null): string {
  if (!value) return ''
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return ''
    const d = String(value.getDate()).padStart(2, '0')
    const m = String(value.getMonth() + 1).padStart(2, '0')
    const y = value.getFullYear()
    return `${d}/${m}/${y}`
  }
  const str = String(value).trim()
  if (!str) return ''

  // Isoler la partie date si chaîne ISO ou avec heure (ex: "2026-11-02T10:00:00" ou "2026-11-02 10:00:00")
  const datePart = str.split('T')[0].split(' ')[0]

  // Déjà au format jj/mm/aaaa
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(datePart)) {
    return datePart
  }

  // Format aaaa-mm-jj (ex: "2026-11-02")
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
    const [y, m, d] = datePart.split('-')
    return `${d}/${m}/${y}`
  }

  // Format aaaa/mm/jj (ex: "2026/11/02")
  if (/^\d{4}\/\d{2}\/\d{2}$/.test(datePart)) {
    const [y, m, d] = datePart.split('/')
    return `${d}/${m}/${y}`
  }

  // Format jj-mm-aaaa (ex: "02-11-2026")
  if (/^\d{2}-\d{2}-\d{4}$/.test(datePart)) {
    const [d, m, y] = datePart.split('-')
    return `${d}/${m}/${y}`
  }

  // Fallback Date parser
  const parsed = new Date(str)
  if (!isNaN(parsed.getTime())) {
    const d = String(parsed.getDate()).padStart(2, '0')
    const m = String(parsed.getMonth() + 1).padStart(2, '0')
    const y = parsed.getFullYear()
    return `${d}/${m}/${y}`
  }

  return str
}

export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return "-"
  const digits = phone.replace(/\D/g, "")
  if (digits.length === 9 && digits.startsWith("0")) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 6)} ${digits.slice(6, 8)} ${digits.slice(8, 10)}`
  }
  return phone
}

export const formatDateFr = formatDate
export const formatDateJJMMYYYY = formatDate

