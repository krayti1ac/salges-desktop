'use client'

import React from 'react'
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  ChevronDown,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileBarChart2,
  FileSpreadsheet,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Target,
  Trash2,
  X,
} from 'lucide-react'
import { formatAmount, formatDate } from '@/lib/utils'
import F32RecapReceptionsModal from '@/components/achats/F32RecapReceptionsModal'
import F32ReceptionParMoisModal from '@/components/achats/F32ReceptionParMoisModal'
import F32RecapRistournesAccessForm from '@/components/achats/F32RecapRistournesAccessForm'
import F70ComparatifObjAchatAgenceAccessForm from '@/components/admin/F70ComparatifObjAchatAgenceAccessForm'
import {
  calcLineMontant,
  calcLineQteTotal,
  resolveLineRef,
} from '@/lib/achats/achats-page-utils'
import type { useAchatsController } from '@/hooks/useAchatsController'

export interface AchatsBottomToolbarAndModalsProps {
  controller: ReturnType<typeof useAchatsController>
}

export const AchatsBottomToolbarAndModals = React.memo(function AchatsBottomToolbarAndModals({
  controller,
}: AchatsBottomToolbarAndModalsProps) {
  const {
    fluxParam,
    achatsStatsRef,
    records,
    currentIndex,
    isEditing,
    isSaving,
    handleNavigation,
    applyPreparationEcran2,
    handleModifierClick,
    handleValiderClick,
    showStatsDropdown,
    setShowStatsDropdown,
    showReportModal,
    setShowReportModal,
    reportType,
    setReportType,
    recapModalConfig,
    setRecapModalConfig,
    showReceptionParMoisModal,
    setShowReceptionParMoisModal,
    showRistournesModal,
    setShowRistournesModal,
    showF70Modal,
    setShowF70Modal,
    agency,
    fournisseur,
    chauffeur,
    bonReception,
    nFacture,
    dateAchat,
    circuitUsine,
    lines,
    sharedArticlesMap,
    activeEmballageColumns,
    embRecus,
    embManque,
    summaryTotals,
  } = controller

  return (
    <>
      {/* 5. Sticky Bottom Toolbar */}
      <div className="sticky bottom-2 z-30 bg-white/95 dark:bg-slate-800/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-lg flex flex-wrap items-center justify-between gap-3 mt-auto">
        {/* Record Navigation */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleNavigation('Premier')}
            disabled={isEditing || records.length === 0}
            className="p-2 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-700/60 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 disabled:opacity-40 transition-colors cursor-pointer"
            title="Premier (|<)"
          >
            <ChevronFirst className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleNavigation('Precedent')}
            disabled={isEditing || records.length === 0}
            className="p-2 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-700/60 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 disabled:opacity-40 transition-colors cursor-pointer"
            title="Précédent (<)"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-mono">
            {records.length > 0 ? currentIndex + 1 : 0} / {records.length}
          </span>
          <button
            type="button"
            onClick={() => handleNavigation('Suivant')}
            disabled={isEditing || records.length === 0}
            className="p-2 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-700/60 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 disabled:opacity-40 transition-colors cursor-pointer"
            title="Suivant (>)"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleNavigation('Dernier')}
            disabled={isEditing || records.length === 0}
            className="p-2 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-700/60 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 disabled:opacity-40 transition-colors cursor-pointer"
            title="Dernier (>|)"
          >
            <ChevronLast className="w-4 h-4" />
          </button>
        </div>

        {/* CRUD & Reports Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => applyPreparationEcran2('Ajouter')}
            disabled={isEditing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-emerald-600" />
            <span>Ajouter</span>
          </button>

          <button
            type="button"
            onClick={handleModifierClick}
            disabled={isEditing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Edit3 className="w-4 h-4 text-amber-600" />
            <span>Modifier</span>
          </button>

          <button
            type="button"
            onClick={() => applyPreparationEcran2('Supprimer')}
            disabled={isEditing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-900 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Trash2 className="w-4 h-4 text-rose-600" />
            <span>Supprimer</span>
          </button>

          <button
            type="button"
            onClick={handleValiderClick}
            disabled={!isEditing || isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{isSaving ? 'Enregistrement...' : 'Valider & Enregistrer'}</span>
          </button>

          <button
            type="button"
            onClick={() => applyPreparationEcran2('Annuler')}
            disabled={!isEditing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Annuler</span>
          </button>

          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            disabled={isEditing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors disabled:opacity-50 cursor-pointer"
            title="Imprimer les états et rapports associés"
          >
            <Printer className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <span>Imprimer</span>
          </button>

          <div ref={achatsStatsRef} className="relative">
            <button
              type="button"
              onClick={() => setShowStatsDropdown(!showStatsDropdown)}
              disabled={isEditing}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800 transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
              title="Hub des rapports et statistiques d'achats"
            >
              <BarChart3 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Rapports &amp; Statistiques Achats</span>
              <ChevronDown className="w-3.5 h-3.5 text-indigo-500" />
            </button>

            {showStatsDropdown && (
              <div className="absolute right-0 bottom-full mb-1.5 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl p-1.5 z-50 text-xs flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  Analyses &amp; États Achats
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRecapModalConfig({ isOpen: true, initialType: 'article' })
                    setShowStatsDropdown(false)
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg flex items-center gap-2 hover:bg-indigo-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  <FileBarChart2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <div>
                    <div className="font-bold">Synthèse Périodique des Réceptions</div>
                    <div className="text-[10px] text-slate-400">Par Article, Famille &amp; Écarts</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowReceptionParMoisModal(true)
                    setShowStatsDropdown(false)
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg flex items-center gap-2 hover:bg-emerald-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <div className="font-bold">Réceptions par Mois (12 Mois)</div>
                    <div className="text-[10px] text-slate-400">Matrice annuelle par famille</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowRistournesModal(true)
                    setShowStatsDropdown(false)
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <div>
                    <div className="font-bold">État des Ristournes par Gamme</div>
                    <div className="text-[10px] text-slate-400">Calcul des remises et marges</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowF70Modal(true)
                    setShowStatsDropdown(false)
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg flex items-center gap-2 hover:bg-cyan-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  <Target className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  <div>
                    <div className="font-bold">Comparatif Objectifs vs Achats</div>
                    <div className="text-[10px] text-slate-400">Objectif agence Danone Nador</div>
                  </div>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => window.history.back()}
            disabled={isEditing}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Fermer</span>
          </button>
        </div>
      </div>

      {/* 6. Print Report Modal (E32 / E34 / STOCK) */}
      {showReportModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-4xl w-full p-6 text-slate-900 dark:text-white shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4 mb-4 print:hidden">
              <div className="flex items-center gap-2">
                <span className="font-bold text-xs text-slate-500 uppercase tracking-wider">
                  État :
                </span>
                <button
                  type="button"
                  onClick={() => setReportType('E32')}
                  className={`px-3 py-1.5 font-bold text-xs rounded-lg transition-all ${
                    reportType === 'E32'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  📄 Bon de Réception
                </button>
                <button
                  type="button"
                  onClick={() => setReportType('E34')}
                  className={`px-3 py-1.5 font-bold text-xs rounded-lg transition-all ${
                    reportType === 'E34'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  📑 Facture Réception
                </button>
                <button
                  type="button"
                  onClick={() => setReportType('STOCK')}
                  className={`px-3 py-1.5 font-bold text-xs rounded-lg transition-all ${
                    reportType === 'STOCK'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  📦 Mouvements de Stock
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowReportModal(false)
                    setRecapModalConfig({ isOpen: true, initialType: 'article' })
                  }}
                  className="px-3 py-1.5 font-bold text-xs rounded-lg transition-all bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800"
                >
                  📊 Hub États Périodiques
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4 py-1.5 rounded-lg text-xs shadow-xs transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold px-4 py-1.5 rounded-lg text-xs transition-colors"
                >
                  Fermer
                </button>
              </div>
            </div>

            <div className="text-black bg-white p-2">
              <div className="flex justify-between items-start border-b-2 border-slate-900 pb-3 mb-4">
                <div>
                  <h2 className="text-base font-black tracking-wide">
                    {reportType === 'E32' && 'ÉTAT : BON DE RÉCEPTION & COMMANDE'}
                    {reportType === 'E34' && 'ÉTAT : FACTURE RÉCEPTION & ACHAT'}
                    {reportType === 'STOCK' && 'ÉTAT : MOUVEMENTS DE STOCK & ENTRÉES DÉPÔT'}
                  </h2>
                  <p className="text-xs text-gray-800">
                    Société : <strong>SALGES</strong> | Agence : <strong>{agency}</strong>
                  </p>
                  <p className="text-xs text-gray-800">
                    Fournisseur : <strong>{fournisseur}</strong> | Vendeur :{' '}
                    <strong>{chauffeur}</strong>
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p className="font-bold">Bon Réception : {bonReception}</p>
                  <p className="font-bold">N° Facture : {nFacture}</p>
                  <p>Date : {formatDate(dateAchat)}</p>
                  <p className="text-[11px] text-gray-600">Circuit Usine : {circuitUsine}</p>
                </div>
              </div>

              <table className="w-full border-collapse border border-black text-xs mb-4">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-black px-2 py-1 text-left w-20">Ref</th>
                    <th className="border border-black px-2 py-1 text-left">Désignation Article</th>
                    <th className="border border-black px-2 py-1 text-center w-20">Emballage</th>
                    <th className="border border-black px-2 py-1 text-right w-16">Qté Emb</th>
                    <th className="border border-black px-2 py-1 text-right w-16">Unité</th>
                    <th className="border border-black px-2 py-1 text-right w-20 font-bold">
                      Qté Totale
                    </th>
                    {reportType === 'STOCK' ? (
                      <>
                        <th className="border border-black px-2 py-1 text-right w-24">
                          Type Mouvement
                        </th>
                        <th className="border border-black px-2 py-1 text-right w-24 font-bold">
                          Entrée Stock
                        </th>
                      </>
                    ) : (
                      <>
                        <th className="border border-black px-2 py-1 text-right w-20">P.U HT</th>
                        <th className="border border-black px-2 py-1 text-right w-20">Remise</th>
                        <th className="border border-black px-2 py-1 text-right w-24 font-bold">
                          Montant HT
                        </th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => {
                    const qteTotal = calcLineQteTotal(l)
                    const montant = calcLineMontant(l)
                    return (
                      <tr key={l.id} className="border-b border-gray-400">
                        <td className="border border-black px-2 py-1 font-mono font-bold text-sky-950">
                          {resolveLineRef(l, sharedArticlesMap) || l.articleCode || '-'}
                        </td>
                        <td className="border border-black px-2 py-1 font-bold">{l.articleName}</td>
                        <td className="border border-black px-2 py-1 text-center">{l.emballage}</td>
                        <td className="border border-black px-2 py-1 text-right">{l.qteEmb}</td>
                        <td className="border border-black px-2 py-1 text-right">{l.uniteEmb}</td>
                        <td className="border border-black px-2 py-1 text-right font-bold">
                          {qteTotal}
                        </td>
                        {reportType === 'STOCK' ? (
                          <>
                            <td className="border border-black px-2 py-1 text-right text-green-800 font-semibold">
                              ENTRÉE ACHAT
                            </td>
                            <td className="border border-black px-2 py-1 text-right font-bold text-green-900">
                              +{qteTotal}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="border border-black px-2 py-1 text-right">
                              {formatAmount(l.prixUnitaire)}
                            </td>
                            <td className="border border-black px-2 py-1 text-right">
                              {formatAmount(l.remise)}
                            </td>
                            <td className="border border-black px-2 py-1 text-right font-bold">
                              {formatAmount(montant)}
                            </td>
                          </>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {(reportType === 'E32' || reportType === 'STOCK') && (
                <div className="border border-black p-2.5 mb-4 bg-gray-50 text-xs">
                  <h4 className="font-bold text-[11px] uppercase mb-1.5 text-blue-950">
                    📦 Suivi Emballages &amp; Supports de Manutention
                  </h4>
                  <div className="grid grid-cols-6 gap-2 text-center border-t border-gray-400 pt-1.5">
                    {activeEmballageColumns.map((col) => (
                      <div key={`rpt-emb-${col.key}`} className="border border-gray-400 p-1 bg-white">
                        <p className="font-bold text-[10px] text-blue-900">{col.label}</p>
                        <p className="text-[11px]">
                          Reçus:{' '}
                          <strong>
                            {embRecus[col.key] || (col.key === 'paletteBois' ? 22 : 0)}
                          </strong>
                        </p>
                        <p className="text-[11px] text-red-700">
                          Manque: <strong>{embManque[col.key] || 0}</strong>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 text-xs border-t-2 border-black pt-3">
                <div className="space-y-1">
                  <p>
                    🚚 Circuit Usine : <strong>{circuitUsine}</strong>
                  </p>
                  <p>
                    📋 Total Références : <strong>{lines.length} articles</strong>
                  </p>
                </div>
                <div className="text-right space-y-1">
                  <p>
                    Total Remise HT : <strong>{formatAmount(summaryTotals.remise)} DH</strong>
                  </p>
                  <p className="text-sm font-bold bg-yellow-100 inline-block px-3 py-1 border border-black">
                    TOTAL NET HT : {formatAmount(summaryTotals.montant)} DH
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 text-xs mt-8 pt-4 border-t border-dashed border-gray-400 text-center">
                <div className="border border-gray-400 p-3 h-20">
                  <p className="font-bold underline">Visa Vendeur</p>
                </div>
                <div className="border border-gray-400 p-3 h-20">
                  <p className="font-bold underline">Visa Magasinier / Stock</p>
                </div>
                <div className="border border-gray-400 p-3 h-20">
                  <p className="font-bold underline">Visa Direction / Comptabilité</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. Consolidated Period Reports Hub (F32) */}
      <F32RecapReceptionsModal
        isOpen={recapModalConfig.isOpen}
        onClose={() => setRecapModalConfig((prev) => ({ ...prev, isOpen: false }))}
        initialFournisseur={fournisseur}
        initialChauffeur={chauffeur}
        initialDateDebut={dateAchat}
        initialDateFin={dateAchat}
        initialReportType={recapModalConfig.initialType}
      />

      {/* 8. Réception Par Mois Modal */}
      <F32ReceptionParMoisModal
        isOpen={showReceptionParMoisModal}
        onClose={() => setShowReceptionParMoisModal(false)}
        initialFournisseur={fournisseur}
      />

      {/* 9. État des Ristournes Par Gamme */}
      {showRistournesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4">
          <div className="w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-lg shadow-2xl bg-[#ece9d8]">
            <F32RecapRistournesAccessForm onClose={() => setShowRistournesModal(false)} />
          </div>
        </div>
      )}

      {/* 10. Comparatif Obj / Achat Agence (F70) */}
      {showF70Modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4">
          <div className="w-full max-w-5xl max-h-[94vh] overflow-y-auto rounded-lg shadow-2xl bg-[#ece9d8]">
            <F70ComparatifObjAchatAgenceAccessForm
              initialFluxMode={fluxParam === 'vente' ? 'vente' : 'achat'}
              onClose={() => setShowF70Modal(false)}
            />
          </div>
        </div>
      )}
    </>
  )
})
