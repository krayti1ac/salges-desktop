'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { Calculator, Truck, Boxes, ShoppingBag, ShoppingCart, Warehouse, Wallet } from 'lucide-react'

interface ShellClassicHomeBannerProps {
  isAr: boolean
  currentAgency: string
  formattedToday: string
}

export const ShellClassicHomeBanner = React.memo(function ShellClassicHomeBanner({
  isAr,
  currentAgency,
  formattedToday,
}: ShellClassicHomeBannerProps) {
  const router = useRouter()

  return (
    <>
      <div className="px-2.5 sm:px-4 lg:px-6 pt-2.5 sm:pt-3 pb-1.5 z-10 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg lg:text-xl font-bold tracking-tight text-slate-900 truncate">
            {isAr ? 'SALGES DESKTOP — مرحباً، المشرف العام' : 'SALGES DESKTOP — Bonjour, ADMIN'}
          </h1>
          <p className="text-[11px] font-medium text-slate-500 truncate">
            {currentAgency} · admin@salges.ma · {formattedToday}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
          <button
            type="button"
            onMouseEnter={() => router.prefetch('/admin/comptabilite/cloture')}
            onClick={() => router.push('/admin/comptabilite/cloture')}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold shadow-xs transition cursor-pointer"
          >
            <Calculator className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{isAr ? 'شباك إغلاق البائع (60 ثانية)' : 'Guichet Clôture Vendeur (60s)'}</span>
          </button>
          <button
            type="button"
            onMouseEnter={() => router.prefetch('/admin/sales?mode=consultations')}
            onClick={() => router.push('/admin/sales?mode=consultations')}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold shadow-xs transition cursor-pointer"
          >
            <Truck className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{isAr ? 'تدفق قاعدة بيانات البائعين' : 'Flux Base de Données Vendeurs'}</span>
          </button>
        </div>
      </div>

      <div className="px-2.5 sm:px-4 lg:px-6 py-2 z-10 shrink-0">
        <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
          {isAr ? 'وصول سريع SALGES' : 'ACCÈS RAPIDE SALGES'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5">
          <button
            type="button"
            onMouseEnter={() => router.prefetch('/admin/products')}
            onClick={() => router.push('/admin/products')}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs transition hover:border-slate-300 hover:shadow-xs text-left group cursor-pointer"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-[#0284c7] group-hover:scale-105 transition">
              <Boxes className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-800 truncate">{isAr ? 'المواد — التجارة والتسعير' : 'Articles (Commerce)'}</p>
              <p className="text-[10px] text-slate-400 truncate">{isAr ? 'التسعيرات والعروض' : 'Tarifs & Promotions'}</p>
            </div>
          </button>

          <button
            type="button"
            onMouseEnter={() => router.prefetch('/admin/achats?mode=consultations')}
            onClick={() => router.push('/admin/achats?mode=consultations')}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs transition hover:border-slate-300 hover:shadow-xs text-left group cursor-pointer"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-[#0284c7] group-hover:scale-105 transition">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-800 truncate">{isAr ? 'وصولات الاستلام' : 'Bons de Réception'}</p>
              <p className="text-[10px] text-slate-400 truncate">{isAr ? 'المشتريات > وصولات الاستلام' : 'Achats > Bons de Réception'}</p>
            </div>
          </button>

          <button
            type="button"
            onMouseEnter={() => router.prefetch('/admin/sales?mode=designation')}
            onClick={() => router.push('/admin/sales?mode=designation')}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs transition hover:border-slate-300 hover:shadow-xs text-left group cursor-pointer"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-[#0284c7] group-hover:scale-105 transition">
              <ShoppingCart className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-800 truncate">{isAr ? 'بيع حسب التسمية' : 'Vente par désignation'}</p>
              <p className="text-[10px] text-slate-400 truncate">{isAr ? 'المبيعات > وصولات التسليم' : 'Ventes > Bons de Livraison'}</p>
            </div>
          </button>

          <button
            type="button"
            onMouseEnter={() => router.prefetch('/admin/sales?mode=consultations')}
            onClick={() => router.push('/admin/sales?mode=consultations')}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs transition hover:border-slate-300 hover:shadow-xs text-left group cursor-pointer"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-[#0284c7] group-hover:scale-105 transition">
              <Truck className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-800 truncate">{isAr ? 'استشارة الوصولات' : 'Consultation des BL'}</p>
              <p className="text-[10px] text-slate-400 truncate">{isAr ? 'المبيعات > وصولات التسليم' : 'Ventes > Bons de Livraison'}</p>
            </div>
          </button>

          <button
            type="button"
            onMouseEnter={() => router.prefetch('/admin/transfers?mode=preparations')}
            onClick={() => router.push('/admin/transfers?mode=preparations')}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs transition hover:border-slate-300 hover:shadow-xs text-left group cursor-pointer"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-[#0284c7] group-hover:scale-105 transition">
              <Warehouse className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-800 truncate">{isAr ? 'تحضير الشحن' : 'Prépa. Chargement'}</p>
              <p className="text-[10px] text-slate-400 truncate">{isAr ? 'SALGES المستودع' : 'SALGES Magasin'}</p>
            </div>
          </button>

          <button
            type="button"
            onMouseEnter={() => router.prefetch('/admin/comptabilite/cloture')}
            onClick={() => router.push('/admin/comptabilite/cloture')}
            className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5 shadow-2xs transition hover:border-emerald-300 hover:shadow-xs text-left group cursor-pointer"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 group-hover:scale-105 transition">
              <Wallet className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-emerald-950 truncate">{isAr ? 'إغلاق البائع 60 ث' : 'Clôture Vendeur 60s'}</p>
              <p className="text-[10px] text-emerald-700 truncate">{isAr ? 'SALGES المالية' : 'SALGES Finance'}</p>
            </div>
          </button>
        </div>
      </div>
    </>
  )
})
