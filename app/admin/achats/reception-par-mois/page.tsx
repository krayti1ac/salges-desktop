'use client'
// app/admin/achats/reception-par-mois/page.tsx

import { Suspense, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

function ReceptionParMoisRedirectContent() {
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    // Redirection automatique et transparente vers le Hub Unifié (F32 Hub)
    const annee = searchParams.get('annee')
    const choix = searchParams.get('choix')
    let target = '/admin/achats/recap?type=reception_mois'
    if (annee) target += `&annee=${encodeURIComponent(annee)}`
    if (choix) target += `&choix=${encodeURIComponent(choix)}`
    router.replace(target)
  }, [router, searchParams])

  return (
    <div className="min-h-full flex-1 flex items-center justify-center bg-slate-50 p-8 text-center text-slate-600 font-bold">
      Redirection vers le Hub Unifié des États d&apos;Achats (Matrice 12 Mois)...
    </div>
  )
}

export default function ReceptionParMoisRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-full flex-1 flex items-center justify-center bg-slate-50 p-8 text-center text-slate-600 font-bold">
          Chargement...
        </div>
      }
    >
      <ReceptionParMoisRedirectContent />
    </Suspense>
  )
}
