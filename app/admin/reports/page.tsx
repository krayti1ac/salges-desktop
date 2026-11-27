'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import { toast } from 'sonner'
import { formatAmount, formatDate } from '@/lib/utils'
import type { ReportData } from '@/lib/types/admin'
import { getAdvancedReports } from '@/lib/actions/admin'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import {
  Table,
  TableHeader,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  FileText,
  Printer,
  FileSpreadsheet,
  Package,
  Users,
  RotateCcw,
  ClipboardList,
  Calendar,
} from 'lucide-react'

type ReportTab = 'products' | 'sellers' | 'returns' | 'cloture'

const REPORT_TABS: { value: ReportTab; label: string; icon: React.ReactNode }[] = [
  { value: 'products', label: 'Ventes par Produit', icon: <Package className="h-4 w-4" /> },
  { value: 'sellers', label: 'Performance Vendeurs', icon: <Users className="h-4 w-4" /> },
  { value: 'returns', label: 'Retours & Avoirs', icon: <RotateCcw className="h-4 w-4" /> },
  { value: 'cloture', label: 'Clôture Journalière', icon: <ClipboardList className="h-4 w-4" /> },
]

export default function AdminReportsPage() {
  const [activeTab, setActiveTab] = useState<ReportTab>('cloture')
  const [reportData, setReportData] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [dateFrom, setDateFrom] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0])
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0])

  const fetchReport = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getAdvancedReports(activeTab, dateFrom, dateTo)
      setReportData(data)
    } catch {
      toast.error('Erreur lors du chargement du rapport')
    } finally {
      setLoading(false)
    }
  }, [activeTab, dateFrom, dateTo])

  useEffect(() => {
    fetchReport()
  }, [fetchReport])

  const exportCSV = () => {
    if (!reportData) {
      toast.error('Aucune donnée à exporter')
      return
    }

    let headers: string[] = []
    let rows: string[][] = []

    if (activeTab === 'products') {
      headers = ['Code Produit', 'Désignation', 'Quantité Totale', "Chiffre d'Affaires (MAD)"]
      rows = reportData.salesByProduct.map((p) => [
        p.product_code,
        p.product_designation,
        p.total_quantity.toFixed(2),
        formatAmount(p.total_revenue),
      ])
    } else if (activeTab === 'sellers') {
      headers = ['Code Vendeur', 'Nom', 'Secteur', 'Total Ventes (MAD)', 'Qté Totale']
      rows = reportData.salesBySeller.map((s) => [
        s.seller_code,
        s.seller_name,
        s.sector_name,
        formatAmount(s.total_sales),
        s.total_quantity.toFixed(2),
      ])
    } else if (activeTab === 'returns') {
      headers = ['ID', 'Client', 'Code Produit', 'Quantité', 'Remboursement', 'Motif', 'Date']
      rows = reportData.returnsReport.map((r) => [
        r.id,
        r.client_name,
        r.product_code,
        r.quantity.toFixed(2),
        formatAmount(r.refund_amount),
        r.reason,
        new Date(r.created_at).toLocaleDateString('fr-FR'),
      ])
    } else if (activeTab === 'cloture') {
      headers = ['Date', 'Total Ventes', 'Espèces', 'Chèques', 'Crédits', 'Dépenses', 'Net Espèces']
      rows = reportData.dailyCloture.map((d) => [
        d.date,
        formatAmount(d.total_sales),
        formatAmount(d.total_cash),
        formatAmount(d.total_cheques),
        formatAmount(d.total_credits),
        formatAmount(d.total_expenses),
        formatAmount(d.net_cash),
      ])
    }

    if (rows.length === 0) {
      toast.error('Aucune donnée à exporter')
      return
    }

    const csvContent = [headers, ...rows].map((r) => r.join(';')).join('\n')
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `rapport_${activeTab}_${dateFrom}_${dateTo}.csv`
    link.click()
    URL.revokeObjectURL(link.href)
    toast.success('Export CSV téléchargé')
  }

  const printClotureA4 = () => {
    if (!reportData || activeTab !== 'cloture') {
      toast.error('Veuillez sélectionner le rapport de clôture')
      return
    }

    const printWindow = window.open('', '_blank', 'width=800,height=600')
    if (!printWindow) return

    const rowsHtml = reportData.dailyCloture
      .map(
        (d, idx) => `
      <tr>
        <td style="padding:6px;border:1px solid #ddd;text-align:center;">${idx + 1}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:center;">${formatDate(d.date)}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:right;">${formatAmount(d.total_sales)}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:right;">${formatAmount(d.total_cash)}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:right;">${formatAmount(d.total_cheques)}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:right;">${formatAmount(d.total_credits)}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:right;">${formatAmount(d.total_expenses)}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:right;font-weight:bold;color:${d.net_cash >= 0 ? 'green' : 'red'};">${formatAmount(d.net_cash)}</td>
      </tr>
    `
      )
      .join('')

    const totals = reportData.dailyCloture.reduce(
      (acc, d) => {
        acc.sales += d.total_sales
        acc.cash += d.total_cash
        acc.cheques += d.total_cheques
        acc.credits += d.total_credits
        acc.expenses += d.total_expenses
        acc.net += d.net_cash
        return acc
      },
      { sales: 0, cash: 0, cheques: 0, credits: 0, expenses: 0, net: 0 }
    )

    printWindow.document.write(`
      <html>
        <head>
          <title>Clôture Journalière - ${dateFrom} à ${dateTo}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
            .header { text-align: center; border-bottom: 2px solid #15803d; padding-bottom: 10px; margin-bottom: 20px; }
            .header h1 { margin: 0; color: #15803d; font-size: 20px; }
            .header p { margin: 5px 0 0; color: #555; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th { background: #f5f5f5; padding: 8px; border: 1px solid #ddd; text-align: left; font-size: 12px; }
            td { padding: 6px; border: 1px solid #ddd; font-size: 11px; }
            .totals { margin-top: 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
            .total-box { border: 1px solid #ddd; padding: 10px; border-radius: 4px; }
            .total-box h3 { margin: 0 0 5px; font-size: 14px; color: #555; }
            .total-box .value { font-size: 18px; font-weight: bold; }
            .footer { margin-top: 40px; text-align: center; font-size: 12px; color: #777; }
            .signature { margin-top: 50px; display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
            .signature div { border-top: 1px solid #333; padding-top: 10px; text-align: center; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Central Danone - Dépositaire Rif</h1>
            <p>Clôture Journalière Globale</p>
            <p>Période: du ${dateFrom} au ${dateTo}</p>
            <p>Édité le: ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}</p>
          </div>
          <table>
            <thead>
              <tr>
                <th style="text-align:center;">#</th>
                <th style="text-align:center;">Date</th>
                <th style="text-align:right;">Total Ventes</th>
                <th style="text-align:right;">Espèces</th>
                <th style="text-align:right;">Chèques</th>
                <th style="text-align:right;">Crédits</th>
                <th style="text-align:right;">Dépenses</th>
                <th style="text-align:right;">Net Espèces</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
            <tfoot>
              <tr style="background:#f5f5f5;font-weight:bold;">
                <td colspan="2" style="text-align:center;border:1px solid #ddd;">TOTAL</td>
                <td style="text-align:right;border:1px solid #ddd;">${formatAmount(totals.sales)}</td>
                <td style="text-align:right;border:1px solid #ddd;">${formatAmount(totals.cash)}</td>
                <td style="text-align:right;border:1px solid #ddd;">${formatAmount(totals.cheques)}</td>
                <td style="text-align:right;border:1px solid #ddd;">${formatAmount(totals.credits)}</td>
                <td style="text-align:right;border:1px solid #ddd;">${formatAmount(totals.expenses)}</td>
                <td style="text-align:right;border:1px solid #ddd;color:${totals.net >= 0 ? 'green' : 'red'};">${formatAmount(totals.net)}</td>
              </tr>
            </tfoot>
          </table>
          <div class="totals">
            <div class="total-box">
              <h3>Total Général Ventes</h3>
              <div class="value">${formatAmount(totals.sales)} MAD</div>
            </div>
            <div class="total-box">
              <h3>Total Général Dépenses</h3>
              <div class="value" style="color:red;">${formatAmount(totals.expenses)} MAD</div>
            </div>
            <div class="total-box">
              <h3>Total Espèces</h3>
              <div class="value" style="color:green;">${formatAmount(totals.cash)} MAD</div>
            </div>
            <div class="total-box">
              <h3>Net Final</h3>
              <div class="value" style="color:${totals.net >= 0 ? 'green' : 'red'};">${formatAmount(totals.net)} MAD</div>
            </div>
          </div>
          <div class="signature">
            <div>Préparé par: ______________</div>
            <div>Validé par: ______________</div>
          </div>
          <div class="footer">
            <p>Document généré par le système de gestion Central Danone - Dépositaire Rif</p>
            <p>Page 1/1</p>
          </div>
          <script>window.onload = () => { window.print(); }</script>
        </body>
      </html>
    `)
    printWindow.document.close()
  }

  const productsTotals = useMemo(() => {
    if (!reportData) return null
    return {
      totalQty: reportData.salesByProduct.reduce((s, p) => s + p.total_quantity, 0),
      totalRevenue: reportData.salesByProduct.reduce((s, p) => s + p.total_revenue, 0),
    }
  }, [reportData])

  const sellersTotals = useMemo(() => {
    if (!reportData) return null
    return {
      totalSales: reportData.salesBySeller.reduce((s, p) => s + p.total_sales, 0),
      totalQty: reportData.salesBySeller.reduce((s, p) => s + p.total_quantity, 0),
    }
  }, [reportData])

  const returnsTotals = useMemo(() => {
    if (!reportData) return null
    return {
      totalRefund: reportData.returnsReport.reduce((s, r) => s + r.refund_amount, 0),
      totalQty: reportData.returnsReport.reduce((s, r) => s + r.quantity, 0),
    }
  }, [reportData])

  const clotureTotals = useMemo(() => {
    if (!reportData) return null
    return reportData.dailyCloture.reduce(
      (acc, d) => {
        acc.sales += d.total_sales
        acc.cash += d.total_cash
        acc.cheques += d.total_cheques
        acc.credits += d.total_credits
        acc.expenses += d.total_expenses
        acc.net += d.net_cash
        return acc
      },
      { sales: 0, cash: 0, cheques: 0, credits: 0, expenses: 0, net: 0 }
    )
  }, [reportData])

  return (
    <div className="space-y-6" dir="ltr">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Rapports & Clôtures</h1>
          <p className="text-muted-foreground">Rapports d'activité et clôtures journalières</p>
        </div>
        <div className="flex items-center gap-2">
          <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-auto" />
          <span className="text-muted-foreground">-</span>
          <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-auto" />
          <Button variant="outline" size="icon" onClick={fetchReport}>
            <Calendar className="h-4 w-4" />
          </Button>
          <Button variant="outline" onClick={exportCSV}>
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            CSV
          </Button>
          {activeTab === 'cloture' && (
            <Button onClick={printClotureA4}>
              <Printer className="mr-2 h-4 w-4" />
              Imprimer A4
            </Button>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ReportTab)}>
        <TabsList className="grid w-full grid-cols-2 lg:grid-cols-4">
          {REPORT_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="gap-2">
              {tab.icon}
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="products" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Ventes par Produit
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="py-8 text-center text-muted-foreground">Chargement...</div>
              ) : reportData && reportData.salesByProduct.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">Aucune donnée disponible</div>
              ) : (
                <>
                  <div className="mb-4 grid gap-4 sm:grid-cols-2">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Quantité Totale Vendue</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-xl font-bold">{productsTotals?.totalQty.toFixed(2) || '0,00'}</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Chiffre d'Affaires</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-xl font-bold">{formatAmount(productsTotals?.totalRevenue || 0)} MAD</div>
                      </CardContent>
                    </Card>
                  </div>
                  <div className="rounded-md border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Code</TableHead>
                          <TableHead>Désignation</TableHead>
                          <TableHead className="text-right">Quantité</TableHead>
                          <TableHead className="text-right">CA (MAD)</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {reportData?.salesByProduct.map((p) => (
                          <TableRow key={p.product_id}>
                            <TableCell className="font-mono text-xs">{p.product_code}</TableCell>
                            <TableCell className="font-medium">{p.product_designation}</TableCell>
                            <TableCell className="text-right font-mono">{p.total_quantity.toFixed(2)}</TableCell>
                            <TableCell className="text-right font-mono font-semibold">{formatAmount(p.total_revenue)} MAD</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sellers" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Performance par Vendeur & Secteur
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="py-8 text-center text-muted-foreground">Chargement...</div>
              ) : reportData && reportData.salesBySeller.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">Aucune donnée disponible</div>
              ) : (
                <>
                  <div className="mb-4 grid gap-4 sm:grid-cols-2">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Total Ventes</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-xl font-bold">{formatAmount(sellersTotals?.totalSales || 0)} MAD</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Quantité Totale</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-xl font-bold">{(sellersTotals?.totalQty || 0).toFixed(2)}</div>
                      </CardContent>
                    </Card>
                  </div>
                  <div className="rounded-md border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Code</TableHead>
                          <TableHead>Vendeur</TableHead>
                          <TableHead>Secteur</TableHead>
                          <TableHead className="text-right">Total Ventes</TableHead>
                          <TableHead className="text-right">Qté</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {reportData?.salesBySeller.map((s) => (
                          <TableRow key={s.seller_id}>
                            <TableCell className="font-mono text-xs">{s.seller_code}</TableCell>
                            <TableCell className="font-medium">{s.seller_name}</TableCell>
                            <TableCell className="text-xs">{s.sector_name}</TableCell>
                            <TableCell className="text-right font-mono font-semibold">{formatAmount(s.total_sales)} MAD</TableCell>
                            <TableCell className="text-right font-mono">{s.total_quantity.toFixed(2)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="returns" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <RotateCcw className="h-5 w-5" />
                Retours & Avoirs
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="py-8 text-center text-muted-foreground">Chargement...</div>
              ) : reportData && reportData.returnsReport.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">Aucun retour enregistré</div>
              ) : (
                <>
                  <div className="mb-4 grid gap-4 sm:grid-cols-2">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Total Remboursements</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-xl font-bold text-destructive">{formatAmount(returnsTotals?.totalRefund || 0)} MAD</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Nombre de Retours</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-xl font-bold">{reportData?.returnsReport.length || 0}</div>
                      </CardContent>
                    </Card>
                  </div>
                  <div className="rounded-md border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>ID</TableHead>
                          <TableHead>Client</TableHead>
                          <TableHead>Code Produit</TableHead>
                          <TableHead className="text-right">Qté</TableHead>
                          <TableHead className="text-right">Remboursement</TableHead>
                          <TableHead>Motif</TableHead>
                          <TableHead>Date</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {reportData?.returnsReport.map((r) => (
                          <TableRow key={r.id}>
                            <TableCell className="font-mono text-xs">{r.id.slice(0, 8)}</TableCell>
                            <TableCell className="font-medium">{r.client_name}</TableCell>
                            <TableCell className="font-mono text-xs">{r.product_code}</TableCell>
                            <TableCell className="text-right font-mono">{r.quantity.toFixed(2)}</TableCell>
                            <TableCell className="text-right font-mono text-destructive">{formatAmount(r.refund_amount)} MAD</TableCell>
                            <TableCell className="text-xs max-w-[200px] truncate">{r.reason}</TableCell>
                            <TableCell className="text-xs whitespace-nowrap">{new Date(r.created_at).toLocaleDateString('fr-FR')}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="cloture" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5" />
                Clôture Journalière Globale
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="py-8 text-center text-muted-foreground">Chargement...</div>
              ) : reportData && reportData.dailyCloture.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">Aucune donnée de clôture disponible</div>
              ) : (
                <>
                  <div className="mb-4 grid gap-4 sm:grid-cols-3">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Total Ventes</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-xl font-bold">{formatAmount(clotureTotals?.sales || 0)} MAD</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Total Dépenses</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-xl font-bold text-destructive">{formatAmount(clotureTotals?.expenses || 0)} MAD</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Net Final</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className={`text-xl font-bold ${(clotureTotals?.net || 0) >= 0 ? 'text-green-600' : 'text-destructive'}`}>
                          {formatAmount(clotureTotals?.net || 0)} MAD
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                  <div className="rounded-md border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-center">#</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead className="text-right">Total Ventes</TableHead>
                          <TableHead className="text-right">Espèces</TableHead>
                          <TableHead className="text-right">Chèques</TableHead>
                          <TableHead className="text-right">Crédits</TableHead>
                          <TableHead className="text-right">Dépenses</TableHead>
                          <TableHead className="text-right">Net Espèces</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {reportData?.dailyCloture.map((d, idx) => (
                          <TableRow key={d.date}>
                            <TableCell className="text-center">{idx + 1}</TableCell>
                            <TableCell className="font-medium font-mono">{formatDate(d.date)}</TableCell>
                            <TableCell className="text-right font-mono">{formatAmount(d.total_sales)}</TableCell>
                            <TableCell className="text-right font-mono text-green-600">{formatAmount(d.total_cash)}</TableCell>
                            <TableCell className="text-right font-mono">{formatAmount(d.total_cheques)}</TableCell>
                            <TableCell className="text-right font-mono text-destructive">{formatAmount(d.total_credits)}</TableCell>
                            <TableCell className="text-right font-mono text-destructive">{formatAmount(d.total_expenses)}</TableCell>
                            <TableCell className={`text-right font-mono font-semibold ${d.net_cash >= 0 ? 'text-green-600' : 'text-destructive'}`}>
                              {formatAmount(d.net_cash)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
