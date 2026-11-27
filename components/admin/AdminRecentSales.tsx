'use client'

import { formatAmount } from '@/lib/utils'
import { useLanguage } from '@/lib/context/LanguageContext'
import type { RecentSale } from '@/lib/types/admin'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Eye, Clock } from 'lucide-react'

interface AdminRecentSalesProps {
  sales: RecentSale[]
}

const paymentMethodLabels: Record<string, { label: string; labelAr: string; className: string }> = {
  ESPECE: { label: 'Espèce', labelAr: 'نقداً', className: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
  'CHEQ/EFF': { label: 'Chèque', labelAr: 'شيك', className: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
  CREDIT: { label: 'Crédit', labelAr: 'دين', className: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
}

export default function AdminRecentSales({ sales }: AdminRecentSalesProps) {
  const { language } = useLanguage()
  const isAr = language === 'ar'

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          {isAr ? 'آخر المبيعات المباشرة' : 'Dernières Ventes en Direct'}
        </CardTitle>
        <span className="text-xs text-muted-foreground">
          {sales.length} {isAr ? 'آخر الفواتير' : 'dernières factures'}
        </span>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? 'رقم الفاتورة' : 'N° Facture'}</TableHead>
                <TableHead>{isAr ? 'التاريخ' : 'Date'}</TableHead>
                <TableHead>{isAr ? 'الزبون' : 'Client'}</TableHead>
                <TableHead>{isAr ? 'البائع' : 'Vendeur'}</TableHead>
                <TableHead className="text-right">{isAr ? 'الطريقة' : 'Mode'}</TableHead>
                <TableHead className="text-right">{isAr ? 'المجموع' : 'Total'}</TableHead>
                <TableHead className="text-right">{isAr ? 'المسدد' : 'Réglé'}</TableHead>
                <TableHead className="text-center">{isAr ? 'إجراء' : 'Action'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sales.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                    {isAr ? 'لا توجد أي مبيعات اليوم' : "Aucune vente aujourd'hui"}
                  </TableCell>
                </TableRow>
              ) : (
                sales.map((sale) => {
                  const method = paymentMethodLabels[sale.payment_method] || {
                    label: sale.payment_method,
                    labelAr: sale.payment_method,
                    className: 'bg-zinc-100 text-zinc-700',
                  }
                  return (
                    <TableRow key={sale.id}>
                      <TableCell className="font-mono text-xs">{sale.invoice_number}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {new Date(sale.created_at).toLocaleDateString('fr-FR', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="text-sm font-medium">{sale.client?.name || '—'}</span>
                          <span className="text-xs text-muted-foreground">{sale.client?.code || ''}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="text-sm">{sale.seller?.full_name || '—'}</span>
                          <span className="text-xs text-muted-foreground">{sale.seller?.seller_code || ''}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${method.className}`}>
                          {isAr ? method.labelAr : method.label}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-mono font-medium">
                        {formatAmount(sale.total)}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {formatAmount(sale.reg_amount)}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-center">
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
