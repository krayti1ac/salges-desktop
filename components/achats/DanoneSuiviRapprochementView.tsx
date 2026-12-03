// components/achats/DanoneSuiviRapprochementView.tsx
'use client'

import React, { useMemo, useState, useEffect } from 'react'
import Link from 'next/link'
import {
  loadDanoneAccountingState,
  toggleDanonePaymentLettrage,
  type SupplierReglementRecord,
} from '@/lib/danoneAccountingBridge'
import type { SuiviInvoiceRecord } from '@/lib/danone-suivi-data'
import { formatAmount } from '@/lib/utils'

interface DanoneSuiviRapprochementViewProps {
  onOpenInvoiceInF32?: (factureFormatee: string) => void
}

export default function DanoneSuiviRapprochementView({
  onOpenInvoiceInF32,
}: DanoneSuiviRapprochementViewProps) {
  const [viewMode, setViewMode] = useState<'PAYMENTS' | 'INVOICES' | 'EXTRAIT'>('PAYMENTS')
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
