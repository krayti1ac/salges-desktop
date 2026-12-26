'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertOctagon,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MessageCircle,
  Phone,
  Radar,
} from 'lucide-react'
import type { ClientRow, ClientVisitStats } from '@/lib/clients/admin-clients-utils'
import {
  detectClientChurnByHabit,
  type ChurnClientInput,
  type ChurnSaleRecordInput,
  type ClientChurnItem,
} from '@/lib/clients/smart-churn-and-rounding-engine'

export interface SmartChurnRadarCardProps {
  clients: ClientRow[]
  getVisitStats: (c: ClientRow) => ClientVisitStats
  onSelectClient: (client: ClientRow) => void
  isAr?: boolean
}

function formatDh(val: number): string {
  const safe = Number.isFinite(val) ? val : 0
  return `${safe.toLocaleString('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} DH`
}

function normalizeWhatsAppPhone(phone: string): string {
  const digits = String(phone || '').replace(/[^\d+]/g, '')
  if (!digits) return ''
  if (digits.startsWith('+')) return digits.slice(1)
  if (digits.startsWith('00')) return digits.slice(2)
  if (digits.startsWith('0') && digits.length === 10) return `212${digits.slice(1)}`
  return digits
}

const SmartChurnRadarCard = React.memo(function SmartChurnRadarCard({
  clients,
  getVisitStats,
  onSelectClient,
  isAr = false,
}: SmartChurnRadarCardProps) {
  const [expanded, setExpanded] = useState<boolean>(false)
  const [salesHistory, setSalesHistory] = useState<ChurnSaleRecordInput[]>([])
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'CRITICAL_CHURN' | 'AT_RISK'>('ALL')

  useEffect(() => {
    let active = true
    const loadSales = () => {
      fetch('/api/sync-pos-sales', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (!active || !json) return
          const list = Array.isArray(json?.tickets)
            ? json.tickets
            : Array.isArray(json)
              ? json
              : []
          setSalesHistory(list as ChurnSaleRecordInput[])
        })
        .catch(() => {})
    }
    loadSales()
    window.addEventListener('salges_pos_sales_updated', loadSales)
    return () => {
      active = false
      window.removeEventListener('salges_pos_sales_updated', loadSales)
    }
  }, [])

  const clientByCode = useMemo(() => {
    const map = new Map<string, ClientRow>()
    for (const cl of clients) {
      if (cl.code) map.set(String(cl.code).trim().toUpperCase(), cl)
    }
    return map
  }, [clients])

  const churnReport = useMemo(() => {
    const inputs: ChurnClientInput[] = clients.map((cl) => {
      const stats = getVisitStats(cl)
      return {
        id: cl.id,
        code: cl.code,
        nom: cl.nom,
        tel: cl.tel,
        vendeur: cl.vendeur || cl.commerciale || cl.agence,
        commerciale: cl.commerciale,
        agence: cl.agence,
        secteur: cl.secteur,
        frequance: stats.frequence || cl.frequance || cl.frequenceVisite || 0,
        tourneeJours: cl.tourneeJours,
        dernierVisite:
          stats.dernierVisite && stats.dernierVisite !== '-'
            ? stats.dernierVisite
            : cl.dernierVisite,
        soldeActuel: cl.soldeActuel,
        statutMagasin: cl.statutMagasin,
        active: cl.active,
      }
    })
    return detectClientChurnByHabit(inputs, salesHistory, { includeHealthy: false })
  }, [clients, getVisitStats, salesHistory])

  const displayedItems = useMemo<ClientChurnItem[]>(() => {
    if (filterStatus === 'CRITICAL_CHURN') return churnReport.criticalChurn
    if (filterStatus === 'AT_RISK') return churnReport.atRisk
    return churnReport.items
  }, [churnReport, filterStatus])

  const totalAlerts = churnReport.criticalChurn.length + churnReport.atRisk.length

  return (
    <div className="border border-[#8faec7] bg-white rounded-xs shadow-2xs overflow-hidden text-xs font-sans">
      {/* Collapsible Summary Bar */}
      <div
        onClick={() => setExpanded((v) => !v)}
        className="bg-gradient-to-r from-rose-50/80 via-white to-amber-50/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:bg-rose-50/60 transition"
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="h-7 w-7 rounded-md bg-rose-600 text-white flex items-center justify-center shrink-0">
            <Radar className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-extrabold text-slate-900">
                {isAr
                  ? 'رادار تغيّر عادة الزبون — Smart Churn Radar'
                  : 'Radar Changement d’Habitude Client — Smart Churn'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 text-white px-2 py-0.5 text-[10px] font-bold">
                <AlertOctagon className="h-2.5 w-2.5" />
                {churnReport.criticalChurn.length} CRITICAL
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 px-2 py-0.5 text-[10px] font-bold">
                <AlertTriangle className="h-2.5 w-2.5" />
                {churnReport.atRisk.length} AT RISK
              </span>
              {churnReport.totalRevenueAtRiskDh > 0 && (
                <span className="rounded bg-slate-900 text-amber-300 px-2 py-0.5 text-[10px] font-mono font-bold">
                  {isAr ? 'إيراد معرّض للخسارة:' : 'CA à risque :'}{' '}
                  {formatDh(churnReport.totalRevenueAtRiskDh)}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              {isAr
                ? 'مقارنة وتيرة الشراء المعتادة لكل زبون مع أيام الانقطاع الفعلية لترتيب الأولوية التجارية'
                : 'Détection par habitude individuelle (Fréquence & factures 60j) classée par impact financier'}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <span>
            {expanded
              ? isAr
                ? 'طيّ القائمة'
                : 'Réduire'
              : isAr
                ? `عرض (${totalAlerts})`
                : `Afficher (${totalAlerts})`}
          </span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Expanded Priority Table */}
      {expanded && (
        <div className="border-t border-slate-200 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: `Tous (${totalAlerts})` },
                  { id: 'CRITICAL_CHURN', label: `🚨 Critique (${churnReport.criticalChurn.length})` },
                  { id: 'AT_RISK', label: `⚠️ À risque (${churnReport.atRisk.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterStatus(tab.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold border cursor-pointer ${
                    filterStatus === tab.id
                      ? 'bg-sky-700 text-white border-sky-800'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-500 font-mono">
              Sains : {churnReport.healthyCount} client(s)
            </span>
          </div>

          <div className="border border-slate-200 rounded overflow-x-auto max-h-64">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 sticky top-0">
                <tr>
                  <th className="px-2.5 py-1.5 text-left">Client</th>
                  <th className="px-2 py-1.5 text-left">Vendeur</th>
                  <th className="px-2 py-1.5 text-center">Rythme Habituel</th>
                  <th className="px-2 py-1.5 text-center">Inactivité</th>
                  <th className="px-2 py-1.5 text-right">CA à Risque</th>
                  <th className="px-2.5 py-1.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-5 text-center text-emerald-700 font-bold">
                      {isAr
                        ? 'لا توجد حالات انقطاع غير معتاد حالياً ✓'
                        : 'Aucune rupture d’habitude client détectée ✓'}
                    </td>
                  </tr>
                ) : (
                  displayedItems.slice(0, 40).map((item) => {
                    const waPhone = normalizeWhatsAppPhone(item.phone)
                    const waMsg = encodeURIComponent(
                      `Bonjour ${item.name}, nous prenons de vos nouvelles chez SALGES. Souhaitez-vous programmer une livraison ?`
                    )
                    const rawRow = clientByCode.get(item.code.toUpperCase())
                    return (
                      <tr
                        key={item.id}
                        className={
                          item.status === 'CRITICAL_CHURN'
                            ? 'bg-rose-50/75 hover:bg-rose-50'
                            : 'bg-amber-50/40 hover:bg-amber-50/70'
                        }
                      >
                        <td className="px-2.5 py-1.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold ${
                                item.status === 'CRITICAL_CHURN'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-amber-400 text-slate-950'
                              }`}
                            >
                              {item.status === 'CRITICAL_CHURN' ? 'CHURN' : 'RISK'}
                            </span>
                            <span className="font-mono font-bold text-sky-900">{item.code}</span>
                            <span className="font-bold text-slate-900 truncate max-w-[180px]">
                              {item.name}
                            </span>
                          </div>
                          {item.lastPurchaseDateISO && (
                            <div className="text-[10px] text-slate-500">
                              Dernier achat : {item.lastPurchaseDateISO}
                              {item.lastInvoiceRef ? ` (${item.lastInvoiceRef})` : ''}
                            </div>
                          )}
                        </td>
                        <td className="px-2 py-1.5 text-slate-700 truncate max-w-[140px]">
                          {item.seller}
                        </td>
                        <td className="px-2 py-1.5 text-center font-mono">
                          tous les <strong>{item.expectedIntervalDays.toFixed(1)}j</strong>
                        </td>
                        <td className="px-2 py-1.5 text-center font-mono">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              item.status === 'CRITICAL_CHURN'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {item.daysSinceLastPurchase}j ({item.delayRatio.toFixed(1)}×)
                          </span>
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono font-bold text-slate-900">
                          {item.revenueAtRiskDh > 0 ? formatDh(item.revenueAtRiskDh) : '—'}
                        </td>
                        <td className="px-2.5 py-1.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {item.phone && (
                              <a
                                href={`tel:${item.phone}`}
                                onClick={(e) => e.stopPropagation()}
                                className="p-1 rounded border border-slate-300 bg-white hover:bg-sky-50 text-sky-700"
                                title={`Appeler ${item.phone}`}
                              >
                                <Phone className="h-3 w-3" />
                              </a>
                            )}
                            {waPhone && (
                              <a
                                href={`https://wa.me/${waPhone}?text=${waMsg}`}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="p-1 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                                title="Relancer via WhatsApp"
                              >
                                <MessageCircle className="h-3 w-3" />
                              </a>
                            )}
                            {rawRow && (
                              <button
                                type="button"
                                onClick={() => onSelectClient(rawRow)}
                                className="inline-flex items-center gap-1 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-900 cursor-pointer"
                              >
                                <span>Fiche</span>
                                <ExternalLink className="h-2.5 w-2.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
})

SmartChurnRadarCard.displayName = 'SmartChurnRadarCard'

export default SmartChurnRadarCard
