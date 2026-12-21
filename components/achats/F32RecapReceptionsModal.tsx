'use client'
// components/achats/F32RecapReceptionsModal.tsx

import React from 'react'
import { Printer, FileSpreadsheet, ArrowLeft, PanelLeft, CheckCircle2 } from 'lucide-react'
import {
  useF32RecapController,
  type F32RecapReceptionsModalProps,
} from '@/hooks/useF32RecapController'
import type { RecapReportType } from '@/lib/achats/f32-recap-utils'
import {
  F32RecapAnomaliesBanner,
  F32RecapContextParameters,
  F32RecapExecutiveHeader,
  F32RecapKpiStrip,
  F32RecapPrintableFooter,
  F32RecapPrintableHeader,
  F32RecapQuickFilterToolbar,
  F32RecapReportSelector,
} from './f32-recap/F32RecapHeaderAndFilters'
import { F32RecapRendusSection } from './f32-recap/F32RecapRendusSection'
import { F32RecapJournalAndReceptionsSection } from './f32-recap/F32RecapJournalAndReceptionsSection'
import { F32RecapComparatifAndMoisSection } from './f32-recap/F32RecapComparatifAndMoisSection'
import { F32RecapEmballagesAndManquantsSection } from './f32-recap/F32RecapEmballagesAndManquantsSection'

export type { RecapReportType }

export default function F32RecapReceptionsModal(props: F32RecapReceptionsModalProps) {
  const c = useF32RecapController(props)

  if (!c.isOpen && !c.isEmbedded) return null

  const renderPrintableCanvas = () => (
    <div className="p-5 sm:p-8 bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-sm print:p-0 print:border-0 print:shadow-none print:rounded-none font-sans">
      <F32RecapPrintableHeader c={c} />
      <F32RecapKpiStrip c={c} />
      <F32RecapQuickFilterToolbar c={c} />
      <F32RecapAnomaliesBanner c={c} />

      <F32RecapRendusSection c={c} />
      <F32RecapJournalAndReceptionsSection c={c} />
      <F32RecapComparatifAndMoisSection c={c} />
      <F32RecapEmballagesAndManquantsSection c={c} />

      <F32RecapPrintableFooter c={c} />
    </div>
  )

  const containerSizeClass =
    c.viewState === 'form'
      ? c.isEmbedded
        ? 'w-full max-w-3xl mx-auto'
        : 'w-full max-w-2xl max-h-[94vh]'
      : c.isEmbedded
      ? 'w-full'
      : 'w-full max-w-[1440px] max-h-[95vh]'

  return (
    <div
      className={
        c.isEmbedded
          ? 'w-full space-y-4 print:space-y-0'
          : 'fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto print:static print:bg-white print:p-0'
      }
    >
      <div
        className={`${containerSizeClass} bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150 print:shadow-none print:border-0 print:rounded-none print:max-h-none print:overflow-visible`}
      >
        <F32RecapExecutiveHeader c={c} />

        {c.viewState === 'split' ? (
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row print:block">
            <aside className="w-full lg:w-[370px] xl:w-[400px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 overflow-y-auto p-4 space-y-4 print:hidden">
              <F32RecapContextParameters c={c} />
              <F32RecapReportSelector c={c} />
            </aside>

            <section className="flex-1 min-w-0 overflow-y-auto bg-slate-100/80 dark:bg-slate-950/80 p-3 sm:p-5 print:p-0 print:bg-white print:overflow-visible">
              {renderPrintableCanvas()}
            </section>
          </div>
        ) : c.viewState === 'preview' ? (
          <div className="flex-1 min-h-0 overflow-y-auto bg-slate-100/80 dark:bg-slate-950/80 p-3 sm:p-6 print:p-0 print:bg-white print:overflow-visible">
            <div className="max-w-6xl mx-auto space-y-3 print:max-w-none print:space-y-0">
              <div className="flex items-center justify-between bg-white dark:bg-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 print:hidden">
                <button
                  type="button"
                  onClick={() => c.setViewState('split')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Retour à la Vue Interactive</span>
                </button>
                <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Aperçu Plein Écran prêt pour impression A4
                </span>
              </div>
              {renderPrintableCanvas()}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto bg-slate-50/70 dark:bg-slate-950/60 p-4 sm:p-6 space-y-4 print:hidden">
            <F32RecapContextParameters c={c} />
            <F32RecapReportSelector c={c} />

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={c.onClose}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Fermer
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={c.exportToExcel}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => c.setViewState('split')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-slate-800 hover:bg-slate-700 text-white transition-colors cursor-pointer"
                >
                  <PanelLeft className="w-4 h-4" />
                  <span>Vue Interactive</span>
                </button>
                <button
                  type="button"
                  onClick={() => c.setViewState('preview')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-blue-700 hover:bg-blue-800 text-white shadow-sm transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Aperçu Plein Écran A4</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
