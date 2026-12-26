'use client'

import React, { Suspense } from 'react'
import TourneeProfitabilityPanel from '@/components/admin/finance/TourneeProfitabilityPanel'

export default function FinanceProfitabilityPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-slate-500">
          Chargement du rapport de rentabilité par tournée...
        </div>
      }
    >
      <div className="min-h-full bg-slate-50 dark:bg-slate-900 p-3 sm:p-5">
        <TourneeProfitabilityPanel />
      </div>
    </Suspense>
  )
}
