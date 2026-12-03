'use client'

import { useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

function StatistiquesDispatcher() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const view = searchParams.get('view')

  useEffect(() => {
    if (view === 'achats') {
      router.replace('/admin/statistiques/achats')
    } else if (view) {
      router.replace(`/admin/statistiques/ventes?view=${encodeURIComponent(view)}`)
    } else {
      router.replace('/admin/statistiques/ventes')
    }
  }, [view, router])

  return (
    <div className="min-h-full flex-1 bg-slate-50 dark:bg-slate-900 p-8 flex items-center justify-center text-sm font-semibold text-slate-500">
      Redirection vers les statistiques dédiées...
    </div>
  )
}

export default function StatistiquesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-full flex-1 bg-slate-50 dark:bg-slate-900 p-8 flex items-center justify-center text-sm font-semibold text-slate-500">
          Chargement du module statistiques...
        </div>
      }
    >
      <StatistiquesDispatcher />
    </Suspense>
  )
}
