'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ShoppingBag,
  Truck,
  Package,
  FileSpreadsheet,
  Wallet,
  Users,
  ClipboardList,
  BarChart3,
  Building2,
  ArrowRight,
  Calendar,
  Sparkles,
  LayoutGrid,
} from 'lucide-react'
import RoleSmartCockpit from '@/components/admin/RoleSmartCockpit'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getCurrentUserAgencies } from '@/lib/user-agencies'
import { formatDate } from '@/lib/utils'
import { useLanguage } from '@/lib/context/LanguageContext'

interface QuickModuleCard {
  href: string
  title: string
  titleAr: string
  subtitle: string
  subtitleAr: string
  badge: string
  badgeAr: string
  icon: React.ComponentType<{ className?: string }>
  accentClass: string
}

const QUICK_MODULES: QuickModuleCard[] = [
  {
    href: '/admin/sales',
    title: 'Ventes & Agences',
    titleAr: 'المبيعات والوكالات',
    subtitle: 'Saisie des ventes comptoir, camions, facturation et encaissements',
    subtitleAr: 'تسجيل مبيعات المستودع والشاحنات والفوترة والتحصيل',
    badge: 'Ventes',
    badgeAr: 'المبيعات',
    icon: ShoppingBag,
    accentClass: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
  {
    href: '/admin/achats',
    title: 'Achats & Réceptions',
    titleAr: 'المشتريات والاستلامات',
    subtitle: 'Bons de réception usine, commandes fournisseurs et avoirs',
    subtitleAr: 'وصولات استلام المصنع، طلبيات الموردين والمرتجعات',
    badge: 'Achats',
    badgeAr: 'المشتريات',
    icon: Truck,
    accentClass: 'text-sky-700 bg-sky-50 border-sky-200',
  },
  {
    href: '/admin/loading',
    title: 'Chargements Camions',
    titleAr: 'شحن وتجهيز الشاحنات',
    subtitle: 'Préparation des agences, sorties dépôt et retours véhicules',
    subtitleAr: 'تجهيز الوكالات، أوامر الخروج، ومرتجعات المساء',
    badge: 'Logistique',
    badgeAr: 'اللوجستيك',
    icon: ClipboardList,
    accentClass: 'text-amber-700 bg-amber-50 border-amber-200',
  },
  {
    href: '/admin/inventory',
    title: 'Situation Matière & Stock',
    titleAr: 'وضعية المادة والمخزون',
    subtitle: 'État du stock par dépôt, redressements, frigo et abîmés',
    subtitleAr: 'حالة المخزون بالمستودع، التسويات، غرفة التبريد والتوالف',
    badge: 'Stock',
    badgeAr: 'المخزون',
    icon: Package,
    accentClass: 'text-indigo-700 bg-indigo-50 border-indigo-200',
  },
  {
    href: '/admin/stock/fiche',
    title: 'Fiche de Stock Article',
    titleAr: 'بطاقة مخزون المادة',
    subtitle: 'Historique détaillé entrées / sorties et solde cumulé par référence',
    subtitleAr: 'سجل تفصيلي للمدخلات والمخرجات والرصيد التراكمي لكل صنف',
    badge: 'Traçabilité',
    badgeAr: 'التتبع',
    icon: FileSpreadsheet,
    accentClass: 'text-cyan-700 bg-cyan-50 border-cyan-200',
  },
  {
    href: '/admin/comptabilite/cloture',
    title: 'Clôture & Trésorerie',
    titleAr: 'إغلاق الصناديق والخزينة',
    subtitle: 'Clôture comptoir, écarts de caisse, remises et impayés',
    subtitleAr: 'تصفية صندوق البائع، فوارق النقد، الشيكات والديون',
    badge: 'Comptabilité',
    badgeAr: 'المحاسبة',
    icon: Wallet,
    accentClass: 'text-rose-700 bg-rose-50 border-rose-200',
  },
  {
    href: '/admin/products',
    title: 'Articles — Commerce & Tarifs',
    titleAr: 'المواد — التجارة والتسعير',
    subtitle: 'Tarifs secteur/grossiste/POS, codes-barres, Arabe et promotions',
    subtitleAr: 'أسعار البيع والقطاع، الباركود، التسمية العربية والعروض',
    badge: 'Commerce',
    badgeAr: 'التجارة',
    icon: BarChart3,
    accentClass: 'text-violet-700 bg-violet-50 border-violet-200',
  },
  {
    href: '/admin/products/achats-stock',
    title: 'Articles — Achats & Stock',
    titleAr: 'المواد — الشراء والمخزون',
    subtitle: 'Fournisseurs, prix d’achat HT/TTC, remises, colisage, PMP et stock',
    subtitleAr: 'الموردون، أثمنة الشراء، الخصومات، التعبئة و PMP',
    badge: 'Achats & Stock',
    badgeAr: 'الشراء والمخزون',
    icon: Package,
    accentClass: 'text-indigo-700 bg-indigo-50 border-indigo-200',
  },
  {
    href: '/admin/clients',
    title: 'Clients & Fournisseurs',
    titleAr: 'الزبناء والموردون',
    subtitle: 'Soldes tiers, lettrage règlements et suivi visites commerciales',
    subtitleAr: 'أرصدة الشركاء، تسوية الفواتير، وتتبع الزيارات التجارية',
    badge: 'Tiers',
    badgeAr: 'الشركاء',
    icon: Users,
    accentClass: 'text-teal-700 bg-teal-50 border-teal-200',
  },
]

export default function AdminHomePage() {
  const { language } = useLanguage()
  const isAr = language === 'ar'
  const [agencies, setAgencies] = useState<string[]>([])
  const [todayLabel, setTodayLabel] = useState<string>('--/--/----')

  useEffect(() => {
    setAgencies(getCurrentUserAgencies())
    setTodayLabel(formatDate(new Date()))
  }, [])

  return (
    <div className="p-3 sm:p-5 space-y-4 max-w-7xl mx-auto">
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            {isAr ? 'لوحة القيادة والوصول السريع — SALGES' : 'Tableau de Bord & Accès Rapide SALGES'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {isAr
              ? 'تدبير شامل للمبيعات، استلامات المصنع، الوكالات، المخزون وإغلاق الصناديق من نقطة مركزية.'
              : 'Pilotez les ventes, réceptions usine, agences, stocks et clôtures depuis un point central.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold border border-slate-200">
            <Calendar className="w-3.5 h-3.5 text-sky-600" />
            {todayLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 font-semibold border border-sky-200">
            <Building2 className="w-3.5 h-3.5 text-sky-600" />
            {isAr
              ? `${agencies.length} وكالة مرخصة`
              : `${agencies.length} agence${agencies.length > 1 ? 's' : ''} autorisée${agencies.length > 1 ? 's' : ''}`}
          </span>
        </div>
      </div>

      <Tabs defaultValue="cockpit" className="gap-3">
        <TabsList className="grid w-full grid-cols-2 h-auto">
          <TabsTrigger value="cockpit" className="gap-2 py-1.5">
            <Sparkles className="w-4 h-4" />
            {isAr ? 'لوحة القيادة الذكية SALGES' : 'Cockpit Intelligent SALGES'}
          </TabsTrigger>
          <TabsTrigger value="modules" className="gap-2 py-1.5">
            <LayoutGrid className="w-4 h-4" />
            {isAr ? 'الوحدات التشغيلية' : 'Modules Opérationnels'}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="cockpit" forceMount className="mt-0">
          <RoleSmartCockpit />
        </TabsContent>

        <TabsContent value="modules" forceMount className="mt-0">
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                {isAr ? 'الوحدات التشغيلية' : 'Modules Opérationnels'}
              </h2>
              <Link
                href="/admin/statistiques"
                className="text-xs font-semibold text-sky-700 hover:text-sky-900 inline-flex items-center gap-1"
              >
                {isAr ? 'عرض الإحصائيات الشاملة' : 'Voir les statistiques globales'}
                <ArrowRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {QUICK_MODULES.map((mod) => {
                const Icon = mod.icon
                return (
                  <Link
                    key={mod.href}
                    href={mod.href}
                    className="group bg-white border border-slate-200 hover:border-sky-400 rounded-xl p-4 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className={`p-2 rounded-lg border ${mod.accentClass}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {isAr ? mod.badgeAr : mod.badge}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 group-hover:text-sky-700 transition">
                        {isAr ? mod.titleAr : mod.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                        {isAr ? mod.subtitleAr : mod.subtitle}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-semibold text-sky-700 group-hover:translate-x-0.5 transition">
                      <span>{isAr ? 'فتح الوحدة' : 'Ouvrir le module'}</span>
                      <ArrowRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        </TabsContent>
      </Tabs>
    </div>
  )
}
