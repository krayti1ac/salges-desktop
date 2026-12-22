'use client'

import React, { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { useLanguage } from '@/lib/context/LanguageContext'
import { useAdminSalesController, type SalesChannel } from '@/hooks/useAdminSalesController'
import { SalesHubHeader } from '@/components/admin/sales/SalesHubHeader'
import { FilterBar } from '@/components/admin/sales/FilterBar'
import { ConsultationsTableSection, SalesTableSection } from '@/components/admin/sales/SalesTableSection'
import { SaisieControlsSection } from '@/components/admin/sales/SaisieControlsSection'
import { MVenteSection } from '@/components/admin/sales/MVenteSection'
import { SaleDetailsAndPrintModal } from '@/components/admin/sales/SaleDetailsAndPrintModal'

function SalesContent() {
  const searchParams = useSearchParams()
  const { isAr } = useLanguage()
  const modeParam = searchParams.get('mode') || 'reference'

  const isConsultations = modeParam === 'consultations'
  const isModifications = modeParam === 'modifications'
  const isDirectSupplier = modeParam === 'direct_supplier'
  const effectiveEntryMode = isDirectSupplier ? 'reference' : modeParam
  const channelParam = (searchParams.get('channel') as SalesChannel) || (isDirectSupplier ? 'depot' : 'all')

  const ctx = useAdminSalesController(channelParam, isDirectSupplier)

  return (
    <div className="flex flex-col h-full bg-[#cbd5e1]/40 text-slate-800 text-xs font-sans select-none pb-2">
      <div className="bg-[#edf3f8] border border-slate-400 rounded-md shadow-lg overflow-hidden flex flex-col flex-1">
        {isConsultations ? (
          <>
            <SalesHubHeader title="SALGES — Centre des Ventes (Consultations BLs)" activeTabId="consult" />
            <div className="p-3 flex flex-col flex-1 gap-1.5 overflow-auto">
              <FilterBar ctx={ctx} isAr={isAr} />
              <ConsultationsTableSection ctx={ctx} />
            </div>
          </>
        ) : isModifications ? (
          <>
            <SalesHubHeader title="SALGES — Centre des Ventes & Modifications" activeTabId="modif" />
            <MVenteSection ctx={ctx} />
          </>
        ) : (
          <>
            <SalesHubHeader title="SALGES — Centre des Ventes (Saisie BL Vente)" activeTabId="saisie" />
            <SaisieControlsSection ctx={ctx} isAr={isAr} />
            <SalesTableSection ctx={ctx} effectiveEntryMode={effectiveEntryMode} />
          </>
        )}

        <SaleDetailsAndPrintModal
          activeConsultBl={ctx.activeConsultBl}
          consultDetailModalOpen={ctx.consultDetailModalOpen}
          setConsultDetailModalOpen={ctx.setConsultDetailModalOpen}
          consultOptionsModalOpen={ctx.consultOptionsModalOpen}
          setConsultOptionsModalOpen={ctx.setConsultOptionsModalOpen}
        />
      </div>
    </div>
  )
}

export default function SalesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement du module Ventes...</div>}>
      <SalesContent />
    </Suspense>
  )
}
