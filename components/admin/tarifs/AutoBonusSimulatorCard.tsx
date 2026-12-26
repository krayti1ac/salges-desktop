'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Gift, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import {
  applyAutoBonusRules,
  type AutoBonusRule,
} from '@/lib/tarifs/bonus-and-ristournes-engine'

const STORAGE_KEY = 'salges_auto_bonus_rules_v1'

const DEFAULT_BONUS_RULES: AutoBonusRule[] = [
  {
    id: 'RULE-24-1-LP',
    label: 'LP Salim 24+1 (Cumulable)',
    productCode: 'C1035',
    buyQty: 24,
    freeQty: 1,
    stackable: true,
    validFrom: '2026-01-01',
    validTo: '2026-12-31',
    active: true,
  },
  {
    id: 'RULE-12-1-UHT',
    label: 'Salim 1L UHT 12+1 (Non cumulable)',
    productCode: 'C1187',
    buyQty: 12,
    freeQty: 1,
    stackable: false,
    validFrom: '2026-01-01',
    validTo: '2026-12-31',
    active: true,
  },
]

export interface AutoBonusSimulatorCardProps {
  defaultProductCode?: string
  defaultProductName?: string
  defaultUnitPrice?: number
  defaultUnitCost?: number
}

const AutoBonusSimulatorCard = React.memo(function AutoBonusSimulatorCard({
  defaultProductCode = 'C1035',
  defaultProductName = '1010 LP SALIM ELO 47CL',
  defaultUnitPrice = 3.7,
  defaultUnitCost = 3.15,
}: AutoBonusSimulatorCardProps) {
  const [expanded, setExpanded] = useState<boolean>(false)
  const [rules, setRules] = useState<AutoBonusRule[]>(DEFAULT_BONUS_RULES)

  // Quick simulation inputs
  const [simCode, setSimCode] = useState<string>(defaultProductCode)
  const [simName, setSimName] = useState<string>(defaultProductName)
  const [simQty, setSimQty] = useState<string>('48')
  const [simPrice, setSimPrice] = useState<string>(String(defaultUnitPrice))
  const [simCost, setSimCost] = useState<string>(String(defaultUnitCost))

  // Quick add rule inputs
  const [newCode, setNewCode] = useState<string>('C1180')
  const [newBuyQty, setNewBuyQty] = useState<string>('24')
  const [newFreeQty, setNewFreeQty] = useState<string>('1')
  const [newStackable, setNewStackable] = useState<boolean>(true)
  const [newValidTo, setNewValidTo] = useState<string>('2026-12-31')

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        setRules(parsed)
      }
    } catch {
      // ignore storage errors
    }
  }, [])

  const persistRules = (next: AutoBonusRule[]) => {
    setRules(next)
    safeLocalStorageSetItem(STORAGE_KEY, JSON.stringify(next))
  }

  const handleAddRule = () => {
    const code = newCode.trim().toUpperCase()
    const buyQty = Math.max(1, parseInt(newBuyQty, 10) || 0)
    const freeQty = Math.max(1, parseInt(newFreeQty, 10) || 0)
    if (!code) {
      toast.error('Veuillez saisir un code article')
      return
    }
    const created: AutoBonusRule = {
      id: `RULE-${Date.now()}`,
      label: `${code} (${buyQty}+${freeQty}${newStackable ? ' cumulable' : ' unique'})`,
      productCode: code,
      buyQty,
      freeQty,
      stackable: newStackable,
      validFrom: new Date().toISOString().slice(0, 10),
      validTo: newValidTo || undefined,
      active: true,
    }
    persistRules([created, ...rules])
    setSimCode(code)
    toast.success(`Règle Auto-Gratuité ${buyQty}+${freeQty} ajoutée pour ${code} !`)
  }

  const simulation = useMemo(() => {
    return applyAutoBonusRules(
      [
        {
          id: 'sim-1',
          productCode: simCode,
          productName: simName || simCode,
          quantity: Math.max(0, parseInt(simQty, 10) || 0),
          unitPrice: Math.max(0, Number(String(simPrice).replace(',', '.')) || 0),
          unitCost: Math.max(0, Number(String(simCost).replace(',', '.')) || 0),
        },
      ],
      rules
    )
  }, [simCode, simName, simQty, simPrice, simCost, rules])

  const primaryImpact = simulation.lineImpacts[0]

  return (
    <div className="bg-white border border-indigo-300 rounded-xs shadow-2xs mb-1 overflow-hidden text-xs font-sans">
      {/* Compact Collapsible Header */}
      <div
        onClick={() => setExpanded((v) => !v)}
        className="bg-gradient-to-r from-indigo-50 via-white to-emerald-50 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:bg-indigo-50/70 transition"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded bg-indigo-600 text-white px-2 py-0.5 text-[10px] font-extrabold">
            <Gift className="h-3 w-3" />
            Auto-Gratuité (X+Y مجاناً)
          </span>
          <span className="font-bold text-slate-800">
            Simulateur de Bonus Automatique (ex: 24+1) &amp; Impact Marge
          </span>
          <span className="rounded bg-emerald-100 border border-emerald-300 text-emerald-900 px-2 py-0.2 font-mono text-[10px] font-bold">
            {rules.filter((r) => r.active !== false).length} règle(s) active(s)
          </span>
          {simulation.totalBonusQty > 0 && (
            <span className="rounded bg-amber-100 border border-amber-300 text-amber-950 px-2 py-0.2 font-mono text-[10px] font-bold">
              Aperçu ({simCode}): {simulation.totalPaidQty} payées + {simulation.totalBonusQty}{' '}
              gratuite(s) = {simulation.totalStockOutQty} u. sorties
            </span>
          )}
        </div>

        <button
          type="button"
          className="inline-flex items-center gap-1 rounded border border-indigo-300 bg-white px-2 py-0.5 text-[11px] font-bold text-indigo-800 hover:bg-indigo-50 cursor-pointer"
        >
          <span>{expanded ? 'Réduire' : 'Simuler / Configurer'}</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="border-t border-indigo-200 p-3 grid gap-3 lg:grid-cols-12 bg-slate-50/50">
          {/* Left 5 cols: Rules Manager */}
          <div className="lg:col-span-5 space-y-2">
            <div className="font-extrabold text-slate-800 text-[11px] uppercase tracking-wide">
              1. Règles X + Y Gratuites
            </div>

            <div className="flex flex-wrap items-center gap-1.5 bg-white p-2 rounded border border-slate-200">
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="Réf (C1035)"
                className="h-6 w-20 px-1.5 border border-slate-300 rounded font-mono text-[11px] uppercase"
              />
              <span className="text-[11px] text-slate-500">Achète</span>
              <input
                type="number"
                min={1}
                value={newBuyQty}
                onChange={(e) => setNewBuyQty(e.target.value)}
                className="h-6 w-14 px-1.5 border border-slate-300 rounded font-mono text-[11px] text-center font-bold"
              />
              <span className="text-[11px] font-bold text-emerald-700">+ Gratuit</span>
              <input
                type="number"
                min={1}
                value={newFreeQty}
                onChange={(e) => setNewFreeQty(e.target.value)}
                className="h-6 w-12 px-1.5 border border-slate-300 rounded font-mono text-[11px] text-center font-bold text-emerald-700"
              />
              <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newStackable}
                  onChange={(e) => setNewStackable(e.target.checked)}
                  className="accent-indigo-600"
                />
                <span>Cumul</span>
              </label>
              <input
                type="date"
                value={newValidTo}
                onChange={(e) => setNewValidTo(e.target.value)}
                className="h-6 px-1 border border-slate-300 rounded text-[10px] font-mono"
                title="Date d'expiration"
              />
              <button
                type="button"
                onClick={handleAddRule}
                className="h-6 px-2 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>Ajouter</span>
              </button>
            </div>

            <div className="space-y-1 max-h-36 overflow-y-auto">
              {rules.map((r) => (
                <div
                  key={r.id}
                  onClick={() => setSimCode(r.productCode)}
                  className="bg-white border border-slate-200 hover:border-indigo-300 rounded px-2 py-1 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-indigo-800 mr-1.5">
                      {r.productCode}
                    </span>
                    <span className="font-bold text-emerald-700">
                      {r.buyQty}+{r.freeQty}
                    </span>
                    <span className="ml-1.5 text-[10px] text-slate-500">
                      {r.stackable !== false ? 'Cumulable' : 'Non cumulable'}
                      {r.validTo ? ` · jusqu'au ${String(r.validTo).slice(0, 10)}` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      persistRules(rules.filter((x) => x.id !== r.id))
                    }}
                    className="text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer"
                    title="Supprimer cette règle"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Right 7 cols: Instant Invoice & Margin Simulator */}
          <div className="lg:col-span-7 space-y-2">
            <div className="font-extrabold text-slate-800 text-[11px] uppercase tracking-wide">
              2. Simulation Facture &amp; Ligne Gratuite (0.00 DH)
            </div>

            <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded border border-slate-200">
              <label className="flex items-center gap-1 text-[11px]">
                <span className="text-slate-600">Réf:</span>
                <input
                  type="text"
                  value={simCode}
                  onChange={(e) => setSimCode(e.target.value)}
                  className="h-6 w-20 px-1.5 border border-slate-300 rounded font-mono font-bold uppercase"
                />
              </label>
              <label className="flex items-center gap-1 text-[11px]">
                <span className="text-slate-600">Qté achetée:</span>
                <input
                  type="number"
                  min={0}
                  value={simQty}
                  onChange={(e) => setSimQty(e.target.value)}
                  className="h-6 w-16 px-1.5 border border-slate-300 rounded font-mono font-bold text-center"
                />
              </label>
              <label className="flex items-center gap-1 text-[11px]">
                <span className="text-slate-600">PU Vente:</span>
                <input
                  type="number"
                  step="0.01"
                  value={simPrice}
                  onChange={(e) => setSimPrice(e.target.value)}
                  className="h-6 w-16 px-1.5 border border-slate-300 rounded font-mono text-right"
                />
              </label>
              <label className="flex items-center gap-1 text-[11px]">
                <span className="text-slate-600">PA:</span>
                <input
                  type="number"
                  step="0.01"
                  value={simCost}
                  onChange={(e) => setSimCost(e.target.value)}
                  className="h-6 w-16 px-1.5 border border-slate-300 rounded font-mono text-right"
                />
              </label>
              <input
                type="text"
                value={simName}
                onChange={(e) => setSimName(e.target.value)}
                placeholder="Désignation..."
                className="h-6 flex-1 min-w-[120px] px-1.5 border border-slate-300 rounded text-[11px]"
              />
            </div>

            <div className="bg-white border border-slate-200 rounded overflow-hidden">
              <table className="w-full text-[11px] border-collapse">
                <thead className="bg-slate-100 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-2 py-1 text-left">Ligne Facture</th>
                    <th className="px-2 py-1 text-center">Qté Sortie</th>
                    <th className="px-2 py-1 text-right">PU Facturé</th>
                    <th className="px-2 py-1 text-right">Total Ligne</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {simulation.lines.map((ln) => (
                    <tr
                      key={ln.id}
                      className={ln.isBonusLine ? 'bg-emerald-50/80 text-emerald-900 font-bold' : ''}
                    >
                      <td className="px-2 py-1 font-sans">
                        {ln.isBonusLine && (
                          <span className="mr-1.5 rounded bg-emerald-600 text-white px-1.5 py-0.2 text-[9px] font-extrabold">
                            BONUS GRATUIT
                          </span>
                        )}
                        <span className="font-mono font-bold mr-1">{ln.productCode}</span>
                        <span>{ln.productName}</span>
                      </td>
                      <td className="px-2 py-1 text-center font-bold">
                        {ln.isBonusLine ? `+${ln.bonusQty} u.` : `${ln.paidQty} u.`}
                      </td>
                      <td className="px-2 py-1 text-right">{ln.unitPrice.toFixed(2)} DH</td>
                      <td className="px-2 py-1 text-right font-bold">{ln.lineTotal.toFixed(2)} DH</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {primaryImpact && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div className="bg-white border border-slate-200 rounded px-2 py-1">
                  <div className="text-[10px] text-slate-500">Stock Sortant Total</div>
                  <div className="font-mono font-extrabold text-slate-900">
                    {primaryImpact.totalOutQty} u. ({primaryImpact.paidQty}+{primaryImpact.bonusQty})
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded px-2 py-1">
                  <div className="text-[10px] text-slate-500">PU Net Effectif</div>
                  <div className="font-mono font-extrabold text-indigo-800">
                    {primaryImpact.effectiveUnitPrice.toFixed(3)} DH
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded px-2 py-1">
                  <div className="text-[10px] text-slate-500">Remise Équivalente</div>
                  <div className="font-mono font-extrabold text-amber-700">
                    -{primaryImpact.effectiveDiscountPct.toFixed(2)}%
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded px-2 py-1">
                  <div className="text-[10px] text-slate-500">Marge Nette après Bonus</div>
                  <div
                    className={`font-mono font-extrabold ${
                      (primaryImpact.netMarginAfterBonusPct ?? 0) < 5
                        ? 'text-rose-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {primaryImpact.netMarginAfterBonusPct !== null
                      ? `${primaryImpact.netMarginAfterBonusPct.toFixed(2)}%`
                      : '—'}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
})

AutoBonusSimulatorCard.displayName = 'AutoBonusSimulatorCard'

export default AutoBonusSimulatorCard
