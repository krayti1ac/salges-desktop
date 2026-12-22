'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { RotateCcw, Search, FileSpreadsheet, Eye } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { formatAmount, formatDate } from '@/lib/utils'
import type { ConsultBL, SaleLine } from '@/lib/sales/admin-sales-utils'
import type { AdminSalesController } from '@/hooks/useAdminSalesController'

// ==========================================
// Memoized Consultations Row
// ==========================================

interface ConsultBlRowProps {
  c: ConsultBL
  onAfficher: (bl: ConsultBL) => void
  onOptions: (bl: ConsultBL) => void
  onToggle: (id: string) => void
}

const ConsultBlRow = React.memo(function ConsultBlRow({
  c,
  onAfficher,
  onOptions,
  onToggle,
}: ConsultBlRowProps) {
  return (
    <tr className={c.status === 'annule' ? 'bg-red-50/70 text-red-700 opacity-80' : 'hover:bg-sky-50'}>
      <td className="p-1 border-r border-slate-200 text-center font-sans">
        <button
          type="button"
          onClick={() => onAfficher(c)}
          className="px-2 py-0.5 rounded-xs text-[10px] bg-white hover:bg-sky-50 border border-slate-300 text-sky-800 font-bold cursor-pointer active:scale-95 shadow-2xs"
        >
          Afficher
        </button>
      </td>
      <td className="p-1 border-r border-slate-200 text-center font-sans">
        <button
          type="button"
          onClick={() => onOptions(c)}
          className="px-2 py-0.5 rounded-xs text-[10px] bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-medium cursor-pointer active:scale-95 shadow-2xs"
        >
          Options
        </button>
      </td>
      <td className="p-1 border-r border-slate-200 text-center">
        <input type="checkbox" checked={c.selected} onChange={() => onToggle(c.id)} />
      </td>
      <td className="p-1 border-r border-slate-200 font-sans font-semibold text-slate-800">{c.client}</td>
      <td className="p-1 border-r border-slate-200 text-center">{c.codeClient}</td>
      <td className="p-1 border-r border-slate-200 text-center font-sans">
        <span
          className={`px-1.5 py-0.5 rounded text-[9px] font-bold inline-block ${
            c.canal === 'depot'
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
              : c.canal === 'chauffeur'
              ? 'bg-amber-100 text-amber-800 border border-amber-300'
              : 'bg-sky-100 text-sky-800 border border-sky-300'
          }`}
        >
          {c.canal === 'depot' ? '🏬 Dépôt' : c.canal === 'chauffeur' ? '🚛 Expédition Vendeur' : '🚐 Vendeur'}
        </span>
      </td>
      <td className="p-1 border-r border-slate-200 font-bold text-sky-800">
        <span className={c.status === 'annule' ? 'line-through text-red-700' : ''}>{c.blNo}</span>
        {c.status === 'annule' && (
          <span className="ml-1 px-1 py-0.5 rounded bg-red-100 text-red-700 border border-red-300 text-[9px] font-bold">ANNULÉ</span>
        )}
      </td>
      <td className="p-1 border-r border-slate-200 font-sans">{formatDate(c.date)}</td>
      <td className="p-1 border-r border-slate-200">{c.heure}</td>
      <td className="p-1 border-r border-slate-200 text-right">{c.dureeMinutes.toFixed(2)}</td>
      <td className="p-1 border-r border-slate-200 text-center">{c.bc}</td>
      <td className="p-1 border-r border-slate-200 text-right font-bold text-slate-800">{formatAmount(c.totalHt)}</td>
      <td className="p-1 border-r border-slate-200 text-right font-bold text-sky-800">{formatAmount(c.totalTtc)}</td>
      <td className="p-1 text-right">
        <span
          className={`px-1 py-0.5 rounded text-[9px] font-bold ${
            c.status === 'regle'
              ? 'bg-emerald-50 text-emerald-700'
              : c.status === 'partiel'
              ? 'bg-amber-50 text-amber-700'
              : 'bg-slate-100 text-slate-700'
          }`}
        >
          {c.status === 'regle' ? 'ESPECE' : c.status === 'partiel' ? 'CHEQ/EFF' : 'CREDIT'}
        </span>
      </td>
    </tr>
  )
})

// ==========================================
// Consultations Table + Bottom Panel
// ==========================================

export const ConsultationsTableSection = React.memo(function ConsultationsTableSection({
  ctx,
}: {
  ctx: AdminSalesController
}) {
  const router = useRouter()

  const handleAfficher = React.useCallback((bl: ConsultBL) => {
    ctx.setActiveConsultBl(bl)
    ctx.setConsultDetailModalOpen(true)
  }, [ctx])

  const handleOptions = React.useCallback((bl: ConsultBL) => {
    ctx.setActiveConsultBl(bl)
    ctx.setConsultOptionsModalOpen(true)
  }, [ctx])

  return (
    <>
      <div className="flex-1 bg-white border border-slate-300 rounded overflow-auto min-h-[220px]">
        <table className="w-full text-left border-collapse text-[11px]">
          <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 sticky top-0 font-semibold">
            <tr>
              <th className="p-1 border-r border-slate-200 text-center w-16">Imprimer</th>
              <th className="p-1 border-r border-slate-200 text-center w-16">Options</th>
              <th className="p-1 border-r border-slate-200 text-center w-8">
                <input
                  type="checkbox"
                  checked={ctx.filteredConsultList.length > 0 && ctx.filteredConsultList.every((c) => c.selected)}
                  onChange={(e) => ctx.handleSelectAllConsult(e.target.checked)}
                />
              </th>
              <th className="p-1 border-r border-slate-200 min-w-[200px]">Client</th>
              <th className="p-1 border-r border-slate-200 text-center w-16">CodeClient</th>
              <th className="p-1 border-r border-slate-200 text-center w-24">Canal</th>
              <th className="p-1 border-r border-slate-200 w-24">BL</th>
              <th className="p-1 border-r border-slate-200 w-20">Date</th>
              <th className="p-1 border-r border-slate-200 w-16">heure</th>
              <th className="p-1 border-r border-slate-200 text-right w-20">DURÉE_MINUTES</th>
              <th className="p-1 border-r border-slate-200 w-12 text-center">BC</th>
              <th className="p-1 border-r border-slate-200 text-right w-20">TotalHT</th>
              <th className="p-1 border-r border-slate-200 text-right w-20">TotalTTC</th>
              <th className="p-1 text-right w-16">Mode</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono">
            {ctx.filteredConsultList.map((c) => (
              <ConsultBlRow
                key={c.id}
                c={c}
                onAfficher={handleAfficher}
                onOptions={handleOptions}
                onToggle={ctx.handleToggleSelectRow}
              />
            ))}
          </tbody>
        </table>
      </div>

      {/* Bottom Panel Strip with Tabs: Generale | Details */}
      <div className="border border-slate-300 rounded bg-[#f4f7fa] p-2 flex flex-col gap-2">
        <div className="flex items-center gap-4 border-b border-slate-300 pb-1">
          <button
            onClick={() => ctx.setConsultBottomTab('Generale')}
            className={`px-6 py-0.5 text-xs font-bold ${ctx.consultBottomTab === 'Generale' ? 'text-sky-700 border-b-2 border-sky-600' : 'text-slate-600'}`}
          >
            Generale
          </button>
          <button
            onClick={() => ctx.setConsultBottomTab('Details')}
            className={`px-6 py-0.5 text-xs font-bold ${ctx.consultBottomTab === 'Details' ? 'text-sky-700 border-b-2 border-sky-600' : 'text-slate-600'}`}
          >
            Details
          </button>
        </div>

        {ctx.consultBottomTab === 'Generale' ? (
          <div className="flex flex-wrap items-center justify-between gap-4 font-mono">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1 font-sans text-xs">
                <span>NBR des BLS :</span>
                <input readOnly value={ctx.filteredConsultList.length.toString()} className="h-6 w-20 text-center bg-white border border-slate-300 rounded-xs font-bold" />
              </div>
              <div className="flex items-center gap-1 font-sans text-xs">
                <span>Total HT :</span>
                <input readOnly value={formatAmount(ctx.consultTotalHt)} className="h-6 w-28 text-center bg-white border border-slate-300 rounded-xs font-bold" />
              </div>
              <div className="flex items-center gap-1 font-sans text-xs">
                <span>Total TTC :</span>
                <input readOnly value={formatAmount(ctx.consultTotalTtc)} className="h-6 w-28 text-center bg-white border border-slate-300 rounded-xs font-bold text-sky-800" />
              </div>
            </div>

            <div className="flex items-center gap-3 font-sans text-xs font-bold">
              <span>Total N.réglé [0,00]</span>
              <span className="text-emerald-700">Total réglé [{formatAmount(ctx.consultTotalTtc)}]</span>
              <span className="text-amber-600">BL réglé partiellement</span>
              <span className="text-blue-700">BL facturé</span>
            </div>

            <div className="flex items-center gap-2 font-sans">
              <Button
                onClick={() => router.push('/admin/sales?mode=modifications')}
                className="h-7 px-4 bg-white hover:bg-slate-50 text-slate-800 border border-slate-400 text-xs shadow-2xs cursor-pointer"
              >
                BL Modifier ?
              </Button>
              <Button
                onClick={ctx.handleDeleteConsultBl}
                className="h-7 px-4 bg-white hover:bg-red-50 text-red-700 border border-slate-400 text-xs shadow-2xs cursor-pointer"
              >
                BL Supprimer ?
              </Button>
              <button
                onClick={ctx.handleExportConsultExcel}
                className="w-8 h-8 rounded border border-emerald-600 bg-white hover:bg-emerald-50 text-emerald-700 flex items-center justify-center shadow-xs cursor-pointer"
                title="Exporter en fichier Excel (XLSX)"
              >
                <FileSpreadsheet className="w-5 h-5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-[11px]">
            <div className="flex items-center gap-2">
              <span className="font-sans text-slate-700">Article Non Vendu :</span>
              <input type="text" className="h-5 w-24 px-1 bg-white border border-slate-300 rounded-xs" />
              <button onClick={() => toast.info('Affichage articles')} className="h-5 px-2 bg-white border border-slate-300 rounded-xs flex items-center gap-1 text-[10px]">
                <Eye className="w-3 h-3" />
                <span>Afficher ?</span>
              </button>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1 font-sans"><span>Remise Articles :</span><input readOnly value="0,00" className="h-5 w-16 text-right px-1 bg-white border border-slate-300 rounded-xs font-bold" /></div>
              <div className="flex items-center gap-1 font-sans"><span>Remise BL :</span><input readOnly value="0,00" className="h-5 w-16 text-right px-1 bg-white border border-slate-300 rounded-xs font-bold" /></div>
              <div className="flex items-center gap-1 font-sans"><span>Total TTC :</span><input readOnly value={formatAmount(ctx.consultTotalTtc)} className="h-5 w-24 text-right px-1 bg-white border border-slate-300 rounded-xs font-bold text-sky-800" /></div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1 font-sans"><span>Total Change :</span><input readOnly value="0" className="h-5 w-12 text-center bg-white border border-slate-300 rounded-xs font-bold" /></div>
              <div className="flex items-center gap-1 font-sans"><span>Total Avoir :</span><input readOnly value="0" className="h-5 w-12 text-center bg-white border border-slate-300 rounded-xs font-bold" /></div>
              <div className="flex items-center gap-1 font-sans"><span>Total TTC NET :</span><input readOnly value={formatAmount(ctx.consultTotalTtc)} className="h-5 w-24 text-right px-1 bg-white border border-slate-300 rounded-xs font-bold text-sky-800" /></div>
              <div className="flex items-center gap-1 font-sans"><span>TVA Change :</span><input readOnly value="0,00" className="h-5 w-16 text-right px-1 bg-white border border-slate-300 rounded-xs font-bold" /></div>
              <div className="flex items-center gap-1 font-sans"><span>Total HT NET :</span><input readOnly value={formatAmount(ctx.consultTotalHt)} className="h-5 w-24 text-right px-1 bg-white border border-slate-300 rounded-xs font-bold text-slate-800" /></div>
            </div>
          </div>
        )}
      </div>
    </>
  )
})

// ==========================================
// Memoized Saisie BL Line Row
// ==========================================

interface SaleLineRowProps {
  l: SaleLine
  index: number
  effectiveEntryMode: string
  onDelete: (id: string) => void
  onUpdate: (id: string, field: 'qtCarton' | 'qt' | 'pu' | 'remisePercent', val: number) => void
  onUpdateRemarques: (id: string, val: string) => void
}

const SaleLineRow = React.memo(function SaleLineRow({
  l,
  index,
  effectiveEntryMode,
  onDelete,
  onUpdate,
  onUpdateRemarques,
}: SaleLineRowProps) {
  return (
    <tr className="hover:bg-sky-50">
      <td className="p-1 border-r border-slate-200 text-center font-sans">{index + 1}</td>
      <td className="p-1 border-r border-slate-200 text-center font-sans">
        <button
          onClick={() => onDelete(l.id)}
          className="w-5 h-5 border border-red-300 rounded bg-red-50 hover:bg-red-100 text-red-600 inline-flex items-center justify-center"
        >
          ✕
        </button>
      </td>

      {effectiveEntryMode === 'reference' && (
        <>
          <td className="p-1 border-r border-slate-200 font-bold text-sky-800">{l.reference}</td>
          <td className="p-1 border-r border-slate-200 font-sans">{l.nom}</td>
        </>
      )}
      {effectiveEntryMode === 'barcode' && (
        <>
          <td className="p-1 border-r border-slate-200 font-bold">{l.codeBarre}</td>
          <td className="p-1 border-r border-slate-200 font-sans">{l.nom}</td>
        </>
      )}
      {effectiveEntryMode === 'designation' && (
        <td className="p-1 border-r border-slate-200 font-sans font-semibold">{l.nom}</td>
      )}
      {effectiveEntryMode === 'mixte' && (
        <>
          <td className="p-1 border-r border-slate-200 font-sans font-semibold">{l.nom}</td>
          <td className="p-1 border-r border-slate-200">{l.codeBarre}</td>
          <td className="p-1 border-r border-slate-200 font-bold text-sky-800">{l.reference}</td>
          <td className="p-1 border-r border-slate-200 font-sans">{l.nom}</td>
        </>
      )}

      <td className="p-1 border-r border-slate-200 text-center bg-amber-50">
        <input
          type="number"
          value={l.qtCarton}
          onChange={(e) => onUpdate(l.id, 'qtCarton', Number(e.target.value))}
          className="w-16 h-5 text-center bg-white border border-slate-300 rounded-xs font-bold"
        />
      </td>
      <td className="p-1 border-r border-slate-200 text-right">
        <input
          type="number"
          value={l.qt}
          onChange={(e) => onUpdate(l.id, 'qt', Number(e.target.value))}
          className="w-14 h-5 text-right bg-white border border-slate-300 rounded-xs font-bold"
        />
      </td>
      <td className="p-1 border-r border-slate-200 text-right">{formatAmount(l.pu)}</td>
      <td className="p-1 border-r border-slate-200 text-right">{l.tva}%</td>
      <td className="p-1 border-r border-slate-200 text-right font-bold text-slate-800">{formatAmount(l.ht)}</td>
      <td className="p-1 border-r border-slate-200 text-right font-bold text-sky-800">{formatAmount(l.total)}</td>
      <td className="p-1 border-r border-slate-200 font-sans text-slate-500">
        <input
          type="text"
          value={l.remarques}
          onChange={(e) => onUpdateRemarques(l.id, e.target.value)}
          className="w-full h-5 px-1 bg-transparent border-0 text-[10px]"
        />
      </td>
      <td className="p-1 border-r border-slate-200 text-right">{l.remisePercent}%</td>
      <td className={`p-1 text-center font-sans ${l.erreur ? 'text-red-600 font-bold bg-red-100/90 animate-pulse' : 'text-emerald-600'}`}>
        {l.erreur ? `⚠️ ${l.erreur}` : '✓'}
      </td>
    </tr>
  )
})

// ==========================================
// Saisie BL Table + Footer
// ==========================================

export const SalesTableSection = React.memo(function SalesTableSection({
  ctx,
  effectiveEntryMode,
}: {
  ctx: AdminSalesController
  effectiveEntryMode: string
}) {
  const router = useRouter()

  const handleUpdateRemarques = React.useCallback((id: string, val: string) => {
    ctx.setLines((prev) => prev.map((item) => (item.id === id ? { ...item, remarques: val } : item)))
  }, [ctx])

  return (
    <>
      <div className="flex-1 mx-3 flex gap-2 relative min-h-[220px] overflow-hidden bg-white border border-slate-300">
        <div className="flex-1 overflow-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 sticky top-0 font-semibold">
              <tr>
                <th className="p-1 border-r border-slate-200 text-center w-6">*</th>
                <th className="p-1 border-r border-slate-200 text-center w-12">Delete</th>
                {effectiveEntryMode === 'reference' && (
                  <>
                    <th className="p-1 border-r border-slate-200 min-w-[100px]">--Reference----</th>
                    <th className="p-1 border-r border-slate-200 min-w-[150px]">Nom</th>
                  </>
                )}
                {effectiveEntryMode === 'barcode' && (
                  <>
                    <th className="p-1 border-r border-slate-200 min-w-[120px]">CodeBarre</th>
                    <th className="p-1 border-r border-slate-200 min-w-[150px]">Nom</th>
                  </>
                )}
                {effectiveEntryMode === 'designation' && (
                  <th className="p-1 border-r border-slate-200 min-w-[220px]">------------------------ Article ------------------------</th>
                )}
                {effectiveEntryMode === 'mixte' && (
                  <>
                    <th className="p-1 border-r border-slate-200 min-w-[180px]">------------------------ Article ------------------------</th>
                    <th className="p-1 border-r border-slate-200">CodeBarre</th>
                    <th className="p-1 border-r border-slate-200">Ref</th>
                    <th className="p-1 border-r border-slate-200">Nom</th>
                  </>
                )}
                <th className="p-1 border-r border-slate-200 text-center bg-amber-400 text-white font-bold w-20">QT.Carton</th>
                <th className="p-1 border-r border-slate-200 text-right w-14">QT</th>
                <th className="p-1 border-r border-slate-200 text-right w-14">PU</th>
                <th className="p-1 border-r border-slate-200 text-right w-10">TVA</th>
                <th className="p-1 border-r border-slate-200 text-right w-16">HT</th>
                <th className="p-1 border-r border-slate-200 text-right w-16">TOTAL</th>
                <th className="p-1 border-r border-slate-200 min-w-[100px]">Remarques</th>
                <th className="p-1 border-r border-slate-200 text-right w-16">Remise %</th>
                <th className="p-1 text-center w-12">Erreur</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {ctx.lines.length === 0 ? (
                <tr>
                  <td colSpan={13} className="p-8 text-center text-slate-400 font-sans italic">
                    Aucun article dans cette vente. Utilisez le bouton &quot;Charger Liste Articles Avec Stock&quot; ou les boutons de recherche 🔍
                  </td>
                </tr>
              ) : (
                ctx.lines.map((l, index) => (
                  <SaleLineRow
                    key={l.id}
                    l={l}
                    index={index}
                    effectiveEntryMode={effectiveEntryMode}
                    onDelete={ctx.handleDeleteLine}
                    onUpdate={ctx.handleUpdateLine}
                    onUpdateRemarques={handleUpdateRemarques}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Floating Action Buttons on Right */}
        <div className="w-10 border-l border-slate-200 bg-[#f8fafc] flex flex-col items-center py-3 gap-3 shrink-0">
          <button
            onClick={() => {
              if (ctx.effectiveCatalog.length > 0) {
                ctx.handleAddProduct(ctx.effectiveCatalog[ctx.lines.length % ctx.effectiveCatalog.length])
              }
            }}
            className="w-8 h-8 rounded-full border-2 border-amber-600 bg-white hover:bg-amber-50 text-amber-700 flex items-center justify-center shadow-xs cursor-pointer"
            title="Ajouter article rapide"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              let addedCount = 0
              ctx.effectiveCatalog.forEach((p) => {
                if (!ctx.lines.some((l) => l.reference === p.ref)) {
                  ctx.handleAddProduct(p)
                  addedCount++
                }
              })
              if (addedCount > 0) toast.success(`${addedCount} article(s) du catalogue ajoutés aux lignes de modification !`)
              else toast.info('Tous les articles du catalogue sont déjà présents dans les lignes.')
            }}
            className="w-8 h-8 rounded-full border-2 border-emerald-500 bg-white hover:bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-xs cursor-pointer"
            title="Charger tous les articles du catalogue"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              const withQty = ctx.lines.filter((l) => l.qt > 0)
              if (withQty.length > 0 && withQty.length < ctx.lines.length) {
                ctx.setLines(withQty)
                toast.info(`Filtrage appliqué : ${withQty.length} ligne(s) avec quantité conservée(s)`)
              } else if (ctx.lines.length > 0) {
                ctx.setLines([])
                toast.info('Lignes de modification réinitialisées')
              }
            }}
            className="w-8 h-8 rounded-full border-2 border-red-500 bg-white hover:bg-red-50 text-red-600 flex items-center justify-center shadow-xs cursor-pointer"
            title="Filtrer lignes avec quantité ou réinitialiser"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Footer Area */}
      <div className="px-3 pt-2 pb-1">
        <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-[11px]">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 font-sans">
              <span className="text-[11px] text-slate-700">Remise Globale % :</span>
              <input type="text" value={ctx.remiseGlobalePercent} onChange={(e) => ctx.setRemiseGlobalePercent(e.target.value)} className="h-6 w-16 text-center border border-slate-400 rounded-xs bg-white text-xs font-mono" />
              <button type="button" onClick={ctx.handleApplyGlobalDiscountPercent} className="h-6 px-2.5 border border-slate-400 rounded-xs bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 shadow-2xs cursor-pointer active:scale-95">
                OK
              </button>
            </div>
            <div className="flex items-center gap-1.5 font-sans">
              <span className="text-[11px] text-slate-700">Remise :</span>
              <input type="text" value={ctx.remiseGlobaleVal} onChange={(e) => ctx.setRemiseGlobaleVal(e.target.value)} className="h-6 w-20 text-center border border-slate-400 rounded-xs bg-white text-xs font-mono" />
              <button type="button" onClick={ctx.handleApplyGlobalDiscountValue} className="h-6 px-2.5 border border-slate-400 rounded-xs bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 shadow-2xs cursor-pointer active:scale-95">
                OK
              </button>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2"><span className="font-sans text-xs text-slate-700">Total HT :</span><input readOnly value={ctx.totalHt > 0 ? formatAmount(ctx.totalHt) : ''} className="h-6 w-32 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-slate-800" /></div>
            <div className="flex items-center gap-2"><span className="font-sans text-xs text-slate-700">Total TTC :</span><input readOnly value={ctx.totalTtc > 0 ? formatAmount(ctx.totalTtc) : ''} className="h-6 w-32 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-sky-800" /></div>
            <div className="flex items-center gap-2"><span className="font-sans text-xs text-slate-700">Total QT :</span><input readOnly value={ctx.totalQt > 0 ? ctx.totalQt.toString() : ''} className="h-6 w-24 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-slate-800" /></div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <label className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer font-sans">
            <input type="checkbox" checked={ctx.enregistrerCommeModele} onChange={(e) => ctx.setEnregistrerCommeModele(e.target.checked)} className="rounded text-sky-600" />
            <span>Enregistrer comme modèle</span>
          </label>
          <div className="flex items-center gap-4 pr-32">
            <Button onClick={ctx.handleSaveSale} className="h-9 px-12 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-400 shadow-sm rounded-md">
              Enregistrer
            </Button>
            <Button onClick={() => router.push('/admin')} className="h-9 px-12 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-600 border border-slate-300 shadow-sm rounded-md">
              Annuler
            </Button>
          </div>
          <div></div>
        </div>
      </div>
    </>
  )
})
