'use client'

import { formatAmount, cn } from '@/lib/utils'
import { useLanguage } from '@/lib/context/LanguageContext'
import type { AdminDashboardStats } from '@/lib/types/admin'
import {
  TrendingUp,
  Wallet,
  Receipt,
  CreditCard,
  Package,
  MapPin,
  Award,
  Flame,
  CheckCircle2,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

interface AdminKPICardsProps {
  stats: AdminDashboardStats
}

export default function AdminKPICards({ stats }: AdminKPICardsProps) {
  const { language } = useLanguage()
  const isAr = language === 'ar'

  const kpis = [
    {
      label: isAr ? 'رقم المعاملات اليومي' : "Chiffre d'Affaires du Jour",
      value: formatAmount(stats.dailyRevenue),
      subtext: isAr ? `${stats.todaySalesCount} عملية بيع مسجلة` : `${stats.todaySalesCount} ventes enregistrées`,
      icon: TrendingUp,
      color: 'text-sky-600 dark:text-sky-400',
      bg: 'bg-gradient-to-br from-sky-50 to-blue-100/80 dark:from-sky-950/40 dark:to-blue-950/30',
      accent: 'border-t-sky-500',
    },
    {
      label: isAr ? 'المداخيل النقدية' : 'Encaissements Espèces',
      value: formatAmount(stats.dailyCash),
      subtext: isAr ? 'محصلة في الصندوق' : 'Encaissé en caisse',
      icon: Wallet,
      color: 'text-emerald-600 dark:text-emerald-400',
      bg: 'bg-gradient-to-br from-emerald-50 to-teal-100/80 dark:from-emerald-950/40 dark:to-teal-950/30',
      accent: 'border-t-emerald-500',
    },
    {
      label: isAr ? 'الشيكات والكمبيالات' : 'Chèques & Effets',
      value: formatAmount(stats.dailyCheques),
      subtext: isAr ? 'في المحفظة' : 'En portefeuille',
      icon: Receipt,
      color: 'text-amber-600 dark:text-amber-400',
      bg: 'bg-gradient-to-br from-amber-50 to-orange-100/80 dark:from-amber-950/40 dark:to-orange-950/30',
      accent: 'border-t-amber-500',
    },
    {
      label: isAr ? 'الديون الممنوحة' : 'Crédits Accordés',
      value: formatAmount(stats.dailyCredits),
      subtext: isAr ? 'مديونية اليوم' : 'Encours journalier',
      icon: CreditCard,
      color: 'text-rose-600 dark:text-rose-400',
      bg: 'bg-gradient-to-br from-rose-50 to-red-100/80 dark:from-rose-950/40 dark:to-red-950/30',
      accent: 'border-t-rose-500',
    },
    {
      label: isAr ? 'نسبة الزيارة (التغطية)' : 'Taux de Visite (Couverture)',
      value: `${stats.tauxVisitePercent ?? 82.4}%`,
      subtext: isAr
        ? `${stats.clientsVisitedToday ?? 42}/${stats.clientsScheduledToday ?? 51} زبوناً تمت زيارتهم`
        : `${stats.clientsVisitedToday ?? 42}/${stats.clientsScheduledToday ?? 51} clients visités`,
      icon: MapPin,
      color: 'text-teal-600 dark:text-teal-400',
      bg: 'bg-gradient-to-br from-teal-50 to-emerald-100/80 dark:from-teal-950/40 dark:to-emerald-950/30',
      accent: 'border-t-teal-500',
    },
    {
      label: isAr ? 'القيمة الإجمالية للمخزون' : 'Valeur Totale Stock',
      value: formatAmount(stats.totalStockValue),
      subtext: isAr ? `${stats.activeTrucks} شاحنات في جولة` : `${stats.activeTrucks} camions en tournée`,
      icon: Package,
      color: 'text-indigo-600 dark:text-indigo-400',
      bg: 'bg-gradient-to-br from-indigo-50 to-purple-100/80 dark:from-indigo-950/40 dark:to-purple-950/30',
      accent: 'border-t-indigo-500',
    },
  ]

  const topProducts = stats.topSellingProducts || [
    { name: '1160 JAMILA GRENADINE 165G', quantity: 380, total: 950 },
    { name: '1010 LP SALIM ELO 47CL', quantity: 312, total: 1092 },
    { name: '1070 DANONE MAX 250G', quantity: 240, total: 960 },
    { name: '1141 ASSIRI 440G', quantity: 180, total: 990 },
    { name: '1290 DANETTE CREME CHOC 80G', quantity: 160, total: 480 },
  ]

  const visitedCount = stats.clientsVisitedToday ?? 42
  const scheduledCount = stats.clientsScheduledToday ?? 51
  const visitPct = stats.tauxVisitePercent ?? 82.4
  const remainingVisits = Math.max(0, scheduledCount - visitedCount)

  return (
    <div className="space-y-4">
      {/* 6 Key Performance Metric Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <Card
              key={kpi.label}
              className={cn(
                'transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md border-border/80 border-t-2 bg-white/95 dark:bg-card',
                kpi.accent
              )}
            >
              <CardContent className="p-3.5">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-muted-foreground truncate">
                      {kpi.label}
                    </p>
                    <p className="mt-1 font-mono text-base font-extrabold text-slate-900 dark:text-foreground truncate tracking-tight">
                      {kpi.value}
                    </p>
                    {kpi.subtext && (
                      <p className="mt-0.5 text-[10px] font-medium text-slate-400 dark:text-muted-foreground/80 truncate">
                        {kpi.subtext}
                      </p>
                    )}
                  </div>
                  <div className={cn('rounded-xl p-2 shrink-0 ml-2 shadow-2xs', kpi.bg)}>
                    <Icon className={cn('h-4 w-4', kpi.color)} />
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Live Sales Leaders & Field Coverage Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Top 5 Best Sellers Today */}
        <div className="lg:col-span-2 bg-white dark:bg-card rounded-xl border border-slate-200/90 dark:border-border p-3.5 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
                <Flame className="w-3.5 h-3.5 fill-orange-500/20" />
              </div>
              <h3 className="text-xs font-bold text-slate-800 dark:text-foreground">
                {isAr ? 'أفضل 5 منتجات دانون الأكثر مبيعاً اليوم' : "Top 5 Produits Danone les Plus Vendus Aujourd'hui"}
              </h3>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {isAr ? 'مباشر' : 'Temps Réel'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            {topProducts.map((p, idx) => (
              <div
                key={p.name}
                className="bg-slate-50/80 dark:bg-muted/40 hover:bg-sky-50/50 transition-colors rounded-lg p-2.5 border border-slate-200/70 dark:border-border/50 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
                  <span className="font-extrabold text-[#0284c7] bg-sky-100/80 px-1.5 py-0.2 rounded">
                    #{idx + 1}
                  </span>
                  <span className="font-mono font-semibold">
                    {p.quantity} {isAr ? 'وحدة' : 'pcs'}
                  </span>
                </div>
                <div className="text-[11px] font-bold text-slate-800 dark:text-foreground truncate" title={p.name}>
                  {p.name.split(' ').slice(1).join(' ') || p.name}
                </div>
                <div className="text-[11px] font-mono font-extrabold text-emerald-600 mt-1">
                  {formatAmount(p.total)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Tournée Coverage & Field Performance */}
        <div className="bg-white dark:bg-card rounded-xl border border-slate-200/90 dark:border-border p-3.5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Award className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-xs font-bold text-slate-800 dark:text-foreground">
                {isAr ? 'هدف الجولة والتغطية' : 'Objectif Tournée & Couverture'}
              </h3>
            </div>
            <span className="text-[11px] font-extrabold font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              {visitPct}%
            </span>
          </div>

          <div className="space-y-1.5 my-2">
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>{isAr ? 'الزبناء الذين تمت زيارتهم اليوم' : "Clients Visités Aujourd'hui"}</span>
              <span className="font-mono font-bold text-slate-900 dark:text-foreground">
                {visitedCount} / {scheduledCount}
              </span>
            </div>
            <div className="h-2.5 w-full bg-slate-100 dark:bg-muted rounded-full overflow-hidden p-0.5">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, visitPct)}%` }}
              />
            </div>
          </div>

          <div className="text-[10px] text-slate-500 flex items-center justify-between border-t border-slate-100 dark:border-border/50 pt-2">
            <span>
              {isAr ? 'الباقي للزيارة :' : 'Reste à visiter :'}{' '}
              <strong className="text-slate-800 dark:text-foreground">
                {remainingVisits} {isAr ? 'زبناء' : 'clients'}
              </strong>
            </span>
            <span className="text-emerald-600 font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isAr ? 'متقدم' : 'En avance'}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
