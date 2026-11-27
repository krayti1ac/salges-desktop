'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  Printer,
  FileSpreadsheet,
  Plus,
  Trash2,
  RotateCcw,
  Save,
  Search,
  Filter,
  CheckSquare,
  Package,
  Layers,
  ArrowUpDown,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import { useLanguage } from '@/lib/context/LanguageContext'
import { getPurchaseAgencies, getOtherAgencies, resolveDisplayAgency, type AgenceRecord } from '@/lib/user-agencies'
import { getPurchaseSuppliers, resolveDisplaySupplier, type SupplierRecord } from '@/lib/user-suppliers'
import {
  getAllActivePackaging,
  getConsigneEmballageSlots,
  getEmballageAbbreviation,
  resolveEmballageDisplayAbbreviation,
  type EmballageRecord,
} from '@/lib/user-emballages'
import { DANONE_SUPPLIER_CATALOG } from '@/lib/danone-supplier-catalog'
import { getSharedArticlesMap, type SharedArticleRecord } from '@/lib/actions/shared-articles'
import { useLiveMotifsAvaries, mergeStringOptions } from '@/lib/use-live-master-data'

export interface AvoirLine {
  id: string
  reference: string
  nom: string
  emballage: string
  colisage: number
  qtCarton: number
  qt: number
  pu: number
  tva: number
  ht: number
  total: number
  remisePercent: number
  erreur: string
}

export interface EmballageRetours {
  casier24: number
  d40Haut: number
  cPlf: number
  casierTetra: number
  paletteBois: number
  cALait: number
}

export interface AvoirRecord {
  id: string
  avoirNo: string
  date: string
  fournisseur: string
  agency: string
  stockChange: boolean
  motif: string
  lines: AvoirLine[]
  emballages: EmballageRetours
  totalHt: number
  totalTtc: number
}

const EMBALLAGE_INFO = [
  { key: 'casier24' as const, code: '100', label: 'CASIER 24', unitPrice: 24 },
  { key: 'd40Haut' as const, code: '200', label: 'D40 HAUT', unitPrice: 48 },
  { key: 'cPlf' as const, code: '250', label: 'C.PLF', unitPrice: 32 },
  { key: 'casierTetra' as const, code: '251', label: 'Casier Tetra', unitPrice: 24 },
  { key: 'paletteBois' as const, code: '252', label: 'PALETTE EN BOIS', unitPrice: 100 },
  { key: 'cALait' as const, code: '335', label: 'C. A LAIT', unitPrice: 24 },
]

const SEED_AVOIRS: AvoirRecord[] = [
  {
    id: 'AV-1',
    avoirNo: 'AV-CD-2026-0012',
    date: '2026-10-08',
    fournisseur: 'CENTRALE DANONE',
    agency: 'DEPOT',
    stockChange: true,
    motif: 'Périmés / Avariés',
    emballages: {
      casier24: 0,
      d40Haut: 5,
      cPlf: 0,
      casierTetra: 4,
      paletteBois: 1,
      cALait: 0,
    },
    lines: [
      {
        id: '1',
        reference: 'C1010',
        nom: 'Salim Fraise 110g',
        emballage: 'D40 HAUT',
        colisage: 24,
        qtCarton: 5,
        qt: 120,
        pu: 2.20,
        tva: 0,
        ht: 264.00,
        total: 264.00,
        remisePercent: 0,
        erreur: '',
      },
      {
        id: '2',
        reference: 'C1160',
        nom: 'Jamila Boisson 170g',
        emballage: 'Casier Tetra',
        colisage: 20,
        qtCarton: 4,
        qt: 80,
        pu: 3.20,
        tva: 0,
        ht: 256.00,
        total: 256.00,
        remisePercent: 0,
        erreur: '',
      },
    ],
    totalHt: 520.00,
    totalTtc: 520.00,
  },
  {
    id: 'AV-2',
    avoirNo: 'AV-CD-2026-0014',
    date: '2026-10-07',
    fournisseur: 'CENTRALE DANONE',
    agency: 'DEPOT',
    stockChange: false,
    motif: 'Ajustement tarifaire',
    emballages: {
      casier24: 0,
      d40Haut: 0,
      cPlf: 0,
      casierTetra: 0,
      paletteBois: 0,
      cALait: 0,
    },
    lines: [
      {
        id: '1',
        reference: 'C1040',
        nom: 'LAIT UHT ENTIER SALIM 1L SQUAR',
        emballage: 'Pack',
        colisage: 6,
        qtCarton: 40,
        qt: 240,
        pu: 10.10,
        tva: 0,
        ht: 2424.00,
        total: 2424.00,
        remisePercent: 0,
        erreur: '',
      },
    ],
    totalHt: 2424.00,
    totalTtc: 2424.00,
  },
]

function AvoirsContent() {
  const { isAr } = useLanguage()
  const searchParams = useSearchParams()
  const router = useRouter()
  const modeParam = searchParams.get('mode') || 'modifications'
  const liveMotifs = useLiveMotifsAvaries()
  const motifOptions = useMemo(
    () =>
      mergeStringOptions(
        liveMotifs,
        ['Périmés / Avariés', 'Erreur livraison / Manque', 'Ajustement tarifaire', 'Déconsignation emballage']
      ),
    [liveMotifs]
  )

  const [records, setRecords] = useState<AvoirRecord[]>(SEED_AVOIRS)

  useEffect(() => {
    fetch('/api/sync-achats-avoirs', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (Array.isArray(json?.records) && json.records.length > 0) {
          setRecords(json.records)
        }
      })
      .catch(() => {})
  }, [])
  const [currentIdx, setCurrentIdx] = useState<number>(0)
  const [showConsultations, setShowConsultations] = useState<boolean>(modeParam === 'consultations')

  // الحقول الرئيسية لرأس وثيقة الإرجاع / Avoir
  const [avoirNo, setAvoirNo] = useState<string>('AV-CD-2026-0012')
  const [date, setDate] = useState<string>('2026-10-08')
  const [fournisseur, setFournisseur] = useState<string>('')
  const [agency, setAgency] = useState<string>('DEPOT')
  const [stockChange, setStockChange] = useState<boolean>(true)
  const [motif, setMotif] = useState<string>('Périmés / Avariés')

  // سطور المواد المرجعة
  const [lines, setLines] = useState<AvoirLine[]>(SEED_AVOIRS[0].lines)
  const [activeRowIdx, setActiveRowIdx] = useState<number>(0)
  const [isEditing, setIsEditing] = useState<boolean>(true)

  // تتبع الصناديق والأغلفة المحملة مع السلعة المرجعة للشركة
  const [emballages, setEmballages] = useState<EmballageRetours>(SEED_AVOIRS[0].emballages)

  // الأصناف المشتركة والكتالوج الشامل
  const [sharedArticlesMap, setSharedArticlesMap] = useState<Record<string, SharedArticleRecord>>({})
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false)

  // فلاتر البحث في جدول الاستشارة
  const [consultFilterFourn, setConsultFilterFourn] = useState<string>('ALL')
  const [consultFilterYear, setConsultFilterYear] = useState<string>('ALL')

  const [purchaseAgencies, setPurchaseAgencies] = useState<AgenceRecord[]>([])
  const [otherAgencies, setOtherAgencies] = useState<AgenceRecord[]>([])
  const [purchaseSuppliers, setPurchaseSuppliers] = useState<SupplierRecord[]>([])
  const [activePackaging, setActivePackaging] = useState<EmballageRecord[]>([])

  useEffect(() => {
    const handleSync = () => {
      setPurchaseAgencies(getPurchaseAgencies())
      setOtherAgencies(getOtherAgencies())
      const pSup = getPurchaseSuppliers()
      setPurchaseSuppliers(pSup)
      setFournisseur((curr) => curr || pSup[0]?.nom || pSup[0]?.name || '')
      setActivePackaging(getAllActivePackaging())
    }
    handleSync()

    fetch('/api/sync-agencies')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.success && Array.isArray(data.agencies) && data.agencies.length > 0) {
          try {
            safeLocalStorageSetItem('salges_quick_agences', JSON.stringify(data.agencies))
          } catch {}
          handleSync()
        }
      })
      .catch(() => {})

    window.addEventListener('salges_agences_updated', handleSync)
    window.addEventListener('salges_depots_updated', handleSync)
    window.addEventListener('salges_fournisseurs_updated', handleSync)
    window.addEventListener('salges_suppliers_updated', handleSync)
    window.addEventListener('salges_emballages_updated', handleSync)
    window.addEventListener('storage', handleSync)
    return () => {
      window.removeEventListener('salges_agences_updated', handleSync)
      window.removeEventListener('salges_depots_updated', handleSync)
      window.removeEventListener('salges_fournisseurs_updated', handleSync)
      window.removeEventListener('salges_suppliers_updated', handleSync)
      window.removeEventListener('salges_emballages_updated', handleSync)
      window.removeEventListener('storage', handleSync)
    }
  }, [])

  useEffect(() => {
    getSharedArticlesMap()
      .then((m) => {
        if (m) setSharedArticlesMap(m)
      })
      .catch(() => {})
  }, [])

  // دمج كتالوج دانون مع الأصناف المشتركة لسهولة اختيار الصنف
  const allCatalogItems = useMemo(() => {
    const map = new Map<string, { ref: string; nom: string; pu: number; emballage: string; colisage: number }>()

    for (const item of DANONE_SUPPLIER_CATALOG) {
      map.set(item.designation, {
        ref: item.refUsine,
        nom: item.designation,
        pu: item.puBrut,
        emballage: item.emballageAccess === 'PALETTE EN BOIS' ? 'Pack' : item.emballageAccess,
        colisage: item.uniteEmb || 24,
      })
    }

    for (const s of Object.values(sharedArticlesMap)) {
      if (!s.designation) continue
      const existing = map.get(s.designation)
      map.set(s.designation, {
        ref: s.ref || s.codeFrns || (s.code ? `C${s.code}` : existing?.ref || ''),
        nom: s.designation,
        pu: s.pu || existing?.pu || 0,
        emballage: existing?.emballage || 'Pack',
        colisage: s.packaging_qty || existing?.colisage || 24,
      })
    }

    return Array.from(map.values()).sort((a, b) => a.nom.localeCompare(b.nom))
  }, [sharedArticlesMap])

  // تحميل وثيقة إلى النموذج
  const loadAvoirIntoForm = (rec: AvoirRecord) => {
    setAvoirNo(rec.avoirNo)
    setDate(rec.date)
    setFournisseur(resolveDisplaySupplier(rec.fournisseur))
    setAgency(resolveDisplayAgency(rec.agency))
    setStockChange(rec.stockChange)
    const normalizedMotif = (rec.motif || 'Périmés / Avariés')
      .replace(/\s*\([^)]*[\u0600-\u06FF][^)]*\)/g, '')
      .trim()
    setMotif(normalizedMotif || 'Périmés / Avariés')
    setLines(rec.lines || [])
    setEmballages(rec.emballages || { casier24: 0, d40Haut: 0, cPlf: 0, casierTetra: 0, paletteBois: 0, cALait: 0 })
    setActiveRowIdx(0)
  }

  // حساب إجماليات السطور
  const totals = useMemo(() => {
    let totalQtCarton = 0
    let totalQt = 0
    let totalHt = 0
    let totalTtc = 0

    for (const l of lines) {
      totalQtCarton += Number(l.qtCarton) || 0
      totalQt += Number(l.qt) || 0
      totalHt += Number(l.ht) || 0
      totalTtc += Number(l.total) || 0
    }

    return { totalQtCarton, totalQt, totalHt, totalTtc }
  }, [lines])

  // حساب قيمة أمانات الصناديق والأغلفة المرجعة للشركة
  const liveEmballageCols = useMemo(() => {
    const slots = getConsigneEmballageSlots(activePackaging.length > 0 ? activePackaging : undefined)
    return slots.map((s) => {
      const legacy = EMBALLAGE_INFO.find((d) => d.key === s.key)
      return {
        key: s.key,
        code: s.code,
        label: s.abreviation,
        fullName: s.nom,
        unitPrice: legacy?.unitPrice ?? s.prix ?? 0,
      }
    })
  }, [activePackaging])

  const emballageTotals = useMemo(() => {
    let totalCrates = 0
    let totalValue = 0

    for (const item of liveEmballageCols) {
      const q = emballages[item.key] || 0
      totalCrates += q
      totalValue += q * item.unitPrice
    }

    return { totalCrates, totalValue }
  }, [emballages, liveEmballageCols])

  // تحديث سطر من سطور المرتجع
  const handleUpdateLine = (index: number, field: keyof AvoirLine, val: any) => {
    const updated = [...lines]
    const cur = { ...updated[index] }

    if (field === 'nom' || field === 'reference') {
      const found = allCatalogItems.find(
        (it) => it.nom === val || it.ref.toLowerCase() === String(val).toLowerCase()
      )
      if (found) {
        cur.reference = found.ref
        cur.nom = found.nom
        cur.pu = found.pu
        cur.emballage = found.emballage
        cur.colisage = found.colisage
        cur.qt = cur.qtCarton > 0 ? cur.qtCarton * cur.colisage : cur.qt
        cur.ht = Number((cur.qt * cur.pu).toFixed(2))
        cur.total = Number((cur.ht * (1 + cur.tva / 100)).toFixed(2))
      } else {
        ;(cur as any)[field] = val
      }
    } else if (field === 'qtCarton') {
      const qtc = Math.max(0, parseInt(val) || 0)
      cur.qtCarton = qtc
      cur.qt = qtc * (cur.colisage || 1)
      cur.ht = Number((cur.qt * cur.pu).toFixed(2))
      cur.total = Number((cur.ht * (1 + cur.tva / 100)).toFixed(2))
    } else if (field === 'qt') {
      const q = Math.max(0, parseInt(val) || 0)
      cur.qt = q
      cur.qtCarton = cur.colisage > 0 ? Math.ceil(q / cur.colisage) : 0
      cur.ht = Number((cur.qt * cur.pu).toFixed(2))
      cur.total = Number((cur.ht * (1 + cur.tva / 100)).toFixed(2))
    } else if (field === 'pu') {
      const p = Math.max(0, parseFloat(val) || 0)
      cur.pu = p
      cur.ht = Number((cur.qt * p).toFixed(2))
      cur.total = Number((cur.ht * (1 + cur.tva / 100)).toFixed(2))
    } else {
      ;(cur as any)[field] = val
      cur.ht = Number((cur.qt * cur.pu).toFixed(2))
      cur.total = Number((cur.ht * (1 + cur.tva / 100)).toFixed(2))
    }

    updated[index] = cur
    setLines(updated)
  }

  // إضافة سطر جديد للمرتجع
  const handleAddLine = () => {
    const defaultItem = allCatalogItems[0] || {
      ref: 'C1003',
      nom: 'DANONE ASSIL VANILLE 110G',
      pu: 1.8333,
      emballage: 'D40 HAUT',
      colisage: 96,
    }

    const newLine: AvoirLine = {
      id: `L-${Date.now()}`,
      reference: defaultItem.ref,
      nom: defaultItem.nom,
      emballage: defaultItem.emballage,
      colisage: defaultItem.colisage,
      qtCarton: 1,
      qt: defaultItem.colisage,
      pu: defaultItem.pu,
      tva: 0,
      ht: Number((defaultItem.colisage * defaultItem.pu).toFixed(2)),
      total: Number((defaultItem.colisage * defaultItem.pu).toFixed(2)),
      remisePercent: 0,
      erreur: '',
    }

    setLines([...lines, newLine])
    setActiveRowIdx(lines.length)
  }

  // حذف سطر
  const handleDeleteLine = (index: number) => {
    if (lines.length <= 1) {
      toast.warning(
        isAr
          ? 'يجب أن تحتوي الوثيقة على سطر واحد على الأقل'
          : 'Le document doit contenir au moins une ligne'
      )
      return
    }
    const updated = lines.filter((_, i) => i !== index)
    setLines(updated)
    setActiveRowIdx(Math.max(0, index - 1))
  }

  // حساب الصناديق المحملة مع السلعة المرجعة تلقائياً (Calculer Emballage)
  const handleCalculerEmballage = () => {
    const counts: EmballageRetours = {
      casier24: 0,
      d40Haut: 0,
      cPlf: 0,
      casierTetra: 0,
      paletteBois: emballages.paletteBois || 0,
      cALait: 0,
    }

    for (const l of lines) {
      const qteC = Number(l.qtCarton) || (l.colisage > 0 ? Math.ceil(l.qt / l.colisage) : 0)
      const emb = (l.emballage || '').toUpperCase().trim()

      if (emb.includes('CASIER 24') || emb === '100') {
        counts.casier24 += qteC
      } else if (emb.includes('D40') || emb === '200') {
        counts.d40Haut += qteC
      } else if (emb.includes('PLF') || emb === '250') {
        counts.cPlf += qteC
      } else if (emb.includes('TETRA') || emb === '251') {
        counts.casierTetra += qteC
      } else if (emb.includes('LAIT') || emb === '335') {
        counts.cALait += qteC
      }
    }

    // تقدير الطبليات إذا كانت هناك صناديق
    const totalCrates = counts.casier24 + counts.d40Haut + counts.cPlf + counts.casierTetra + counts.cALait
    if (totalCrates > 0 && counts.paletteBois === 0) {
      counts.paletteBois = Math.max(1, Math.ceil(totalCrates / 35))
    }

    setEmballages(counts)
    toast.success(
      isAr
        ? 'تم احتساب الصناديق والطبليات المحملة مع البضاعة المرجعة بنجاح !'
        : 'Casiers et palettes chargés avec le retour calculés avec succès !'
    )
  }

  // حفظ الوثيقة
  const handleSave = () => {
    if (!avoirNo.trim()) {
      toast.error(isAr ? 'يرجى إدخال رقم وثيقة الإرجاع (N° Avoir)' : "Veuillez saisir le N° d'Avoir")
      return
    }

    const rec: AvoirRecord = {
      id: records[currentIdx]?.id || `AV-${Date.now()}`,
      avoirNo: avoirNo.trim(),
      date,
      fournisseur,
      agency,
      stockChange,
      motif,
      lines,
      emballages,
      totalHt: totals.totalHt,
      totalTtc: totals.totalTtc,
    }

    const updated = [...records]
    const existIdx = updated.findIndex((r) => r.avoirNo === rec.avoirNo)
    if (existIdx >= 0) {
      updated[existIdx] = rec
      toast.success(
        isAr
          ? `تم تحديث وثيقة الإرجاع ${rec.avoirNo} بنجاح !`
          : `Avoir ${rec.avoirNo} mis à jour avec succès !`
      )
    } else {
      updated.push(rec)
      toast.success(
        isAr
          ? `تم تسجيل وثيقة الإرجاع الجديدة ${rec.avoirNo} بنجاح !`
          : `Nouvel avoir ${rec.avoirNo} enregistré avec succès !`
      )
    }

    setRecords(updated)
    fetch('/api/sync-achats-avoirs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item: rec }),
    }).catch(() => {})
  }

  // إنشاء إشعار إرجاع جديد (*)
  const handleNewDocument = () => {
    const nextNo = `AV-CD-2026-${(records.length + 10).toString().padStart(4, '0')}`
    setAvoirNo(nextNo)
    setDate(new Date().toISOString().split('T')[0])
    setStockChange(true)
    setMotif('Périmés / Avariés')
    setLines([])
    setEmballages({ casier24: 0, d40Haut: 0, cPlf: 0, casierTetra: 0, paletteBois: 0, cALait: 0 })
    handleAddLine()
    setIsEditing(true)
    toast.info(isAr ? `إنشاء وثيقة إرجاع جديدة: ${nextNo}` : `Nouvel avoir créé : ${nextNo}`)
  }

  // كلاس الأزرار الكلاسيكية لـ MS Access
  const accessBtn =
    'bg-[#d4d0c8] hover:bg-[#e4e4e4] active:bg-[#b0b0b0] text-black font-bold px-3 py-1 border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] active:border-t-[#404040] active:border-l-[#404040] active:border-r-white active:border-b-white text-xs select-none shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition'

  return (
    <div
      dir="ltr"
      className="bg-[#c0c0c0] font-sans text-xs select-none flex-1 flex flex-col min-h-[calc(100vh-80px)] border-2 border-white shadow-inner"
    >
      {/* 1. الشريط العلوي الأزرق الكلاسيكي لـ MS Access */}
      <div className="bg-[#5a6be6] text-white px-3 py-1 flex flex-wrap justify-between items-center border-b-2 border-gray-700 gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <CheckSquare className="w-5 h-5 text-yellow-300" />
          <h1 className="text-xl font-bold tracking-wider">AVOIRS FOURNISSEURS</h1>
          <span className="text-xs font-semibold bg-blue-900/60 px-2 py-0.5 rounded border border-white/30">
            {showConsultations ? 'Consultation & Recherche' : 'Saisie & Modifications'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] bg-blue-900/60 px-2 py-0.5 border border-white/30">
            Document {records.length > 0 ? currentIdx + 1 : 1} / {Math.max(1, records.length)}
          </span>
          <button
            type="button"
            onClick={() => setShowConsultations(!showConsultations)}
            className="border border-white bg-[#4353c7] hover:bg-blue-700 text-white font-bold px-3 py-0.5 shadow cursor-pointer"
          >
            {showConsultations ? 'Formulaire Saisie' : 'Affichage Liste'}
          </button>
        </div>
      </div>

      {/* 2. شريط البحث السريع عن وصولات الإرجاع القائمة (Recherche Avoir) */}
      <div className="bg-[#a8a8a8] px-4 py-1.5 border-b border-t border-gray-600 flex flex-wrap items-center gap-6 shadow-sm select-none">
        <div className="flex items-center gap-2 flex-1 min-w-[280px] max-w-[500px]">
          <label className="font-bold text-white text-xs drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)] whitespace-nowrap">
            rech avoir :
          </label>
          <select
            value={avoirNo}
            onChange={(e) => {
              const val = e.target.value
              const idx = records.findIndex((r) => r.avoirNo === val)
              if (idx !== -1) {
                setCurrentIdx(idx)
                loadAvoirIntoForm(records[idx])
                setShowConsultations(false)
              }
            }}
            className="bg-white border border-gray-700 shadow-inner px-2 py-0.5 text-xs text-black font-semibold h-[24px] w-full outline-none cursor-pointer focus:border-blue-700"
          >
            <option value="">Sélectionner N° Avoir...</option>
            {records.map((r, i) => (
              <option key={`av-${r.id}-${i}`} value={r.avoirNo}>
                {r.avoirNo} ({r.date}) - {r.fournisseur} - {formatAmount(r.totalTtc)} DH
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-white font-bold text-xs drop-shadow">Fournisseur :</span>
          <select
            value={resolveDisplaySupplier(fournisseur)}
            onChange={(e) => setFournisseur(e.target.value)}
            className="bg-white border border-gray-700 px-2 py-0.5 text-xs font-semibold h-[24px] outline-none"
          >
            {(() => {
              const displaySup = resolveDisplaySupplier(fournisseur)
              const exists = purchaseSuppliers.some((s) => s.nom === displaySup || s.name === displaySup)
              return displaySup && !exists ? <option value={displaySup}>⚠️ {displaySup}</option> : null
            })()}
            {purchaseSuppliers.map((s) => (
              <option key={s.id} value={s.nom || s.name}>{s.nom || s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. محتوى الشاشة: جدول الاستشارة الشامل أو نموذج الـ Access الكلاسيكي */}
      {showConsultations ? (
        /* وضع الاستشارة الشاملة مع الفرز */
        <div className="p-3 bg-[#d4d0c8] min-h-[480px] flex-1 flex flex-col">
          <div className="bg-[#e4e4e4] border border-gray-600 px-3 py-2 mb-2 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
            <div className="flex items-center gap-3">
              <Filter className="w-4 h-4 text-blue-900" />
              <span className="font-bold text-gray-800">Filtrer par Fournisseur :</span>
              <select
                value={consultFilterFourn}
                onChange={(e) => setConsultFilterFourn(e.target.value)}
                className="bg-white border border-gray-500 px-2 py-0.5 text-xs font-semibold h-[24px]"
              >
                <option value="ALL">-- Tous les Fournisseurs --</option>
                {consultFilterFourn !== 'ALL' &&
                  !purchaseSuppliers.some((s) => (s.nom || s.name) === consultFilterFourn) && (
                    <option value={consultFilterFourn}>⚠️ {consultFilterFourn}</option>
                  )}
                {purchaseSuppliers.map((s) => (
                  <option key={s.id} value={s.nom || s.name}>{s.nom || s.name}</option>
                ))}
              </select>
            </div>

            <div className="font-mono font-bold text-[11px] bg-white border border-gray-400 px-2.5 py-0.5">
              Total Avoirs : {records.length} | Montant Net :{' '}
              {formatAmount(records.reduce((s, r) => s + r.totalTtc, 0))} DH
            </div>
          </div>

          <div className="bg-white border-2 border-gray-600 overflow-x-auto flex-1 shadow-sm">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#6b7be8] text-white">
                  <th className="border border-gray-400 px-2 py-1 text-left">N° Avoir</th>
                  <th className="border border-gray-400 px-2 py-1 text-left">Date</th>
                  <th className="border border-gray-400 px-2 py-1 text-left">Fournisseur</th>
                  <th className="border border-gray-400 px-2 py-1 text-left">Motif de Retour</th>
                  <th className="border border-gray-400 px-2 py-1 text-center">Stock Change</th>
                  <th className="border border-gray-400 px-2 py-1 text-right">Lignes</th>
                  <th className="border border-gray-400 px-2 py-1 text-right">Total HT</th>
                  <th className="border border-gray-400 px-2 py-1 text-right">Total TTC</th>
                </tr>
              </thead>
              <tbody>
                {records
                  .filter(
                    (r) =>
                      consultFilterFourn === 'ALL' ||
                      r.fournisseur.toLowerCase() === consultFilterFourn.toLowerCase()
                  )
                  .map((rec, i) => (
                    <tr
                      key={rec.id}
                      onClick={() => {
                        setCurrentIdx(i)
                        loadAvoirIntoForm(rec)
                        setShowConsultations(false)
                      }}
                      className="hover:bg-yellow-100 cursor-pointer border-b border-gray-300"
                    >
                      <td className="border border-gray-300 px-2 py-1 font-bold bg-[#ffffcc] text-blue-950">
                        {rec.avoirNo}
                      </td>
                      <td className="border border-gray-300 px-2 py-1">{rec.date}</td>
                      <td className="border border-gray-300 px-2 py-1 font-bold">{rec.fournisseur}</td>
                      <td className="border border-gray-300 px-2 py-1">{rec.motif}</td>
                      <td className="border border-gray-300 px-2 py-1 text-center font-bold">
                        {rec.stockChange ? (
                          <span className="text-emerald-700">OUI (Sortie Stock)</span>
                        ) : (
                          <span className="text-slate-500">NON</span>
                        )}
                      </td>
                      <td className="border border-gray-300 px-2 py-1 text-right font-bold">
                        {rec.lines.length}
                      </td>
                      <td className="border border-gray-300 px-2 py-1 text-right">
                        {formatAmount(rec.totalHt)} DH
                      </td>
                      <td className="border border-gray-300 px-2 py-1 text-right font-bold text-blue-900">
                        {formatAmount(rec.totalTtc)} DH
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* نموذج MS Access الكلاسيكي (Master Form + Subform Table + Emballage Retours) */
        <div className="flex-1 flex flex-col justify-between">
          <div>
            {/* أ. ترويسة النموذج (Master Form) */}
            <div className="p-2 bg-[#c0c0c0] border-b-2 border-white grid grid-cols-12 gap-2 items-center">
              <div className="col-span-12 md:col-span-4 space-y-1.5 md:border-r-2 border-gray-500 pr-3">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-black">N° Avoir :</label>
                  <input
                    type="text"
                    value={avoirNo}
                    onChange={(e) => setAvoirNo(e.target.value)}
                    className="bg-[#ffffcc] border border-gray-600 px-1.5 py-0.5 w-44 font-bold text-black font-mono"
                    placeholder="AV-CD-2026-..."
                  />
                </div>
                <div className="flex items-center justify-between">
                  <label className="font-bold text-black">Fournisseur :</label>
                  <select
                    value={resolveDisplaySupplier(fournisseur)}
                    onChange={(e) => setFournisseur(e.target.value)}
                    className="bg-white border border-gray-600 px-1.5 py-0.5 w-44 font-bold text-black"
                  >
                    {(() => {
                      const displaySup = resolveDisplaySupplier(fournisseur)
                      const exists = purchaseSuppliers.some((s) => s.nom === displaySup || s.name === displaySup)
                      return displaySup && !exists ? <option value={displaySup}>⚠️ {displaySup}</option> : null
                    })()}
                    {purchaseSuppliers.map((s) => (
                      <option key={s.id} value={s.nom || s.name}>{s.nom || s.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="col-span-12 md:col-span-5 space-y-1.5 px-2">
                <div className="flex items-center justify-between gap-1">
                  <label className="font-bold text-black">Motif Retour :</label>
                  <div className="flex items-center gap-1">
                    <select
                      value={motif}
                      onChange={(e) => setMotif(e.target.value)}
                      className="bg-white border border-gray-600 px-1.5 py-0.5 w-52 text-black font-semibold"
                    >
                      {motifOptions.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                      {motif && !motifOptions.includes(motif) && (
                        <option value={motif}>{motif}</option>
                      )}
                    </select>
                    <Link
                      href="/admin/finance/remarques-visites?tab=avaries"
                      className="text-[10px] font-bold text-blue-800 hover:underline whitespace-nowrap"
                      title="Gérer les motifs"
                    >
                      Gérer ↗
                    </Link>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <label className="font-bold text-black">Agence :</label>
                  <select
                    value={agency}
                    onChange={(e) => setAgency(e.target.value)}
                    className="bg-white border border-gray-600 px-1.5 py-0.5 w-60 text-black font-semibold"
                  >
                    {agency &&
                      !purchaseAgencies.some((a) => a.nom === agency) && (
                        <option value={agency}>⚠️ {agency}</option>
                      )}
                    {purchaseAgencies.map((ag) => (
                      <option key={ag.id || ag.nom} value={ag.nom}>
                        🏬 {ag.nom} {ag.ste ? `(${ag.ste})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="col-span-12 md:col-span-3 space-y-1.5 flex flex-col items-end justify-center">
                <div className="flex items-center gap-2">
                  <label className="font-bold text-black">Date :</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="bg-[#ffffcc] border border-gray-600 px-2 py-0.5 w-36 font-bold text-right text-black font-mono"
                  />
                </div>

                <label className="flex items-center gap-1.5 text-xs text-black font-bold cursor-pointer bg-white px-2 py-0.5 border border-gray-600 rounded-xs shadow-xs">
                  <input
                    type="checkbox"
                    checked={stockChange}
                    onChange={(e) => setStockChange(e.target.checked)}
                    className="cursor-pointer"
                  />
                  <span
                    title={
                      isAr
                        ? 'عند التفعيل يتم خصم الكميات من المخزون تلقائياً كسلعة مرجعة للمصنع'
                        : 'Si activé, déduit automatiquement les quantités du stock comme retour usine'
                    }
                  >
                    {isAr ? '📦 خصم المخزن (Stock Change)' : '📦 Stock Change (Déduction Stock)'}
                  </span>
                </label>
              </div>
            </div>

            {/* ب. جدول المواد المرجعة الفرعي (Subform Table - المساحة الكبرى للشاشة) */}
            <div className="mx-1 mt-1 bg-[#e4e4e4] border-2 border-gray-600 flex-1 min-h-[380px] max-h-[62vh] flex flex-col justify-between shadow-sm">
              <div className="flex-1 overflow-y-auto overflow-x-auto">
                <table className="w-full border-collapse text-xs table-auto">
                  <thead className="sticky top-0 z-10 bg-[#4A67A2] text-white shadow-xs">
                    <tr className="bg-[#4A67A2] text-white">
                      <th className="w-6 min-w-[24px] border border-gray-400"></th>
                      <th className="border border-gray-400 px-2 py-1 text-left w-24 min-w-[80px]">Ref</th>
                      <th className="border border-gray-400 px-2 py-1 text-left w-full min-w-[280px]">
                        Article / Désignation
                      </th>
                      <th className="border border-gray-400 px-2 py-1 text-center w-28 min-w-[90px]">
                        Emballage
                      </th>
                      <th className="border border-gray-400 px-2 py-1 text-center w-24 min-w-[75px] bg-[#3a5282]">
                        Qté Carton
                      </th>
                      <th className="border border-gray-400 px-2 py-1 text-center w-20 min-w-[70px]">
                        Colisage
                      </th>
                      <th className="border border-gray-400 px-2 py-1 text-center w-24 min-w-[80px]">
                        Qté Unités
                      </th>
                      <th className="border border-gray-400 px-2 py-1 text-center w-24 min-w-[80px]">
                        PU Brut
                      </th>
                      <th className="border border-gray-400 px-2 py-1 text-center w-16 min-w-[50px]">
                        TVA
                      </th>
                      <th className="border border-gray-400 px-2 py-1 text-center w-28 min-w-[90px]">
                        Montant HT
                      </th>
                      <th className="border border-gray-400 px-2 py-1 text-center w-28 min-w-[90px]">
                        Total TTC
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l, idx) => {
                      const isSelected = idx === activeRowIdx
                      return (
                        <tr
                          key={l.id}
                          onClick={() => setActiveRowIdx(idx)}
                          className={`border-b border-gray-300 ${isSelected ? 'bg-[#ffffcc]' : 'bg-white'}`}
                        >
                          {/* مؤشر السطر النشط وزر الحذف */}
                          <td className="border border-gray-500 bg-[#c0c0c0] text-center font-bold p-0">
                            <div className="flex items-center justify-center gap-0.5 px-0.5">
                              <span>{isSelected ? '►' : ''}</span>
                              {isSelected && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleDeleteLine(idx)
                                  }}
                                  title="Supprimer la ligne"
                                  className="text-red-700 hover:text-red-900 font-black text-[10px] leading-none px-0.5"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                          </td>

                          {/* المرجع Ref */}
                          <td className="border border-gray-500 p-0">
                            <input
                              type="text"
                              value={l.reference}
                              onChange={(e) => handleUpdateLine(idx, 'reference', e.target.value)}
                              className="w-full px-1.5 py-0.5 font-bold font-mono outline-none text-sky-950 bg-transparent"
                            />
                          </td>

                          {/* اسم الصنف Nom */}
                          <td className="border border-gray-500 p-0 w-full min-w-[280px]">
                            <select
                              value={l.nom}
                              onChange={(e) => handleUpdateLine(idx, 'nom', e.target.value)}
                              className="w-full font-bold px-1.5 py-0.5 outline-none bg-transparent text-black"
                            >
                              {allCatalogItems.map((item) => (
                                <option key={`${item.ref}-${item.nom}`} value={item.nom}>
                                  [{item.ref}] {item.nom}
                                </option>
                              ))}
                            </select>
                          </td>

                          {/* التغليف Emballage */}
                          <td className="border border-gray-500 p-0">
                            <select
                              value={l.emballage}
                              onChange={(e) => handleUpdateLine(idx, 'emballage', e.target.value)}
                              className="w-full font-bold px-1 py-0.5 bg-[#e4e4e4] text-black outline-none"
                            >
                              {l.emballage && !activePackaging.some((p) => p.nom === l.emballage) && (
                                <option value={l.emballage}>
                                  {resolveEmballageDisplayAbbreviation(l.emballage, activePackaging)}
                                </option>
                              )}
                              {activePackaging.map((p) => (
                                <option key={p.id} value={p.nom}>
                                  {getEmballageAbbreviation(p)} ({p.nom})
                                </option>
                              ))}
                            </select>
                          </td>

                          {/* كمية الصناديق Qté Carton */}
                          <td className="border border-gray-500 p-0 bg-amber-50">
                            <input
                              type="number"
                              min="0"
                              value={l.qtCarton}
                              onChange={(e) => handleUpdateLine(idx, 'qtCarton', e.target.value)}
                              className="w-full text-center font-bold px-1 py-0.5 bg-amber-100 text-amber-950 outline-none"
                            />
                          </td>

                          {/* التعبئة Colisage */}
                          <td className="border border-gray-500 px-1 py-0.5 text-center font-bold bg-[#e4e4e4]">
                            {l.colisage}
                          </td>

                          {/* كمية الوحدات Qté Unités */}
                          <td className="border border-gray-500 p-0">
                            <input
                              type="number"
                              min="0"
                              value={l.qt}
                              onChange={(e) => handleUpdateLine(idx, 'qt', e.target.value)}
                              className="w-full text-right font-bold px-1 py-0.5 bg-white text-black outline-none font-mono"
                            />
                          </td>

                          {/* سعر الشراء PU */}
                          <td className="border border-gray-500 p-0">
                            <input
                              type="number"
                              step="0.0001"
                              value={l.pu}
                              onChange={(e) => handleUpdateLine(idx, 'pu', e.target.value)}
                              className="w-full text-right font-bold px-1 py-0.5 bg-white text-black outline-none font-mono"
                            />
                          </td>

                          {/* TVA */}
                          <td className="border border-gray-500 px-1 py-0.5 text-center font-bold bg-[#e4e4e4]">
                            {l.tva}%
                          </td>

                          {/* Montant HT */}
                          <td className="border border-gray-500 px-1.5 py-0.5 text-right font-bold font-mono bg-[#e4e4e4] text-black">
                            {formatAmount(l.ht)}
                          </td>

                          {/* Total TTC */}
                          <td className="border border-gray-500 px-1.5 py-0.5 text-right font-bold font-mono bg-[#e4e4e4] text-blue-900">
                            {formatAmount(l.total)}
                          </td>
                        </tr>
                      )
                    })}

                    {/* سطر الإضافة الجديد (*) كما في Access */}
                    <tr
                      onClick={handleAddLine}
                      className="cursor-pointer bg-[#f8f8f8] hover:bg-yellow-50"
                      title={isAr ? 'انقر لإضافة مادة مرجعة جديدة (*)' : 'Cliquer pour ajouter un article retourné (*)'}
                    >
                      <td className="border border-gray-500 bg-[#c0c0c0] text-center font-black text-xs text-black">
                        *
                      </td>
                      <td className="border border-gray-500 bg-[#ffffcc] h-5"></td>
                      <td className="border border-gray-500 bg-white h-5 px-2 text-gray-400 italic">
                        -- Cliquez ici pour ajouter un article retourné (*) --
                      </td>
                      <td className="border border-gray-500 bg-[#e4e4e4]"></td>
                      <td className="border border-gray-500 bg-amber-50"></td>
                      <td className="border border-gray-500 bg-[#e4e4e4]"></td>
                      <td className="border border-gray-500 bg-white"></td>
                      <td className="border border-gray-500 bg-white"></td>
                      <td className="border border-gray-500 bg-[#e4e4e4]"></td>
                      <td className="border border-gray-500 bg-[#e4e4e4]"></td>
                      <td className="border border-gray-500 bg-[#e4e4e4]"></td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* شريط التنقل والإجماليات الفرعي لجدول المواد */}
              <div className="bg-[#c0c0c0] border-t border-gray-500 px-2 py-1 flex flex-wrap items-center justify-between gap-2 text-[11px] select-none shrink-0">
                <div className="flex items-center gap-1 font-semibold text-black">
                  <span>Enr :</span>
                  <button
                    type="button"
                    onClick={() => setActiveRowIdx(0)}
                    className="border border-gray-600 bg-[#d4d0c8] hover:bg-white active:bg-gray-300 px-1.5 py-0.5 text-[10px] font-bold"
                    title="Premier"
                  >
                    |&lt;
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveRowIdx((prev) => Math.max(0, prev - 1))}
                    className="border border-gray-600 bg-[#d4d0c8] hover:bg-white active:bg-gray-300 px-1.5 py-0.5 text-[10px] font-bold"
                    title="Précédent"
                  >
                    &lt;
                  </button>
                  <input
                    type="text"
                    readOnly
                    value={lines.length > 0 ? activeRowIdx + 1 : 0}
                    className="w-10 text-center px-0.5 border border-gray-600 bg-white font-bold h-5 text-xs text-black"
                  />
                  <button
                    type="button"
                    onClick={() => setActiveRowIdx((prev) => Math.min(lines.length - 1, prev + 1))}
                    className="border border-gray-600 bg-[#d4d0c8] hover:bg-white active:bg-gray-300 px-1.5 py-0.5 text-[10px] font-bold"
                    title="Suivant"
                  >
                    &gt;
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveRowIdx(Math.max(0, lines.length - 1))}
                    className="border border-gray-600 bg-[#d4d0c8] hover:bg-white active:bg-gray-300 px-1.5 py-0.5 text-[10px] font-bold"
                    title="Dernier"
                  >
                    &gt;|
                  </button>
                  <button
                    type="button"
                    onClick={handleAddLine}
                    className="border border-gray-600 bg-[#d4d0c8] hover:bg-white active:bg-gray-300 px-1.5 py-0.5 text-[10px] font-bold"
                    title="Nouvel article retourné"
                  >
                    &gt;*
                  </button>
                  <span className="ml-1 text-black font-normal">sur {lines.length}</span>
                </div>

                <div className="flex items-center gap-4 font-bold text-black text-xs">
                  <span>Qté Cartons : {totals.totalQtCarton}</span>
                  <span>|</span>
                  <span>Qté Unités : {totals.totalQt}</span>
                  <span>|</span>
                  <span>Total HT : {formatAmount(totals.totalHt)} DH</span>
                  <div className="bg-[#ffffcc] border border-black px-2 py-0.5 font-bold text-blue-950 shadow-sm">
                    Total TTC : {formatAmount(totals.totalTtc)} DH
                  </div>
                </div>
              </div>
            </div>

            {/* ج. قسم تتبع الصناديق والطبليات المحملة مع السلعة المرجعة للشركة (Emballages Rendus) */}
            <div className="mx-1 mt-1 bg-[#d4d0c8] border-2 border-white border-r-gray-700 border-b-gray-700 px-3 py-2 flex flex-wrap items-center justify-between gap-4 select-none shadow-xs">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 font-bold text-[#000080]">
                  <Package className="w-4 h-4 text-amber-700" />
                  <span className="text-xs">
                    {isAr
                      ? 'تتبع الصناديق المرجعة (Emballages Rendus Usine) :'
                      : 'Suivi des Emballages Rendus Usine :'}
                  </span>
                </div>

                {/* شبكة الصناديق المدخلة والمحملة مع المرتجع */}
                <div className="inline-grid grid-cols-[64px_64px_64px_68px_100px_64px] items-center gap-x-2 gap-y-1">
                  {/* الصف الأول: أسماء الصناديق */}
                  {liveEmballageCols.map((col) => (
                    <div
                      key={`emb-head-${col.key}`}
                      title={`${col.fullName} (${col.code})`}
                      className="text-center text-[10px] font-bold text-[#000080] whitespace-nowrap"
                    >
                      {col.label}
                    </div>
                  ))}

                  {/* الصف الثاني: حقول الإدخال الصفراء الكلاسيكية */}
                  {liveEmballageCols.map((col) => (
                    <div key={`emb-in-${col.key}`} className="flex justify-center">
                      <input
                        type="number"
                        min="0"
                        value={emballages[col.key] || ''}
                        onChange={(e) =>
                          setEmballages({
                            ...emballages,
                            [col.key]: Math.max(0, parseInt(e.target.value) || 0),
                          })
                        }
                        placeholder="0"
                        title={`${col.fullName} — ${col.label} (Valeur: ${col.unitPrice} DH/u)`}
                        className="bg-[#ffff00] border border-black h-[22px] w-[50px] text-center font-bold text-black text-xs outline-none focus:ring-1 focus:ring-blue-700"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* زر الحساب التلقائي وإجمالي الصناديق */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleCalculerEmballage}
                  className="bg-[#d4d0c8] hover:bg-[#e4e4e4] active:bg-[#c0c0c0] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] active:border-t-[#404040] active:border-l-[#404040] active:border-r-white active:border-b-white px-2.5 py-1 font-bold text-black text-[11px] text-center leading-tight shadow flex items-center gap-1.5 cursor-pointer"
                  title={
                    isAr
                      ? 'حساب عدد الصناديق والطبليات آلياً من جدول المواد المرجعة'
                      : 'Calculer automatiquement le nombre de casiers et palettes depuis les articles retournés'
                  }
                >
                  <Layers className="w-4 h-4 text-blue-900" />
                  <span>Calculer Emballage</span>
                </button>

                <div className="bg-white border border-gray-600 px-3 py-1 font-bold text-xs flex items-center gap-2">
                  <span className="text-gray-700">Total Emballages :</span>
                  <span className="text-black font-mono">{emballageTotals.totalCrates} colis</span>
                  <span className="text-gray-400">|</span>
                  <span className="text-emerald-800 font-mono">
                    Valeur: {formatAmount(emballageTotals.totalValue)} DH
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* د. شريط الأزرار الكلاسيكي السفلي لشاشة MS Access */}
          <div className="mx-1 my-1 p-1 bg-[#c0c0c0] border-t-2 border-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSave}
                className={`${accessBtn} !bg-emerald-100 hover:!bg-emerald-200 text-emerald-900`}
                title="Enregistrer l'avoir (Ctrl+S)"
              >
                💾 Enregistrer
              </button>

              <button
                type="button"
                onClick={handleNewDocument}
                className={accessBtn}
                title="Créer un nouvel avoir (*)"
              >
                ➕ Nouveau (*)
              </button>

              <button
                type="button"
                onClick={() => setShowPrintModal(true)}
                className={accessBtn}
                title="Aperçu / Imprimer l'Avoir Fournisseur"
              >
                🖨️ Imprimer Avoir
              </button>

              <button
                type="button"
                onClick={async () => {
                  const ok = await salgesConfirm(
                    isAr
                      ? `هل أنت متأكد من حذف وثيقة الإرجاع ${avoirNo} ؟`
                      : `Confirmer la suppression de l'avoir ${avoirNo} ?`,
                    { variant: 'danger' }
                  )
                  if (ok) {
                    const updated = records.filter((_, i) => i !== currentIdx)
                    setRecords(updated)
                    if (updated.length > 0) {
                      loadAvoirIntoForm(updated[0])
                    } else {
                      handleNewDocument()
                    }
                    toast.info(
                      isAr ? `تم حذف وثيقة الإرجاع ${avoirNo}` : `Avoir ${avoirNo} supprimé`
                    )
                  }
                }}
                className={`${accessBtn} !text-red-700 hover:!bg-red-50`}
                title="Supprimer l'avoir sélectionné"
              >
                🗑️ Supprimer
              </button>

              <button
                type="button"
                onClick={() => router.push('/admin/achats')}
                className={accessBtn}
                title="Retour à la gestion des achats"
              >
                ↩️ Retour Achats
              </button>
            </div>

            {/* المجموع الإجمالي النهائي للوثيقة */}
            <div className="flex items-center gap-4 text-xs font-bold text-black font-mono">
              <div className="bg-white border border-gray-600 px-2 py-0.5 shadow-2xs">
                Mnt Marchandise HT : {formatAmount(totals.totalHt)} DH
              </div>
              <div className="bg-[#ffffcc] border border-black px-3 py-1 text-sm font-black text-blue-950 shadow-sm">
                NET AVOIR TTC : {formatAmount(totals.totalTtc)} DH
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. نافذة معاينة وطباعة تقرير الـ Avoir Fournisseur (MS Access Report) */}
      {showPrintModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white border-4 border-[#3c5180] max-w-4xl w-full p-6 text-black shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b-2 border-gray-700 pb-2 mb-4 print:hidden">
              <h2 className="text-base font-bold text-blue-900">
                Aperçu État d&apos;Impression : Facture d&apos;Avoir Fournisseur ({avoirNo})
              </h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="bg-blue-700 hover:bg-blue-800 text-white font-bold px-3 py-1 text-xs rounded"
                >
                  Imprimer (Print)
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintModal(false)}
                  className="bg-gray-200 hover:bg-gray-300 text-black font-bold px-3 py-1 text-xs rounded"
                >
                  Fermer
                </button>
              </div>
            </div>

            {/* محتوى تقرير الطباعة الرسمي */}
            <div className="border border-gray-400 p-4 font-sans text-xs">
              <div className="flex justify-between items-center border-b pb-3 mb-3">
                <div>
                  <h1 className="text-lg font-black tracking-wide text-blue-950">BON D&apos;AVOIR FOURNISSEUR</h1>
                  <p className="font-semibold text-gray-700">Société SALGES Distribution</p>
                  <p className="text-gray-500">Agence : {agency}</p>
                </div>
                <div className="text-right font-mono">
                  <p className="font-bold text-sm text-blue-900">N° Avoir : {avoirNo}</p>
                  <p>Date : {date}</p>
                  <p className="font-bold">Fournisseur : {fournisseur}</p>
                  <p className="text-gray-600 font-sans">Motif : {motif}</p>
                </div>
              </div>

              {/* جدول السلع المرجعة */}
              <h3 className="font-bold mb-1 text-gray-800">Détail des marchandises retournées :</h3>
              <table className="w-full border-collapse mb-4 text-[11px]">
                <thead>
                  <tr className="bg-gray-200 text-black">
                    <th className="border border-black px-2 py-1 text-left">Ref</th>
                    <th className="border border-black px-2 py-1 text-left">Désignation Article</th>
                    <th className="border border-black px-2 py-1 text-center">Emballage</th>
                    <th className="border border-black px-2 py-1 text-right">Qté Cartons</th>
                    <th className="border border-black px-2 py-1 text-right">Qté Unités</th>
                    <th className="border border-black px-2 py-1 text-right">PU Brut</th>
                    <th className="border border-black px-2 py-1 text-right">Montant HT</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.id} className="border-b border-gray-400">
                      <td className="border border-black px-2 py-1 font-mono font-bold">{l.reference}</td>
                      <td className="border border-black px-2 py-1 font-bold">{l.nom}</td>
                      <td className="border border-black px-2 py-1 text-center">
                        {resolveEmballageDisplayAbbreviation(l.emballage, activePackaging)}
                      </td>
                      <td className="border border-black px-2 py-1 text-right">{l.qtCarton}</td>
                      <td className="border border-black px-2 py-1 text-right font-bold">{l.qt}</td>
                      <td className="border border-black px-2 py-1 text-right font-mono">{formatAmount(l.pu)}</td>
                      <td className="border border-black px-2 py-1 text-right font-bold font-mono">
                        {formatAmount(l.ht)} DH
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* جدول الصناديق والأغلفة المحملة مع المرتجع */}
              <h3 className="font-bold mb-1 text-gray-800">
                Emballages retournés chargés avec la marchandise :
              </h3>
              <table className="w-full border-collapse mb-4 text-[11px]">
                <thead>
                  <tr className="bg-gray-100 text-black">
                    {liveEmballageCols.map((col) => (
                      <th key={`pr-col-${col.key}`} className="border border-black px-2 py-1 text-center">
                        {col.label}
                      </th>
                    ))}
                    <th className="border border-black px-2 py-1 text-right">Total Emballages</th>
                    <th className="border border-black px-2 py-1 text-right">Valeur Déconsignation</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    {liveEmballageCols.map((col) => (
                      <td
                        key={`pr-val-${col.key}`}
                        className="border border-black px-2 py-1 text-center font-bold font-mono"
                      >
                        {emballages[col.key] || 0}
                      </td>
                    ))}
                    <td className="border border-black px-2 py-1 text-right font-bold font-mono">
                      {emballageTotals.totalCrates}
                    </td>
                    <td className="border border-black px-2 py-1 text-right font-bold font-mono text-emerald-800">
                      {formatAmount(emballageTotals.totalValue)} DH
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* إجماليات التقرير والتوقيعات */}
              <div className="flex justify-between items-end border-t-2 pt-3 mt-4">
                <div className="space-y-6">
                  <p className="font-bold">Visa Responsable Dépôt :</p>
                  <p className="text-gray-400 text-[10px]">_________________________</p>
                </div>
                <div className="space-y-6 text-center">
                  <p className="font-bold">Visa Vendeur / Usine :</p>
                  <p className="text-gray-400 text-[10px]">_________________________</p>
                </div>
                <div className="text-right space-y-1 font-mono">
                  <p className="font-bold">Total Marchandise HT : {formatAmount(totals.totalHt)} DH</p>
                  <p className="text-sm font-black text-blue-900 border-t pt-1">
                    TOTAL NET AVOIR TTC : {formatAmount(totals.totalTtc)} DH
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function AvoirsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-slate-500 font-sans">
          Chargement des Avoirs Fournisseurs...
        </div>
      }
    >
      <AvoirsContent />
    </Suspense>
  )
}
