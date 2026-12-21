'use client'

import React, { Suspense } from 'react'
import { useAchatsController } from '@/hooks/useAchatsController'
import { AchatsHeaderAndDocBar } from '@/components/admin/achats/AchatsHeaderAndDocBar'
import { AchatsSecondaryModes } from '@/components/admin/achats/AchatsSecondaryModes'
import { AchatsListView } from '@/components/admin/achats/AchatsListView'
import { AchatsLinesTableSection } from '@/components/admin/achats/AchatsLinesTableSection'
import { AchatsBottomToolbarAndModals } from '@/components/admin/achats/AchatsBottomToolbarAndModals'

function AchatsAccessContent() {
  const controller = useAchatsController()

  return (
    <div
      dir="ltr"
      className="bg-slate-50/70 dark:bg-slate-900 text-slate-800 dark:text-slate-100 flex flex-col font-sans p-2 sm:p-3 space-y-2.5"
      style={{ minHeight: '100%' }}
    >
      <AchatsHeaderAndDocBar controller={controller} />

      {controller.viewMode === 'rapprochement' || controller.viewMode === 'rendus' ? (
        <AchatsSecondaryModes controller={controller} />
      ) : controller.showListView ? (
        <AchatsListView controller={controller} />
      ) : (
        <AchatsLinesTableSection controller={controller} />
      )}

      <AchatsBottomToolbarAndModals controller={controller} />
    </div>
  )
}

export default function AchatsAccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-full flex-1 flex items-center justify-center p-8 text-sm font-semibold text-slate-600">
          Chargement des achats et réceptions...
        </div>
      }
    >
      <AchatsAccessContent />
    </Suspense>
  )
}
