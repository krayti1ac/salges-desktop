'use client'

import React from 'react'
import Link from 'next/link'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Boxes,
  Calculator,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Filter,
  Package,
  Plus,
  Trash2,
} from 'lucide-react'
import { formatAmount } from '@/lib/utils'
import { getEmballageAbbreviation, type EmballageRecord } from '@/lib/user-emballages'
import type { SharedArticleRecord } from '@/lib/actions/shared-articles'
import type { PurchaseLineRecord } from '@/app/api/achats/route'
import {
  calcLineMontant,
  calcLineQteTotal,
  resolveLineRef,
  type CatalogArticleOption,
} from '@/lib/achats/achats-page-utils'
import type { useAchatsController } from '@/hooks/useAchatsController'

interface AchatsLineRowProps {
  line: PurchaseLineRecord
  originalIndex: number
  isSelected: boolean
  isEditing: boolean
  sharedArticlesMap: Record<string, SharedArticleRecord>
  allAvailableCatalogItems: CatalogArticleOption[]
  allPackagingList: EmballageRecord[]
  resolveDisplayEmballage: (lineEmb: string | undefined) => string
  onSelectRow: (idx: number) => void
  onUpdateLine: (idx: number, field: keyof PurchaseLineRecord, value: string | number) => void
  onDeleteLine: (idx: number) => void
  onEnterKey: (idx: number) => void
}

const AchatsLineRow = React.memo(function AchatsLineRow({
  line,
  originalIndex,
  isSelected,
  isEditing,
  sharedArticlesMap,
  allAvailableCatalogItems,
  allPackagingList,
  resolveDisplayEmballage,
  onSelectRow,
  onUpdateLine,
  onDeleteLine,
  onEnterKey,
}: AchatsLineRowProps) {
  const qteTotal = calcLineQteTotal(line)
  const montant = calcLineMontant(line)

  return (
    <tr
      onClick={() => onSelectRow(originalIndex)}
      className={`transition-colors cursor-pointer border-b border-slate-100 dark:border-slate-800/80 ${
        isSelected
          ? 'bg-indigo-50/70 dark:bg-indigo-950/40 font-medium'
          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50'
      }`}
      style={{ height: '32px' }}
    >
      <td className="text-center py-0.5 px-1 font-mono text-[10px] text-slate-400">
        {isSelected ? (
          <span className="w-2 h-2 rounded-full bg-indigo-600 inline-block" />
        ) : (
          originalIndex + 1
        )}
      </td>

      {/* Réf */}
      <td className="py-0.5 px-1.5 font-mono text-xs font-bold text-indigo-700 dark:text-indigo-400">
        <input
          type="text"
          disabled={!isEditing}
          value={resolveLineRef(line, sharedArticlesMap)}
          onChange={(e) => onUpdateLine(originalIndex, 'ref', e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onEnterKey(originalIndex)
            }
          }}
          placeholder="C1003..."
          className="w-full bg-transparent border-0 font-mono font-bold outline-none focus:ring-1 focus:ring-indigo-500 rounded px-1 h-6 text-xs"
        />
      </td>

      {/* Désignation */}
      <td className="py-0.5 px-2">
        {!isEditing ? (
          <div
            className="font-semibold text-slate-900 dark:text-white truncate max-w-md text-xs leading-tight"
            title={line.articleName || ''}
          >
            {line.articleName || '-- Sélectionner Article --'}
          </div>
        ) : (
          <select
            value={line.articleName || ''}
            onChange={(e) => onUpdateLine(originalIndex, 'articleName', e.target.value)}
            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-1.5 h-6 text-xs font-medium text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="">-- Sélectionner Article --</option>
            {line.articleName &&
              !allAvailableCatalogItems.some((a) => a.designation === line.articleName) && (
                <option value={line.articleName}>{line.articleName}</option>
              )}
            {allAvailableCatalogItems.map((art) => (
              <option key={`${art.codeInterne}-${art.designation}`} value={art.designation}>
                {art.refUsine ? `[${art.refUsine}] ` : ''}
                {art.designation}
              </option>
            ))}
          </select>
        )}
      </td>

      {/* Prix Unitaire */}
      <td className="py-0.5 px-1.5 text-right">
        <input
          type="number"
          step="0.01"
          disabled={!isEditing}
          value={line.prixUnitaire}
          onChange={(e) =>
            onUpdateLine(originalIndex, 'prixUnitaire', parseFloat(e.target.value) || 0)
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onEnterKey(originalIndex)
            }
          }}
          className="w-full bg-transparent text-right font-mono font-semibold text-slate-800 dark:text-slate-200 outline-none focus:ring-1 focus:ring-indigo-500 rounded px-1 h-6 text-xs"
        />
      </td>

      {/* Emballage */}
      <td className="py-0.5 px-1.5 text-center">
        <select
          disabled={!isEditing}
          value={resolveDisplayEmballage(line.emballage)}
          onChange={(e) => onUpdateLine(originalIndex, 'emballage', e.target.value)}
          className="w-full bg-transparent text-center text-[11px] font-medium text-slate-700 dark:text-slate-300 outline-none focus:ring-1 focus:ring-indigo-500 rounded px-1 h-6 cursor-pointer"
        >
          {allPackagingList.map((pkg) => (
            <option key={pkg.id || pkg.code || pkg.nom} value={pkg.nom}>
              {getEmballageAbbreviation(pkg)} ({pkg.nom}){' '}
              {pkg.typeEmballage === 'PERDU' ? '• Non consigné' : ''}
            </option>
          ))}
        </select>
      </td>

      {/* Qté Emb */}
      <td className="py-0.5 px-1.5 text-right">
        <input
          type="number"
          disabled={!isEditing}
          value={line.qteEmb}
          onChange={(e) => onUpdateLine(originalIndex, 'qteEmb', parseInt(e.target.value) || 0)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onEnterKey(originalIndex)
            }
          }}
          className="w-full bg-transparent text-right font-mono font-bold text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-indigo-500 rounded px-1 h-6 text-xs"
        />
      </td>

      {/* Manque */}
      <td className="py-0.5 px-1.5 text-right">
        <input
          type="number"
          disabled={!isEditing}
          value={line.manque || ''}
          onChange={(e) => onUpdateLine(originalIndex, 'manque', parseInt(e.target.value) || 0)}
          className="w-full bg-transparent text-right font-mono text-rose-600 dark:text-rose-400 outline-none focus:ring-1 focus:ring-indigo-500 rounded px-1 h-6 text-xs"
        />
      </td>

      {/* Unité Emb */}
      <td className="py-0.5 px-1.5 text-right font-mono text-slate-500">
        <input
          type="number"
          disabled={!isEditing}
          value={line.uniteEmb}
          onChange={(e) => onUpdateLine(originalIndex, 'uniteEmb', parseInt(e.target.value) || 1)}
          className="w-full bg-transparent text-right font-mono text-slate-500 outline-none focus:ring-1 focus:ring-indigo-500 rounded px-1 h-6 text-xs"
        />
      </td>

      {/* Qté Totale */}
      <td className="py-0.5 px-1.5 text-right font-mono font-bold text-slate-900 dark:text-white text-xs">
        {qteTotal}
      </td>

      {/* Remise */}
      <td className="py-0.5 px-1.5 text-right">
        <input
          type="number"
          step="0.01"
          disabled={!isEditing}
          value={line.remise}
          onChange={(e) =>
            onUpdateLine(originalIndex, 'remise', parseFloat(e.target.value) || 0)
          }
          className="w-full bg-transparent text-right font-mono text-slate-600 dark:text-slate-400 outline-none focus:ring-1 focus:ring-indigo-500 rounded px-1 h-6 text-xs"
        />
      </td>

      {/* Montant Net */}
      <td className="py-0.5 px-2 text-right font-mono font-bold text-indigo-700 dark:text-indigo-400 text-xs">
        {formatAmount(montant)} DH
      </td>

      {/* Delete Button */}
      <td className="py-0.5 px-1 text-center">
        {isEditing && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onDeleteLine(originalIndex)
            }}
            title="Supprimer la ligne"
            className="p-1 text-slate-400 hover:text-rose-600 transition-colors rounded"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </td>
    </tr>
  )
})

export interface AchatsLinesTableSectionProps {
  controller: ReturnType<typeof useAchatsController>
}

export const AchatsLinesTableSection = React.memo(function AchatsLinesTableSection({
  controller,
}: AchatsLinesTableSectionProps) {
  const {
    lines,
    displayedLines,
    activeRowIndex,
    setActiveRowIndex,
    isEditing,
    setIsEditing,
    filterOnlyOrdered,
    setFilterOnlyOrdered,
    handleMoveLine,
    handleAddLine,
    handleUpdateLine,
    handleDeleteLine,
    handleRowEnterKey,
    sharedArticlesMap,
    allAvailableCatalogItems,
    allPackagingList,
    resolveDisplayEmballage,
    summaryTotals,
    circuitUsine,
    consignationTotal,
    showEmballageSection,
    setShowEmballageSection,
    activeEmballageColumns,
    embRecus,
    setEmbRecus,
    embManque,
    setEmbManque,
    handleCalculerEmballage,
  } = controller

  const activeLine = lines[activeRowIndex]

  return (
    <>
      {/* 3. Maximized Articles Table Card */}
      <div
        className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden flex flex-col flex-1"
        style={{ minHeight: '520px' }}
      >
        {/* Toolbar */}
        <div className="px-3 py-1.5 bg-slate-50/80 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-indigo-500" />
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              Articles Réceptionnés
            </span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70">
              {lines.length} lignes
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFilterOnlyOrdered(!filterOnlyOrdered)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-all ${
                filterOnlyOrdered
                  ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                  : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:bg-slate-50'
              }`}
              title={
                filterOnlyOrdered
                  ? 'Afficher tous les articles du catalogue (Cmd67)'
                  : 'Filtrer: afficher uniquement les articles saisis (Cmd17)'
              }
            >
              <Filter className="w-3 h-3" />
              <span>
                {filterOnlyOrdered ? 'Tout le catalogue (Cmd67)' : 'Saisis uniquement (Cmd17)'}
              </span>
            </button>

            <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 p-0.5">
              <button
                type="button"
                disabled={!isEditing || activeRowIndex <= 0}
                onClick={() => handleMoveLine('up')}
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-600 rounded text-slate-600 dark:text-slate-300 disabled:opacity-30"
                title="Monter la ligne"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!isEditing || activeRowIndex >= lines.length - 1}
                onClick={() => handleMoveLine('down')}
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-600 rounded text-slate-600 dark:text-slate-300 disabled:opacity-30"
                title="Descendre la ligne"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddLine}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ajouter Ligne</span>
            </button>
          </div>
        </div>

        {/* Table Scroll Area */}
        <div
          className="overflow-x-auto overflow-y-auto flex-1 border-b border-slate-200 dark:border-slate-700"
          style={{ minHeight: '450px', maxHeight: 'calc(100vh - 310px)' }}
        >
          <table className="w-full border-collapse text-xs text-left">
            <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 backdrop-blur text-slate-700 dark:text-slate-200 font-bold text-[11px] border-b border-slate-200 dark:border-slate-700 shadow-xs">
              <tr className="h-8">
                <th className="w-8 py-1 px-1 text-center">#</th>
                <th className="py-1 px-2 w-24">Réf Usine</th>
                <th className="py-1 px-2.5 min-w-[280px]">Désignation Article</th>
                <th className="py-1 px-2 text-right w-24">P.U Brut</th>
                <th className="py-1 px-2 text-center w-28">Emballage</th>
                <th className="py-1 px-2 text-right w-20">Qté Emb</th>
                <th className="py-1 px-2 text-right w-20">Manque</th>
                <th className="py-1 px-2 text-right w-16">Colisage</th>
                <th className="py-1 px-2 text-right w-24 font-bold text-slate-900 dark:text-white">
                  Qté Totale
                </th>
                <th className="py-1 px-2 text-right w-24">Remise (DH)</th>
                <th className="py-1 px-3 text-right w-32 font-bold text-slate-900 dark:text-white">
                  Montant Net
                </th>
                <th className="w-8 py-1 px-1 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {displayedLines.map(({ line, originalIndex }) => (
                <AchatsLineRow
                  key={line.id}
                  line={line}
                  originalIndex={originalIndex}
                  isSelected={originalIndex === activeRowIndex}
                  isEditing={isEditing}
                  sharedArticlesMap={sharedArticlesMap}
                  allAvailableCatalogItems={allAvailableCatalogItems}
                  allPackagingList={allPackagingList}
                  resolveDisplayEmballage={resolveDisplayEmballage}
                  onSelectRow={setActiveRowIndex}
                  onUpdateLine={handleUpdateLine}
                  onDeleteLine={handleDeleteLine}
                  onEnterKey={handleRowEnterKey}
                />
              ))}

              <tr
                onClick={handleAddLine}
                className="bg-slate-50/50 hover:bg-indigo-50/40 dark:hover:bg-slate-800 transition-colors cursor-pointer h-7"
              >
                <td
                  colSpan={12}
                  className="py-1 px-4 text-center text-xs font-semibold text-indigo-600 dark:text-indigo-400"
                >
                  + Cliquer ici pour ajouter une nouvelle ligne d&apos;article (*)
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Row Navigation & Summary Strip */}
        <div className="px-3 py-1 bg-slate-50/90 dark:bg-slate-800/90 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-1 font-medium text-slate-600 dark:text-slate-400">
            <span>Ligne :</span>
            <button
              type="button"
              onClick={() => setActiveRowIndex(0)}
              className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded disabled:opacity-40"
              title="Première"
              disabled={lines.length === 0}
            >
              <ChevronFirst className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveRowIndex((prev) => Math.max(0, prev - 1))}
              className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded disabled:opacity-40"
              title="Précédente"
              disabled={lines.length === 0}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono font-bold text-slate-900 dark:text-white px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
              {lines.length > 0 ? activeRowIndex + 1 : 0}
            </span>
            <span>sur {lines.length}</span>
            <button
              type="button"
              onClick={() =>
                setActiveRowIndex((prev) => Math.min(Math.max(0, lines.length - 1), prev + 1))
              }
              className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded disabled:opacity-40"
              title="Suivante"
              disabled={lines.length === 0}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveRowIndex(Math.max(0, lines.length - 1))}
              className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded disabled:opacity-40"
              title="Dernière"
              disabled={lines.length === 0}
            >
              <ChevronLast className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              ⌨️ Raccourcis :
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 font-mono text-[10px]">
                Enter
              </kbd>{' '}
              Suivant
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 font-mono text-[10px]">
                Ctrl+S
              </kbd>{' '}
              /{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 font-mono text-[10px]">
                F10
              </kbd>{' '}
              Enregistrer
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 font-mono text-[10px]">
                Esc
              </kbd>{' '}
              Annuler
            </span>
          </div>

          <div className="flex items-center gap-3 font-semibold text-xs">
            <span className="text-slate-600 dark:text-slate-400">
              Total Lignes :{' '}
              <strong className="text-slate-900 dark:text-white font-mono">
                {lines.length} articles
              </strong>
            </span>
            <span className="text-slate-600 dark:text-slate-400">
              Remise :{' '}
              <strong className="text-slate-900 dark:text-white font-mono">
                {formatAmount(summaryTotals.remise)} DH
              </strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-bold font-mono shadow-xs">
              Total Net : {formatAmount(summaryTotals.montant)} DH
            </span>
          </div>
        </div>
      </div>

      {/* 4. Collapsible Emballage & Logistics Drawer */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 shadow-xs shrink-0 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span className="text-slate-500">
              Circuit:{' '}
              <strong className="text-slate-900 dark:text-white font-mono">{circuitUsine}</strong>
            </span>
            <span className="text-slate-500">
              Brut HT:{' '}
              <strong className="text-slate-900 dark:text-white font-mono">
                {formatAmount(summaryTotals.montant + summaryTotals.remise)} DH
              </strong>
            </span>
            <span className="text-rose-600">
              Remise: <strong className="font-mono">-{formatAmount(summaryTotals.remise)} DH</strong>
            </span>
            {consignationTotal.details.length > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 font-mono font-bold">
                Consignation: {formatAmount(consignationTotal.total)} DH
              </span>
            )}
            <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 dark:bg-slate-700 text-white font-bold font-mono">
              Total TTC: {formatAmount(summaryTotals.montant + consignationTotal.total)} DH
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowEmballageSection(!showEmballageSection)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200/70 transition-colors cursor-pointer"
            title="Afficher ou masquer la matrice de suivi des الصناديق و التغليف"
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>{showEmballageSection ? 'Masquer Emballages ▲' : 'Suivi Emballages ▼'}</span>
          </button>
        </div>

        {showEmballageSection && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 overflow-x-auto pb-1">
              <div className="grid grid-cols-[60px_repeat(6,76px)] gap-2 items-center text-xs">
                <div></div>
                {activeEmballageColumns.map((col) => (
                  <div
                    key={`col-${col.key}`}
                    className="text-center font-bold text-[11px] text-slate-700 dark:text-slate-300 truncate"
                    title={`${col.fullName || col.label} — Abrév: ${col.label} (${col.prix} DH) - Code: ${col.code}`}
                  >
                    <span className="truncate block">{col.label}</span>
                  </div>
                ))}

                {/* Reçus */}
                <div className="font-semibold text-slate-600 dark:text-slate-400 text-right pr-1 text-[11px]">
                  Reçus:
                </div>
                {activeEmballageColumns.map((col) => (
                  <input
                    key={`recus-${col.key}`}
                    type="number"
                    disabled={!isEditing}
                    value={
                      embRecus[col.key] !== undefined && embRecus[col.key] !== 0
                        ? embRecus[col.key]
                        : col.key === 'paletteBois'
                        ? 22
                        : ''
                    }
                    onChange={(e) => {
                      if (!isEditing) setIsEditing(true)
                      setEmbRecus({
                        ...embRecus,
                        [col.key]: parseInt(e.target.value) || 0,
                      })
                    }}
                    className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md py-0.5 text-center font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all h-7"
                  />
                ))}

                {/* Manque */}
                <div className="font-semibold text-slate-600 dark:text-slate-400 text-right pr-1 text-[11px]">
                  Manque:
                </div>
                {activeEmballageColumns.map((col) => (
                  <input
                    key={`manque-${col.key}`}
                    type="number"
                    disabled={!isEditing}
                    value={embManque[col.key] ? embManque[col.key] : ''}
                    onChange={(e) => {
                      if (!isEditing) setIsEditing(true)
                      setEmbManque({
                        ...embManque,
                        [col.key]: parseInt(e.target.value) || 0,
                      })
                    }}
                    className="bg-slate-50 dark:bg-slate-900 border border-rose-300 dark:border-rose-900/60 rounded-md py-0.5 text-center font-mono font-bold text-xs text-rose-600 dark:text-rose-400 outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all h-7"
                  />
                ))}
              </div>

              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={handleCalculerEmballage}
                  className="inline-flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-colors shadow-xs h-[56px] cursor-pointer"
                  title="Calculer les الصناديق و التغليف تلقائياً"
                >
                  <Calculator className="w-4 h-4" />
                  <span className="text-[10px] font-bold">Calculer Emballage</span>
                </button>
                <Link
                  href="/admin/finance/emballages"
                  title="المرجع الخاص بالصناديق و التغليف"
                  className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 hover:underline"
                >
                  <span>Gérer Emballages</span>
                  <ArrowUpRight className="w-2.5 h-2.5" />
                </Link>
              </div>
            </div>

            {activeLine && (
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 border border-sky-200 text-sky-900 dark:text-sky-100">
                  <strong>🛒 Achat:</strong> {activeLine.prixUnitaire} DH/u
                </div>
                <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-900 dark:text-emerald-100">
                  <strong>🏷️ POS:</strong> {(activeLine.prixUnitaire * 1.15).toFixed(2)} DH
                </div>
                <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-amber-900 dark:text-amber-100">
                  <strong>📦 Stock:</strong> +{calcLineQteTotal(activeLine)} u
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  )
})
