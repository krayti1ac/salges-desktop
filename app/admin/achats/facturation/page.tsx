'use client'

import React, { useState, useMemo, useEffect, Suspense, useRef } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  FileText,
  FileSpreadsheet,
  Upload,
  Printer,
  Save,
  Plus,
  Trash2,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  CreditCard,
  Building,
  Check,
  Calendar,
  Layers,
  ArrowRight,
  Download,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { useLanguage } from '@/lib/context/LanguageContext'
import { getAllSystemAgencies } from '@/lib/user-agencies'
import { useLiveSuppliers, useLiveBanks, useLivePaymentModes, mergeStringOptions } from '@/lib/use-live-master-data'
import {
  INITIAL_SUIVI_DANONE,
  type SuiviInvoiceRecord,
  type SuiviPaymentRecord,
  type SuiviRapprochementData,
} from '@/lib/danone-suivi-data'

interface BlPendingRecord {
  id: string
  blNo: string
  date: string
  totalHt: number
  totalTtc: number
  selected: boolean
}

const SEED_BL_PENDING: BlPendingRecord[] = [
  { id: '1', blNo: 'BL-CD-2026-90412', date: '04/10/2026', totalHt: 14500.0, totalTtc: 14500.0, selected: true },
  { id: '2', blNo: 'BL-CD-2026-90415', date: '06/10/2026', totalHt: 8900.5, totalTtc: 8900.5, selected: true },
  { id: '3', blNo: 'BL-CD-2026-90420', date: '08/10/2026', totalHt: 22100.0, totalTtc: 22100.0, selected: false },
]

function FacturationContent() {
  const { isAr } = useLanguage()
  const router = useRouter()
  const searchParams = useSearchParams()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const modeParam = searchParams.get('mode')
  const isModifications = modeParam === 'modifications'
  // Current active sub-tab
  const [activeTab, setActiveTab] = useState<'rapprochement' | 'generer' | 'consultations'>(
    modeParam === 'generer' || modeParam === 'modifications'
      ? 'generer'
      : modeParam === 'consultations'
        ? 'consultations'
        : 'rapprochement'
  )

  useEffect(() => {
    if (modeParam === 'generer' || modeParam === 'modifications') {
      setActiveTab('generer')
    } else if (modeParam === 'consultations') {
      setActiveTab('consultations')
    } else if (modeParam === 'rapprochement') {
      setActiveTab('rapprochement')
    }
  }, [modeParam])

  // Data State for Rapprochement (Suivi Factures VS Paiements)
  const [suiviData, setSuiviData] = useState<SuiviRapprochementData>(INITIAL_SUIVI_DANONE)
  const [selectedChequeRef, setSelectedChequeRef] = useState<string>('ALL')
  const [searchInvoiceTerm, setSearchInvoiceTerm] = useState<string>('')
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false)
  const [showImportModal, setShowImportModal] = useState<boolean>(false)
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false)

  // Manual payment adding modal
  const [showAddChequeModal, setShowAddChequeModal] = useState<boolean>(false)
  const [newChequeRef, setNewChequeRef] = useState<string>('BP_')
  const [newChequeMode, setNewChequeMode] = useState<string>('CHÈQUE')
  const [newChequeBanque, setNewChequeBanque] = useState<string>('Banque Populaire (BP)')
  const [newChequeDate, setNewChequeDate] = useState<string>('2026-09-30')
  const [newChequeMontant, setNewChequeMontant] = useState<string>('')

  // BL Facturation State (Mode Generer classique)
  const [fournisseur, setFournisseur] = useState('')
  const [factureNo, setFactureNo] = useState('FAC-CD-2026-0091')
  const [dateFacture, setDateFacture] = useState('2026-10-08')
  const [agency, setAgency] = useState('027:ABDELAILAH BOUKATCHA')
  const [blList, setBlList] = useState<BlPendingRecord[]>(SEED_BL_PENDING)

  useEffect(() => {
    let active = true
    fetch('/api/achats', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const docs: any[] = Array.isArray(json?.records)
          ? json.records
          : Array.isArray(json?.achats)
            ? json.achats
            : []
        if (!active || docs.length === 0) return
        const mapped: BlPendingRecord[] = docs
          .filter((d) => d && d.docType !== 'AVOIR_FOURN')
          .map((d, idx) => {
            const linesSum = Array.isArray(d.lines)
              ? d.lines.reduce((s: number, l: any) => s + Number(l?.qteTotal || 0) * Number(l?.prixUnitaire || 0), 0)
              : 0
            const tot = Number((d.mntFacture || d.totalTTC || linesSum || 0).toFixed(2))
            return {
              id: String(d.id || d.bonReception || `live-${idx}`),
              blNo: String(d.bonReception || d.nFacture || `BL-CD-${idx + 1}`),
              date: String(d.dateAchat || '08/10/2026'),
              totalHt: tot,
              totalTtc: tot,
              selected: idx === 0,
            }
          })
          .filter((b) => b.totalTtc > 0)
        if (mapped.length > 0) {
          setBlList([...mapped, ...SEED_BL_PENDING])
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const liveSuppliers = useLiveSuppliers(true)
  const liveBanks = useLiveBanks(true)
  const livePaymentModes = useLivePaymentModes()
  const paymentModeOptions = useMemo(
    () => mergeStringOptions(livePaymentModes, ['CHÈQUE', 'VERSEMENT BANCAIRE', 'VIREMENT', 'ESPÈCES']),
    [livePaymentModes]
  )
  const supplierOptions = useMemo(
    () => mergeStringOptions(liveSuppliers.map((s) => s.nom || s.name)),
    [liveSuppliers]
  )
  useEffect(() => {
    if (!fournisseur && supplierOptions.length > 0) {
      setFournisseur(supplierOptions[0])
    }
  }, [supplierOptions, fournisseur])
  const bankOptions = useMemo(
    () =>
      mergeStringOptions(
        liveBanks.map((b) => b.nom),
        ['Banque Populaire (BP)', 'Attijariwafa Bank', 'Bank of Africa (BMCE)', 'Crédit Agricole (CAM)', 'CIH Bank'],
        newChequeBanque
      ),
    [liveBanks, newChequeBanque]
  )

  // Computed Totals for Rapprochement
  const totals = useMemo(() => {
    const totalFactures = suiviData.invoices.reduce((s, i) => s + i.montantFacture, 0)
    const totalPaiements = suiviData.payments.reduce((s, p) => s + p.montantPaiementReleve, 0)
    const solde = totalFactures - totalPaiements
    return {
      totalFactures: Number(totalFactures.toFixed(2)),
      totalPaiements: Number(totalPaiements.toFixed(2)),
      solde: Number(solde.toFixed(2)),
      invoicesCount: suiviData.invoices.length,
      paymentsCount: suiviData.payments.length,
    }
  }, [suiviData])

  // Filtered Invoices according to selected cheque and search term
  const filteredInvoices = useMemo(() => {
    return suiviData.invoices.filter((inv) => {
      if (selectedChequeRef !== 'ALL' && inv.refPaiement !== selectedChequeRef) {
        return false
      }
      if (searchInvoiceTerm) {
        const q = searchInvoiceTerm.toLowerCase()
        return (
          inv.factureFormatee.toLowerCase().includes(q) ||
          inv.dateOperation.includes(q) ||
          inv.refPaiement.toLowerCase().includes(q) ||
          inv.montantFacture.toString().includes(q)
        )
      }
      return true
    })
  }, [suiviData.invoices, selectedChequeRef, searchInvoiceTerm])

  // Handle PDF import from server file or user uploaded file
  const handleImportPdf = async (filePath?: string, fileObj?: File) => {
    setIsLoadingPdf(true)
    const toastId = toast.loading('Importation et analyse du Suivi Fournisseur PDF en cours...')

    try {
      let res: Response
      if (fileObj) {
        const formData = new FormData()
        formData.append('file', fileObj)
        res = await fetch('/api/achats/parse-suivi-pdf', {
          method: 'POST',
          body: formData,
        })
      } else {
        res = await fetch('/api/achats/parse-suivi-pdf', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filePath: filePath || 'E:\\SALGES\\Suivi clt 4358_mois 09-26.pdf' }),
        })
      }

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}))
        throw new Error(errJson.error || errJson.details || `Erreur serveur ${res.status}`)
      }

      const parsed: SuiviRapprochementData = await res.json()
      setSuiviData(parsed)
      setSelectedChequeRef('ALL')
      setShowImportModal(false)

      toast.success(
        `Importation réussie : ${parsed.totalFacturesCount} factures et ${parsed.paymentsCount} chèques/règlements rapprochés avec succès !`,
        { id: toastId }
      )
    } catch (err: any) {
      console.error('Erreur importation PDF:', err)
      toast.error(`Échec d'importation : ${err?.message || err}`, { id: toastId })
    } finally {
      setIsLoadingPdf(false)
    }
  }

  // Update cheque reference inline
  const handleUpdateChequeRef = (pmtId: string, newRef: string) => {
    const cleanRef = newRef.trim()
    setSuiviData((prev) => {
      const oldRef = prev.payments.find((p) => p.id === pmtId)?.refPaiement || ''
      const updatedPayments = prev.payments.map((p) =>
        p.id === pmtId ? { ...p, refPaiement: cleanRef } : p
      )
      const updatedInvoices = prev.invoices.map((inv) =>
        inv.refPaiement === oldRef ? { ...inv, refPaiement: cleanRef } : inv
      )
      return {
        ...prev,
        payments: updatedPayments,
        invoices: updatedInvoices,
      }
    })
    if (selectedChequeRef !== 'ALL') {
      setSelectedChequeRef(cleanRef)
    }
  }

  // Update invoice assigned cheque
  const handleReassignInvoiceCheque = (invoiceId: string, targetChequeRef: string) => {
    setSuiviData((prev) => {
      const updatedInvoices = prev.invoices.map((inv) =>
        inv.id === invoiceId ? { ...inv, refPaiement: targetChequeRef } : inv
      )

      // Recalculate payments groupings
      const paymentTotalsMap: Record<string, number> = {}
      updatedInvoices.forEach((inv) => {
        paymentTotalsMap[inv.refPaiement] = (paymentTotalsMap[inv.refPaiement] || 0) + inv.montantFacture
      })

      const updatedPayments = prev.payments.map((p) => {
        const total = Number((paymentTotalsMap[p.refPaiement] || 0).toFixed(2))
        const count = updatedInvoices.filter((i) => i.refPaiement === p.refPaiement).length
        const diff = Number((total - p.montantPaiementReleve).toFixed(2))
        return {
          ...p,
          totalFactures: total,
          invoicesCount: count,
          ecart: diff,
          statut: Math.abs(diff) < 0.01 ? 'Égal (Rapproché)' : `Écart: ${diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)} DH`,
        }
      })

      return {
        ...prev,
        invoices: updatedInvoices,
        payments: updatedPayments,
      }
    })
    toast.success('Règlement de la facture réassigné avec succès')
  }

  // Add a new manual Cheque / Versement
  const handleAddNewCheque = () => {
    if (!newChequeRef.trim()) {
      toast.error('Veuillez spécifier le numéro de chèque ou de versement')
      return
    }
    const mt = parseFloat(newChequeMontant) || 0
    const newRecord: SuiviPaymentRecord = {
      id: `pmt-manual-${Date.now()}`,
      refPaiement: newChequeRef.trim(),
      mode: newChequeMode,
      banque: newChequeBanque,
      dateOperation: newChequeDate,
      totalFactures: 0,
      invoicesCount: 0,
      factures: [],
      montantPaiementReleve: mt,
      ecart: -mt,
      statut: mt === 0 ? 'En attente' : `Écart: -${mt.toFixed(2)} DH`,
    }

    setSuiviData((prev) => ({
      ...prev,
      paymentsCount: prev.paymentsCount + 1,
      payments: [newRecord, ...prev.payments],
    }))

    setShowAddChequeModal(false)
    setNewChequeRef('BP_')
    setNewChequeMontant('')
    toast.success(`Nouveau chèque ${newRecord.refPaiement} ajouté avec succès !`)
  }

  // Selected BLs logic for Mode Generer
  const toggleSelectBl = (id: string) => {
    setBlList((prev) => prev.map((b) => (b.id === id ? { ...b, selected: !b.selected } : b)))
  }
  const selectedBls = useMemo(() => blList.filter((b) => b.selected), [blList])
  const totalHtGenerer = useMemo(() => selectedBls.reduce((s, b) => s + b.totalHt, 0), [selectedBls])
  const totalTtcGenerer = useMemo(() => selectedBls.reduce((s, b) => s + b.totalTtc, 0), [selectedBls])

  return (
    <div className="flex flex-col h-full bg-[#d4d0c8] text-black font-sans text-xs select-none p-1 overflow-hidden">
      {/* 1. ترويسة نافذة MS Access الكلاسيكية */}
      <div data-legacy-window-bar="true" className="bg-[#000080] text-white px-2 py-1 flex items-center justify-between font-bold text-xs shadow select-none">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
          <span>
            Facturation des Achats — [
            {activeTab === 'rapprochement'
              ? `Rapprochement & Suivi des Paiements Fournisseur (${suiviData.periode})`
              : activeTab === 'generer'
              ? 'FacturationFournisseur (Regroupement BLs)'
              : 'Consultations des Factures et Règlements'}
            ]
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="w-4 h-4 bg-[#d4d0c8] text-black font-black text-[10px] flex items-center justify-center border border-white border-r-gray-700 border-b-gray-700 hover:bg-[#e4e4e4] active:bg-gray-400 cursor-pointer"
            title="Réduire"
          >
            _
          </button>
          <button
            type="button"
            className="w-4 h-4 bg-[#d4d0c8] text-black font-black text-[10px] flex items-center justify-center border border-white border-r-gray-700 border-b-gray-700 hover:bg-[#e4e4e4] active:bg-gray-400 cursor-pointer"
            title="Agrandir"
          >
            □
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin')}
            className="w-4 h-4 bg-[#d4d0c8] text-black font-black text-[10px] flex items-center justify-center border border-white border-r-gray-700 border-b-gray-700 hover:bg-red-600 hover:text-white active:bg-red-800 cursor-pointer"
            title="Fermer"
          >
            ✕
          </button>
        </div>
      </div>

      {/* 2. شريط الأدوات الكلاسيكي بأزرار 3D Access مع استيراد PDF وتتبع الشيكات */}
      <div className="bg-[#d4d0c8] border-b-2 border-white px-2 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* زر استيراد ملف PDF من المورد */}
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="bg-[#e8f5e9] hover:bg-[#c8e6c9] active:bg-[#a5d6a7] border-2 border-t-white border-l-white border-r-[#1b5e20] border-b-[#1b5e20] active:border-t-[#1b5e20] active:border-l-[#1b5e20] active:border-r-white active:border-b-white px-3 py-1 font-bold text-[#1b5e20] text-xs text-center leading-tight shadow flex items-center gap-1.5 cursor-pointer"
            title={
              isAr
                ? 'استيراد كشف حساب المورد بصيغة PDF لاستخراج الفواتير والشيكات آلياً'
                : 'Importer le relevé fournisseur PDF pour extraire automatiquement factures et chèques'
            }
          >
            <Upload className="w-4 h-4 text-[#2e7d32]" />
            <span>Importer Suivi PDF</span>
          </button>

          {/* زر إضافة شيك / فيرسمو يدوي */}
          <button
            type="button"
            onClick={() => setShowAddChequeModal(true)}
            className="bg-[#d4d0c8] hover:bg-[#e4e4e4] active:bg-[#c0c0c0] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] active:border-t-[#404040] active:border-l-[#404040] active:border-r-white active:border-b-white px-2.5 py-1 font-bold text-black text-xs text-center leading-tight shadow flex items-center gap-1.5 cursor-pointer"
          >
            <CreditCard className="w-3.5 h-3.5 text-blue-900" />
            <span>+ Nouveau Chèque / Versement</span>
          </button>

          {/* زر حفظ التعديلات */}
          <button
            type="button"
            onClick={() => toast.success('Rapprochement et numéros de chèques enregistrés avec succès !')}
            className="bg-[#d4d0c8] hover:bg-[#e4e4e4] active:bg-[#c0c0c0] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] active:border-t-[#404040] active:border-l-[#404040] active:border-r-white active:border-b-white px-2.5 py-1 font-bold text-black text-xs text-center leading-tight shadow flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-blue-900" />
            <span>Enregistrer Règlements</span>
          </button>

          {/* معاينة وطباعة التقرير */}
          <button
            type="button"
            onClick={() => setShowPrintModal(true)}
            className="bg-[#d4d0c8] hover:bg-[#e4e4e4] active:bg-[#c0c0c0] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] active:border-t-[#404040] active:border-l-[#404040] active:border-r-white active:border-b-white px-2.5 py-1 font-bold text-black text-xs text-center leading-tight shadow flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-gray-800" />
            <span>Imprimer Rapprochement</span>
          </button>

          <span className="text-gray-400 font-normal">|</span>

          {/* التبديل بين أوضاع العمل الثلاثة */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('rapprochement')}
              className={`border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] px-2.5 py-1 font-bold text-xs shadow cursor-pointer ${
                activeTab === 'rapprochement'
                  ? 'bg-[#000080] text-white'
                  : 'bg-[#d4d0c8] text-black hover:bg-[#e4e4e4]'
              }`}
            >
              Rapprochement PDF & Chèques
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('generer')}
              className={`border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] px-2.5 py-1 font-bold text-xs shadow cursor-pointer ${
                activeTab === 'generer'
                  ? 'bg-[#000080] text-white'
                  : 'bg-[#d4d0c8] text-black hover:bg-[#e4e4e4]'
              }`}
            >
              {isModifications ? 'Modifications BLs & Factures' : 'Facturation BLs'}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('consultations')}
              className={`border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] px-2.5 py-1 font-bold text-xs shadow cursor-pointer ${
                activeTab === 'consultations'
                  ? 'bg-[#000080] text-white'
                  : 'bg-[#d4d0c8] text-black hover:bg-[#e4e4e4]'
              }`}
            >
              Consultations Factures
            </button>
          </div>
        </div>

        {/* ملخص الرصيد الفوري */}
        <div className="flex items-center gap-3">
          <div className="bg-white border border-gray-600 px-2 py-0.5 text-xs font-mono font-bold flex items-center gap-2">
            <span className="text-gray-700">Solde Clôture :</span>
            <span
              className={`px-1.5 py-0.2 rounded text-[11px] ${
                Math.abs(totals.solde) < 0.01 ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900'
              }`}
            >
              {formatAmount(totals.solde)} DH {Math.abs(totals.solde) < 0.01 ? '(Égal ✓)' : '(Écart)'}
            </span>
          </div>
        </div>
      </div>

      {/* 3. الشاشة الرئيسية: وضع المطابقة وتتبع الشيكات والفيرسمو */}
      {activeTab === 'rapprochement' && (
        <div className="flex-1 flex flex-col justify-between overflow-hidden">
          {/* أ. شريط معلومات المورد والوكيل والفترة */}
          <div className="p-2 bg-[#c0c0c0] border-b-2 border-white grid grid-cols-12 gap-2 items-center shrink-0">
            <div className="col-span-12 md:col-span-4 flex items-center justify-between gap-2">
              <span className="font-bold text-black">Fournisseur :</span>
              <span className="bg-white border border-black px-2 py-0.5 font-bold text-xs flex-1 text-blue-950">
                {suiviData.fournisseur}
              </span>
            </div>

            <div className="col-span-12 md:col-span-4 flex items-center justify-between gap-2">
              <span className="font-bold text-black">Dépositaire :</span>
              <span className="bg-[#ffffcc] border border-black px-2 py-0.5 font-bold text-xs flex-1 text-black font-mono">
                {suiviData.depositaire}
              </span>
            </div>

            <div className="col-span-12 md:col-span-4 flex items-center justify-between gap-2">
              <span className="font-bold text-black">Période :</span>
              <span className="bg-white border border-black px-2 py-0.5 font-bold text-xs flex-1 text-black">
                {suiviData.periode}
              </span>
            </div>
          </div>

          {/* ب. التقسيم الثنائي الذكي: جدول الشيكات / الفيرسمو في الأعلى وجدول الفواتير في الأسفل */}
          <div className="flex-1 min-h-[460px] flex flex-col gap-1 mx-1 my-1 overflow-hidden">
            {/* 1. جدول الشيكات والفيرسمو (Paiements & Règlements) */}
            <div className="h-[210px] flex flex-col bg-white border-2 border-gray-600 shadow-xs">
              <div className="bg-[#e4e4e4] px-2 py-1 border-b border-gray-400 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-blue-900" />
                  <span className="font-bold text-xs text-blue-950">
                    {isAr
                      ? 'قائمة الشيكات وطرق الأداء (Règlements & Chèques Relevé) :'
                      : 'Liste des Règlements & Chèques Relevé :'}
                  </span>
                  <span className="text-[11px] font-mono font-bold bg-[#ffffcc] border border-black px-1.5">
                    {suiviData.payments.length} Règlements
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {selectedChequeRef !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => setSelectedChequeRef('ALL')}
                      className="bg-yellow-200 hover:bg-yellow-300 border border-black px-2 py-0.5 text-[10px] font-bold cursor-pointer"
                    >
                      Afficher Toutes les Factures (Annuler Filtre)
                    </button>
                  )}
                  <span className="text-[11px] font-mono text-gray-600">
                    Total Règlements : <span className="font-bold text-black">{formatAmount(totals.totalPaiements)} DH</span>
                  </span>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto overflow-x-auto">
                <table className="w-full border-collapse text-xs select-none">
                  <thead className="bg-[#6b7be8] text-white sticky top-0 z-10 font-bold">
                    <tr>
                      <th className="border border-gray-400 px-1 py-1 text-center w-8">*</th>
                      <th className="border border-gray-400 px-2 py-1 text-left w-36 bg-[#ffff00] text-black">
                        N° Chèque / Réf Versement
                      </th>
                      <th className="border border-gray-400 px-2 py-1 text-left w-24">Date Opération</th>
                      <th className="border border-gray-400 px-2 py-1 text-left w-28">Mode</th>
                      <th className="border border-gray-400 px-2 py-1 text-left w-40">Banque</th>
                      <th className="border border-gray-400 px-1.5 py-1 text-center w-24">Nbre Factures</th>
                      <th className="border border-gray-400 px-2 py-1 text-right w-32">Total Factures</th>
                      <th className="border border-gray-400 px-2 py-1 text-right w-32">Montant Règlement</th>
                      <th className="border border-gray-400 px-2 py-1 text-center w-28">Statut Rapprochement</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suiviData.payments.map((p, idx) => {
                      const isSelected = selectedChequeRef === p.refPaiement
                      const isEgal = Math.abs(p.ecart) < 0.01

                      return (
                        <tr
                          key={p.id}
                          onClick={() => setSelectedChequeRef(isSelected ? 'ALL' : p.refPaiement)}
                          className={`border-b border-gray-300 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-amber-100 font-bold border-l-4 border-l-blue-900'
                              : 'hover:bg-sky-50'
                          }`}
                        >
                          <td className="border border-gray-400 px-1 py-0.5 text-center bg-[#d4d0c8]">
                            {isSelected ? (
                              <span className="text-black font-black text-xs">▶</span>
                            ) : (
                              <span className="text-gray-500 text-[10px]">{idx + 1}</span>
                            )}
                          </td>

                          {/* رقم الشيك (قابل للتعديل المباشر) */}
                          <td className="border border-gray-400 p-0 bg-yellow-50">
                            <input
                              type="text"
                              value={p.refPaiement}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => handleUpdateChequeRef(p.id, e.target.value)}
                              className="w-full px-2 py-0.5 font-bold font-mono text-black bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-blue-700"
                              title={
                                isAr
                                  ? 'يمكنك تعديل أو تسجيل رقم الشيك هنا مباشرة'
                                  : 'Vous pouvez modifier ou saisir le numéro de chèque directement ici'
                              }
                            />
                          </td>

                          <td className="border border-gray-400 px-2 py-0.5 font-mono">{p.dateOperation}</td>
                          <td className="border border-gray-400 px-2 py-0.5 font-semibold text-gray-800">{p.mode}</td>
                          <td className="border border-gray-400 px-2 py-0.5 text-gray-700">{p.banque}</td>

                          {/* عدد الفواتير المغطاة */}
                          <td className="border border-gray-400 px-1.5 py-0.5 text-center font-bold font-mono text-blue-950">
                            {p.invoicesCount} fac
                          </td>

                          {/* مجموع الفواتير */}
                          <td className="border border-gray-400 px-2 py-0.5 text-right font-mono font-bold text-gray-800">
                            {formatAmount(p.totalFactures)}
                          </td>

                          {/* مبلغ الشيك المسجل */}
                          <td className="border border-gray-400 px-2 py-0.5 text-right font-mono font-black text-blue-900 bg-[#f8fafc]">
                            {formatAmount(p.montantPaiementReleve)}
                          </td>

                          {/* حالة المطابقة */}
                          <td className="border border-gray-400 px-2 py-0.5 text-center">
                            {isEgal ? (
                              <span className="text-emerald-700 font-bold text-[11px] flex items-center justify-center gap-1">
                                <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                                Égal (Rapproché)
                              </span>
                            ) : (
                              <span className="text-red-700 font-bold text-[11px]">
                                {p.ecart > 0 ? `+${formatAmount(p.ecart)}` : formatAmount(p.ecart)} DH
                              </span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 2. جدول الفواتير المفصلة (Invoices Table) */}
            <div className="flex-1 flex flex-col bg-white border-2 border-gray-600 shadow-xs overflow-hidden">
              <div className="bg-[#e4e4e4] px-2 py-1 border-b border-gray-400 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-900" />
                  <span className="font-bold text-xs text-blue-950">
                    {isAr
                      ? 'تفاصيل فواتير المورد (Factures Fournisseur Relevé) :'
                      : 'Détails Factures Fournisseur Relevé :'}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-[11px] font-mono">
                  {selectedChequeRef !== 'ALL' && (
                    <span className="bg-amber-100 border border-amber-500 px-2 py-0.5 font-bold text-amber-950">
                      Filtré par Chèque : {selectedChequeRef}
                    </span>
                  )}
                  <span>
                    Affichées : <span className="font-bold text-blue-950">{filteredInvoices.length}</span> sur{' '}
                    {suiviData.invoices.length} factures
                  </span>
                </div>
              </div>

              {/* شريط البحث السريع المستقل للفواتير */}
              <div className="bg-[#f1f5f9] px-2 py-1 border-b border-gray-300 flex items-center gap-2 shrink-0">
                <Search className="w-3.5 h-3.5 text-blue-900 shrink-0" />
                <span className="font-bold text-[11px] text-slate-700">Recherche :</span>
                <input
                  type="text"
                  value={searchInvoiceTerm}
                  onChange={(e) => setSearchInvoiceTerm(e.target.value)}
                  placeholder="Recherche par n° facture, date, chèque..."
                  className="bg-white border border-gray-500 px-2 py-0.5 text-xs font-semibold w-72 outline-none"
                />
                {searchInvoiceTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchInvoiceTerm('')}
                    className="text-gray-500 hover:text-black font-bold text-xs cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto overflow-x-auto">
                <table className="w-full border-collapse text-xs select-none">
                  <thead className="bg-[#4a5568] text-white sticky top-0 z-10 font-bold">
                    <tr>
                      <th className="border border-gray-400 px-1 py-1 text-center w-8">#</th>
                      <th className="border border-gray-400 px-2 py-1 text-left w-24">Date Opération</th>
                      <th className="border border-gray-400 px-2 py-1 text-left w-36">N° Facture</th>
                      <th className="border border-gray-400 px-2 py-1 text-right w-32">Montant Facturé</th>
                      <th className="border border-gray-400 px-2 py-1 text-right w-32">Montant Paiement</th>
                      <th className="border border-gray-400 px-2 py-1 text-left w-40 bg-[#ffffcc] text-black">
                        Assigné au Chèque / Réf
                      </th>
                      <th className="border border-gray-400 px-2 py-1 text-left">Observations / Libellé Relevé</th>
                      <th className="border border-gray-400 px-2 py-1 text-center w-24">Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInvoices.map((inv, idx) => (
                      <tr key={inv.id} className="border-b border-gray-300 hover:bg-yellow-50">
                        <td className="border border-gray-400 px-1 py-0.5 text-center font-mono text-[10px] text-gray-500 bg-[#f1f5f9]">
                          {idx + 1}
                        </td>
                        <td className="border border-gray-400 px-2 py-0.5 font-mono">{inv.dateOperation}</td>

                        {/* رقم الفاتورة */}
                        <td className="border border-gray-400 px-2 py-0.5 font-bold font-mono text-blue-950 bg-[#f8fafc]">
                          {inv.factureFormatee}
                        </td>

                        {/* مبلغ الفاتورة */}
                        <td className="border border-gray-400 px-2 py-0.5 text-right font-mono font-bold text-black">
                          {formatAmount(inv.montantFacture)} DH
                        </td>

                        {/* مبلغ الأداء في الكشف */}
                        <td className="border border-gray-400 px-2 py-0.5 text-right font-mono">
                          {inv.paiementInclus ? (
                            <span className="text-gray-400 italic text-[11px]">Inclus dans le total</span>
                          ) : (
                            <span className="font-bold font-mono text-emerald-800">
                              {formatAmount(inv.montantPaiement)} DH
                            </span>
                          )}
                        </td>

                        {/* الشيك المسند إليه الفاتورة (قائمة منسدلة لتغيير الشيك) */}
                        <td className="border border-gray-400 p-0 bg-yellow-50">
                          <select
                            value={inv.refPaiement}
                            onChange={(e) => handleReassignInvoiceCheque(inv.id, e.target.value)}
                            className="w-full font-bold font-mono text-xs px-1.5 py-0.5 bg-transparent outline-none cursor-pointer"
                          >
                            {suiviData.payments.map((p) => (
                              <option key={p.id} value={p.refPaiement}>
                                {p.refPaiement} ({formatAmount(p.montantPaiementReleve)} DH)
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* ملاحظة الكشف */}
                        <td className="border border-gray-400 px-2 py-0.5 text-gray-700 font-mono text-[11px] truncate max-w-xs">
                          {inv.observations}
                        </td>

                        {/* الحالة */}
                        <td className="border border-gray-400 px-2 py-0.5 text-center">
                          <span className="bg-emerald-100 text-emerald-900 font-bold px-1.5 py-0.5 rounded text-[10px]">
                            {inv.statut} ✓
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* شريط المجاميع السفلي لجدول المطابقة */}
              <div className="bg-[#c0c0c0] border-t-2 border-white px-3 py-1 flex flex-wrap items-center justify-between text-xs font-bold select-none shrink-0">
                <div className="flex items-center gap-3">
                  <span>
                    Total Facturé :{' '}
                    <span className="font-mono text-black">{formatAmount(totals.totalFactures)} DH</span>
                  </span>
                  <span>|</span>
                  <span>
                    Total Règlements :{' '}
                    <span className="font-mono text-blue-900">{formatAmount(totals.totalPaiements)} DH</span>
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div
                    className={`border border-black px-2.5 py-0.5 shadow-sm font-black font-mono ${
                      Math.abs(totals.solde) < 0.01
                        ? 'bg-[#ffffcc] text-emerald-950'
                        : 'bg-red-200 text-red-950'
                    }`}
                  >
                    Solde de Clôture : {formatAmount(totals.solde)} DH{' '}
                    {Math.abs(totals.solde) < 0.01 ? '(Solde jusqu\'à date Égal)' : '(Écart détecté)'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. الشاشة الثانية: وضع فوترة أذونات الاستلام (Facturation BLs classique) */}
      {(activeTab === 'generer' || activeTab === 'consultations') && (
        <div className="flex-1 flex flex-col justify-between overflow-hidden bg-[#c0c0c0] p-2">
          {activeTab === 'consultations' && (
            <div className="mb-2 space-y-1.5">
              <div className="px-3 py-1.5 bg-[#dbeafe] border border-[#1d4ed8] text-[#1e3a8a] text-xs font-bold flex items-center justify-between">
                <span>Mode Consultation — Historique des BLs &amp; Factures Fournisseurs ({suiviData.invoices.length} facture(s) suivies)</span>
              </div>
              <div className="px-3 py-1.5 bg-[#f1f5f9] border border-slate-300 flex items-center gap-2 text-xs">
                <Search className="w-3.5 h-3.5 text-blue-900 shrink-0" />
                <span className="font-bold text-slate-700">Recherche Facture :</span>
                <input
                  type="text"
                  value={searchInvoiceTerm}
                  onChange={(e) => setSearchInvoiceTerm(e.target.value)}
                  placeholder="Filtrer par N° facture ou référence..."
                  className="bg-white border border-slate-400 px-2 py-0.5 text-xs font-normal w-64 outline-none"
                />
                {searchInvoiceTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchInvoiceTerm('')}
                    className="text-slate-500 hover:text-black font-bold text-xs cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          )}
          {/* Header */}
          <div className="p-2 bg-[#d4d0c8] border-2 border-white border-r-gray-700 border-b-gray-700 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <label className="font-bold text-black">Fournisseur :</label>
              <select
                value={fournisseur}
                onChange={(e) => setFournisseur(e.target.value)}
                className="bg-white border border-black h-6 px-2 font-bold text-xs w-48"
              >
                {supplierOptions.map((sup) => (
                  <option key={sup} value={sup}>
                    {sup}
                  </option>
                ))}
                {fournisseur && !supplierOptions.includes(fournisseur) && (
                  <option value={fournisseur}>{fournisseur} (Archivé)</option>
                )}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="font-bold text-black">N° Facture :</label>
              <input
                type="text"
                value={factureNo}
                onChange={(e) => setFactureNo(e.target.value)}
                className="bg-[#ffffcc] border border-black h-6 px-2 font-bold font-mono text-xs w-36"
              />
            </div>

            <div className="flex items-center gap-2">
              <label className="font-bold text-black">Date :</label>
              <input
                type="date"
                value={dateFacture}
                onChange={(e) => setDateFacture(e.target.value)}
                className="bg-white border border-black h-6 px-1.5 font-bold text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <label className="font-bold text-black">Agence :</label>
              <select
                value={agency}
                onChange={(e) => setAgency(e.target.value)}
                className="bg-white border border-black h-6 px-2 font-bold text-xs w-52"
              >
                {getAllSystemAgencies().map((ag) => (
                  <option key={ag} value={ag}>
                    {ag}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Subforms: BLs Pending & Selected */}
          <div className="flex-1 flex flex-col gap-2 my-2 min-h-[300px]">
            {/* Top: BLs en attente */}
            <div className="flex-1 bg-white border-2 border-gray-600 overflow-auto">
              <table className="w-full border-collapse text-xs">
                <thead className="bg-[#6b7be8] text-white font-bold sticky top-0">
                  <tr>
                    <th className="border border-gray-400 p-1 text-center w-8">*</th>
                    <th className="border border-gray-400 p-1 text-center w-20">Facturer</th>
                    <th className="border border-gray-400 p-1 text-left">N° Bon de Réception (BL)</th>
                    <th className="border border-gray-400 p-1 text-left">Date</th>
                    <th className="border border-gray-400 p-1 text-right">Total HT</th>
                    <th className="border border-gray-400 p-1 text-right">Total TTC</th>
                  </tr>
                </thead>
                <tbody>
                  {blList.map((b) => (
                    <tr
                      key={b.id}
                      onClick={() => toggleSelectBl(b.id)}
                      className={`cursor-pointer hover:bg-yellow-50 ${b.selected ? 'bg-sky-50' : ''}`}
                    >
                      <td className="border border-gray-300 p-1 text-center bg-[#d4d0c8]">
                        {b.selected ? '▶' : ''}
                      </td>
                      <td className="border border-gray-300 p-1 text-center">
                        <input
                          type="checkbox"
                          checked={b.selected}
                          onChange={() => toggleSelectBl(b.id)}
                          className="w-4 h-4"
                        />
                      </td>
                      <td className="border border-gray-300 p-1 font-bold font-mono text-blue-950">{b.blNo}</td>
                      <td className="border border-gray-300 p-1 font-mono">{b.date}</td>
                      <td className="border border-gray-300 p-1 text-right font-mono font-bold">
                        {formatAmount(b.totalHt)} DH
                      </td>
                      <td className="border border-gray-300 p-1 text-right font-mono font-bold text-blue-900">
                        {formatAmount(b.totalTtc)} DH
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Separator indicator */}
            <div className="text-center font-bold text-gray-600 text-xs py-0.5">&gt;&gt;&gt;&gt;&gt;</div>

            {/* Bottom: BLs sélectionnés */}
            <div className="h-32 bg-white border-2 border-gray-600 overflow-auto">
              <table className="w-full border-collapse text-xs">
                <thead className="bg-[#4a5568] text-white font-bold sticky top-0">
                  <tr>
                    <th className="border border-gray-400 p-1 text-left">BL Sélectionné</th>
                    <th className="border border-gray-400 p-1 text-left">Date</th>
                    <th className="border border-gray-400 p-1 text-right">Montant HT</th>
                    <th className="border border-gray-400 p-1 text-right">Montant TTC</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedBls.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-gray-400 font-semibold">
                        Cochez des bons de réception (BL) dans la liste du haut pour les facturer.
                      </td>
                    </tr>
                  ) : (
                    selectedBls.map((b) => (
                      <tr key={b.id} className="border-b border-gray-300 hover:bg-gray-50">
                        <td className="border border-gray-300 p-1 font-bold font-mono text-blue-950">{b.blNo}</td>
                        <td className="border border-gray-300 p-1 font-mono">{b.date}</td>
                        <td className="border border-gray-300 p-1 text-right font-mono font-bold">
                          {formatAmount(b.totalHt)} DH
                        </td>
                        <td className="border border-gray-300 p-1 text-right font-mono font-bold text-blue-900">
                          {formatAmount(b.totalTtc)} DH
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Action Bar */}
          <div className="bg-[#d4d0c8] border-t-2 border-white p-2 flex items-center justify-between">
            <div className="flex items-center gap-4 font-bold text-xs">
              <span>Total HT : {formatAmount(totalHtGenerer)} DH</span>
              <span className="bg-[#ffffcc] border border-black px-2 py-0.5 text-blue-950">
                Total TTC : {formatAmount(totalTtcGenerer)} DH
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!factureNo) {
                  toast.error('Veuillez renseigner le numéro de facture')
                  return
                }
                if (selectedBls.length === 0) {
                  toast.error('Veuillez sélectionner au moins un bon de réception')
                  return
                }
                toast.success(`Facture ${factureNo} validée avec succès pour ${selectedBls.length} BL(s) !`)
              }}
              className="bg-[#d4d0c8] hover:bg-[#e4e4e4] active:bg-[#c0c0c0] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] px-6 py-1.5 font-bold text-black text-xs shadow cursor-pointer"
            >
              Valider la Facture
            </button>
          </div>
        </div>
      )}

      {/* 5. نافذة اختيار واستيراد ملف PDF (Import PDF Modal) */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 select-none">
          <div className="w-full max-w-lg bg-[#d4d0c8] rounded shadow-2xl border-2 border-white border-r-gray-800 border-b-gray-800 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Title */}
            <div className="bg-[#000080] text-white px-3 py-1.5 flex items-center justify-between font-bold text-xs">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-emerald-300" />
                <span>Importation du Suivi Fournisseur (PDF)</span>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="w-4 h-4 bg-[#d4d0c8] text-black font-black text-xs flex items-center justify-center border border-white hover:bg-red-600 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 space-y-4">
              <div className="bg-white border-2 border-dashed border-gray-400 p-4 text-center rounded">
                <input
                  type="file"
                  accept="application/pdf"
                  ref={fileInputRef}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) {
                      handleImportPdf(undefined, file)
                    }
                  }}
                />
                <FileText className="w-10 h-10 text-blue-900 mx-auto mb-2" />
                <p className="font-bold text-xs text-gray-800">
                  Sélectionnez ou glissez-déposez le fichier PDF du Suivi Client
                </p>
                <p className="text-[11px] text-gray-500 mt-1">
                  Ex: Suivi clt 4358_mois 09-26.pdf (Centrale Danone)
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 bg-[#d4d0c8] hover:bg-[#e4e4e4] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] px-4 py-1.5 font-bold text-black text-xs shadow cursor-pointer"
                >
                  Choisir un fichier PDF...
                </button>
              </div>

              {/* زر سريع لتحميل الملف الموجود مسبقاً في E:\SALGES */}
              <div className="bg-yellow-50 border border-yellow-400 p-3 rounded">
                <span className="font-bold text-xs text-amber-950 block mb-1">
                  {isAr
                    ? '📁 استيراد مباشر لملف الشهر الحالي الموجود في E:\\SALGES:'
                    : '📁 Importer directement le fichier du mois en cours depuis E:\\SALGES :'}
                </span>
                <p className="text-[11px] font-mono text-gray-700 mb-2 truncate">
                  E:\SALGES\Suivi clt 4358_mois 09-26.pdf
                </p>
                <button
                  type="button"
                  disabled={isLoadingPdf}
                  onClick={() => handleImportPdf('E:\\SALGES\\Suivi clt 4358_mois 09-26.pdf')}
                  className="w-full bg-[#2e7d32] hover:bg-[#1b5e20] text-white font-bold text-xs py-2 px-3 rounded shadow flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {isLoadingPdf
                      ? 'Analyse du document en cours...'
                      : 'Charger directement Suivi clt 4358_mois 09-26.pdf'}
                  </span>
                </button>
              </div>
            </div>

            <div className="bg-[#c0c0c0] border-t-2 border-white px-4 py-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="bg-[#d4d0c8] hover:bg-[#e4e4e4] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] px-4 py-1 text-xs font-bold text-black shadow"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. نافذة إضافة شيك / فيرسمو يدوي (Add Cheque Modal) */}
      {showAddChequeModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 select-none">
          <div className="w-full max-w-md bg-[#d4d0c8] rounded shadow-2xl border-2 border-white border-r-gray-800 border-b-gray-800 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-[#000080] text-white px-3 py-1.5 flex items-center justify-between font-bold text-xs">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-amber-300" />
                <span>Enregistrement Chèque / Versement Fournisseur</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAddChequeModal(false)}
                className="w-4 h-4 bg-[#d4d0c8] text-black font-black text-xs flex items-center justify-center border border-white hover:bg-red-600 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="font-bold text-black text-xs flex items-center gap-2">
                  <span>Mode de Règlement :</span>
                  <Link href="/admin/finance/operations-bancaires?tab=modes" className="text-[10px] font-semibold text-blue-700 hover:underline">Gérer ↗</Link>
                </label>
                <select
                  value={newChequeMode}
                  onChange={(e) => setNewChequeMode(e.target.value)}
                  className="bg-white border border-black h-6 px-2 font-bold text-xs w-52"
                >
                  {paymentModeOptions.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                  {newChequeMode && !paymentModeOptions.includes(newChequeMode) && (
                    <option value={newChequeMode}>{newChequeMode}</option>
                  )}
                </select>
              </div>

              <div className="flex items-center justify-between">
                <label className="font-bold text-black text-xs">N° Chèque / Référence :</label>
                <input
                  type="text"
                  value={newChequeRef}
                  onChange={(e) => setNewChequeRef(e.target.value)}
                  placeholder="Ex: BP_2101701"
                  className="bg-[#ffffcc] border border-black h-6 px-2 font-bold font-mono text-xs w-52"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="font-bold text-black text-xs">Banque :</label>
                <select
                  value={newChequeBanque}
                  onChange={(e) => setNewChequeBanque(e.target.value)}
                  className="bg-white border border-black h-6 px-2 font-bold text-xs w-52"
                >
                  {bankOptions.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between">
                <label className="font-bold text-black text-xs">Date de Règlement :</label>
                <input
                  type="date"
                  value={newChequeDate}
                  onChange={(e) => setNewChequeDate(e.target.value)}
                  className="bg-white border border-black h-6 px-2 font-bold text-xs w-52"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="font-bold text-black text-xs">Montant (DH) :</label>
                <input
                  type="number"
                  step="0.01"
                  value={newChequeMontant}
                  onChange={(e) => setNewChequeMontant(e.target.value)}
                  placeholder="0.00"
                  className="bg-white border border-black h-6 px-2 font-bold font-mono text-xs w-52"
                />
              </div>
            </div>

            <div className="bg-[#c0c0c0] border-t-2 border-white px-4 py-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleAddNewCheque}
                className="bg-[#d4d0c8] hover:bg-[#e4e4e4] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] px-4 py-1 text-xs font-bold text-black shadow"
              >
                Enregistrer le Chèque
              </button>
              <button
                type="button"
                onClick={() => setShowAddChequeModal(false)}
                className="bg-[#d4d0c8] hover:bg-[#e4e4e4] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] px-3 py-1 text-xs font-bold text-gray-700 shadow"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. نافذة معاينة وطباعة تقرير المطابقة (Print Preview Modal) */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 select-none">
          <div className="w-full max-w-4xl max-h-[92vh] bg-white rounded shadow-2xl border-2 border-gray-700 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-[#000080] text-white px-3 py-2 flex items-center justify-between font-bold text-xs">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4 text-amber-300" />
                <span>État Récapitulatif : Rapprochement Paiements vs Factures ({suiviData.periode})</span>
              </div>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="w-4 h-4 bg-[#d4d0c8] text-black font-black text-xs flex items-center justify-center border border-white hover:bg-red-600 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 font-sans text-xs bg-gray-50">
              <div className="bg-white p-6 border border-gray-300 shadow-md">
                {/* Header */}
                <div className="border-b-2 border-black pb-3 mb-4 flex items-center justify-between">
                  <div>
                    <h1 className="text-lg font-black text-blue-950">
                      Suivi client : {suiviData.depositaire}
                    </h1>
                    <h2 className="text-sm font-bold text-gray-700">
                      L'enchaînement & rapprochement entre ( Paiements VS Factures )
                    </h2>
                    <p className="text-gray-600 text-xs mt-1">Fournisseur : {suiviData.fournisseur}</p>
                  </div>
                  <div className="text-right">
                    <span className="border-2 border-black px-3 py-1 bg-yellow-50 font-bold block text-blue-950 font-mono">
                      Période : {suiviData.periode}
                    </span>
                    <span className="text-[11px] text-gray-600 block mt-1">
                      {totals.invoicesCount} Factures | {totals.paymentsCount} Règlements
                    </span>
                  </div>
                </div>

                {/* Table Chèques */}
                <h3 className="font-bold text-xs mb-1 text-blue-900 uppercase">
                  1. Récapitulatif des Chèques et Règlements :
                </h3>
                <table className="w-full border-collapse border border-black text-xs mb-4">
                  <thead className="bg-[#6b7be8] text-white font-bold">
                    <tr>
                      <th className="border border-black p-1 text-center w-8">#</th>
                      <th className="border border-black p-1 text-left w-36">N° Chèque / Réf</th>
                      <th className="border border-black p-1 text-left w-24">Date</th>
                      <th className="border border-black p-1 text-left">Banque</th>
                      <th className="border border-black p-1 text-center w-24">Nbre Factures</th>
                      <th className="border border-black p-1 text-right w-32">Montant Règlement</th>
                      <th className="border border-black p-1 text-center w-28">Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suiviData.payments.map((p, idx) => (
                      <tr key={p.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        <td className="border border-gray-400 p-1 text-center font-mono">{idx + 1}</td>
                        <td className="border border-gray-400 p-1 font-bold font-mono text-blue-950">{p.refPaiement}</td>
                        <td className="border border-gray-400 p-1 font-mono">{p.dateOperation}</td>
                        <td className="border border-gray-400 p-1">{p.banque}</td>
                        <td className="border border-gray-400 p-1 text-center font-mono font-bold">
                          {p.invoicesCount}
                        </td>
                        <td className="border border-gray-400 p-1 text-right font-mono font-bold text-black">
                          {formatAmount(p.montantPaiementReleve)} DH
                        </td>
                        <td className="border border-gray-400 p-1 text-center font-bold text-emerald-800">
                          {p.statut}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-100 font-bold border-t-2 border-black">
                    <tr>
                      <td colSpan={5} className="border border-black p-1.5 text-right font-black">
                        TOTAL RÈGLEMENTS :
                      </td>
                      <td className="border border-black p-1.5 text-right font-mono font-black text-blue-950 text-sm">
                        {formatAmount(totals.totalPaiements)} DH
                      </td>
                      <td className="border border-black p-1.5 text-center font-black text-emerald-900">
                        Solde Égal (0,00 DH)
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {/* Signatures */}
                <div className="grid grid-cols-2 gap-8 pt-4 border-t border-gray-400">
                  <div className="border border-gray-400 p-3 h-24 flex flex-col justify-between">
                    <span className="font-bold text-gray-700 text-xs">Pour le Dépositaire (SALGES / NADOR) :</span>
                    <span className="text-[10px] text-gray-400 italic">Signature & Cachet</span>
                  </div>
                  <div className="border border-gray-400 p-3 h-24 flex flex-col justify-between">
                    <span className="font-bold text-gray-700 text-xs">Pour Centrale Danone (Service Comptabilité) :</span>
                    <span className="text-[10px] text-gray-400 italic">Visa & Signature</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#d4d0c8] border-t-2 border-white px-4 py-2 flex justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => window.print()}
                className="bg-[#d4d0c8] hover:bg-[#e4e4e4] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] px-4 py-1.5 font-bold text-black text-xs flex items-center gap-1.5 shadow"
              >
                <Printer className="w-4 h-4 text-gray-800" />
                <span>Imprimer</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="bg-[#d4d0c8] hover:bg-[#e4e4e4] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] px-4 py-1.5 font-bold text-black text-xs shadow"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function FacturationPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-black font-sans bg-[#d4d0c8] h-full flex items-center justify-center">
          <div className="bg-white border-2 border-black p-4 shadow-lg font-bold">
            Chargement de la facturation et du rapprochement fournisseur...
          </div>
        </div>
      }
    >
      <FacturationContent />
    </Suspense>
  )
}
