// components/achats/DanoneSuiviRapprochementView.tsx
'use client'

import React, { useMemo, useState, useEffect } from 'react'
import Link from 'next/link'
import {
  loadDanoneAccountingState,
  toggleDanonePaymentLettrage,
  type SupplierReglementRecord,
} from '@/lib/danoneAccountingBridge'
import { INITIAL_SUIVI_DANONE, type SuiviRapprochementData } from '@/lib/danone-suivi-data'
import {
  auditDanoneDiscrepancies,
  buildDanoneDiscrepancyTelegramPayload,
  exportDiscrepanciesToCsv,
  type DiscrepancyCategory,
  type PurchaseDocAuditLike,
  type ReceptionAuditRecord,
} from '@/lib/danoneDiscrepancyEngine'
import { triggerTelegramSmartAlert } from '@/lib/smart-alerts'
import { formatAmount } from '@/lib/utils'
import SupplierRistournesTrackerCard from '@/components/achats/SupplierRistournesTrackerCard'

type AuditFilterKey = 'ALL' | 'CRITICAL' | 'EMBALLAGE' | 'PRIX_TVA' | 'CHEQUE'

interface DanoneSuiviRapprochementViewProps {
  onOpenInvoiceInF32?: (factureFormatee: string) => void
  receptions?: ReceptionAuditRecord[]
  purchaseDocs?: PurchaseDocAuditLike[]
  suiviOverride?: SuiviRapprochementData | null
}

export default function DanoneSuiviRapprochementView({
  onOpenInvoiceInF32,
  receptions,
  purchaseDocs,
  suiviOverride,
}: DanoneSuiviRapprochementViewProps) {
  const [viewMode, setViewMode] = useState<'PAYMENTS' | 'INVOICES' | 'EXTRAIT' | 'AUDIT'>('PAYMENTS')
  const [auditFilter, setAuditFilter] = useState<AuditFilterKey>('ALL')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [accountingState, setAccountingState] = useState(() => loadDanoneAccountingState())

  const [selectedRefPaiement, setSelectedRefPaiement] = useState<string | null>(
    accountingState.reglements[0]?.refPaiement || null
  )

  // الاستماع لتحديثات المقاصة والـ storage
  useEffect(() => {
    const handleUpdate = () => {
      setAccountingState(loadDanoneAccountingState())
    }
    window.addEventListener('salges_danone_lettrage_updated', handleUpdate)
    window.addEventListener('storage', handleUpdate)
    return () => {
      window.removeEventListener('salges_danone_lettrage_updated', handleUpdate)
      window.removeEventListener('storage', handleUpdate)
    }
  }, [])

  const data = accountingState

  // تدقيق الفوارق الآلي (أسعار، كميات/خصومات RT، TVA 0/14/20%، عهدة الأغلفة، وربط الشيكات)
  const auditReport = useMemo(
    () =>
      auditDanoneDiscrepancies({
        suivi: suiviOverride ?? INITIAL_SUIVI_DANONE,
        receptions,
        purchaseDocs,
      }),
    [suiviOverride, receptions, purchaseDocs]
  )

  const filteredAuditItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return auditReport.items.filter((it) => {
      if (auditFilter === 'CRITICAL' && it.severity !== 'CRITICAL') return false
      if (auditFilter === 'EMBALLAGE' && it.category !== 'EMBALLAGE') return false
      if (
        auditFilter === 'PRIX_TVA' &&
        it.category !== 'UNIT_PRICE' &&
        it.category !== 'QTY_DISCOUNT' &&
        it.category !== 'TVA'
      ) {
        return false
      }
      if (auditFilter === 'CHEQUE' && it.category !== 'CHEQUE_LINKING') return false
      if (!q) return true
      return (
        it.invoiceRef.toLowerCase().includes(q) ||
        (it.chequeRef || '').toLowerCase().includes(q) ||
        (it.articleCode || '').toLowerCase().includes(q) ||
        it.label.toLowerCase().includes(q) ||
        it.detail.toLowerCase().includes(q)
      )
    })
  }, [auditReport.items, auditFilter, searchQuery])

  const handleExportAuditCsv = () => {
    const csv = exportDiscrepanciesToCsv(auditReport)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `audit_ecarts_danone_${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleSendAuditTelegram = () => {
    const payload = buildDanoneDiscrepancyTelegramPayload(auditReport)
    triggerTelegramSmartAlert({
      type: 'ECART_STOCK',
      severity: payload.severity,
      title: payload.title,
      message: payload.message,
      agency: data.depositaire || 'NADOR',
      user: 'Audit Factures Danone',
    })
  }

  const categoryLabel = (cat: DiscrepancyCategory) => {
    switch (cat) {
      case 'UNIT_PRICE':
        return 'Prix Unitaire'
      case 'QTY_DISCOUNT':
        return 'Qté / Remise RT'
      case 'TVA':
        return 'TVA 0/14/20%'
      case 'EMBALLAGE':
        return 'Emballages / Palettes'
      case 'CHEQUE_LINKING':
        return 'Chèques & Lettrage'
    }
  }

  // تصفية الشيكات البنكية (27 شيكاً - البنك الشعبي)
  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return data.reglements
    return data.reglements.filter(
      (p) =>
        p.refPaiement.toLowerCase().includes(q) ||
        p.dateOperation.includes(q) ||
        p.codeLettrage.toLowerCase().includes(q) ||
        p.facturesLiees.some((f) => f.toLowerCase().includes(q))
    )
  }, [data.reglements, searchQuery])

  // تصفية الفواتير الـ 85
  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return data.factures
    return data.factures.filter(
      (inv) =>
        inv.factureFormatee.toLowerCase().includes(q) ||
        inv.refPaiement.toLowerCase().includes(q) ||
        inv.codeLettrage.toLowerCase().includes(q) ||
        inv.dateOperation.includes(q)
    )
  }, [data.factures, searchQuery])

  // تصفية كشف الحساب
  const filteredExtrait = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return data.extraitCompte
    return data.extraitCompte.filter(
      (row) =>
        row.numeroPiece.toLowerCase().includes(q) ||
        row.dateOperation.includes(q) ||
        row.libelle.toLowerCase().includes(q) ||
        row.codeLettrage.toLowerCase().includes(q)
    )
  }, [data.extraitCompte, searchQuery])

  // الفواتير التابعة للشيك المحدد حالياً
  const selectedPaymentInvoices = useMemo(() => {
    if (!selectedRefPaiement) return []
    return data.factures.filter((inv) => inv.refPaiement === selectedRefPaiement)
  }, [data.factures, selectedRefPaiement])

  const handleToggleLettrage = (refPaiement: string) => {
    const updated = toggleDanonePaymentLettrage(refPaiement)
    setAccountingState(updated)
  }

  return (
    <div className="bg-[#d4d0c8] border-2 border-white border-r-gray-700 border-b-gray-700 p-2.5 text-xs select-none space-y-2.5">
      {/* 1. شريط العنوان الرسمي للمطابقة */}
      <div className="bg-[#000080] text-white px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-3">
          <span className="font-bold text-sm">
            🏦 Rapprochement &amp; Suivi Facturation Achats — {data.fournisseur}
          </span>
          <span className="bg-blue-900 border border-white/40 px-2 py-0.5 text-[11px] font-bold">
            Dépositaire: {data.depositaire} | {data.periode}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode('PAYMENTS')}
            className={`px-3 py-0.5 font-bold border border-black cursor-pointer shadow-2xs ${
              viewMode === 'PAYMENTS'
                ? 'bg-yellow-300 text-black'
                : 'bg-[#e0e0e0] text-gray-800 hover:bg-gray-200'
            }`}
          >
            📑 Chèques BP ({data.reglements.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('INVOICES')}
            className={`px-3 py-0.5 font-bold border border-black cursor-pointer shadow-2xs ${
              viewMode === 'INVOICES'
                ? 'bg-yellow-300 text-black'
                : 'bg-[#e0e0e0] text-gray-800 hover:bg-gray-200'
            }`}
          >
            🧾 Factures Détaillées ({data.factures.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('EXTRAIT')}
            className={`px-3 py-0.5 font-bold border border-black cursor-pointer shadow-2xs ${
              viewMode === 'EXTRAIT'
                ? 'bg-yellow-300 text-black'
                : 'bg-[#e0e0e0] text-gray-800 hover:bg-gray-200'
            }`}
          >
            📜 Extrait de Compte ({data.extraitCompte.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('AUDIT')}
            className={`px-3 py-0.5 font-bold border border-black cursor-pointer shadow-2xs ${
              viewMode === 'AUDIT'
                ? 'bg-yellow-300 text-black'
                : auditReport.summary.criticalCount > 0
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : auditReport.summary.warningCount > 0
                    ? 'bg-amber-300 text-black hover:bg-amber-200'
                    : 'bg-emerald-200 text-emerald-950 hover:bg-emerald-100'
            }`}
          >
            🛡️ Audit Écarts ({auditReport.summary.totalDiscrepanciesCount})
          </button>
          <Link
            href="/admin/comptabilite/lettrage?type=fournisseurs"
            className="px-2.5 py-0.5 bg-sky-200 text-sky-950 hover:bg-sky-100 font-bold border border-black cursor-pointer shadow-2xs"
            title="Ouvrir le centre de lettrage comptable"
          >
            🔗 Lettrage Comptable ↗
          </Link>
        </div>
      </div>

      {/* 2. بطاقات الخلاصة المالية الشهرية (KPIs) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        <div className="bg-[#c0c0c0] border border-gray-600 p-2 shadow-2xs">
          <div className="text-[10px] text-gray-700 font-bold">TOTAL FACTURES DANONE ({data.factures.length})</div>
          <div className="text-sm font-mono font-bold text-[#800000] mt-0.5">
            {formatAmount(data.totalDebitFactures)} DH
          </div>
        </div>

        <div className="bg-[#c0c0c0] border border-gray-600 p-2 shadow-2xs">
          <div className="text-[10px] text-gray-700 font-bold">TOTAL PAIEMENTS CHÈQUES BP ({data.reglements.length})</div>
          <div className="text-sm font-mono font-bold text-blue-900 mt-0.5">
            {formatAmount(data.totalCreditPaiements)} DH
          </div>
        </div>

        <div className="bg-[#c0c0c0] border border-gray-600 p-2 shadow-2xs">
          <div className="text-[10px] text-gray-700 font-bold">SOLDE CLÔTURE &amp; LETTRAGE</div>
          <div className="text-sm font-mono font-bold text-emerald-800 mt-0.5">
            {formatAmount(data.soldeActuel)} DH ({data.tauxLettragePct}% Lettré ✓)
          </div>
        </div>
      </div>

      {/* 2.1 متتبع شرائح حوافز المورد (Ristournes Tiers) */}
      <SupplierRistournesTrackerCard
        totalPurchasesDh={data.totalDebitFactures}
        supplierName={data.fournisseur}
        periodLabel={data.periode}
      />

      {/* 2.2 شريط تدقيق الفوارق الآلي قبل تسليم الشيك البنكي */}
      <div
        className={`border-2 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs ${
          auditReport.summary.overallStatus === 'CRITICAL'
            ? 'bg-rose-50 border-rose-700 text-rose-950'
            : auditReport.summary.overallStatus === 'WARNING'
              ? 'bg-amber-50 border-amber-700 text-amber-950'
              : 'bg-emerald-50 border-emerald-700 text-emerald-950'
        }`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-extrabold text-xs">
            {auditReport.summary.overallStatus === 'CRITICAL'
              ? `🚨 Audit Écarts Danone : ${auditReport.summary.criticalCount} écart(s) critique(s)`
              : auditReport.summary.overallStatus === 'WARNING'
                ? `⚠️ Audit Écarts Danone : ${auditReport.summary.warningCount} alerte(s)`
                : `✅ Audit Écarts Danone : 0 écart (tolérance ≤ ${auditReport.summary.toleranceDH.toFixed(2)} DH)`}
          </span>
          <span className="font-mono text-[11px] bg-white/80 border border-gray-500 px-2 py-0.5">
            Factures auditées: <strong>{auditReport.summary.invoicesAuditedCount}</strong> · OK:{' '}
            <strong>{auditReport.summary.okInvoicesCount}</strong>
          </span>
          <span className="font-mono text-[11px] bg-white/80 border border-gray-500 px-2 py-0.5">
            Surfact. Usine:{' '}
            <strong className="text-rose-800">
              {formatAmount(auditReport.summary.overchargedFactoryFavorDH)} DH
            </strong>{' '}
            · Faveur Agence:{' '}
            <strong className="text-emerald-800">
              {formatAmount(auditReport.summary.underchargedAgencyFavorDH)} DH
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode('AUDIT')}
            className="px-2.5 py-0.5 bg-[#000080] text-white font-bold border border-black text-[11px] hover:bg-blue-900 cursor-pointer"
          >
            🔍 Détails Audit ({auditReport.summary.totalDiscrepanciesCount})
          </button>
          <button
            type="button"
            onClick={handleExportAuditCsv}
            className="px-2.5 py-0.5 bg-white text-black font-bold border border-gray-700 text-[11px] hover:bg-gray-100 cursor-pointer"
          >
            📥 Exporter CSV/Excel
          </button>
          <button
            type="button"
            onClick={handleSendAuditTelegram}
            className="px-2.5 py-0.5 bg-amber-300 text-black font-bold border border-black text-[11px] hover:bg-amber-200 cursor-pointer"
            title="Envoyer le résumé des écarts à la direction sur Telegram avant remise du chèque"
          >
            ✈️ Alerte Telegram Direction
          </button>
        </div>
      </div>

      {/* 2.5 شريط البحث المستقل (N° Facture / Chèque BP / Code) */}
      <div className="bg-[#d4d0c8] border border-gray-600 px-3 py-1.5 shadow-2xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-[11px] font-bold text-black">
            🔍 Recherche (N° Facture / Chèque BP / Code):
          </label>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Ex: BP_2101597 ou AA..."
            className="bg-[#ffffcc] border border-gray-700 px-2 py-0.5 font-mono font-bold text-black outline-none w-64"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="px-2 py-0.5 bg-white border border-gray-500 text-xs font-semibold text-black hover:bg-gray-100 cursor-pointer"
            >
              Effacer
            </button>
          )}
        </div>
        <span className="text-[11px] font-mono text-gray-700">
          {filteredPayments.length} chèque(s) / {filteredInvoices.length} facture(s)
        </span>
      </div>

      {/* 3. أوضاع العرض الثلاثة */}
      {viewMode === 'PAYMENTS' ? (
        <div className="grid grid-cols-12 gap-2">
          {/* جدول الشيكات الـ 27 على اليسار */}
          <div className="col-span-12 lg:col-span-7 bg-white border-2 border-gray-700 overflow-x-auto max-h-[380px]">
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="bg-[#5a6be6] text-white sticky top-0">
                  <th className="border border-gray-400 px-1.5 py-1 text-center w-10">Let.</th>
                  <th className="border border-gray-400 px-2 py-1 text-left">Réf. Chèque</th>
                  <th className="border border-gray-400 px-2 py-1 text-center">Date Opération</th>
                  <th className="border border-gray-400 px-2 py-1 text-center">Nb Fact.</th>
                  <th className="border border-gray-400 px-2 py-1 text-right">Montant Chèque</th>
                  <th className="border border-gray-400 px-2 py-1 text-center">Statut Lettrage</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayments.map((pmt: SupplierReglementRecord) => {
                  const isSel = pmt.refPaiement === selectedRefPaiement
                  return (
                    <tr
                      key={pmt.id}
                      onClick={() => setSelectedRefPaiement(pmt.refPaiement)}
                      className={`cursor-pointer border-b border-gray-300 ${
                        isSel ? 'bg-yellow-200 font-bold' : 'hover:bg-yellow-50'
                      }`}
                    >
                      <td className="border border-gray-300 px-1.5 py-1 text-center font-mono font-bold bg-[#ffff99] text-blue-900">
                        {pmt.codeLettrage || '—'}
                      </td>
                      <td className="border border-gray-300 px-2 py-1 font-mono font-bold text-[#800000]">
                        {pmt.refPaiement}
                      </td>
                      <td className="border border-gray-300 px-2 py-1 text-center font-mono">
                        {pmt.dateOperation}
                      </td>
                      <td className="border border-gray-300 px-2 py-1 text-center font-mono">
                        {pmt.facturesLiees.length}
                      </td>
                      <td className="border border-gray-300 px-2 py-1 text-right font-mono font-bold text-blue-900">
                        {formatAmount(pmt.montantReglement)} DH
                      </td>
                      <td className="border border-gray-300 px-2 py-1 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleToggleLettrage(pmt.refPaiement)
                          }}
                          className={`px-1.5 py-0.5 text-[10px] font-bold border border-black cursor-pointer ${
                            pmt.lettre
                              ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                              : 'bg-red-100 text-red-900 hover:bg-red-200'
                          }`}
                        >
                          {pmt.lettre ? '✓ Lettré' : '✗ Délettré'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* تفاصيل الفواتير المجمعة داخل الشيك المختار على اليمين */}
          <div className="col-span-12 lg:col-span-5 bg-[#c0c0c0] border-2 border-gray-700 p-2 flex flex-col justify-between shadow-2xs">
            <div>
              <div className="bg-[#000080] text-white px-2.5 py-1 font-bold flex items-center justify-between mb-2">
                <span>🔗 Factures du lot : {selectedRefPaiement || '—'}</span>
                <span className="text-[11px]">{selectedPaymentInvoices.length} facture(s)</span>
              </div>

              <div className="bg-white border border-gray-600 overflow-x-auto max-h-[300px]">
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-gray-200 text-black font-bold">
                      <th className="border border-gray-400 px-2 py-1 text-left">N° Facture</th>
                      <th className="border border-gray-400 px-2 py-1 text-center">Date</th>
                      <th className="border border-gray-400 px-2 py-1 text-right">Montant</th>
                      <th className="border border-gray-400 px-2 py-1 text-center">Réception</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedPaymentInvoices.map((inv) => (
                      <tr key={inv.id} className="border-b border-gray-200 hover:bg-yellow-50">
                        <td className="border border-gray-300 px-2 py-1 font-mono font-bold bg-[#ffffcc]">
                          {inv.factureFormatee}
                        </td>
                        <td className="border border-gray-300 px-2 py-1 text-center font-mono">
                          {inv.dateOperation}
                        </td>
                        <td className="border border-gray-300 px-2 py-1 text-right font-mono font-bold">
                          {formatAmount(inv.montantFacture)} DH
                        </td>
                        <td className="border border-gray-300 px-2 py-1 text-center">
                          {onOpenInvoiceInF32 && (
                            <button
                              type="button"
                              onClick={() => onOpenInvoiceInF32(inv.factureFormatee)}
                              className="bg-[#e0e0e0] border border-gray-700 px-2 py-0.5 font-bold text-[10px] hover:bg-yellow-300 cursor-pointer"
                            >
                              Ouvrir BL
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-2 bg-[#ffffcc] border border-gray-700 px-2.5 py-1.5 flex items-center justify-between font-bold">
              <span>Total du lot ({selectedRefPaiement}):</span>
              <span className="font-mono text-blue-900">
                {formatAmount(
                  selectedPaymentInvoices.reduce((acc, i) => acc + i.montantFacture, 0)
                )}{' '}
                DH
              </span>
            </div>
          </div>
        </div>
      ) : viewMode === 'INVOICES' ? (
        /* جدول جميع الفواتير الـ 85 */
        <div className="bg-white border-2 border-gray-700 overflow-x-auto max-h-[380px]">
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-[#5a6be6] text-white sticky top-0">
                <th className="border border-gray-400 px-1.5 py-1 text-center w-10">Let.</th>
                <th className="border border-gray-400 px-2 py-1 text-left">N° Facture</th>
                <th className="border border-gray-400 px-2 py-1 text-center">Date</th>
                <th className="border border-gray-400 px-2 py-1 text-right">Montant Facture</th>
                <th className="border border-gray-400 px-2 py-1 text-center">Rôle Lot</th>
                <th className="border border-gray-400 px-2 py-1 text-right">Paiement Chèque</th>
                <th className="border border-gray-400 px-2 py-1 text-left">Réf. Chèque BP</th>
                <th className="border border-gray-400 px-2 py-1 text-left">Observations</th>
                <th className="border border-gray-400 px-2 py-1 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredInvoices.map((inv) => (
                <tr key={inv.id} className="border-b border-gray-200 hover:bg-yellow-50">
                  <td className="border border-gray-300 px-1.5 py-1 text-center font-mono font-bold bg-[#ffff99] text-blue-900">
                    {inv.codeLettrage || '—'}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 font-mono font-bold bg-[#ffffcc]">
                    {inv.factureFormatee}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-center font-mono">
                    {inv.dateOperation}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-mono font-bold">
                    {formatAmount(inv.montantFacture)} DH
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-center">
                    {inv.paiementInclus ? (
                      <span className="text-gray-600 italic">Inclus dans lot ↓</span>
                    ) : (
                      <span className="bg-blue-100 text-blue-900 px-1.5 py-0.5 font-bold text-[10px]">
                        Clôture Lot
                      </span>
                    )}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-mono font-bold text-emerald-800">
                    {inv.montantPaiement > 0 ? `${formatAmount(inv.montantPaiement)} DH` : '—'}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 font-mono font-bold text-[#800000]">
                    {inv.refPaiement}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-gray-700">
                    {inv.observations}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-center">
                    {onOpenInvoiceInF32 && (
                      <button
                        type="button"
                        onClick={() => onOpenInvoiceInF32(inv.factureFormatee)}
                        className="bg-[#e0e0e0] border border-gray-700 px-2 py-0.5 font-bold text-[10px] hover:bg-yellow-300 cursor-pointer"
                      >
                        Ouvrir BL
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : viewMode === 'AUDIT' ? (
        /* وضع تدقيق الفوارق الآلي (Audit Écarts Danone) */
        <div className="space-y-2">
          <div className="bg-[#c0c0c0] border border-gray-600 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: `الكل / Tous (${auditReport.items.length})` },
                  { id: 'CRITICAL', label: `فوارق حرجة فقط / Critiques (${auditReport.summary.criticalCount})` },
                  { id: 'EMBALLAGE', label: `فوارق أغلفة / Emballages (${auditReport.summary.byCategory.EMBALLAGE})` },
                  {
                    id: 'PRIX_TVA',
                    label: `فوارق أسعار وTVA / Prix & TVA (${
                      auditReport.summary.byCategory.UNIT_PRICE +
                      auditReport.summary.byCategory.QTY_DISCOUNT +
                      auditReport.summary.byCategory.TVA
                    })`,
                  },
                  { id: 'CHEQUE', label: `شيكات وربط / Chèques (${auditReport.summary.byCategory.CHEQUE_LINKING})` },
                ] as Array<{ id: AuditFilterKey; label: string }>
              ).map((flt) => (
                <button
                  key={flt.id}
                  type="button"
                  onClick={() => setAuditFilter(flt.id)}
                  className={`px-2.5 py-0.5 text-[11px] font-bold border border-black cursor-pointer ${
                    auditFilter === flt.id
                      ? 'bg-yellow-300 text-black'
                      : 'bg-white text-gray-800 hover:bg-gray-100'
                  }`}
                >
                  {flt.label}
                </button>
              ))}
            </div>
            <span className="font-mono text-[11px] font-bold text-slate-900">
              Impact Net: {auditReport.summary.netImpactDH > 0 ? '+' : ''}
              {formatAmount(auditReport.summary.netImpactDH)} DH
            </span>
          </div>

          <div className="bg-white border-2 border-gray-700 overflow-x-auto max-h-[380px]">
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="bg-[#000080] text-white sticky top-0">
                  <th className="border border-gray-400 px-2 py-1 text-center w-20">Gravité</th>
                  <th className="border border-gray-400 px-2 py-1 text-left w-32">Catégorie</th>
                  <th className="border border-gray-400 px-2 py-1 text-left w-28">N° Facture</th>
                  <th className="border border-gray-400 px-2 py-1 text-left">Anomalie &amp; Détail</th>
                  <th className="border border-gray-400 px-2 py-1 text-right w-24">Attendu</th>
                  <th className="border border-gray-400 px-2 py-1 text-right w-24">Facturé</th>
                  <th className="border border-gray-400 px-2 py-1 text-right w-28">Impact (DH)</th>
                  <th className="border border-gray-400 px-2 py-1 text-center w-24">F32</th>
                </tr>
              </thead>
              <tbody>
                {filteredAuditItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center font-bold text-emerald-800 bg-emerald-50/50">
                      ✅ Aucun écart détecté pour ce filtre (tolérance d&apos;arrondi ≤{' '}
                      {auditReport.summary.toleranceDH.toFixed(2)} DH).
                    </td>
                  </tr>
                ) : (
                  filteredAuditItems.map((item) => (
                    <tr
                      key={item.id}
                      className={`border-b border-gray-200 ${
                        item.severity === 'CRITICAL'
                          ? 'bg-rose-50/60 hover:bg-rose-100/60'
                          : 'bg-amber-50/50 hover:bg-amber-100/50'
                      }`}
                    >
                      <td className="border border-gray-300 px-2 py-1 text-center">
                        <span
                          className={`px-1.5 py-0.5 font-bold text-[10px] border border-black ${
                            item.severity === 'CRITICAL'
                              ? 'bg-rose-600 text-white'
                              : 'bg-amber-300 text-black'
                          }`}
                        >
                          {item.severity}
                        </span>
                      </td>
                      <td className="border border-gray-300 px-2 py-1 font-bold text-slate-800">
                        {categoryLabel(item.category)}
                      </td>
                      <td className="border border-gray-300 px-2 py-1 font-mono font-bold bg-[#ffffcc]">
                        <div>{item.invoiceRef}</div>
                        {item.chequeRef && (
                          <div className="text-[10px] text-[#800000]">{item.chequeRef}</div>
                        )}
                      </td>
                      <td className="border border-gray-300 px-2 py-1">
                        <div className="font-bold text-slate-900">{item.label}</div>
                        <div className="text-[10px] text-slate-600">{item.detail}</div>
                      </td>
                      <td className="border border-gray-300 px-2 py-1 text-right font-mono">
                        {formatAmount(item.expectedAmountDH)}
                      </td>
                      <td className="border border-gray-300 px-2 py-1 text-right font-mono">
                        {formatAmount(item.invoicedAmountDH)}
                      </td>
                      <td
                        className={`border border-gray-300 px-2 py-1 text-right font-mono font-bold ${
                          item.direction === 'FACTORY_FAVOR'
                            ? 'text-rose-700'
                            : item.direction === 'AGENCY_FAVOR'
                              ? 'text-emerald-700'
                              : 'text-slate-700'
                        }`}
                      >
                        <div>
                          {item.impactDH > 0 ? '+' : ''}
                          {formatAmount(item.impactDH)} DH
                        </div>
                        <div className="text-[9px] font-sans">
                          {item.direction === 'FACTORY_FAVOR'
                            ? 'Surfact. Usine'
                            : item.direction === 'AGENCY_FAVOR'
                              ? 'Faveur Agence'
                              : 'Neutre'}
                        </div>
                      </td>
                      <td className="border border-gray-300 px-2 py-1 text-center">
                        {onOpenInvoiceInF32 ? (
                          <button
                            type="button"
                            onClick={() => onOpenInvoiceInF32(item.invoiceRef)}
                            className="bg-[#e0e0e0] border border-gray-700 px-2 py-0.5 font-bold text-[10px] hover:bg-yellow-300 cursor-pointer"
                          >
                            Ouvrir F32
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* وضع كشف حساب المورد (Extrait de Compte Tiers) */
        <div className="bg-white border-2 border-gray-700 overflow-x-auto max-h-[380px]">
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-[#000080] text-white sticky top-0">
                <th className="border border-gray-400 px-2 py-1 text-center w-24">Date</th>
                <th className="border border-gray-400 px-2 py-1 text-center w-12">Let.</th>
                <th className="border border-gray-400 px-2 py-1 text-left w-36">N° Pièce</th>
                <th className="border border-gray-400 px-2 py-1 text-left">Libellé Écriture</th>
                <th className="border border-gray-400 px-2 py-1 text-right w-28 text-amber-200">Débit (Achats)</th>
                <th className="border border-gray-400 px-2 py-1 text-right w-28 text-emerald-200">Crédit (Chèques)</th>
                <th className="border border-gray-400 px-2 py-1 text-right w-32 bg-[#5a6be6]">Solde Progressif</th>
              </tr>
            </thead>
            <tbody>
              {filteredExtrait.map((row) => (
                <tr key={row.id} className="border-b border-gray-200 hover:bg-yellow-50">
                  <td className="border border-gray-300 px-2 py-1 text-center font-mono">
                    {row.dateOperation}
                  </td>
                  <td className="border border-gray-300 px-1 py-1 text-center font-mono font-bold bg-[#ffff99] text-blue-900">
                    {row.codeLettrage || '—'}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 font-mono font-bold">
                    {row.numeroPiece}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-gray-800">
                    {row.libelle}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-mono font-bold text-[#800000]">
                    {row.debit > 0 ? `${formatAmount(row.debit)}` : ''}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-mono font-bold text-emerald-800">
                    {row.credit > 0 ? `${formatAmount(row.credit)}` : ''}
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-mono font-bold text-blue-900 bg-blue-50/50">
                    {formatAmount(row.soldeProgressif)} DH
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
