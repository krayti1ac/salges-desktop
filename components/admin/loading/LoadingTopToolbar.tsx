'use client'

import React from 'react'
import {
  BarChart3,
  ChevronDown,
  FileSpreadsheet,
  Package,
  Printer,
  Search,
  Target,
  TrendingUp,
  Truck,
} from 'lucide-react'
import type { useLoadingController } from '@/hooks/useLoadingController'
import type { LoadingDropdownMenu, LoadingViewTab } from '@/lib/loading/loading-utils'

export interface LoadingTopToolbarProps {
  controller: ReturnType<typeof useLoadingController>
}

interface DropdownOption {
  tab: LoadingViewTab
  label: string
  dividerBefore?: boolean
  sectionHeader?: string
}

const VENTES_ITEMS: DropdownOption[] = [
  { tab: 'journal_ventes', label: '📊 Journal des Ventes', sectionHeader: 'Journaux & Synthèses' },
  { tab: 'recap_ventes', label: '📑 Récapitulatif Ventes' },
  { tab: 'ventes_gammes', label: '📦 Ventes par Famille' },
  {
    tab: 'vente_tournee_f20',
    label: '📈 Ventes par Période',
    dividerBefore: true,
    sectionHeader: 'Périodes & Vendeurs',
  },
  { tab: 'ventes_tournee_mois', label: '📅 Ventes par Mois' },
  { tab: 'vente_chauffeur_f19', label: '👤 Ventes par Vendeur' },
]

const COMPARATIFS_ITEMS: DropdownOption[] = [
  { tab: 'comparatif_ventes_f50', label: '📈 Comparatif Global Ventes' },
  { tab: 'comparatif_ventes_f32d', label: '📊 Comparatif par Agence' },
  { tab: 'comparatif_ventes_f51', label: '📋 Comparatif par Catégorie' },
  { tab: 'ventes_grossiste_f203', label: '🏪 Ventes Grossistes & Marges' },
  { tab: 'variation_ca_tournee', label: "📊 Variation Chiffre d'Affaires" },
]

const RENDUS_ITEMS: DropdownOption[] = [
  { tab: 'journal_rendus', label: '📋 Journal des Rendus' },
  { tab: 'analyse_rendus', label: '🔍 Analyse des Rendus' },
  { tab: 'controle_emballages_f33', label: '📦 Contrôle des Casiers' },
]

const OBJECTIFS_ITEMS: DropdownOption[] = [
  { tab: 'comparatif_obj_achat_f70', label: '🎯 Comparatif Objectifs / Achats' },
  { tab: 'objectif_agence_f70', label: '🎯 Saisie Objectifs Agence' },
  { tab: 'edition_objectif_f70', label: '📄 Édition Rapport Objectif' },
  { tab: 'f80_objectif_tournee', label: '📝 Saisie & MàJ Objectifs Agences' },
  { tab: 'edition_objectif_tournee_e80', label: '📄 Édition Rapport Objectif Agence' },
  { tab: 'validation_objectif_tournee_f80', label: '🔒 Validation Objectifs Agences' },
  { tab: 'comparatif_obj_vente_tournee_f80', label: '📊 Comparatif Objectif / Vente Agence' },
  { tab: 'f81_generation_obj_tournee', label: '🚛 Génération Objectifs Agences' },
  { tab: 'commission_chauffeurs_f19', label: '💰 Commissions des Vendeurs', dividerBefore: true },
]

const TOURNEES_ITEMS: DropdownOption[] = [
  { tab: 'historique', label: '📅 Historique des Commandes' },
  { tab: 'f05_tournees', label: '🚚 Répertoire Agences & Secteurs' },
]

function NavDropdownMenu({
  id,
  label,
  icon,
  items,
  alignRight,
  widthClass,
  viewTab,
  openDropdown,
  onToggleDropdown,
  onSelectTab,
}: {
  id: Exclude<LoadingDropdownMenu, null>
  label: string
  icon: React.ReactNode
  items: DropdownOption[]
  alignRight?: boolean
  widthClass: string
  viewTab: LoadingViewTab
  openDropdown: LoadingDropdownMenu
  onToggleDropdown: (menu: LoadingDropdownMenu) => void
  onSelectTab: (tab: LoadingViewTab) => void
}) {
  const isGroupActive = items.some((it) => it.tab === viewTab)
  const isOpen = openDropdown === id

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => onToggleDropdown(isOpen ? null : id)}
        className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
          isGroupActive
            ? 'bg-blue-600 text-white shadow-xs'
            : 'text-slate-300 hover:text-white bg-slate-700/40 hover:bg-slate-700'
        }`}
      >
        {icon}
        <span>{label}</span>
        <ChevronDown className="w-3 h-3 text-slate-400" />
      </button>
      {isOpen && (
        <div
          className={`absolute ${alignRight ? 'right-0' : 'left-0'} top-full mt-1.5 ${widthClass} bg-slate-900 border border-slate-700 rounded-lg shadow-2xl p-1 z-50 text-xs flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-100`}
        >
          {items.map((item) => (
            <React.Fragment key={item.tab}>
              {item.dividerBefore && <div className="border-t border-slate-800 my-1" />}
              {item.sectionHeader && (
                <div className="px-2 py-0.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {item.sectionHeader}
                </div>
              )}
              <button
                type="button"
                onClick={() => onSelectTab(item.tab)}
                className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${
                  viewTab === item.tab
                    ? 'bg-blue-600 text-white font-bold'
                    : 'text-slate-200 hover:bg-slate-800'
                }`}
              >
                <span>{item.label}</span>
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  )
}

export const LoadingTopToolbar = React.memo(function LoadingTopToolbar({
  controller,
}: LoadingTopToolbarProps) {
  const {
    isAr,
    viewTab,
    setViewTab,
    openDropdown,
    setOpenDropdown,
    navDropdownRef,
    availableCarryover,
    handleApplyCarryoverToCurrentBon,
    handleExportExcel,
    handlePrintR15,
    bonsList,
    currentBonIndex,
    handleSelectBonIndex,
  } = controller

  const selectDirectTab = (tab: LoadingViewTab) => {
    setViewTab(tab)
    setOpenDropdown(null)
  }

  return (
    <>
      {/* BARRE SUPÉRIEURE DE SÉLECTION DU BON & MODE */}
      <div className="bg-slate-900 text-white px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <div
            ref={navDropdownRef}
            className="flex flex-wrap items-center gap-1.5 bg-slate-800/90 p-1 rounded-lg border border-slate-700"
          >
            <button
              type="button"
              onClick={() => selectDirectTab('f15_saisie')}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                viewTab === 'f15_saisie'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              📋 Chargement Agences
            </button>
            <button
              type="button"
              onClick={() => selectDirectTab('dechargement_soir')}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                viewTab === 'dechargement_soir'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              🔄 Déchargement &amp; Retours
            </button>
            <button
              type="button"
              onClick={() => selectDirectTab('cloture_vendeur_comptoir')}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                viewTab === 'cloture_vendeur_comptoir'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-amber-300 hover:text-white hover:bg-slate-700/60'
              }`}
              title="Clôture Quotidienne & Décharge Vendeur"
            >
              💼 Clôture Vendeur Express
            </button>
            <button
              type="button"
              onClick={() => selectDirectTab('synthese_ventes_periode')}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                viewTab === 'synthese_ventes_periode'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-indigo-300 hover:text-white hover:bg-slate-700/60'
              }`}
              title="Synthèse Périodique des Manques & Frais Vendeurs"
            >
              📅 Manques &amp; Frais Période
            </button>
            <button
              type="button"
              onClick={() => selectDirectTab('feuille_chargement')}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                viewTab === 'feuille_chargement'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              📄 Feuille de Chargement
            </button>
            <button
              type="button"
              onClick={() => selectDirectTab('r15_etat')}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                viewTab === 'r15_etat'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              🖨️ Bon A4
            </button>

            <div className="h-4 w-px bg-slate-700 mx-0.5" />

            <NavDropdownMenu
              id="ventes"
              label="Statistiques Ventes"
              icon={<BarChart3 className="w-3.5 h-3.5 text-sky-400" />}
              items={VENTES_ITEMS}
              widthClass="w-56"
              viewTab={viewTab}
              openDropdown={openDropdown}
              onToggleDropdown={setOpenDropdown}
              onSelectTab={selectDirectTab}
            />
            <NavDropdownMenu
              id="comparatifs"
              label="Comparatifs & Analyses"
              icon={<TrendingUp className="w-3.5 h-3.5 text-emerald-400" />}
              items={COMPARATIFS_ITEMS}
              widthClass="w-60"
              viewTab={viewTab}
              openDropdown={openDropdown}
              onToggleDropdown={setOpenDropdown}
              onSelectTab={selectDirectTab}
            />
            <NavDropdownMenu
              id="rendus"
              label="Rendus & Casiers"
              icon={<Package className="w-3.5 h-3.5 text-amber-400" />}
              items={RENDUS_ITEMS}
              widthClass="w-56"
              viewTab={viewTab}
              openDropdown={openDropdown}
              onToggleDropdown={setOpenDropdown}
              onSelectTab={selectDirectTab}
            />
            <NavDropdownMenu
              id="objectifs"
              label="Objectifs & Commissions"
              icon={<Target className="w-3.5 h-3.5 text-rose-400" />}
              items={OBJECTIFS_ITEMS}
              widthClass="w-64"
              viewTab={viewTab}
              openDropdown={openDropdown}
              onToggleDropdown={setOpenDropdown}
              onSelectTab={selectDirectTab}
            />
            <NavDropdownMenu
              id="tournees"
              label="Agences & Historique"
              icon={<Truck className="w-3.5 h-3.5 text-slate-300" />}
              items={TOURNEES_ITEMS}
              alignRight
              widthClass="w-56"
              viewTab={viewTab}
              openDropdown={openDropdown}
              onToggleDropdown={setOpenDropdown}
              onSelectTab={selectDirectTab}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {availableCarryover && (
            <button
              type="button"
              onClick={handleApplyCarryoverToCurrentBon}
              className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] rounded flex items-center gap-1 cursor-pointer shadow-xs animate-pulse"
              title={`Reporter le retour sain (${availableCarryover.vendeurNom || availableCarryover.vendeurCode} - ${availableCarryover.totalValeurDH.toLocaleString('fr-FR')} DH)`}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? `دمج مرتجع الأمس (${availableCarryover.totalValeurDH.toLocaleString('fr-FR')} DH)`
                  : `Importer retour veille (${availableCarryover.totalValeurDH.toLocaleString('fr-FR')} DH)`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[11px] rounded flex items-center gap-1 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() => handlePrintR15(150)}
            className="px-3 py-1 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[11px] rounded flex items-center gap-1 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimer Bon A4</span>
          </button>
        </div>
      </div>

      {/* 0.5 BARRE DE RECHERCHE RAPIDE INDÉPENDANTE (N° BON DE CHARGEMENT) */}
      <div className="bg-slate-800 border-b border-slate-700 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 print:hidden">
        <div className="flex items-center gap-2">
          <Search className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="text-[11px] text-amber-300 font-bold">
            Recherche Bon — N° Bon de Chargement :
          </span>
          <select
            value={currentBonIndex}
            onChange={(e) => handleSelectBonIndex(Number(e.target.value))}
            className="bg-yellow-100 text-slate-950 font-bold text-xs px-2 py-0.5 rounded border border-amber-400 cursor-pointer min-w-[320px]"
          >
            {bonsList.map((b, i) => (
              <option key={`${b.nCommande}-${i}`} value={i}>
                N° {b.nCommande} — {b.tourneeLabel} ({b.vendeurLabel}) [{b.dateCommande}]
              </option>
            ))}
          </select>
        </div>
        <span className="text-[11px] text-slate-300 font-mono">
          {bonsList.length} bon(s) disponible(s)
        </span>
      </div>
    </>
  )
})
