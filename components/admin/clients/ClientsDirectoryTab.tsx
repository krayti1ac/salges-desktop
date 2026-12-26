'use client'

import React from 'react'
import { Search, FileSpreadsheet, Lock, Filter, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { ExcelColumnHeader } from '@/components/admin/ExcelTableFilter'
import {
  computeClientVisitStats,
  getCachedClientVisitEval,
  type AdminClientsController,
} from '@/hooks/useAdminClientsController'
import {
  CLIENT_TABLE_COLUMNS,
  DEFAULT_CLIENT_COL_WIDTHS,
  isClientClosed,
  type MdfFilter,
} from '@/lib/clients/admin-clients-utils'
import SmartChurnRadarCard from '@/components/admin/clients/SmartChurnRadarCard'

export function ClientsDirectoryTab({ c }: { c: AdminClientsController }) {
  const { isAr } = c

  return (
    <div className="space-y-2 pt-1">
      {/* Groupbox: Recherche */}
      <fieldset className="border border-[#a0bcd4] bg-[#f8fafc] p-2 rounded-xs">
        <legend className="px-1 text-xs font-semibold text-slate-800">Recherche</legend>

        <div className="grid grid-cols-12 gap-2 text-xs">
          <div className="col-span-12 flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-1">
              <span className="text-slate-700">Nom/Adresse/CIN/Secteur :</span>
              <input
                type="text"
                value={c.searchQuery}
                onChange={(e) => c.setSearchQuery(e.target.value)}
                placeholder="Filtrer..."
                className="w-48 h-6 px-2 border border-[#8faec7] bg-white rounded-xs font-bold text-sky-950"
              />
            </div>

            <div className="flex items-center gap-1">
              <span className="text-slate-700">Secteur :</span>
              <select
                value={c.searchSecteur}
                onChange={(e) => c.setSearchSecteur(e.target.value)}
                className="w-40 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
              >
                <option value="">(Tous les secteurs)</option>
                {c.effectiveSecteursList.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-slate-700">Vendeurs :</span>
              <select
                value={c.searchVendeur}
                onChange={(e) => c.setSearchVendeur(e.target.value)}
                className="w-40 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
              >
                <option value="">(Tous les vendeurs)</option>
                {c.commerciauxList.map((comm) => (
                  <option key={comm} value={comm}>
                    {comm}
                  </option>
                ))}
              </select>
            </div>

            {/* MDF Smart Filter */}
            <div className="flex items-center gap-1 bg-amber-50 px-2 py-0.5 border border-amber-300 rounded-xs">
              <span className="font-bold text-amber-900 text-[11px]">🧊 Frigo / MDF :</span>
              <select
                value={c.mdfFilter}
                onChange={(e) => c.setMdfFilter(e.target.value as MdfFilter)}
                className="h-6 px-1 border border-amber-400 bg-white rounded-xs font-semibold text-amber-950 text-xs cursor-pointer"
              >
                <option value="all">(Tous les clients)</option>
                <option value="mdf_eligible">
                  {isAr
                    ? '⭐ مؤهل لثلاجة جديدة (mdf_Avoir_Autres)'
                    : '⭐ Éligible nouveau frigo (mdf_Avoir_Autres)'}
                </option>
                <option value="mdf_contrat_non_rendu">
                  {isAr ? '⚠️ عقد غير مستلم (Contrat Non Rendu)' : '⚠️ Contrat Non Rendu'}
                </option>
                <option value="inactive_7j">
                  {isAr ? '⏳ منقطع > 7 أيام (Période > 7j)' : '⏳ Inactif > 7 jours (Période > 7j)'}
                </option>
              </select>
            </div>

            {/* Salmon Pink Search Action Bar with Big Magnifier */}
            <div
              onClick={() =>
                toast.info(`Recherche actualisée : ${c.filteredClients.length} clients trouvés.`)
              }
              className="flex-1 min-w-[60px] h-8 bg-[#f87171] hover:bg-[#ef4444] rounded-xs flex items-center justify-center cursor-pointer shadow-xs transition active:scale-95"
              title="Lancer la recherche"
            >
              <Search className="w-5 h-5 text-slate-900" />
            </div>
          </div>
        </div>
      </fieldset>

      {/* Separated Utility Action Bar */}
      <div className="bg-[#f8fafc] border border-[#a0bcd4] px-2.5 py-1 flex items-center justify-between gap-2 flex-wrap rounded-xs text-xs">
        <span className="text-[11px] font-semibold text-slate-600">
          Outils &amp; Actions Liste Clients
        </span>
        <div className="flex items-center gap-2.5">
          <label className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={c.isADetail}
              onChange={(e) => c.setIsADetail(e.target.checked)}
              className="accent-sky-600"
            />
            <span className="text-slate-700 text-[11px]">A.Detail</span>
          </label>

          <button
            type="button"
            onClick={() => {
              c.setActiveTab('maps')
              c.setShowListView(false)
            }}
            className="px-2 py-0.5 bg-white hover:bg-slate-50 border border-slate-300 rounded text-[11px] font-semibold text-slate-700 shadow-xs active:scale-95 cursor-pointer"
          >
            Carte(GPS)
          </button>

          <button
            type="button"
            onClick={c.handleExportClientsExcel}
            className="hover:opacity-80 px-2 py-0.5 bg-white hover:bg-emerald-50 border border-emerald-300 rounded flex items-center gap-1 text-[11px] font-semibold text-emerald-700 cursor-pointer active:scale-95"
            title="Exporter la liste des clients vers Excel"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Excel</span>
          </button>
        </div>
      </div>

      {/* Segmented Shop Status Separation Bar (Actifs vs Fermés) */}
      <div className="bg-white border border-[#8faec7] px-2 py-1.5 flex items-center justify-between gap-2 flex-wrap rounded-xs text-xs shadow-2xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-bold text-slate-700 mr-1">
            {isAr ? 'فرز المحلات :' : 'Tri Magasins :'}
          </span>
          <button
            type="button"
            onClick={() => c.setShopStatusFilter('ACTIF')}
            className={`px-2.5 py-1 rounded-xs font-bold border transition cursor-pointer flex items-center gap-1 ${
              c.shopStatusFilter === 'ACTIF'
                ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                : 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            <span>✅ {isAr ? 'الزبناء النشطون' : 'Clients Actifs'}</span>
            <span className="font-mono text-[11px] opacity-90">({c.shopStatusCounts.actif})</span>
          </button>
          <button
            type="button"
            onClick={() => c.setShopStatusFilter('FERME')}
            className={`px-2.5 py-1 rounded-xs font-bold border transition cursor-pointer flex items-center gap-1 ${
              c.shopStatusFilter === 'FERME'
                ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                : 'bg-rose-50 text-rose-900 border-rose-300 hover:bg-rose-100'
            }`}
          >
            <Lock className="w-3 h-3" />
            <span>{isAr ? 'محلات مغلقة' : 'Magasins Fermés'}</span>
            <span className="font-mono text-[11px] opacity-90">({c.shopStatusCounts.ferme})</span>
          </button>
          <button
            type="button"
            onClick={() => c.setShopStatusFilter('ALL')}
            className={`px-2.5 py-1 rounded-xs font-bold border transition cursor-pointer flex items-center gap-1 ${
              c.shopStatusFilter === 'ALL'
                ? 'bg-sky-700 text-white border-sky-800 shadow-xs'
                : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            <span>🌐 {isAr ? 'الكل' : 'Tous'}</span>
            <span className="font-mono text-[11px] opacity-90">({c.shopStatusCounts.total})</span>
          </button>
        </div>
        {c.shopStatusFilter === 'ACTIF' && c.shopStatusCounts.ferme > 0 && (
          <span className="text-[11px] font-semibold text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-xs">
            🔒 {c.shopStatusCounts.ferme}{' '}
            {isAr
              ? 'محل مغلق مفروز ومستبعد من الزبناء النشطين'
              : 'client(s) fermé(s) séparé(s) des actifs'}
          </span>
        )}
      </div>

      {c.matchingClosedInSearchCount > 0 && (
        <div className="bg-rose-50 border border-rose-300 text-rose-900 px-3 py-1 rounded-xs flex items-center justify-between gap-2 text-xs font-medium">
          <span>
            🔒 <strong>{c.matchingClosedInSearchCount}</strong>{' '}
            {isAr
              ? 'محل مغلق يطابق بحثك في قائمة المحلات المغلقة'
              : 'client(s) fermé(s) correspondent à votre recherche'}
          </span>
          <button
            type="button"
            onClick={() => c.setShopStatusFilter('FERME')}
            className="px-2.5 py-0.5 bg-rose-700 hover:bg-rose-800 text-white rounded-xs font-bold cursor-pointer"
          >
            {isAr ? 'عرض المحلات المغلقة' : 'Voir Magasins Fermés'}
          </button>
        </div>
      )}

      {/* Agence Selector Bar */}
      <div className="bg-[#fecdd3] border border-red-200 px-2 py-1 flex items-center justify-between rounded-xs text-xs">
        <span className="text-[11px] text-slate-700">
          {c.filteredClients.length} clients affichés sur {c.clients.length} au total
        </span>
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-800">Agence :</span>
          <select
            value={c.selectedAgence}
            onChange={(e) => c.setSelectedAgence(e.target.value)}
            className="bg-white border border-[#8faec7] px-2 py-0.5 rounded-xs text-xs font-bold text-sky-950 cursor-pointer"
          >
            <option value="">(Toutes les agences)</option>
            {c.availableAgencies.map((ag) => (
              <option key={ag} value={ag}>
                {ag}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Notification when results exist in other agencies */}
      {c.matchingOtherAgenciesCount > 0 && (
        <div className="bg-amber-100 border border-amber-300 text-amber-900 px-3 py-1.5 rounded-xs flex items-center justify-between gap-2 text-xs font-medium">
          <span>
            💡 <strong>{c.matchingOtherAgenciesCount} client(s)</strong> correspondant à votre
            recherche se trouvent dans d&apos;autres agences.
          </span>
          <button
            type="button"
            onClick={() => c.setSelectedAgence('')}
            className="px-2.5 py-0.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded text-[11px] cursor-pointer shadow-xs transition active:scale-95 shrink-0"
          >
            Afficher (Toutes les agences)
          </button>
        </div>
      )}

      {/* Active Filters & Sorts Bar */}
      {c.clientActiveFiltersCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200 rounded-xs mb-1 text-xs">
          <span className="font-bold text-amber-900 flex items-center gap-1">
            <Filter className="w-3 h-3 fill-amber-600 text-amber-600" />
            Filtres actifs ({c.clientActiveFiltersCount}) :
          </span>

          {c.clientSortState && (
            <span className="inline-flex items-center gap-1 bg-white border border-amber-300 rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
              Tri:{' '}
              {CLIENT_TABLE_COLUMNS.find((col) => col.id === c.clientSortState?.columnId)?.label ||
                c.clientSortState.columnId}{' '}
              ({c.clientSortState.direction === 'asc' ? 'A-Z' : 'Z-A'})
              <button
                type="button"
                onClick={() => c.setClientSortState(null)}
                className="hover:text-red-600 font-bold ml-0.5"
              >
                ✕
              </button>
            </span>
          )}

          {Object.entries(c.clientColumnFilters).map(([k, v]) => {
            if (!v) return null
            const colDef = CLIENT_TABLE_COLUMNS.find((col) => col.id === k)
            return (
              <span
                key={k}
                className="inline-flex items-center gap-1 bg-white border border-amber-300 rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-700"
              >
                {colDef?.label || k} : {v.length} valeur(s)
                <button
                  type="button"
                  onClick={() => c.handleClientApplyFilter(k, null)}
                  className="hover:text-red-600 font-bold ml-0.5"
                >
                  ✕
                </button>
              </span>
            )
          })}

          <button
            type="button"
            onClick={c.handleClientResetAllFilters}
            className="flex items-center gap-1 text-[11px] font-bold text-red-600 hover:text-red-800 hover:underline ml-auto cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Effacer tous les filtres
          </button>
        </div>
      )}

      {/* Smart Client Churn Radar (Collapsible Strip) */}
      <SmartChurnRadarCard
        clients={c.clients}
        getVisitStats={computeClientVisitStats}
        onSelectClient={(row) => {
          c.handleSelectClient(row)
          c.setShowListView(false)
        }}
        isAr={isAr}
      />

      {/* DataGrid */}
      <div className="border border-[#8faec7] bg-white rounded-xs overflow-auto max-h-[300px]">
        <table className="w-full text-left border-collapse text-xs font-mono" suppressHydrationWarning>
          <thead className="bg-[#e2ecf5] border-b border-[#8faec7] text-slate-700 sticky top-0 font-medium">
            <tr>
              <th
                className="w-6 border-r border-[#cbd5e1] p-1 text-center bg-[#e2ecf5]"
                suppressHydrationWarning
              ></th>
              {CLIENT_TABLE_COLUMNS.map((col) => (
                <ExcelColumnHeader
                  key={col.id}
                  column={col}
                  width={c.clientColWidths[col.id] || DEFAULT_CLIENT_COL_WIDTHS[col.id] || col.minWidth || 100}
                  onResize={c.handleClientResizeColumn}
                  sortState={c.clientSortState}
                  onSort={c.handleClientSort}
                  distinctValues={c.clientDistinctValuesMap[col.id]?.values || []}
                  valueCounts={c.clientDistinctValuesMap[col.id]?.counts || {}}
                  selectedFilterValues={c.clientColumnFilters[col.id]}
                  onApplyFilter={col.filterable !== false ? c.handleClientApplyFilter : undefined}
                  align={col.align}
                />
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {c.filteredClients.length === 0 ? (
              <tr>
                <td
                  colSpan={CLIENT_TABLE_COLUMNS.length + 1}
                  className="py-8 text-center text-slate-500 font-sans"
                >
                  {c.shopStatusFilter === 'FERME'
                    ? isAr
                      ? 'لا توجد محلات مصنفة كمغلقة حالياً.'
                      : 'Aucun magasin fermé enregistré dans cette sélection.'
                    : isAr
                      ? 'لا توجد نتائج مطابقة للبحث.'
                      : 'Aucun client ne correspond aux filtres sélectionnés.'}
                </td>
              </tr>
            ) : (
              c.filteredClients.slice(0, c.visibleClientsLimit).map((row) => {
                const isSelected = row.id === c.selectedId
                const getWidth = (id: string) =>
                  `${c.clientColWidths[id] || DEFAULT_CLIENT_COL_WIDTHS[id] || 100}px`
                const visitStats = computeClientVisitStats(row)
                return (
                  <tr
                    key={row.id}
                    onClick={() => {
                      c.handleSelectClient(row)
                      c.setShowListView(false)
                    }}
                    className={`cursor-pointer transition ${
                      isSelected
                        ? isClientClosed(row)
                          ? 'bg-rose-100 font-bold text-rose-950'
                          : 'bg-[#dbeafe] font-bold text-sky-950'
                        : isClientClosed(row)
                          ? 'bg-rose-50/45 hover:bg-rose-50 text-slate-500'
                          : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <td className="border-r border-[#cbd5e1] p-1 text-center text-[10px] text-sky-700">
                      {isSelected ? '▶' : ''}
                    </td>
                    <td
                      style={{ width: getWidth('dateCreation') }}
                      className="border-r border-[#cbd5e1] px-2 py-1 font-sans text-slate-500 truncate"
                    >
                      {row.dateCreation}
                    </td>
                    <td
                      style={{ width: getWidth('selected') }}
                      className="border-r border-[#cbd5e1] px-1 py-1 text-center"
                    >
                      <input
                        type="checkbox"
                        checked={row.selected}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const checked = e.target.checked
                          const updated = c.clients.map((item) =>
                            item.id === row.id ? { ...item, selected: checked } : item
                          )
                          c.saveClientsToStorage(updated)
                        }}
                        className="accent-sky-600"
                      />
                    </td>
                    <td
                      style={{ width: getWidth('code') }}
                      className="border-r border-[#cbd5e1] px-2 py-1 font-bold text-sky-900 truncate"
                    >
                      {row.code}
                    </td>
                    <td
                      style={{ width: getWidth('qrCode') }}
                      className="border-r border-[#cbd5e1] px-2 py-1 text-slate-600 truncate"
                    >
                      {row.qrCode || '-'}
                    </td>
                    <td
                      style={{ width: getWidth('nom') }}
                      className={`border-r border-[#cbd5e1] px-2 py-1 font-sans font-bold truncate ${
                        isClientClosed(row) ? 'line-through text-rose-800' : 'text-slate-900'
                      }`}
                    >
                      {row.nom}
                      {row.fridge_number && (
                        <span className="ml-1 px-1 rounded-xs bg-cyan-100 text-cyan-800 text-[10px] font-mono font-normal">
                          🧊 {row.fridge_number}
                        </span>
                      )}
                    </td>
                    <td
                      style={{ width: getWidth('statutMagasin') }}
                      className="border-r border-[#cbd5e1] px-1.5 py-1 text-center font-sans"
                    >
                      {isClientClosed(row) ? (
                        <span
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300"
                          title={row.motifFermeture || (isAr ? 'محل مغلق نهائياً' : 'Magasin fermé')}
                        >
                          <Lock className="w-2.5 h-2.5" />
                          {isAr ? 'مغلق' : 'Fermé'}
                        </span>
                      ) : (
                        <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                          {isAr ? '🟢 نشط' : '🟢 Actif'}
                        </span>
                      )}
                    </td>
                    <td
                      style={{ width: getWidth('statut') }}
                      className="border-r border-[#cbd5e1] px-1.5 py-1 text-center font-sans"
                    >
                      {(() => {
                        if (isClientClosed(row)) {
                          return (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                              🔒 {isAr ? 'مغلق' : 'Fermé'}
                            </span>
                          )
                        }
                        const visitEval = getCachedClientVisitEval(row)
                        if (visitEval.isVisitedToday) {
                          return (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                              ✅ Visité
                            </span>
                          )
                        }
                        if (visitEval.isOverdue) {
                          return (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800 border border-red-300 animate-pulse">
                              🚨 Retard ({visitEval.daysSinceLastVisit}j)
                            </span>
                          )
                        }
                        if (visitEval.isScheduledToday) {
                          return (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                              📅 Aujourd’hui
                            </span>
                          )
                        }
                        return (
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] text-slate-500 bg-slate-100">
                            {visitEval.scheduledDaysLabelsFr.join(', ')}
                          </span>
                        )
                      })()}
                    </td>
                    <td
                      style={{ width: getWidth('dernierVisite') }}
                      className="border-r border-[#cbd5e1] px-1.5 py-1 text-center font-mono text-[11px] font-semibold text-slate-800"
                    >
                      {visitStats.dernierVisite}
                    </td>
                    <td
                      style={{ width: getWidth('frequence') }}
                      className="border-r border-[#cbd5e1] px-1.5 py-1 text-center font-sans"
                    >
                      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                        {visitStats.frequence}j/sem
                      </span>
                    </td>
                    <td
                      style={{ width: getWidth('prixType') }}
                      className="border-r border-[#cbd5e1] px-1.5 py-1 text-center"
                    >
                      {row.prixType}
                    </td>
                    <td
                      style={{ width: getWidth('tel') }}
                      className="border-r border-[#cbd5e1] px-2 py-1 text-slate-600 truncate"
                    >
                      {row.tel}
                    </td>
                    <td
                      style={{ width: getWidth('adresse') }}
                      className="border-r border-[#cbd5e1] px-2 py-1 font-sans text-slate-700 truncate"
                    >
                      {row.adresse}
                    </td>
                    <td
                      style={{ width: getWidth('_if') }}
                      className="border-r border-[#cbd5e1] px-2 py-1 text-slate-500 truncate"
                    >
                      {row.ifCode}
                    </td>
                    <td
                      style={{ width: getWidth('secteur') }}
                      className="border-r border-[#cbd5e1] px-2 py-1 font-sans text-slate-700 truncate"
                    >
                      {row.secteur}
                    </td>
                    <td
                      style={{ width: getWidth('commerciale') }}
                      className="border-r border-[#cbd5e1] px-2 py-1 font-sans text-slate-600 truncate"
                    >
                      {row.commerciale}
                    </td>
                    <td
                      style={{ width: getWidth('agence') }}
                      className="border-r border-[#cbd5e1] px-2 py-1 font-sans font-semibold text-sky-900 truncate"
                    >
                      {row.agence || row.vendeur || '-'}
                    </td>
                    <td
                      style={{ width: getWidth('cin') }}
                      className="px-2 py-1 text-slate-500 truncate"
                    >
                      {row.cin}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
        {c.filteredClients.length > c.visibleClientsLimit && (
          <div className="bg-[#e2ecf5] border-t border-[#8faec7] px-3 py-1.5 flex items-center justify-between text-xs font-sans">
            <span className="text-slate-700 font-semibold">
              Affichage rapide : <b>{c.visibleClientsLimit}</b> sur{' '}
              <b>{c.filteredClients.length}</b> clients
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => c.setVisibleClientsLimit((prev) => prev + 250)}
                className="px-2.5 py-0.5 bg-white hover:bg-sky-50 border border-[#8faec7] rounded-xs font-bold text-sky-900 shadow-2xs cursor-pointer"
              >
                Afficher +250 clients
              </button>
              <button
                type="button"
                onClick={() => c.setVisibleClientsLimit(c.filteredClients.length)}
                className="px-2.5 py-0.5 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-xs font-bold shadow-2xs cursor-pointer"
              >
                Tout afficher ({c.filteredClients.length})
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default ClientsDirectoryTab
