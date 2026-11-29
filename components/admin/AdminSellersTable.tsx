'use client'

import { formatAmount, formatPhone } from '@/lib/utils'
import { useLanguage } from '@/lib/context/LanguageContext'
import type { SellerOverview } from '@/lib/types/admin'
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
import { Eye, FileCheck, Truck } from 'lucide-react'

interface AdminSellersTableProps {
  sellers: SellerOverview[]
}

const statusConfig = {
  active: { label: 'Actif', labelAr: 'نشط', className: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
  idle: { label: 'En attente', labelAr: 'قيد الانتظار', className: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
  offline: { label: 'Hors ligne', labelAr: 'غير متصل', className: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400' },
}

export default function AdminSellersTable({ sellers }: AdminSellersTableProps) {
  const { language } = useLanguage()
  const isAr = language === 'ar'
  const sortedSellers = [...sellers].sort((a, b) => b.todayRevenue - a.todayRevenue)

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Truck className="h-5 w-5" />
          {isAr ? 'تتبع الأسطول والبائعين' : 'Suivi Flotte & Vendeurs'}
        </CardTitle>
        <span className="text-xs text-muted-foreground">
          {sellers.length} {isAr ? 'بائعين' : 'vendeurs'}
        </span>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? 'الكود' : 'Code'}</TableHead>
                <TableHead>{isAr ? 'البائع' : 'Vendeur'}</TableHead>
                <TableHead>{isAr ? 'الحالة' : 'État'}</TableHead>
                <TableHead className="text-right">{isAr ? 'الفواتير' : 'Factures'}</TableHead>
                <TableHead className="text-right">{isAr ? 'رقم معاملات اليوم' : 'CA Jour'}</TableHead>
                <TableHead className="text-right">{isAr ? 'نقداً' : 'Espèces'}</TableHead>
                <TableHead className="text-right">{isAr ? 'مخزون الشاحنة' : 'Stock Camion'}</TableHead>
                <TableHead className="text-center">{isAr ? 'إجراءات' : 'Actions'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedSellers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                    {isAr ? 'لا يوجد أي بائع مسجل' : 'Aucun vendeur enregistré'}
                  </TableCell>
                </TableRow>
              ) : (
                sortedSellers.map((seller) => {
                  const status = statusConfig[seller.status]
                  return (
                    <TableRow key={seller.id}>
                      <TableCell className="font-mono font-medium">{seller.seller_code}</TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{seller.full_name}</div>
                          {seller.phone && (
                            <div className="text-xs text-muted-foreground">{formatPhone(seller.phone)}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${status.className}`}>
                          {isAr ? status.labelAr : status.label}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-mono">{seller.todayInvoices}</TableCell>
                      <TableCell className="text-right font-mono font-medium">
                        {formatAmount(seller.todayRevenue)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-green-600 dark:text-green-400">
                        {formatAmount(seller.todayCash)}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {formatAmount(seller.truckStockValue)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <FileCheck className="h-3.5 w-3.5" />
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
