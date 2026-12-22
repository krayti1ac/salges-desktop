'use client'

import React from 'react'
import { Sparkles, Calendar, ArrowRight } from 'lucide-react'
import type { InventoryCycleInfo } from '@/lib/inventory/admin-inventory-types'
import { formatDate } from '@/lib/utils'

interface InventoryComparisonViewProps {
  cycleInfo: InventoryCycleInfo
  effectiveVeilleDateISO: string
  tabsBar?: React.ReactNode
  onClose: () => void
}

export const InventoryComparisonView = React.memo(function InventoryComparisonView({
  cycleInfo,
  effectiveVeilleDateISO,
  tabsBar,
  onClose,
}: InventoryComparisonViewProps) {
  return (
    <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans overflow-auto">
      <div className="bg-white border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
        <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex items-center justify-between gap-2">
          {tabsBar ? (
            <div className="flex-1">{tabsBar}</div>
          ) : (
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xs font-extrabold text-sky-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-sky-700" />
                Comparaison Technique & Métier
              </span>
            </div>
          )}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onClose}
              className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="p-5 space-y-6 overflow-y-auto bg-slate-50 flex-1">
          {/* Bannière de Synthèse Architecturale */}
          <div className="bg-gradient-to-r from-sky-900 via-indigo-900 to-slate-900 text-white p-5 rounded-xl shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-cyan-300" />
                <h2 className="text-base font-extrabold tracking-wide">
                  Comparaison Technique &amp; Métier : Méthode Théorique vs Comptage Frigo &amp; Perpétuel
                </h2>
              </div>
              <p className="text-xs text-sky-100 max-w-3xl leading-relaxed">
                Intègre la règle d&apos;or du dépôt : <strong>L&apos;inventaire physique Frigo d&apos;aujourd&apos;hui devient le Stock Veille du prochain jour ouvré</strong>, les <strong>Récupérés Non Vendus ce soir</strong> s&apos;ajoutent en entrée demain, avec saut automatique du <strong>Jour de Repos Hebdomadaire (Vendredi modifiable)</strong> et des <strong>Vacances de l&apos;Aïd (3 ou 4 jours de repos)</strong>.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-lg shadow-xs cursor-pointer"
              >
                Ouvrir le Rapprochement Unifié →
              </button>
            </div>
          </div>

          {/* Encadré du Cycle Réel de Report : Jeudi -> Samedi & Vacances Aïd */}
          <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 shadow-xs space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-amber-700" />
                Règle du Cycle Continu du Frigo (Report Stock Veille + Récupérés Soir + Repos / Aïd)
              </span>
              <span className="px-2.5 py-0.5 bg-amber-200 text-amber-950 font-bold text-[11px] rounded-full">
                Jour de repos paramétrable + Congés Aïd (1 à 5+ jours)
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-[11px]">
              <div className="bg-white p-3 rounded-lg border border-amber-200">
                <div className="font-bold text-sky-900 mb-1">
                  1. Après départ du dernier camion (Jour J)
                </div>
                <p className="text-slate-700">
                  Comptage physique du Frigo (<strong>Inventaire Frigo</strong> en Caisses + Vrac). Ce stock physique validé deviendra automatiquement le <strong>Stock Veille</strong> du prochain jour travaillé.
                </p>
              </div>
              <div className="bg-white p-3 rounded-lg border border-amber-200">
                <div className="font-bold text-indigo-900 mb-1">
                  2. Retour des agences le soir (Jour J Soir)
                </div>
                <p className="text-slate-700">
                  Les marchandises saines non vendues qui rentrent le soir (<strong>Récupérés Non Vendus Ce Soir</strong>) sont réintégrées au Frigo et s&apos;ajoutent comme <strong>Entrée (+Récup.Soir)</strong> dans le calcul du lendemain ouvré.
                </p>
              </div>
              <div className="bg-white p-3 rounded-lg border border-amber-200">
                <div className="font-bold text-emerald-900 mb-1">
                  3. Saut du Vendredi (modifiable) &amp; Vacances de l&apos;Aïd (3-4 jours)
                </div>
                <p className="text-slate-700">
                  Si Vendredi est repos, l&apos;inventaire Frigo + Récupérés Soir de <strong>Jeudi</strong> deviennent automatiquement le <strong>Stock Veille + Entrée Récupérés de Samedi</strong> (et idem après 3 ou 4 jours de vacances de l&apos;Aïd).
                </p>
              </div>
            </div>
          </div>

          {/* 4 Cartes des Paradigmes */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border-2 border-blue-200 rounded-xl p-4 shadow-xs flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-100 text-blue-800 rounded-full">
                  1. Méthode Théorique Dépôt
                </span>
                <h3 className="font-bold text-sm text-slate-900">
                  Situation Matière &amp; Emballages
                </h3>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Calcul séquentiel jour par jour en consolidant tous les mouvements à partir du stock final de la veille (<code>DAT2</code>).
                </p>
                <div className="p-2 bg-slate-100 rounded font-mono text-[10px] text-slate-800">
                  StockFin = StF + Rec - Man - Degust - Vent - Jete - Abim - Redr
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px]">
                <div className="text-emerald-700 font-semibold">
                  ✓ Détaille chaque cause de perte (Manq, Dégust 999998, Abîmé, Jeté) + 6 Emballages
                </div>
                <div className="text-rose-600 font-semibold">
                  ✗ Ne séparait pas le stock physique midi (Frigo) des récupérés du soir
                </div>
              </div>
            </div>

            <div className="bg-white border-2 border-cyan-300 rounded-xl p-4 shadow-xs flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <span className="px-2 py-0.5 text-[10px] font-bold bg-cyan-100 text-cyan-900 rounded-full">
                  2. Réalité Terrain (Frigo Midi)
                </span>
                <h3 className="font-bold text-sm text-slate-900">
                  Inventaire Physique Frigo (Après Dernière Agence)
                </h3>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Comptage physique réel dans la chambre froide juste après le départ du dernier camion chargé vers les zones de distribution.
                </p>
                <div className="p-2 bg-cyan-50 border border-cyan-200 rounded font-mono text-[10px] text-cyan-950 font-bold">
                  QteTotal = (QteEmb × UniteEmb) + QteUnite (+/-)
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px]">
                <div className="text-emerald-700 font-semibold">
                  ✓ 100% fidèle à la réalité physique du frigo (3 618 707,77 DH)
                </div>
                <div className="text-amber-700 font-semibold">
                  ✓ Devient le St.Veille du prochain jour ouvré (Samedi après Jeudi, ou après Aïd)
                </div>
              </div>
            </div>

            <div className="bg-white border-2 border-purple-200 rounded-xl p-4 shadow-xs flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <span className="px-2 py-0.5 text-[10px] font-bold bg-purple-100 text-purple-900 rounded-full">
                  3. Stock Perpétuel &amp; PMP
                </span>
                <h3 className="font-bold text-sm text-slate-900">
                  Stock Perpétuel Multi-Dépôts, PMP &amp; Recalcul
                </h3>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Grand-livre perpétuel des mouvements par dépôt et par camion vendeur avec recalcul intégral à tout moment et coût moyen pondéré (PMP).
                </p>
                <div className="p-2 bg-purple-50 border border-purple-200 rounded font-mono text-[10px] text-purple-950">
                  Écart = StockPhysique - (InvInitial + ∑Entrées - ∑Sorties)
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px]">
                <div className="text-emerald-700 font-semibold">
                  ✓ Recalcul rétroactif + Fiche de stock par opération + PMP
                </div>
                <div className="text-rose-600 font-semibold">
                  ✗ Saisie unitaire lente (sans الصندوق × UniteEmb + Vrac) ni 6 التغليف / Emballages
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-b from-emerald-50 to-white border-2 border-emerald-500 rounded-xl p-4 shadow-md flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-600 text-white rounded-full">
                  4. SALGES — Méthode Unifiée Moderne
                </span>
                <h3 className="font-bold text-sm text-emerald-950">
                  St.Veille (Frigo) + Récup.Soir + Calendrier Intelligent
                </h3>
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  Intègre l&apos;inventaire Frigo comme <code>St.Veille</code>, ajoute les <code>Récupérés Non Vendus Soir</code> en entrée, et gère le repos hebdomadaire (Vendredi modifiable) + Vacances de l&apos;Aïd (3-4j).
                </p>
                <div className="p-2 bg-emerald-100/80 border border-emerald-300 rounded font-mono text-[10px] text-emerald-950 font-bold">
                  St.Théo(J) = FrigoVeille(J-1) + RécupSoir(J-1) + RecNet - Sorties - Abim - Redr
                </div>
              </div>
              <div className="pt-2 border-t border-emerald-200 space-y-1 text-[11px]">
                <div className="text-emerald-800 font-bold">
                  ★ Basculement 1-clic vers le prochain jour ouvré (en sautant Vendredi ou l&apos;Aïd) !
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
})