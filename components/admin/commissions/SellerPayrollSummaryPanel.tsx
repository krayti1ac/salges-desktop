'use client'

import React, { useMemo, useState } from 'react'
import {
  Table,
  TableHeader,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@/components/ui/table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Download, FileText } from 'lucide-react'
import {
  computeSellerNetPayroll,
  exportPayrollToCsv,
  type SellerPayrollInput,
  type SellerPayrollResult,
} from '@/lib/comptabilite/balance-and-payroll-engine'

const DEFAULT_SELLERS: SellerPayrollInput[] = [
  {
    sellerCode: '105',
    sellerName: 'SAID KENCHOUR',
    salaireBase: 4500,
    commissionsVentes: 1250,
    primeObjectif: 800,
    retenueEcartsCloture: 300,
    avancesSalaire: 500,
    retenueAbsences: 200,
    joursTravailles: 22,
    joursRepos: 6,
    joursAbsence: 2,
  },
  {
    sellerCode: '235',
    sellerName: 'BACHAOU MOHAMED',
    salaireBase: 4200,
    commissionsVentes: 980,
    primeObjectif: 600,
    retenueEcartsCloture: 1200,
    avancesSalaire: 300,
    retenueAbsences: 100,
    joursTravailles: 20,
    joursRepos: 8,
    joursAbsence: 2,
  },
  {
    sellerCode: '027',
    sellerName: 'ABDELAILAH BOUKATCHA',
    salaireBase: 4800,
    commissionsVentes: 1520,
    primeObjectif: 1000,
    retenueEcartsCloture: 100,
    avancesSalaire: 0,
    retenueAbsences: 50,
    joursTravailles: 24,
    joursRepos: 4,
    joursAbsence: 2,
  },
]

interface SellerPayrollSummaryPanelProps {
  initialSellers?: SellerPayrollInput[]
  mois?: number
  annee?: number
}

export const SellerPayrollSummaryPanel = React.memo(function SellerPayrollSummaryPanel(
  props: SellerPayrollSummaryPanelProps
) {
  const { initialSellers = DEFAULT_SELLERS, mois = new Date().getMonth() + 1, annee = new Date().getFullYear() } = props

  // Local editable overrides persisted in localStorage
  const STORAGE_KEY = 'salges_payroll_overrides_v1'
  const [overrides, setOverrides] = useState<Map<string, { salaireBase: number; avancesSalaire: number }>>(
    new Map()
  )

  React.useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        const map = new Map<string, { salaireBase: number; avancesSalaire: number }>()
        for (const [code, val] of Object.entries(parsed as Record<string, { salaireBase: number; avancesSalaire: number }>)) {
          map.set(code, val)
        }
        setOverrides(map)
      }
    } catch {}
  }, [])

  const persistOverrides = (map: Map<string, { salaireBase: number; avancesSalaire: number }>) => {
    setOverrides(map)
    if (typeof window === 'undefined') return
    try {
      const obj: Record<string, { salaireBase: number; avancesSalaire: number }> = {}
      for (const [code, val] of map) obj[code] = val
      localStorage.setItem(STORAGE_KEY, JSON.stringify(obj))
    } catch {}
  }

  const sellersWithOverrides: SellerPayrollInput[] = initialSellers.map((s) => {
    const ov = overrides.get(s.sellerCode)
    return {
      ...s,
      salaireBase: ov?.salaireBase ?? s.salaireBase,
      avancesSalaire: ov?.avancesSalaire ?? s.avancesSalaire,
    }
  })

  const results = useMemo(
    () => computeSellerNetPayroll(sellersWithOverrides, { mois, annee }),
    [sellersWithOverrides, mois, annee]
  )

  const handleEdit = (sellerCode: string, field: 'salaireBase' | 'avancesSalaire', value: string) => {
    const num = parseFloat(value) || 0
    const seller = initialSellers.find((s) => s.sellerCode === sellerCode)
    if (!seller) return
    const ov = overrides.get(sellerCode) || { salaireBase: seller.salaireBase, avancesSalaire: seller.avancesSalaire }
    const next = { ...ov, [field]: num }
    const newMap = new Map(overrides)
    newMap.set(sellerCode, next)
    persistOverrides(newMap)
  }

  const handleExportCsv = () => {
    const csv = exportPayrollToCsv(results)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `paie-vendeurs-${annee}-${String(mois).padStart(2, '0')}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const totalNet = results.reduce((s, r) => s + r.netAPayerDh, 0)
  const alertCount = results.filter((r) => r.hasHighShortageAlert).length

  return (
    <Card className="border border-slate-200 dark:border-slate-700 shadow-xs">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm font-bold">
          <FileText className="w-4 h-4" />
          Fiche de Paie Nette — Vendeurs & Chauffeurs
        </CardTitle>
        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
          <Badge variant={alertCount > 0 ? 'destructive' : 'success'} className="flex items-center gap-1">
            {alertCount > 0 ? '⚠️ Écarts Élevés' : '✅ OK'}
          </Badge>
          <span>Net à payer: {totalNet.toFixed(2)} DH</span>
        </div>
      </CardHeader>
      <CardContent className="p-0 overflow-x-auto">
        <div className="p-4 border-b border-slate-100 dark:border-slate-700/50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-muted-foreground">Mois:</span>
            <Input
              type="number"
              min={1}
              max={12}
              value={mois}
              onChange={(e) => {
                // mois is a prop, read-only here; kept for future parent control
              }}
              className="w-12 h-7 text-xs border-slate-200"
            />
            <span className="text-[10px] font-bold text-muted-foreground">Année:</span>
            <Input
              type="number"
              value={annee}
              onChange={() => {}}
              className="w-16 h-7 text-xs border-slate-200"
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="flex items-center gap-1 text-[11px]"
          >
            <Download className="w-3 h-3" />
            📊 Exporter Paie CSV
          </Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50 dark:bg-slate-800/50">
              <TableHead className="w-20">Code</TableHead>
              <TableHead className="w-36">Vendeur / Chauffeur</TableHead>
              <TableHead className="text-right w-24">Base (DH)</TableHead>
              <TableHead className="text-right w-24">Commissions (DH)</TableHead>
              <TableHead className="text-right w-24">Prime Objectif (DH)</TableHead>
              <TableHead className="text-right w-24">Retenue Écarts (DH)</TableHead>
              <TableHead className="text-right w-20">Avances (DH)</TableHead>
              <TableHead className="text-right w-20">Absences (DH)</TableHead>
              <TableHead className="text-right w-28"><b>Net à Payer (DH)</b></TableHead>
              <TableHead className="w-24 text-center">Jours (T/R/A)</TableHead>
              <TableHead className="w-20 text-center">Alerte</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {results.map((r) => (
              <TableRow key={r.sellerCode} className="hover:bg-slate-50/50">
                <TableCell className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                  {r.sellerCode}
                </TableCell>
                <TableCell className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {r.sellerName}
                </TableCell>
                <TableCell className="text-right text-xs font-mono text-slate-700 dark:text-slate-300">
                  {r.salaireBase.toFixed(2)}
                </TableCell>
                <TableCell className="text-right text-xs font-mono text-slate-700 dark:text-slate-300">
                  {r.commissionsVentes.toFixed(2)}
                </TableCell>
                <TableCell className="text-right text-xs font-mono text-slate-700 dark:text-slate-300">
                  {r.primeObjectif.toFixed(2)}
                </TableCell>
                <TableCell className="text-right text-xs font-mono text-orange-700 dark:text-orange-400">
                  {r.retenueEcartsCloture.toFixed(2)}
                </TableCell>
                <TableCell className="text-right text-xs font-mono text-slate-700 dark:text-slate-300">
                  {r.avancesSalaire.toFixed(2)}
                </TableCell>
                <TableCell className="text-right text-xs font-mono text-slate-700 dark:text-slate-300">
                  {r.retenueAbsences.toFixed(2)}
                </TableCell>
                <TableCell className="text-right text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {r.netAPayerDh.toFixed(2)}
                </TableCell>
                <TableCell className="text-center text-xs text-muted-foreground">
                  {r.joursTravailles}/{r.joursRepos}/{r.joursAbsence}
                </TableCell>
                <TableCell className="text-center text-xs">
                  <Badge
                    variant={r.hasHighShortageAlert ? 'warning' : 'success'}
                    className="text-[10px] px-2 py-0.5"
                  >
                    {r.hasHighShortageAlert ? '⚠️' : '✅'}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
            <TableRow className="bg-slate-100 dark:bg-slate-800/30 font-bold border-t border-slate-200 dark:border-slate-700">
              <TableCell colSpan={3} className="text-xs">TOTAL</TableCell>
              <TableCell className="text-right text-xs font-mono">
                {results.reduce((s, r) => s + r.salaireBase, 0).toFixed(2)}
              </TableCell>
              <TableCell className="text-right text-xs font-mono">
                {results.reduce((s, r) => s + r.commissionsVentes, 0).toFixed(2)}
              </TableCell>
              <TableCell className="text-right text-xs font-mono">
                {results.reduce((s, r) => s + r.primeObjectif, 0).toFixed(2)}
              </TableCell>
              <TableCell className="text-right text-xs font-mono text-orange-700 dark:text-orange-400">
                {results.reduce((s, r) => s + r.retenueEcartsCloture, 0).toFixed(2)}
              </TableCell>
              <TableCell className="text-right text-xs font-mono">
                {results.reduce((s, r) => s + r.avancesSalaire, 0).toFixed(2)}
              </TableCell>
              <TableCell className="text-right text-xs font-mono">
                {results.reduce((s, r) => s + r.retenueAbsences, 0).toFixed(2)}
              </TableCell>
              <TableCell className="text-right text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400">
                {totalNet.toFixed(2)}
              </TableCell>
              <TableCell className="text-center text-xs text-muted-foreground">—</TableCell>
              <TableCell className="text-center text-xs">
                <Badge
                  variant={alertCount > 0 ? 'warning' : 'success'}
                  className="text-[10px] px-2 py-0.5"
                >
                  {alertCount}
                </Badge>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>

        {/* Édition locale rapide du salaire de base / avances */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-700/50 bg-slate-50/30 dark:bg-slate-800/30">
          <p className="text-[10px] font-bold text-muted-foreground mb-2 uppercase tracking-wider">
            Édition locale (persistée localStorage)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {results.map((r) => {
              const seller = initialSellers.find((s) => s.sellerCode === r.sellerCode)
              if (!seller) return null
              return (
                <div key={r.sellerCode} className="border border-slate-200 dark:border-slate-700 rounded p-2 bg-white dark:bg-slate-800">
                  <div className="flex justify-between items-baseline gap-1 mb-1">
                    <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400">{r.sellerCode}</span>
                    <span className="text-[9px] text-muted-foreground">{r.sellerName}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-0.5">
                      <label className="text-[9px] text-muted-foreground">Salaire Base</label>
                      <Input
                        type="number"
                        step="0.01"
                        value={r.salaireBase.toFixed(2)}
                        onChange={(e) => handleEdit(r.sellerCode, 'salaireBase', e.target.value)}
                        className="w-full text-right text-xs border border-slate-200 rounded px-1 py-0.5"
                      />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <label className="text-[9px] text-muted-foreground">Avances</label>
                      <Input
                        type="number"
                        step="0.01"
                        value={r.avancesSalaire.toFixed(2)}
                        onChange={(e) => handleEdit(r.sellerCode, 'avancesSalaire', e.target.value)}
                        className="w-full text-right text-xs border border-slate-200 rounded px-1 py-0.5"
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  )
})

SellerPayrollSummaryPanel.displayName = 'SellerPayrollSummaryPanel'
