'use client'

import React, { Suspense } from 'react'
import { useLoadingController } from '@/hooks/useLoadingController'
import { LoadingTopToolbar } from '@/components/admin/loading/LoadingTopToolbar'
import { F15CommandesEditorView } from '@/components/admin/loading/F15CommandesEditorView'
import { PosLoadingRequestsView } from '@/components/admin/loading/PosLoadingRequestsView'
import { R15BonChargementView } from '@/components/admin/loading/R15BonChargementView'
import { LoadingAccessSubViews } from '@/components/admin/loading/LoadingAccessSubViews'

function CommandesTourneesLoadingContent() {
  const controller = useLoadingController()

  return (
    <div className="min-h-full flex-1 bg-[#b8c4d8] font-sans text-xs text-black select-none flex flex-col">
      <LoadingTopToolbar controller={controller} />

      {controller.viewTab === 'f15_saisie' ? (
        <F15CommandesEditorView controller={controller} />
      ) : controller.viewTab === 'pos_requests' ? (
        <PosLoadingRequestsView controller={controller} />
      ) : controller.viewTab === 'r15_etat' ? (
        <R15BonChargementView controller={controller} />
      ) : (
        <LoadingAccessSubViews controller={controller} />
      )}
    </div>
  )
}

export default function AdminLoadingPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-slate-600 font-sans">
          Chargement des Commandes Agences...
        </div>
      }
    >
      <CommandesTourneesLoadingContent />
    </Suspense>
  )
}
