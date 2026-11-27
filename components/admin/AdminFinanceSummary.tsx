'use client'

import { formatAmount } from '@/lib/utils'
import { useLanguage } from '@/lib/context/LanguageContext'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Wallet, TrendingDown } from 'lucide-react'

interface AdminFinanceSummaryProps {
  expenseStats: {
    total: number
    byCategory: Record<string, number>
  }
}

const categoryColors: Record<string, string> = {
  'Carburant': 'bg-red-500',
  'Maintenance': 'bg-orange-500',
  'Salaires': 'bg-blue-500',
  'Fournitures': 'bg-green-500',
  'Autre': 'bg-zinc-500',
}

const categoryArLabels: Record<string, string> = {
  Carburant: 'الوقود (كازوال)',
  Maintenance: 'الصيانة والإصلاح',
  Salaires: 'الأجور والرواتب',
  Fournitures: 'اللوازم والمعدات',
  Autre: 'مصاريف أخرى',
}

export default function AdminFinanceSummary({ expenseStats }: AdminFinanceSummaryProps) {
  const { language } = useLanguage()
  const isAr = language === 'ar'
  const categories = Object.entries(expenseStats.byCategory).sort((a, b) => b[1] - a[1])
  const maxCategoryValue = categories.length > 0 ? categories[0][1] : 1

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Wallet className="h-5 w-5" />
          {isAr ? 'مصاريف اليوم' : 'Dépenses du Jour'}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-lg bg-muted/50 p-3">
          <div className="flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-red-500" />
            <span className="text-sm font-medium">{isAr ? 'مجموع المصاريف' : 'Total Dépenses'}</span>
          </div>
          <span className="font-mono text-lg font-bold text-red-600 dark:text-red-400">
            {formatAmount(expenseStats.total)}
          </span>
        </div>

        {categories.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            {isAr ? 'لا توجد أي مصاريف مسجلة اليوم' : "Aucune dépense enregistrée aujourd'hui"}
          </p>
        ) : (
          <div className="space-y-3">
            {categories.map(([category, amount]) => {
              const percentage = (amount / maxCategoryValue) * 100
              const barColor = categoryColors[category] || categoryColors['Autre']
              return (
                <div key={category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{isAr ? categoryArLabels[category] || category : category}</span>
                    <span className="font-mono text-xs">{formatAmount(amount)}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted">
                    <div
                      className={`h-2 rounded-full ${barColor} transition-all`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
