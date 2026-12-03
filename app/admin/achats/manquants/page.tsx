'use client'
// app/admin/achats/manquants/page.tsx

import React, { useState, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import F32RecapManquantsModal from '@/components/achats/F32RecapManquantsModal'
import { Button } from '@/components/ui/button'
import { ArrowLeft, RefreshCw } from 'lucide-react'

function RecapManquantsContent() {
  const router = useRouter()
  const [modalOpen, setModalOpen] = useState(true)

  return (
    <div className="min-h-full flex-1 bg-slate-100 flex flex-col">
      <F32RecapManquantsModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false)
          router.push('/admin/achats')
        }}
      />

      {!modalOpen && (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <h2 className="text-xl font-bold text-slate-800 mb-2">
            État des Manquants Réceptions
          </h2>
          <p className="text-sm text-slate-600 mb-4">
            Le formulaire de paramétrage des manquants est fermé.
          </p>
          <div className="flex items-center gap-3">
            <Button
              onClick={() => setModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Rouvrir le formulaire
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push('/admin/achats')}
              className="font-semibold"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Retour aux Achats
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function AdminAchatsManquantsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center">Chargement de l'état des manquants...</div>}>
      <RecapManquantsContent />
    </Suspense>
  )
}

