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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Download, FileText } from 'lucide-react'
import {
  computeBalanceGenerale,
  exportBalanceGeneraleCsv,
  type BalanceGeneraleResult,
  type JournalEntry,
} from '@/lib/comptabilite/balance-and-payroll-engine'

const DEFAULT_ENTRIES: JournalEntry[] = [
  { compte: '5161C35', libelle: 'Caisse Principale', classe: 5, date: '2026-11-01', debit: 125000, credit: 0 },
  { compte: '60221', libelle: 'Achats Carburant & Gasoil', classe: 6, date: '2026-11-02', debit: 3200, credit: 0 },
  { compte: '5141B3', libelle: 'Banque Populaire - Compte Courant', classe: 5, date: '2026-11-03', debit: 0, credit: 8450 },
  { compte: '3421', libelle: 'Clients - Ventes à Crédit', classe: 3, date: '2026-11-04', debit: 1950, credit: 0 },
  { compte: '7111', libelle: 'Ventes de Produits Finis', classe: 7, date: '2026-11-05', debit: 0, credit: 45200 },
  { compte: '4411', libelle: 'Fournisseur Centrale Danone', classe: 4, date: '2026-11-06', debit: 0, credit: 28500 },
  { compte: '5161C35', libelle: 'Caisse Principale - Retenues', classe: 5, date: '2026-11-07', debit: 0, credit: 1200 },
  { compte: '60221', libelle: 'Gasoil Camion Frigo', classe: 6, date: '2026-11-08', debit: 280, credit: 0 },
  { compte: '5141B3', libelle: 'Versement Chèque Client', classe: 5, date: '2026-11-09', debit: 3150, credit: 0 },
  { compte: '7111', libelle: 'Ventes Crédit Clients', classe: 7, date: '2026-11-10', debit: 0, credit: 2800 },
]

interface BalanceGeneralePanelProps {
  initialEntries?: JournalEntry[]
}

export const BalanceGeneralePanel = React.memo(function BalanceGeneralePanel(
  props: BalanceGeneralePanelProps
) {
  const { initialEntries = DEFAULT_ENTRIES } = props
  const [classeFilter, setClasseFilter] = useState<number | 'all'>('all')

  const result = useMemo(() => {
    const opts: { dateFrom?: string; dateTo?: string; classe?: number } = {}
    if (classeFilter !== 'all') opts.classe = classeFilter
    return computeBalanceGenerale(initialEntries, opts)
  }, [initialEntries, classeFilter])

  const classes = useMemo(() => {
    const set = new Set<number>()
    for (const e of initialEntries) set.add(e.classe)
    return Array.from(set).sort((a, b) => a - b)
  }, [initialEntries])

  const handleExportCsv = () => {
    if (!result) return
    const csv = exportBalanceGeneraleCsv(result)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `balance-generale-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  if (!result) return null

  return (
    <Card className="border border-slate-200 dark:border-slate-700 shadow-xs">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm font-bold">
          <FileText className="w-4 h-4" />
          Balance Générale — Plan Comptable Marocain
        </CardTitle>
        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
          {result.isBalanced ? (
            <Badge variant="success" className="flex items-center gap-1">
              ✅ Équilibrée
            </Badge>
          ) : (
            <Badge variant="destructive" className="flex items-center gap-1">
              ⚠️ Écart
            </Badge>
          )}
          <span>Écart: {result.ecartEquilibreDh.toFixed(2)} DH</span>
        </div>
      </CardHeader>
      <CardContent className="p-0 overflow-x-auto">
        <div className="p-4 border-b border-slate-100 dark:border-slate-700/50 flex flex-wrap items-center justify-between gap-2">
          <Select
            value={classeFilter === 'all' ? '' : String(classeFilter)}
            onValueChange={(v) => setClasseFilter(v === '' ? 'all' : Number(v))}
          >
            <SelectTrigger className="w-32 h-8 text-xs bg-slate-50 border-slate-200">
              <SelectValue placeholder="Filtrer par classe" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Toutes les classes</SelectItem>
              {classes.map((c) => (
                <SelectItem key={c} value={String(c)}>
                  Classe {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="flex items-center gap-1 text-[11px]"
          >
            <Download className="w-3 h-3" />
            📊 Exporter Balance CSV
          </Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50 dark:bg-slate-800/50">
              <TableHead className="w-24">Compte</TableHead>
              <TableHead className="w-40">Libellé</TableHead>
              <TableHead className="w-10 text-center">Classe</TableHead>
              <TableHead className="text-right w-32">Total Débit (DH)</TableHead>
              <TableHead className="text-right w-32">Total Crédit (DH)</TableHead>
              <TableHead className="text-right w-32">Solde Débiteur (DH)</TableHead>
              <TableHead className="text-right w-32">Solde Créditeur (DH)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.accounts.map((a) => (
              <TableRow key={a.compte} className="hover:bg-slate-50/50">
                <TableCell className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                  {a.compte}
                </TableCell>
                <TableCell className="text-xs text-slate-800 dark:text-slate-200">{a.libelle}</TableCell>
                <TableCell className="text-xs text-center text-muted-foreground">{a.classe}</TableCell>
                <TableCell className="text-right text-xs font-mono text-slate-700 dark:text-slate-300">
                  {a.totalDebit.toFixed(2)}
                </TableCell>
                <TableCell className="text-right text-xs font-mono text-slate-700 dark:text-slate-300">
                  {a.totalCredit.toFixed(2)}
                </TableCell>
                <TableCell className="text-right text-xs font-mono text-green-700 dark:text-green-400">
                  {a.soldeDebiteur > 0 ? a.soldeDebiteur.toFixed(2) : '0,00'}
                </TableCell>
                <TableCell className="text-right text-xs font-mono text-green-700 dark:text-green-400">
                  {a.soldeCrediteur > 0 ? a.soldeCrediteur.toFixed(2) : '0,00'}
                </TableCell>
              </TableRow>
            ))}
            <TableRow className="bg-slate-100 dark:bg-slate-800/30 font-bold border-t border-slate-200 dark:border-slate-700">
              <TableCell colSpan={3} className="text-xs">TOTAUX GÉNÉRAUX</TableCell>
              <TableCell className="text-right text-xs font-mono">
                {result.totalDebit.toFixed(2)}
              </TableCell>
              <TableCell className="text-right text-xs font-mono">
                {result.totalCredit.toFixed(2)}
              </TableCell>
              <TableCell className="text-right text-xs font-mono">
                {result.accounts.reduce((s, a) => s + a.soldeDebiteur, 0).toFixed(2)}
              </TableCell>
              <TableCell className="text-right text-xs font-mono">
                {result.accounts.reduce((s, a) => s + a.soldeCrediteur, 0).toFixed(2)}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
})

BalanceGeneralePanel.displayName = 'BalanceGeneralePanel'
