'use client'

import React, { useState, useEffect, useMemo, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Truck,
  Package,
  Warehouse,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  ArrowUpDown,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  AlertTriangle,
  Eye,
  Edit3,
  Save,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
  Calendar,
  BarChart3,
  Users,
  ClipboardList,
  Send,
  RotateCcw,
  AlertCircle,
  Check,
  Hash,
  Building2,
  ArrowLeftRight,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { useLanguage } from '@/lib/context/LanguageContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  getCandidateFilePaths,
  readJsonSafely,
  writeJsonAtomically,
} from '@/lib/shared-paths'
import {
  T01_ARTICLES_COMMANDE_CATALOG,
  getLiveVendeurs,
  type T01ArticleCommandeCatalogItem,
} from '@/lib/msAccessCommandesTourneesEngine'
import {
  useLiveArticles,
  useLiveEmballages,
  mergeStringOptions,
} from '@/lib/use-live-master-data'
import { resolveEmballageDisplayAbbreviation } from '@/lib/user-emballages'
import { getTourneesFromAgencies } from '@/lib/user-agencies'

const accessBtnClass =
  'bg-[#e0dfe3] hover:bg-[#ecebe9] active:bg-[#c8c7cb] border border-t-white border-l-white border-r-[#555] border-b-[#555] px-3 py-1 font-bold text-black text-xs shadow-2xs select-none cursor-pointer disabled:opacity-50'

interface LoadingRequestItem {
  id: string
  sellerId?: string
  sellerCode: string
  sellerName: string
  agencyCode: string
  agencyName?: string
  targetDate: string
  totalCasiers: number
  totalValueDH: number
  items: LoadingRequestLine[]
  status: 'EN_ATTENTE_MAGASINIER' | 'PREPAREE_DEPOT' | 'CHARGEE' | 'REFUSEE'
  createdAt: string
  updatedAt?: string
}

interface LoadingRequestLine {
  productId?: string
  code: string
  designation: string
  pu: number
  packagingQty: number
  casiers: number
  units: number
  totalValue: number
}

interface PreparedItem {
  code: string
  designation: string
  pu: number
  packagingQty: number
  requestedCasiers: number
  requestedUnits: number
  adjustedCasiers: number
  adjustedUnits: number
  status: 'EN_ATTENTE' | 'AJUSTE' | 'VALIDE' | 'REFUSE'
  notes: string
}

function getLoadingRequestsPaths() {
  return getCandidateFilePaths('shared-loading-requests.json')
}

function getChargementPrepPaths() {
  return getCandidateFilePaths('shared-chargement-prep.json')
}

export default function ChargementPrepPage() {
  const { language, t } = useLanguage()
  const isAr = language === 'ar'
  const router = useRouter()
  const searchParams = useSearchParams()

  const [requests, setRequests] = useState<LoadingRequestItem[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string | null>('all')
  const [dateFilter, setDateFilter] = useState('')
  const [preparedItems, setPreparedItems] = useState<PreparedItem[]>([])
  const [showAllProducts, setShowAllProducts] = useState(false)
  const [globalNotes, setGlobalNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState<string | null>(null)

  const liveVendeurs = getLiveVendeurs()
  const { articles: liveArticles } = useLiveArticles()
  const liveEmballages = useLiveEmballages(false)

  const articlesCatalog = useMemo<T01ArticleCommandeCatalogItem[]>(() => {
    const byCode = new Map<string, T01ArticleCommandeCatalogItem>()
    T01_ARTICLES_COMMANDE_CATALOG.forEach((a) => byCode.set(a.codeArticle, a))
    liveArticles.forEach((a, idx) => {
      if (!byCode.has(a.ref)) {
        const unite = Math.max(1, Number(a.packaging_qty) || 24)
        byCode.set(a.ref, {
          ord: T01_ARTICLES_COMMANDE_CATALOG.length + idx + 1,
          codeArticle: a.ref,
          article: `${a.ref} ${a.designation}`.trim(),
          codeFamille: a.category || 'LAIT',
          codeCategorie: a.category || 'LAIT',
          nomCategorie: a.category || 'LAIT',
          prixUnitaire: a.pu,
          prixUnitaireG: a.pu,
          prixUnitaireSpecial: a.pu,
          prixAchat: a.pu,
          prixUnitaireRendus: a.pu,
          prixUnitaireRendusG: a.pu,
          prixUnitaireRendusSpecial: a.pu,
          tauxResT: 0,
          codeEmballage: 'CASIER 24',
          uniteEmballage: unite,
          uniteVente: 'U',
          unitePack: unite,
          pvnDisplay: a.pu,
          affichcmd: true,
          codeSusp: false,
        })
      }
    })
    return Array.from(byCode.values())
  }, [liveArticles])

  const tourneesList = getTourneesFromAgencies()

  useEffect(() => {
    const fetchRequests = async () => {
      setLoading(true)
      try {
        const res = await fetch('/api/sync-loading-requests', { cache: 'no-store' })
        if (res.ok) {
          const json = await res.json()
          const list = Array.isArray(json?.requests) ? json.requests : Array.isArray(json) ? json : []
          setRequests(list)
        }
      } catch (err) {
        console.error('Failed to load loading requests:', err)
        toast.error(isAr ? 'فشل تحميل طلبات الشحن' : 'Échec du chargement des demandes de chargement')
      } finally {
        setLoading(false)
      }
    }
    fetchRequests()

    const handleStorageSync = () => fetchRequests()
    window.addEventListener('storage', handleStorageSync)
    window.addEventListener('salges_loading_requests_updated', handleStorageSync)
    return () => {
      window.removeEventListener('storage', handleStorageSync)
      window.removeEventListener('salges_loading_requests_updated', handleStorageSync)
    }
  }, [isAr])

  useEffect(() => {
    if (!selectedRequestId) {
      setPreparedItems([])
      return
    }
    const selectedRequest = requests.find(r => r.id === selectedRequestId)
    if (!selectedRequest) return

    const loadPreparation = async () => {
      const initialPrepared: PreparedItem[] = selectedRequest.items.map(item => {
        const catalogItem = articlesCatalog.find(a => a.codeArticle === item.code)
        const pack = item.packagingQty > 1 ? item.packagingQty : (catalogItem?.uniteEmballage || 24)

        return {
          code: item.code,
          designation: item.designation,
          pu: item.pu,
          packagingQty: pack,
          requestedCasiers: item.casiers,
          requestedUnits: item.units,
          adjustedCasiers: item.casiers,
          adjustedUnits: item.units,
          status: 'EN_ATTENTE' as const,
          notes: '',
        }
      })

      if (showAllProducts) {
        const existingCodes = new Set(initialPrepared.map(p => p.code))
        articlesCatalog
          .filter(a => a.affichcmd && !a.codeSusp && !existingCodes.has(a.codeArticle))
          .forEach(art => {
            const pack = art.uniteEmballage
            initialPrepared.push({
              code: art.codeArticle,
              designation: art.article,
              pu: art.prixUnitaire,
              packagingQty: pack,
              requestedCasiers: 0,
              requestedUnits: 0,
              adjustedCasiers: 0,
              adjustedUnits: 0,
              status: 'EN_ATTENTE',
              notes: '',
            })
          })
      }

      const savedPrep = await loadSavedPreparation(selectedRequestId)
      if (savedPrep) {
        initialPrepared.forEach((item, idx) => {
          const saved = savedPrep.find(s => s.code === item.code)
          if (saved) {
            item.adjustedCasiers = saved.adjustedCasiers
            item.adjustedUnits = saved.adjustedUnits
            item.status = saved.status
            item.notes = saved.notes
          }
        })
      }

      setPreparedItems(initialPrepared)
    }
    loadPreparation()
  }, [selectedRequestId, requests, articlesCatalog, liveArticles, showAllProducts])

  const loadSavedPreparation = async (requestId: string): Promise<PreparedItem[] | null> => {
    try {
      const paths = getChargementPrepPaths()
      const data = await readJsonSafely<Record<string, PreparedItem[]>>(paths, {})
      return data[requestId] || null
    } catch {
      return null
    }
  }

  const savePreparation = async () => {
    if (!selectedRequestId) return
    setSaving(true)
    try {
      const paths = getChargementPrepPaths()
      const existing = await readJsonSafely<Record<string, PreparedItem[]>>(paths, {})
      existing[selectedRequestId] = preparedItems
      for (const p of paths) {
        await writeJsonAtomically(p, existing)
      }
      setLastSaved(new Date().toLocaleTimeString('fr-FR'))
      toast.success(isAr ? 'تم حفظ تحضير الشحن' : 'Préparation de chargement sauvegardée')

      const selectedRequest = requests.find(r => r.id === selectedRequestId)
      if (selectedRequest) {
        await fetch('/api/sync-loading-requests', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requestItem: {
              ...selectedRequest,
              status: 'PREPAREE_DEPOT',
              updatedAt: new Date().toISOString(),
              preparedItems: preparedItems.map(p => ({
                code: p.code,
                adjustedCasiers: p.adjustedCasiers,
                adjustedUnits: p.adjustedUnits,
                status: p.status,
                notes: p.notes,
              })),
            },
          }),
        })
      }
    } catch (err) {
      console.error('Failed to save preparation:', err)
      toast.error(isAr ? 'فشل الحفظ' : 'Échec de la sauvegarde')
    } finally {
      setSaving(false)
    }
  }

  const handleAdjustQuantity = (index: number, field: 'adjustedCasiers' | 'adjustedUnits', delta: number) => {
    setPreparedItems(prev => {
      const next = [...prev]
      const item = next[index]
      const pack = item.packagingQty
      let newValue = (item[field] || 0) + delta
      newValue = Math.max(0, newValue)

      if (field === 'adjustedCasiers') {
        const maxCasiers = item.requestedCasiers + 50
        newValue = Math.min(newValue, maxCasiers)
      } else {
        const maxUnits = pack - 1
        newValue = Math.min(newValue, maxUnits)
      }

      next[index] = {
        ...item,
        [field]: newValue,
        status: newValue !== item.requestedCasiers || next[index].adjustedUnits !== item.requestedUnits ? 'AJUSTE' : 'VALIDE',
      }
      return next
    })
  }

  const handleDirectInput = (index: number, field: 'adjustedCasiers' | 'adjustedUnits', value: string) => {
    const numValue = Math.max(0, parseInt(value || '0', 10) || 0)
    const item = preparedItems[index]
    const pack = item.packagingQty
    const maxCasiers = item.requestedCasiers + 50
    const maxUnits = pack - 1

    setPreparedItems(prev => {
      const next = [...prev]
      if (field === 'adjustedCasiers') {
        next[index] = {
          ...item,
          adjustedCasiers: Math.min(numValue, maxCasiers),
          status: Math.min(numValue, maxCasiers) !== item.requestedCasiers || item.adjustedUnits !== item.requestedUnits ? 'AJUSTE' : 'VALIDE',
        }
      } else {
        next[index] = {
          ...item,
          adjustedUnits: Math.min(numValue, maxUnits),
          status: item.adjustedCasiers !== item.requestedCasiers || Math.min(numValue, maxUnits) !== item.requestedUnits ? 'AJUSTE' : 'VALIDE',
        }
      }
      return next
    })
  }

  const handleStatusChange = (index: number, status: PreparedItem['status']) => {
    setPreparedItems(prev => {
      const next = [...prev]
      next[index] = { ...next[index], status }
      return next
    })
  }

  const handleNotesChange = (index: number, notes: string) => {
    setPreparedItems(prev => {
      const next = [...prev]
      next[index] = { ...next[index], notes }
      return next
    })
  }

  const handleValidateAll = () => {
    setPreparedItems(prev => prev.map(item => ({
      ...item,
      status: item.adjustedCasiers > 0 || item.adjustedUnits > 0 ? 'VALIDE' : 'REFUSE',
    })))
    toast.success(isAr ? 'تم اعتماد جميع الأصناف' : 'Tous les articles validés')
  }

  const handleRejectAll = () => {
    setPreparedItems(prev => prev.map(item => ({
      ...item,
      adjustedCasiers: 0,
      adjustedUnits: 0,
      status: 'REFUSE',
    })))
    toast.warning(isAr ? 'تم رفض جميع الأصناف' : 'Tous les articles refusés')
  }

  const handleResetToRequested = () => {
    setPreparedItems(prev => prev.map(item => ({
      ...item,
      adjustedCasiers: item.requestedCasiers,
      adjustedUnits: item.requestedUnits,
      status: 'EN_ATTENTE',
    })))
    toast.info(isAr ? 'تم إعادة الضبط للطلبيات' : 'Réinitialisé aux quantités demandées')
  }

  const filteredRequests = useMemo(() => {
    return requests.filter(req => {
      const matchesSearch = searchQuery === '' ||
        req.sellerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        req.sellerCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (req.agencyName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        req.id.toLowerCase().includes(searchQuery.toLowerCase())
      const matchesStatus = statusFilter === 'all' || req.status === statusFilter
      const matchesDate = dateFilter === '' || req.targetDate === dateFilter
      return matchesSearch && matchesStatus && matchesDate
    })
  }, [requests, searchQuery, statusFilter, dateFilter])

  const selectedRequest = requests.find(r => r.id === selectedRequestId)

  const statusLabels: Record<LoadingRequestItem['status'], string> = {
    EN_ATTENTE_MAGASINIER: isAr ? 'بانتظار أمين المستودع' : 'En attente magasinier',
    PREPAREE_DEPOT: isAr ? 'مجهزة في المستودع' : 'Préparée au dépôt',
    CHARGEE: isAr ? 'مشحونة' : 'Chargée',
    REFUSEE: isAr ? 'مرفوضة' : 'Refusée',
  }

  const statusColors: Record<LoadingRequestItem['status'], string> = {
    EN_ATTENTE_MAGASINIER: 'bg-amber-100 text-amber-800 border-amber-300',
    PREPAREE_DEPOT: 'bg-blue-100 text-blue-800 border-blue-300',
    CHARGEE: 'bg-green-100 text-green-800 border-green-300',
    REFUSEE: 'bg-red-100 text-red-800 border-red-300',
  }

  const preparedStatusLabels: Record<PreparedItem['status'], string> = {
    EN_ATTENTE: isAr ? 'بانتظار' : 'En attente',
    AJUSTE: isAr ? 'معدل' : 'Ajusté',
    VALIDE: isAr ? 'مصادق' : 'Validé',
    REFUSE: isAr ? 'مرفوض' : 'Refusé',
  }

  const preparedStatusColors: Record<PreparedItem['status'], string> = {
    EN_ATTENTE: 'bg-gray-100 text-gray-800 border-gray-300',
    AJUSTE: 'bg-amber-100 text-amber-800 border-amber-300',
    VALIDE: 'bg-green-100 text-green-800 border-green-300',
    REFUSE: 'bg-red-100 text-red-800 border-red-300',
  }

  const totalRequestedValue = useMemo(() =>
    preparedItems.reduce((sum, item) =>
      sum + (item.requestedCasiers * item.packagingQty + item.requestedUnits) * item.pu, 0), [preparedItems])
  const totalAdjustedValue = useMemo(() =>
    preparedItems.reduce((sum, item) =>
      sum + (item.adjustedCasiers * item.packagingQty + item.adjustedUnits) * item.pu, 0), [preparedItems])

  const exportToExcel = () => {
    if (!selectedRequest) return
    interface ExcelRow {
      'N°': number | string
      'Code': string
      'Désignation': string
      'PU': number
      'Colisage': number
      'Demandé (Casiers)': number
      'Demandé (Unités)': number
      'Ajusté (Casiers)': number
      'Ajusté (Unités)': number
      'Valeur Demandée': number
      'Valeur Ajustée': number
      'Statut': string
      'Notes': string
    }
    const rows: ExcelRow[] = preparedItems.map((item, idx) => ({
      'N°': idx + 1,
      'Code': item.code,
      'Désignation': item.designation,
      'PU': item.pu,
      'Colisage': item.packagingQty,
      'Demandé (Casiers)': item.requestedCasiers,
      'Demandé (Unités)': item.requestedUnits,
      'Ajusté (Casiers)': item.adjustedCasiers,
      'Ajusté (Unités)': item.adjustedUnits,
      'Valeur Demandée': (item.requestedCasiers * item.packagingQty + item.requestedUnits) * item.pu,
      'Valeur Ajustée': (item.adjustedCasiers * item.packagingQty + item.adjustedUnits) * item.pu,
      'Statut': preparedStatusLabels[item.status],
      'Notes': item.notes,
    }))
    rows.push({
      'N°': '',
      'Code': 'TOTAL',
      'Désignation': '',
      'PU': 0,
      'Colisage': 0,
      'Demandé (Casiers)': 0,
      'Demandé (Unités)': 0,
      'Ajusté (Casiers)': 0,
      'Ajusté (Unités)': 0,
      'Valeur Demandée': totalRequestedValue,
      'Valeur Ajustée': totalAdjustedValue,
      'Statut': '',
      'Notes': '',
    })
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Preparation_Chargement')
    XLSX.writeFile(wb, `Preparation_Chargement_${selectedRequest.targetDate.replace(/-/g, '')}_${selectedRequest.sellerCode}.xlsx`)
    toast.success('Export Excel réussi !')
  }

  const handlePrint = () => {
    window.print()
  }

  if (!selectedRequest) {
    return (
      <div className="min-h-screen bg-[#ece9d8] flex flex-col">
        <div className="bg-[#003399] text-white px-4 py-3 flex items-center justify-between border-b border-[#000080]">
          <h1 className="font-bold text-lg" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
            {isAr ? 'تحضير الشحن المقبل' : 'Préparation du Chargement Prochain'}
          </h1>
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2 py-1 bg-white/20 rounded">{isAr ? 'اختر طلباً من القائمة' : 'Sélectionnez une demande'}</span>
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center text-gray-600 p-8">
            <Package className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p className="text-lg">{isAr ? 'اختر طلب شحن من القائمة لبدء التحضير' : 'Sélectionnez une demande de chargement pour commencer la préparation'}</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#ece9d8] flex flex-col" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="bg-[#003399] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#000080]">
        <div className="flex items-center gap-3">
          <Truck className="w-6 h-6" />
          <h1 className="font-bold text-lg" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
            {isAr ? 'تحضير الشحن المقبل' : 'Préparation du Chargement Prochain'}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs px-2 py-1 bg-white/20 rounded font-mono">
            {selectedRequest.targetDate}
          </span>
          <span className={`text-xs px-2 py-1 rounded border font-bold ${statusColors[selectedRequest.status]}`}>
            {statusLabels[selectedRequest.status]}
          </span>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <aside className="w-80 bg-white border-r border-[#d4d0c8] flex flex-col overflow-y-auto">
          <div className="p-3 border-b border-[#d4d0c8] bg-[#f4f3ee]">
            <h3 className="font-bold text-sm mb-2" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
              {isAr ? 'طلبات الشحن' : 'Demandes de Chargement'}
            </h3>
            <div className="space-y-1.5">
              <Input
                placeholder={isAr ? 'بحث...' : 'Rechercher...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="text-xs h-7"
              />
              <div className="flex gap-1">
                <div className="flex-1">
                  <Select value={statusFilter} onValueChange={(val) => setStatusFilter(val)}>
                    <SelectTrigger className="h-7 text-xs py-0">
                      <SelectValue placeholder={isAr ? 'الحالة' : 'Statut'} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{isAr ? 'الكل' : 'Tous'}</SelectItem>
                      <SelectItem value="EN_ATTENTE_MAGASINIER">{isAr ? 'بانتظار' : 'En attente'}</SelectItem>
                      <SelectItem value="PREPAREE_DEPOT">{isAr ? 'مجهزة' : 'Préparée'}</SelectItem>
                      <SelectItem value="CHARGEE">{isAr ? 'مشحونة' : 'Chargée'}</SelectItem>
                      <SelectItem value="REFUSEE">{isAr ? 'مرفوضة' : 'Refusée'}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="text-xs h-7 w-24"
                />
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {loading ? (
              <div className="text-center text-gray-500 py-8">
                <RefreshCw className="w-6 h-6 mx-auto animate-spin mb-2" />
                <p className="text-xs">{isAr ? 'جاري التحميل...' : 'Chargement...'}</p>
              </div>
            ) : filteredRequests.length === 0 ? (
              <div className="text-center text-gray-500 py-8">
                <Package className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                <p className="text-xs">{isAr ? 'لا توجد طلبات مطابقة' : 'Aucune demande trouvée'}</p>
              </div>
            ) : (
              filteredRequests.map(req => (
                <button
                  key={req.id}
                  onClick={() => setSelectedRequestId(req.id)}
                  className={`w-full text-left p-2.5 rounded border text-xs transition-all ${
                    selectedRequestId === req.id
                      ? 'bg-[#003399] text-white border-[#003399] shadow-sm'
                      : 'bg-white border-[#d4d0c8] hover:bg-[#f4f3ee]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <span className="font-bold text-[#000080] truncate">{req.sellerName}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${statusColors[req.status]}`}>
                      {statusLabels[req.status]}
                    </span>
                  </div>
                  <div className="text-[10px] text-gray-600">
                    <div className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      <span>{req.sellerCode}</span>
                    </div>
                    {req.agencyName && (
                      <div className="flex items-center gap-1 mt-0.5">
                        <Building2 className="w-3 h-3" />
                        <span className="truncate">{req.agencyName}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1 mt-0.5">
                      <Package className="w-3 h-3" />
                      <span>{req.totalCasiers} {isAr ? 'صندوق' : 'casier'}</span>
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <BarChart3 className="w-3 h-3" />
                      <span className="font-mono">{formatAmount(req.totalValueDH)} DH</span>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="p-3 border-t border-[#d4d0c8] bg-[#f4f3ee]">
            <div className="text-xs text-gray-600 mb-2">
              {isAr ? `إجمالي: ${filteredRequests.length} طلب` : `Total: ${filteredRequests.length} demandes`}
            </div>
          </div>
        </aside>

        <main className="flex-1 flex flex-col overflow-hidden">
          <div className="p-3 border-b border-[#d4d0c8] bg-white flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
                {isAr ? 'تحضير:' : 'Préparation:'}
              </span>
              <span className="font-bold text-[#000080]">{selectedRequest.sellerName}</span>
              <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs font-mono">
                {selectedRequest.sellerCode}
              </span>
              {selectedRequest.agencyName && (
                <>
                  <ArrowLeftRight className="w-3.5 h-3.5 text-gray-400" />
                  <span className="font-bold text-green-700">{selectedRequest.agencyName}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAllProducts}
                  onChange={(e) => setShowAllProducts(e.target.checked)}
                  className="w-3.5 h-3.5 accent-blue-600"
                />
                <span>{isAr ? 'عرض كل المنتجات' : 'Afficher tous les produits'}</span>
              </label>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-3">
            <div className="overflow-x-auto">
              <table className="min-w-[1000px] w-full border-collapse text-[11px]">
                <thead className="bg-[#d4d0c8] sticky top-0 z-10 border-b border-[#808080]">
                  <tr>
                    <th className="border border-[#808080] px-2 py-1.5 text-center w-10 font-bold">N°</th>
                    <th className="border border-[#808080] px-2 py-1.5 text-left w-20 font-bold">Code</th>
                    <th className="border border-[#808080] px-2 py-1.5 text-left min-w-[180px] font-bold">Désignation</th>
                    <th className="border border-[#808080] px-2 py-1.5 text-right w-16 font-bold">PU</th>
                    <th className="border border-[#808080] px-2 py-1.5 text-center w-16 font-bold">Colisage</th>
                    <th className="border border-[#808080] px-2 py-1.5 text-center w-24 font-bold" style={{ backgroundColor: '#fff3cd' }}>
                      {isAr ? 'مطلوب' : 'Demandé'}
                    </th>
                    <th className="border border-[#808080] px-2 py-1.5 text-center w-28 font-bold" style={{ backgroundColor: '#cce5ff' }}>
                      {isAr ? 'معدل' : 'Ajusté'}
                    </th>
                    <th className="border border-[#808080] px-2 py-1.5 text-center w-20 font-bold">
                      {isAr ? 'الحالة' : 'Statut'}
                    </th>
                    <th className="border border-[#808080] px-2 py-1.5 text-left min-w-[120px] font-bold">
                      {isAr ? 'ملاحظات' : 'Notes'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d4d0c8]">
                  {preparedItems.map((item, idx) => (
                    <tr key={item.code} className={idx % 2 === 0 ? 'bg-white' : 'bg-[#fafafa]'} style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
                      <td className="border border-[#d4d0c8] px-2 py-1 text-center text-gray-500">{idx + 1}</td>
                      <td className="border border-[#d4d0c8] px-2 py-1 font-bold text-[#000080]">{item.code}</td>
                      <td className="border border-[#d4d0c8] px-2 py-1 font-bold text-black truncate max-w-[180px]">{item.designation}</td>
                      <td className="border border-[#d4d0c8] px-2 py-1 text-right font-mono">{item.pu.toFixed(2)}</td>
                      <td className="border border-[#d4d0c8] px-2 py-1 text-center text-gray-600">{item.packagingQty}</td>
                      <td className="border border-[#d4d0c8] px-1.5 py-1 text-center" style={{ backgroundColor: '#fff3cd' }}>
                        <div className="text-[10px] font-bold">{item.requestedCasiers}C</div>
                        <div className="text-[10px] text-gray-600">+ {item.requestedUnits}U</div>
                      </td>
                      <td className="border border-[#d4d0c8] px-1.5 py-1 text-center" style={{ backgroundColor: '#cce5ff' }}>
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => handleAdjustQuantity(idx, 'adjustedCasiers', -1)}
                            disabled={item.adjustedCasiers <= 0}
                            className="w-5 h-5 text-xs rounded border border-gray-300 hover:bg-gray-100 disabled:opacity-30"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            max={item.requestedCasiers + 50}
                            value={item.adjustedCasiers}
                            onChange={(e) => handleDirectInput(idx, 'adjustedCasiers', e.target.value)}
                            onBlur={(e) => handleDirectInput(idx, 'adjustedCasiers', e.target.value)}
                            className="w-14 text-center text-xs font-bold border border-blue-400 rounded bg-white outline-none"
                          />
                          <button
                            onClick={() => handleAdjustQuantity(idx, 'adjustedCasiers', 1)}
                            disabled={item.adjustedCasiers >= item.requestedCasiers + 50}
                            className="w-5 h-5 text-xs rounded border border-gray-300 hover:bg-gray-100 disabled:opacity-30"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="flex items-center justify-center gap-1 mt-0.5">
                          <button
                            onClick={() => handleAdjustQuantity(idx, 'adjustedUnits', -1)}
                            disabled={item.adjustedUnits <= 0}
                            className="w-5 h-5 text-xs rounded border border-gray-300 hover:bg-gray-100 disabled:opacity-30"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            max={item.packagingQty - 1}
                            value={item.adjustedUnits}
                            onChange={(e) => handleDirectInput(idx, 'adjustedUnits', e.target.value)}
                            onBlur={(e) => handleDirectInput(idx, 'adjustedUnits', e.target.value)}
                            className="w-14 text-center text-xs font-bold border border-blue-400 rounded bg-white outline-none"
                          />
                          <button
                            onClick={() => handleAdjustQuantity(idx, 'adjustedUnits', 1)}
                            disabled={item.adjustedUnits >= item.packagingQty - 1}
                            className="w-5 h-5 text-xs rounded border border-gray-300 hover:bg-gray-100 disabled:opacity-30"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                      <td className="border border-[#d4d0c8] px-2 py-1 text-center">
                        <Select value={item.status} onValueChange={(v) => handleStatusChange(idx, v as PreparedItem['status'])}>
                          <SelectTrigger className="h-6 text-[10px] py-0">
                            <SelectValue placeholder="--" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="EN_ATTENTE">{isAr ? 'بانتظار' : 'En attente'}</SelectItem>
                            <SelectItem value="AJUSTE">{isAr ? 'معدل' : 'Ajusté'}</SelectItem>
                            <SelectItem value="VALIDE">{isAr ? 'مصادق' : 'Validé'}</SelectItem>
                            <SelectItem value="REFUSE">{isAr ? 'مرفوض' : 'Refusé'}</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="border border-[#d4d0c8] px-2 py-1">
                        <input
                          type="text"
                          value={item.notes}
                          onChange={(e) => handleNotesChange(idx, e.target.value)}
                          placeholder={isAr ? 'ملاحظات...' : 'Notes...'}
                          className="w-full text-[10px] border border-gray-300 rounded px-1 py-0.5 outline-none"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[#d4d0c8] sticky bottom-0 border-t-2 border-black font-bold">
                  <tr>
                    <td colSpan={5} className="border border-[#808080] px-2 py-2 text-right">TOTAL GÉNÉRAL</td>
                    <td className="border border-[#808080] px-2 py-2 text-center bg-[#fff3cd] font-mono text-red-700">
                      {formatAmount(totalRequestedValue)} DH
                    </td>
                    <td className="border border-[#808080] px-2 py-2 text-center bg-[#cce5ff] font-mono text-blue-700">
                      {formatAmount(totalAdjustedValue)} DH
                    </td>
                    <td colSpan={2} className="border border-[#808080] px-2 py-2" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <div className="p-3 border-t border-[#d4d0c8] bg-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-600">
                {isAr ? 'آخر حفظ:' : 'Dernière sauvegarde:'} {lastSaved || '—'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleResetToRequested}
                className={`${accessBtnClass} px-3 py-1.5`}
                title={isAr ? 'إعادة الضبط للكميات المطلوبة' : 'Réinitialiser aux quantités demandées'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'إعادة الضبط' : 'Réinitialiser'}</span>
              </button>
              <button
                onClick={handleRejectAll}
                className={`${accessBtnClass} px-3 py-1.5`}
                style={{ backgroundColor: '#ffe0e0', borderColor: '#ff9999' }}
              >
                <XCircle className="w-3.5 h-3.5 text-red-600" />
                <span className="text-red-700">{isAr ? 'رفض الكل' : 'Refuser tout'}</span>
              </button>
              <button
                onClick={handleValidateAll}
                className={`${accessBtnClass} px-3 py-1.5`}
                style={{ backgroundColor: '#e0ffe0', borderColor: '#99ff99' }}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                <span className="text-green-700">{isAr ? 'اعتماد الكل' : 'Valider tout'}</span>
              </button>
              <button
                onClick={exportToExcel}
                disabled={saving}
                className={`${accessBtnClass} px-3 py-1.5`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-green-700" />
                <span>{isAr ? 'Excel' : 'Excel'}</span>
              </button>
              <button
                onClick={handlePrint}
                className={`${accessBtnClass} px-3 py-1.5`}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{isAr ? 'طباعة' : 'Imprimer'}</span>
              </button>
              <button
                onClick={savePreparation}
                disabled={saving}
                className="bg-[#003399] hover:bg-[#00297a] text-white border border-[#000080] px-4 py-1.5 font-bold text-xs shadow-sm flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Sauvegarde...') : (isAr ? 'حفظ التحضير' : 'Sauvegarder')}</span>
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}