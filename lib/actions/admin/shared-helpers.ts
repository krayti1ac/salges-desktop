import { BASE_SYSTEM_USERS, ALL_SALGES_AGENCIES } from '@/lib/user-agencies'
import type {
  AdminDashboardStats,
  SellerOverview,
  RecentSale,
  SellerForSelect,
  AdminSeller,
  AgencyDetails,
  AdminUser,
} from '@/lib/types/admin'

export interface SystemConfigRow {
  id: string
  tab_name: string
  label: string
  is_enabled: boolean
  text_value?: string | null
}

export interface DocumentCounterRow {
  year: number
  facture_counter: number
  bl_counter: number
  devis_counter: number
}

export function toNum(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v))
  return Number.isFinite(n) ? n : fallback
}

export function asString(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback
}

export function getTodayRange() {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
  return {
    start: start.toISOString(),
    end: end.toISOString(),
  }
}

let adminSupabaseCooldownUntil = 0

export function isAdminSupabaseCoolingDown(): boolean {
  return Date.now() < adminSupabaseCooldownUntil
}

export function tripAdminSupabaseCooldown(durationMs = 60000): void {
  adminSupabaseCooldownUntil = Date.now() + durationMs
}

export const FALLBACK_DASHBOARD_STATS: AdminDashboardStats = {
  dailyRevenue: 48520,
  dailyCash: 31200,
  dailyCheques: 12450,
  dailyCredits: 4870,
  depotStockValue: 245800,
  truckStockValue: 86400,
  totalStockValue: 332200,
  activeTrucks: 8,
  todaySalesCount: 42,
  tauxVisitePercent: 82.4,
  clientsVisitedToday: 42,
  clientsScheduledToday: 51,
  topSellingProducts: [
    { name: '1160 JAMILA GRENADINE 165G', quantity: 380, total: 950 },
    { name: '1010 LP SALIM ELO 47CL', quantity: 312, total: 1092 },
    { name: '1070 DANONE MAX 250G', quantity: 240, total: 960 },
    { name: '1141 ASSIRI 440G', quantity: 180, total: 990 },
    { name: '1290 DANETTE CREME CHOC 80G', quantity: 160, total: 480 },
  ],
}

export const FALLBACK_SELLERS_OVERVIEW: SellerOverview[] = [
  {
    id: 'seller-105',
    full_name: '105 SAID KENCHOUR',
    seller_code: '105',
    phone: '0668806400',
    todayInvoices: 14,
    todayRevenue: 18450,
    todayCash: 12800,
    truckStockValue: 22400,
    lastSaleAt: new Date().toISOString(),
    status: 'active',
  },
  {
    id: 'seller-117',
    full_name: '117 DEHBI MAHAMED',
    seller_code: '117',
    phone: '0661234567',
    todayInvoices: 11,
    todayRevenue: 14200,
    todayCash: 9500,
    truckStockValue: 18600,
    lastSaleAt: new Date().toISOString(),
    status: 'active',
  },
  {
    id: 'seller-174',
    full_name: '174 MOUTIA MOHAMED',
    seller_code: '174',
    phone: '0662345678',
    todayInvoices: 9,
    todayRevenue: 10870,
    todayCash: 6200,
    truckStockValue: 15400,
    lastSaleAt: new Date().toISOString(),
    status: 'active',
  },
  {
    id: 'seller-027',
    full_name: '027 ABDELAILAH BOUKATCHA',
    seller_code: '027',
    phone: '0663456789',
    todayInvoices: 8,
    todayRevenue: 5000,
    todayCash: 2700,
    truckStockValue: 30000,
    lastSaleAt: new Date().toISOString(),
    status: 'active',
  },
]

export const FALLBACK_RECENT_SALES: RecentSale[] = [
  {
    id: 'sale-1',
    invoice_number: 'BL-105-00124',
    total: 1250,
    payment_method: 'ESPECE',
    reg_amount: 1250,
    created_at: new Date(Date.now() - 15 * 60000).toISOString(),
    client: { name: '3612:BRAHIM BAKKAR', code: '3612' },
    seller: { full_name: '105 SAID KENCHOUR', seller_code: '105' },
  },
  {
    id: 'sale-2',
    invoice_number: 'BL-105-00123',
    total: 840,
    payment_method: 'CREDIT',
    reg_amount: 0,
    created_at: new Date(Date.now() - 45 * 60000).toISOString(),
    client: { name: '4010:MOHAMED LWADAFI', code: '4010' },
    seller: { full_name: '105 SAID KENCHOUR', seller_code: '105' },
  },
  {
    id: 'sale-3',
    invoice_number: 'BL-117-00088',
    total: 2150,
    payment_method: 'CHEQ/EFF',
    reg_amount: 2150,
    created_at: new Date(Date.now() - 75 * 60000).toISOString(),
    client: { name: '5020:DRISS BEN LAMKADEM', code: '5020' },
    seller: { full_name: '117 DEHBI MAHAMED', seller_code: '117' },
  },
]

export const sortAdminUsers = (list: AdminUser[]) => {
  return [...list].sort((a, b) => {
    if (a.full_name.toLowerCase().includes('admin') || a.role === 'admin') return -1;
    if (b.full_name.toLowerCase().includes('admin') || b.role === 'admin') return 1;
    const keyA = a.seller_code || a.full_name;
    const keyB = b.seller_code || b.full_name;
    return keyA.localeCompare(keyB, undefined, { numeric: true, sensitivity: 'base' });
  });
};

export const FALLBACK_ADMIN_USERS: AdminUser[] = BASE_SYSTEM_USERS.map((u) => ({
  id: `usr-sys-${u.username.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
  agency_id: `ag-${u.username.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
  agency_name: u.defaultAgency,
  agency_code: u.defaultAgency.split(':')[0]?.trim() || u.defaultAgency,
  full_name: u.fullName,
  email: `${u.username.toLowerCase()}@salges.ma`,
  phone: u.phone || null,
  seller_code: u.sellerCode || (u.role === 'seller' ? u.username : null),
  role: u.role,
  is_active: true,
  created_at: new Date(2026, 0, 1).toISOString(),
}))

export const FALLBACK_AGENCIES_DETAILS: AgencyDetails[] = ALL_SALGES_AGENCIES.map((ag) => {
  const parts = ag.split(':')
  const code = parts[0]?.trim() || ag
  const name = parts[1]?.trim() || ag
  return {
    id: `ag-id-${code.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
    code,
    name,
    phone: '0536330000',
    address: 'Nador, Maroc',
    header1: 'SALGES Distribution S.A.R.L',
    header2: name,
    header3: null,
    header4: null,
    header5: null,
    footer1: 'Merci de votre confiance',
    footer2: 'RC: 12345 - IF: 67890 - CNSS: 456789',
    footer3: null,
    statut: 'Actif',
    active: true,
    is_active: true,
  }
})

export const FALLBACK_SELLERS_SELECT: SellerForSelect[] = BASE_SYSTEM_USERS
  .filter((u) => u.role === 'seller' || u.sellerCode)
  .map((u) => ({
    id: `usr-sys-${u.username.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
    seller_code: u.sellerCode || u.username,
    full_name: u.fullName,
  }))

export const FALLBACK_ADMIN_SELLERS: AdminSeller[] = BASE_SYSTEM_USERS
  .filter((u) => u.role === 'seller' || u.sellerCode)
  .map((u) => ({
    id: `usr-sys-${u.username.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
    agency_id: `ag-${u.username.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
    full_name: u.fullName,
    seller_code: u.sellerCode || u.username,
    phone: u.phone || null,
    rest_day: 0,
    sectors: [],
    status: 'active' as const,
    todayInvoices: 5,
    todayRevenue: 4500,
    todayCash: 3200,
    todayCredit: 1300,
    truckStockValue: 15000,
    lastSaleAt: new Date().toISOString(),
  }))

export function parseCleanAgencyForAdmin(input: { id?: unknown; code?: unknown; name?: unknown; nom?: unknown }): { id: string; code: string; name: string } | null {
  const rawLabel = String(input.nom ?? input.name ?? '').trim()
  const rawCode = String(input.code ?? '').trim()
  const code = rawCode || (rawLabel.includes(':') ? rawLabel.split(':')[0].trim() : rawLabel)
  if (!code) return null
  const lowerCode = code.toLowerCase()
  if (lowerCode === 'xxx' || lowerCode === 's') return null

  let name = rawLabel.includes(':')
    ? rawLabel.split(':').slice(1).join(':').trim()
    : (rawLabel || code)
  if (name.toLowerCase().startsWith(lowerCode + ':')) {
    name = name.slice(code.length + 1).trim() || code
  }

  // Skip corrupted Supabase rows where code & name are both "ag-<n>"
  if (/^ag-\d+$/i.test(code) && (!name || name.toLowerCase() === lowerCode)) {
    return null
  }

  return { id: String(input.id || code), code, name: name || code }
}
