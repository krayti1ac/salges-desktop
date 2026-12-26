'use client'

import React, { Suspense, useCallback } from 'react'
import { Warehouse } from 'lucide-react'
import { useRouter } from 'next/navigation'

import { useAdminInventoryController } from '@/hooks/useAdminInventoryController'
import { InventoryModeTabsBar } from '@/components/admin/inventory/InventoryModeTabsBar'
import { InventoryCycleAndFiltersHeader } from '@/components/admin/inventory/InventoryCycleAndFiltersHeader'
import { InventoryTable } from '@/components/admin/inventory/InventoryTable'
import { InventorySummaryStatsBar } from '@/components/admin/inventory/InventorySummaryStatsBar'
import SmartStockRadarPanel from '@/components/admin/inventory/SmartStockRadarPanel'
import {
  InventoryFrigoModal,
  InventorySituationMatiereModal,
  InventoryRedressementModal,
  InventoryAbimesModal,
  InventoryComparisonView,
  InventoryRecalculeWindow,
  InventoryModificationsWindow,
} from '@/components/admin/inventory/InventoryLazyModals'

function InventoryManagerContent() {
  const router = useRouter()
  const ctrl = useAdminInventoryController()

  const closeToReference = useCallback(() => ctrl.setActiveMode('reference'), [ctrl])
  const resetFilters = useCallback(() => {
    ctrl.setSearchTerm('')
    ctrl.setSelectedFamilleFilter('ALL')
    ctrl.setOnlyDiscrepancies(false)
  }, [ctrl])

  const tabsBar = (
    <InventoryModeTabsBar
      activeMode={ctrl.activeMode}
      onModeChange={ctrl.setActiveMode}
      onRecalculate={ctrl.handleStartRecalcule}
      router={router}
    />
  )

  // RADAR STOCK INTELLIGENT (Réservations Préventes + Commande Suggérée + Dormant & Marges)
  if (ctrl.activeMode === 'radar') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans overflow-hidden">
        <div className="bg-white border border-slate-300 px-3 py-1.5 mb-2 rounded-xs">{tabsBar}</div>
        <SmartStockRadarPanel stockItems={ctrl.items} onClose={closeToReference} />
      </div>
    )
  }

  // MODES MODAUX MS ACCESS INTÉGRÉS (H15, F45, F47, F46)
  if (ctrl.activeMode === 'frigo') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans">
        <div className="bg-white border border-slate-300 px-3 py-1.5 mb-2 rounded-xs">{tabsBar}</div>
        <InventoryFrigoModal isOpen={true} onClose={closeToReference} />
      </div>
    )
  }

  if (ctrl.activeMode === 'situation_matiere' || ctrl.activeMode === 'emballages') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans">
        <div className="bg-white border border-slate-300 px-3 py-1.5 mb-2 rounded-xs">{tabsBar}</div>
        <InventorySituationMatiereModal
          isOpen={true}
          onClose={closeToReference}
          initialDate={ctrl.cycleInfo.dateActuelleFR}
        />
      </div>
    )
  }

  if (ctrl.activeMode === 'redressement') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans">
        <div className="bg-white border border-slate-300 px-3 py-1.5 mb-2 rounded-xs">{tabsBar}</div>
        <InventoryRedressementModal isOpen={true} onClose={closeToReference} />
      </div>
    )
  }

  if (ctrl.activeMode === 'abimes') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans">
        <div className="bg-white border border-slate-300 px-3 py-1.5 mb-2 rounded-xs">{tabsBar}</div>
        <InventoryAbimesModal isOpen={true} onClose={closeToReference} />
      </div>
    )
  }

  if (ctrl.activeMode === 'comparaison') {
    return (
      <InventoryComparisonView
        cycleInfo={ctrl.cycleInfo}
        effectiveVeilleDateISO={ctrl.effectiveVeilleDateISO}
        tabsBar={tabsBar}
        onClose={closeToReference}
      />
    )
  }

  if (ctrl.activeMode === 'recalcule') {
    return (
      <InventoryRecalculeWindow
        cycleInfo={ctrl.cycleInfo}
        recalcProgress={ctrl.recalcProgress}
        isRecalculating={ctrl.isRecalculating}
        tabsBar={tabsBar}
        onRecalculate={ctrl.handleStartRecalcule}
        onClose={closeToReference}
      />
    )
  }

  if (ctrl.activeMode === 'modifications') {
    return (
      <InventoryModificationsWindow
        savedInventories={ctrl.savedInventories}
        selectedInvNumber={ctrl.selectedInvNumber}
        onSelectedInvNumberChange={ctrl.setSelectedInvNumber}
        invNumberInput={ctrl.invNumberInput}
        onInvNumberInputChange={ctrl.setInvNumberInput}
        mInvRows={ctrl.mInvRows}
        onMInvRowsChange={ctrl.setMInvRows}
        newArticleSelect={ctrl.newArticleSelect}
        onNewArticleSelectChange={ctrl.handleAddMInvArticle}
        mInvArticleOptions={ctrl.mInvArticleOptions}
        tabsBar={tabsBar}
        onClose={closeToReference}
      />
    )
  }

  // ÉCRAN PRINCIPAL : RAPPROCHEMENT STOCK UNIFIÉ (H15 × F45 × YOCOM)
  return (
    <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none overflow-hidden">
      <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
        <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex items-center justify-between select-none">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs font-extrabold text-sky-900 flex items-center gap-1.5">
              <Warehouse className="w-4 h-4 text-sky-700" />
              {ctrl.activeMode === 'valorisation'
                ? 'Valorisation du Stock (PA PMP, PV & Marges)'
                : 'Centre de Stock Unifié (Frigo × Récupérés Soir × Situation Matière)'}
            </span>
            {tabsBar}
          </div>
          <button
            type="button"
            onClick={() => router.push('/admin')}
            className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]"
          >
            ✕
          </button>
        </div>

        <InventoryCycleAndFiltersHeader
          calendarConfig={ctrl.calendarConfig}
          onUpdateCalendarConfig={ctrl.handleUpdateCalendarConfig}
          cycleInfo={ctrl.cycleInfo}
          inventoryDate={ctrl.inventoryDate}
          onInventoryDateChange={ctrl.setInventoryDate}
          effectiveVeilleDateISO={ctrl.effectiveVeilleDateISO}
          manualVeilleOverride={ctrl.manualVeilleOverride}
          onManualVeilleOverrideChange={ctrl.setManualVeilleOverride}
          selectedLocation={ctrl.selectedLocation}
          onSelectedLocationChange={ctrl.setSelectedLocation}
          onRolloverToNextWorkingDay={ctrl.handleRolloverToNextWorkingDay}
          onModeChange={ctrl.setActiveMode}
          onAlignTheoriqueOnPhysique={ctrl.handleAlignTheoriqueOnPhysique}
          searchTerm={ctrl.searchTerm}
          onSearchChange={ctrl.setSearchTerm}
          selectedFamilleFilter={ctrl.selectedFamilleFilter}
          onFamilleFilterChange={ctrl.setSelectedFamilleFilter}
          onlyDiscrepancies={ctrl.onlyDiscrepancies}
          onDiscrepanciesChange={ctrl.setOnlyDiscrepancies}
          displayUnitMode={ctrl.displayUnitMode}
          onDisplayUnitModeChange={ctrl.setDisplayUnitMode}
          famillesList={ctrl.famillesList}
          itemsCount={ctrl.items.length}
          filteredCount={ctrl.filteredItems.length}
          summaryStats={ctrl.summaryStats}
          onResetFilters={resetFilters}
        />

        <div className="flex-1 bg-white p-2 flex flex-col overflow-hidden">
          <InventoryTable
            filteredItems={ctrl.filteredItems}
            displayUnitMode={ctrl.displayUnitMode}
            cycleInfo={ctrl.cycleInfo}
            onUpdateRowField={ctrl.handleUpdateRowField}
          />
          <InventorySummaryStatsBar
            filteredItems={ctrl.filteredItems}
            summaryStats={ctrl.summaryStats}
            cycleInfo={ctrl.cycleInfo}
            inventoryDate={ctrl.inventoryDate}
          />
        </div>
      </div>
    </div>
  )
}

export default function InventoryManagerPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-slate-500 font-sans">
          Chargement du centre de stock unifié...
        </div>
      }
    >
      <InventoryManagerContent />
    </Suspense>
  )
}
