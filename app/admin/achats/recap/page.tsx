'use client'
// app/admin/achats/recap/page.tsx

import React, { Suspense, useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import F32RecapReceptionsModal, { RecapReportType } from '@/components/achats/F32RecapReceptionsModal'
import F32RecapRistournesAccessForm from '@/components/achats/F32RecapRistournesAccessForm'
import { Button } from '@/components/ui/button'
import { ArrowLeft, ShoppingBag, Layers, FileSpreadsheet, FileBarChart2 } from 'lucide-react'

function RecapReceptionsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialType = (searchParams.get('type') as RecapReportType) || 'famille'
  const [activeView, setActiveView] = useState<'hub' | 'ristournes'>(
    searchParams.get('type') === 'ristournes' || searchParams.get('tab') === 'ristournes'
      ? 'ristournes'
      : 'hub'
  )

  useEffect(() => {
    if (searchParams.get('type') === 'ristournes' || searchParams.get('tab') === 'ristournes') {
      setActiveView('ristournes')
    }
  }, [searchParams])

  return (
    <div className="min-h-full flex-1 bg-slate-50 dark:bg-[#090d16] p-3 sm:p-4 space-y-3 print:p-0 print:bg-white print:space-y-0">
      {/* Compact Top Navigation Bar */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-2.5 bg-white dark:bg-[#0f172a] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push('/admin/achats')}
            className="cursor-pointer font-bold text-xs h-8 bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
            Retour aux Réceptions
          </Button>
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 pl-1">
            <span className="font-semibold text-slate-600">Achats</span>
            <span className="text-slate-300">/</span>
            <span className="font-bold text-[#0f172a] dark:text-slate-100">
              États &amp; Récapitulatifs F32
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={activeView === 'hub' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveView('hub')}
            className={`cursor-pointer text-xs font-semibold h-8 ${
              activeView === 'hub'
                ? 'bg-[#0f172a] hover:bg-[#1e293b] text-white border-[#0f172a]'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <FileBarChart2 className="w-3.5 h-3.5 mr-1.5" />
            Hub Général Achats
          </Button>

          <Button
            variant={activeView === 'ristournes' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveView('ristournes')}
            className={`cursor-pointer text-xs font-semibold h-8 ${
              activeView === 'ristournes'
                ? 'bg-blue-700 hover:bg-blue-800 text-white border-blue-700'
                : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5" />
            Ristournes par Gamme
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push('/admin/achats')}
            className="cursor-pointer text-xs font-semibold h-8 bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
          >
            <ShoppingBag className="w-3.5 h-3.5 mr-1.5 text-blue-600" />
            Gestion des BL
          </Button>
        </div>
      </div>

      {/* Embedded View: either F32RecapReceptionsModal or F32RecapRistournesAccessForm */}
      {activeView === 'ristournes' ? (
        <div className="rounded-2xl overflow-hidden border border-slate-300 shadow-md bg-[#ece9d8]">
          <F32RecapRistournesAccessForm onClose={() => setActiveView('hub')} />
        </div>
      ) : (
        <F32RecapReceptionsModal
          isOpen={true}
          isEmbedded={true}
          initialReportType={initialType}
          onClose={() => router.push('/admin/achats')}
        />
      )}
    </div>
  )
}

export default function AdminAchatsRecapPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-full flex-1 flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-8 text-center text-slate-600 font-bold">
          Chargement du Hub des États d'Achats...
        </div>
      }
    >
      <RecapReceptionsContent />
    </Suspense>
  )
}
