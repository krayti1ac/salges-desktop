'use client'

import React from 'react'
import {
  auditDanoneDiscrepancies,
  buildDanoneDiscrepancyTelegramPayload,
} from '@/lib/danoneDiscrepancyEngine'
import { triggerTelegramSmartAlert } from '@/lib/smart-alerts'
import DanoneSuiviRapprochementView from '@/components/achats/DanoneSuiviRapprochementView'
import F32RendusAgenceView from '@/components/achats/F32RendusAgenceView'
import type { useAchatsController } from '@/hooks/useAchatsController'

export interface AchatsSecondaryModesProps {
  controller: ReturnType<typeof useAchatsController>
}

export const AchatsSecondaryModes = React.memo(function AchatsSecondaryModes({
  controller,
}: AchatsSecondaryModesProps) {
  const {
    viewMode,
    setViewMode,
    records,
    agency,
    currentT32Entete,
    currentT32Details,
    allT32Receptions,
    handleOpenInvoiceInF32,
    handleChangeRendusEntete,
    handleChangeRendusDetails,
  } = controller

  if (viewMode === 'rapprochement') {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-3 shadow-xs">
        <DanoneSuiviRapprochementView
          purchaseDocs={records}
          onOpenInvoiceInF32={handleOpenInvoiceInF32}
        />
      </div>
    )
  }

  if (viewMode === 'rendus') {
    const blAudit = auditDanoneDiscrepancies({
      receptions: [{ entete: currentT32Entete, details: currentT32Details }],
    })
    const s = blAudit.summary

    return (
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs space-y-3">
        <div
          className={`rounded-lg border px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
            s.overallStatus === 'CRITICAL'
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : s.overallStatus === 'WARNING'
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-emerald-50 border-emerald-300 text-emerald-900'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-extrabold">
              {s.overallStatus === 'CRITICAL'
                ? `🚨 Audit Écarts Danone (BL ${currentT32Entete.NCommande || '—'}) : ${s.criticalCount} écart(s) critique(s)`
                : s.overallStatus === 'WARNING'
                  ? `⚠️ Audit Écarts Danone (BL ${currentT32Entete.NCommande || '—'}) : ${s.warningCount} alerte(s)`
                  : `✅ Audit Écarts Danone (BL ${currentT32Entete.NCommande || '—'}) : conforme (≤ 0,05 DH)`}
            </span>
            {s.totalDiscrepanciesCount > 0 && (
              <span className="font-mono text-[11px] bg-white/80 border border-current/25 rounded px-2 py-0.5">
                Impact net: {s.netImpactDH > 0 ? '+' : ''}
                {s.netImpactDH.toFixed(2)} DH · Prix:{s.byCategory.UNIT_PRICE} · TVA:
                {s.byCategory.TVA} · Emb:{s.byCategory.EMBALLAGE}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode('rapprochement')}
              className="px-2.5 py-1 rounded bg-white border border-slate-300 text-slate-800 font-bold text-[11px] hover:bg-slate-100 cursor-pointer"
            >
              🛡️ Audit Global Danone
            </button>
            {s.totalDiscrepanciesCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  const payload = buildDanoneDiscrepancyTelegramPayload(blAudit)
                  triggerTelegramSmartAlert({
                    type: 'ECART_STOCK',
                    severity: payload.severity,
                    title: payload.title,
                    message: payload.message,
                    agency: agency || 'NADOR',
                    user: 'F32 Facturation Danone',
                  })
                }}
                className="px-2.5 py-1 rounded bg-amber-400 text-slate-950 font-bold text-[11px] hover:bg-amber-300 cursor-pointer"
              >
                ✈️ Alerte Telegram
              </button>
            )}
          </div>
        </div>

        <F32RendusAgenceView
          entete={currentT32Entete}
          details={currentT32Details}
          allReceptions={allT32Receptions}
          onChangeEntete={handleChangeRendusEntete}
          onChangeDetails={handleChangeRendusDetails}
        />
      </div>
    )
  }

  return null
})
