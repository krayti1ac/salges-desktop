'use client'

import React from 'react'
import {
  Printer,
  FileSpreadsheet,
  X,
  Calendar,
  Layers,
  AlertTriangle,
  Truck,
  User,
  Search,
  SlidersHorizontal,
  PanelLeft,
  Maximize2,
  Filter,
  RotateCcw,
  MapPin,
} from 'lucide-react'
import type { ReceptionParMoisChoix } from '@/lib/msAccessRecapReceptionsEngine'
import type { F32RecapController } from '@/hooks/useF32RecapController'
import {
  formatAccessNumber,
  REPORT_CATEGORIES,
  toDisplayDateFormat,
} from '@/lib/achats/f32-recap-utils'
import { formatAmount } from '@/lib/utils'
import { REPORT_META } from './report-meta-ui'

export function F32RecapExecutiveHeader({ c }: { c: F32RecapController }) {
  const activeMeta = REPORT_META[c.choixRapport] || REPORT_META.article
  const ActiveIcon = activeMeta.icon

  const periodText =
    c.choixRapport === 'comparatif'
      ? `P1: ${toDisplayDateFormat(c.dateDebut)} → ${toDisplayDateFormat(c.dateFin)} vs P2: ${toDisplayDateFormat(c.p2DateDebut)} → ${toDisplayDateFormat(c.p2DateFin)}`
      : c.choixRapport === 'jetes_agence_usine'
      ? `Facturation: ${toDisplayDateFormat(c.dateDebut)} → ${toDisplayDateFormat(c.dateFin)}`
      : c.choixRapport === 'reception_mois'
      ? `Année ${c.anneeParMois} • ${c.regroupementParMois === 'famille' ? 'Par Famille' : 'Par Article'}`
      : `Du ${toDisplayDateFormat(c.dateDebut)} au ${toDisplayDateFormat(c.dateFin)}`

  const entityText = c.isChauffeurReport
    ? `Vendeur: ${c.chauffeur || 'Tous les vendeurs'}`
    : `Fournisseur: ${
        c.choixRapport === 'journal_achats' && !c.journalSupplierFilter
          ? 'Tous les fournisseurs'
          : c.journalSupplierFilter || c.fournisseur || 'Tous les fournisseurs'
      }`

  return (
    <div
      className={`relative px-5 py-4 bg-gradient-to-r ${activeMeta.accentGradient} text-white border-b border-white/10 print:hidden`}
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
        {/* Identité & Titre Exécutif */}
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/20 backdrop-blur-md flex items-center justify-center shrink-0 shadow-inner">
            <ActiveIcon className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-black text-base sm:text-lg uppercase tracking-wide text-white leading-tight">
                {activeMeta.title}
              </h2>
              <span className="px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase rounded-full bg-white/15 text-white border border-white/25">
                {activeMeta.codeBadge}
              </span>
            </div>
            <p className="text-xs text-blue-100/85 mt-0.5">{activeMeta.subtitle}</p>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-[11px] font-semibold text-blue-100">
                <MapPin className="w-3 h-3 text-sky-300" />
                Dépositaire Danone Nador
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-[11px] font-semibold text-blue-100 font-mono">
                <Calendar className="w-3 h-3 text-emerald-300" />
                {periodText}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-[11px] font-semibold text-blue-100">
                {c.isChauffeurReport ? (
                  <User className="w-3 h-3 text-amber-300" />
                ) : (
                  <Truck className="w-3 h-3 text-amber-300" />
                )}
                {entityText}
              </span>
            </div>
          </div>
        </div>

        {/* Barre d'Outils d'En-tête */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center bg-white/10 border border-white/15 p-1 rounded-xl gap-1">
            <button
              type="button"
              onClick={() => c.setViewState('split')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                c.viewState === 'split'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'bg-transparent text-blue-100 hover:bg-white/10'
              }`}
              title="Paramètres à gauche + Aperçu interactif à droite"
            >
              <PanelLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Vue Interactive</span>
            </button>
            <button
              type="button"
              onClick={() => c.setViewState('preview')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                c.viewState === 'preview'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'bg-transparent text-blue-100 hover:bg-white/10'
              }`}
              title="Aperçu pleine largeur prêt pour l'impression A4"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Plein Écran A4</span>
            </button>
            <button
              type="button"
              onClick={() => c.setViewState('form')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                c.viewState === 'form'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'bg-transparent text-blue-100 hover:bg-white/10'
              }`}
              title="Formulaire de configuration seul"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Paramètres</span>
            </button>
          </div>

          <button
            type="button"
            onClick={c.exportPackAuditComplet}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-2 rounded-xl text-xs border border-emerald-400/30 shadow-xs transition-colors cursor-pointer"
            title="Exporter un classeur Excel complet à 6 feuilles (Factures, 12 Mois, Marges, Rendus, Emballages, Jetés R48)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Pack Audit (6 Feuilles)</span>
            <span className="sm:hidden">Audit 6F</span>
          </button>

          <button
            type="button"
            onClick={c.exportToExcel}
            className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white font-bold px-3 py-2 rounded-xl text-xs border border-white/20 transition-colors cursor-pointer"
            title="Exporter le rapport actif sous Excel"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
            <span>Excel</span>
          </button>

          <button
            type="button"
            onClick={c.handlePrint}
            className="inline-flex items-center gap-1.5 bg-blue-500 hover:bg-blue-400 text-white font-bold px-3.5 py-2 rounded-xl text-xs border border-blue-300/30 shadow-xs transition-colors cursor-pointer"
            title="Imprimer l'état officiel A4"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimer</span>
          </button>

          <button
            type="button"
            onClick={c.onClose}
            className="inline-flex items-center justify-center bg-white/10 hover:bg-rose-500/80 text-white p-2 rounded-xl border border-white/15 transition-colors cursor-pointer"
            title="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

export function F32RecapContextParameters({ c }: { c: F32RecapController }) {
  const renderSupplierField = () => (
    <div className="space-y-1">
      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <Truck className="w-3.5 h-3.5 text-blue-600" />
          Fournisseur :
        </span>
        <a
          href="/admin/fournisseurs"
          target="_blank"
          rel="noreferrer"
          className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline font-bold"
        >
          Gérer ↗
        </a>
      </label>
      <select
        value={c.fournisseur}
        onChange={(e) => c.setFournisseur(e.target.value)}
        className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
      >
        <option value="">(Vide = Tous les fournisseurs)</option>
        {c.fournisseur &&
          !c.suppliersList.some((sup) => (sup.nom || sup.name) === c.fournisseur) && (
            <option value={c.fournisseur}>{c.fournisseur} (Archivé)</option>
          )}
        {c.suppliersList.map((sup) => {
          const label = sup.nom || sup.name
          return (
            <option key={sup.id} value={label}>
              {label}
            </option>
          )
        })}
      </select>
    </div>
  )

  const renderChauffeurField = (labelText: string, allLabel: string, manageHref?: string) => (
    <div className="space-y-1">
      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <User className="w-3.5 h-3.5 text-blue-600" />
          {labelText}
        </span>
        {manageHref && (
          <a
            href={manageHref}
            target="_blank"
            rel="noreferrer"
            className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline font-bold"
          >
            Gérer ↗
          </a>
        )}
      </label>
      <select
        value={c.chauffeur}
        onChange={(e) => c.setChauffeur(e.target.value)}
        className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
      >
        <option value="">{allLabel}</option>
        {c.chauffeursList.map((ch) => (
          <option key={ch.id} value={ch.nom}>
            {ch.displayLabel || ch.nom}
          </option>
        ))}
      </select>
    </div>
  )

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs space-y-3.5">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
          Paramètres Contextuels
        </span>
        {c.loading && (
          <span className="text-[10px] font-bold text-blue-600 animate-pulse">
            Synchronisation...
          </span>
        )}
      </div>

      {c.choixRapport !== 'reception_mois' && (
        <div className="space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Raccourcis de période
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'ref' as const, label: '01–04 Nov (Réf)' },
              { id: 'nov26' as const, label: 'Mois Nov. 2026' },
              { id: 'oct26' as const, label: 'Mois Oct. 2026' },
              { id: 'year26' as const, label: 'Année 2026' },
            ].map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => c.applyPeriodShortcut(sc.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer text-left truncate ${
                  c.activePreset === sc.id
                    ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-blue-50 hover:border-blue-300'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {c.choixRapport === 'comparatif' ? (
        <div className="space-y-3">
          <div className="p-2.5 bg-teal-50/70 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800/60 rounded-xl space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-teal-900 dark:text-teal-200">
              <span className="flex items-center gap-1 uppercase">
                <Calendar className="w-3.5 h-3.5 text-teal-600" />
                Période Cible (P1)
              </span>
              <span className="font-mono">{c.comparatifData.nbJoursP1} j</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={c.dateDebut}
                onChange={(e) => c.setDateDebut(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
              <input
                type="date"
                value={c.dateFin}
                onChange={(e) => c.setDateFin(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
            </div>
          </div>

          <div className="p-2.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-300">
              <span className="flex items-center gap-1 uppercase">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                Période Réf. (P2)
              </span>
              <span className="font-mono">{c.comparatifData.nbJoursP2} j</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={c.p2DateDebut}
                onChange={(e) => c.setP2DateDebut(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
              <input
                type="date"
                value={c.p2DateFin}
                onChange={(e) => c.setP2DateFin(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
            </div>
          </div>

          {renderSupplierField()}

          <label className="flex items-center gap-2 p-2.5 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={c.enMoyenneJournaliere}
              onChange={(e) => c.setEnMoyenneJournaliere(e.target.checked)}
              className="rounded border-amber-400 text-amber-600 w-4 h-4 cursor-pointer"
            />
            <div>
              <span className="text-xs font-bold text-amber-950 dark:text-amber-200 block">
                En Moyenne Journalière
              </span>
              <span className="text-[10px] text-amber-700 dark:text-amber-400">
                Diviser par le nombre de jours de chaque période
              </span>
            </div>
          </label>

          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'achats' as const, label: 'Achats (Volumes)' },
              { id: 'rendus' as const, label: 'Rendus (RC+RT)' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => c.setComparatifMode(m.id)}
                className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  c.comparatifMode === m.id
                    ? 'bg-teal-600 text-white border-teal-700 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      ) : c.choixRapport === 'jetes_agence_usine' ? (
        <div className="space-y-3">
          <div className="p-2.5 bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/60 rounded-xl space-y-1.5">
            <span className="text-[11px] font-bold uppercase text-rose-950 dark:text-rose-200 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-rose-600" />
              Période Facturation (Du / Au)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={c.dateDebut}
                onChange={(e) => c.setDateDebut(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
              <input
                type="date"
                value={c.dateFin}
                onChange={(e) => c.setDateFin(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
            </div>
          </div>

          <div className="p-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1.5">
            <span className="text-[11px] font-bold uppercase text-slate-700 dark:text-slate-300 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              Période De Réception (Du / Au)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={c.p2DateDebut}
                onChange={(e) => c.setP2DateDebut(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
              <input
                type="date"
                value={c.p2DateFin}
                onChange={(e) => c.setP2DateFin(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
            </div>
          </div>

          {renderSupplierField()}

          <label className="flex items-center gap-2 p-2.5 bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={c.onlyNonZeroJetesEcarts}
              onChange={(e) => c.setOnlyNonZeroJetesEcarts(e.target.checked)}
              className="rounded border-rose-400 text-rose-600 w-4 h-4 cursor-pointer"
            />
            <div>
              <span className="text-xs font-bold text-rose-950 dark:text-rose-200 block">
                Filtrer écarts (HAVING Ecart ≠ 0)
              </span>
              <span className="text-[10px] text-rose-700 dark:text-rose-400">
                Masquer les familles sans écart agence/usine
              </span>
            </div>
          </label>
        </div>
      ) : c.choixRapport === 'reception_mois' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                Année
              </label>
              <select
                value={c.anneeParMois}
                onChange={(e) => c.setAnneeParMois(Number(e.target.value))}
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold"
              >
                {[2024, 2025, 2026, 2027].map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-emerald-600" />
                Regroupement
              </label>
              <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => c.setRegroupementParMois('famille')}
                  className={`py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    c.regroupementParMois === 'famille'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-transparent text-slate-600 dark:text-slate-300'
                  }`}
                >
                  ★ Famille
                </button>
                <button
                  type="button"
                  onClick={() => c.setRegroupementParMois('article')}
                  className={`py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    c.regroupementParMois === 'article'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-transparent text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Article
                </button>
              </div>
            </div>
          </div>

          {renderSupplierField()}

          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block">
              Indicateur Mensuel :
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'commande', label: 'Commande' },
                  { id: 'ventes_qte', label: 'Ventes en Qté' },
                  { id: 'ventes_valeur', label: 'Ventes en Valeur' },
                  { id: 'jetes', label: 'Jetés' },
                ] as { id: ReceptionParMoisChoix; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => c.setChoixParMois(m.id)}
                  className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    c.choixParMois === m.id
                      ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 p-2.5 bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/40 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={c.compareWithNMinusOne}
              onChange={(e) => c.setCompareWithNMinusOne(e.target.checked)}
              className="rounded border-indigo-400 text-indigo-600 w-4 h-4 cursor-pointer"
            />
            <span className="text-xs font-bold text-indigo-950 dark:text-indigo-200">
              Comparatif N vs N-1 ({c.anneeParMois} vs {c.anneeParMois - 1})
            </span>
          </label>
        </div>
      ) : (
        <div className="space-y-3">
          {c.usesStandardDates && (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                  Date Début :
                </span>
                <input
                  type="date"
                  value={c.dateDebut}
                  onChange={(e) => c.setDateDebut(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                  Date Fin :
                </span>
                <input
                  type="date"
                  value={c.dateFin}
                  onChange={(e) => c.setDateFin(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>
            </div>
          )}

          {c.isChauffeurReport
            ? renderChauffeurField(
                'Vendeur / Livreur Usine :',
                '(Tous les vendeurs / livreurs)',
                '/admin/chauffeurs'
              )
            : renderSupplierField()}

          {c.choixRapport === 'achat_prix_vente' && (
            <>
              {renderChauffeurField('Vendeur (Opt.) :', '(Tous les vendeurs)')}
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block">
                  Regroupement F321 :
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => c.setPrixVenteRegroupement('famille')}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      c.prixVenteRegroupement === 'famille'
                        ? 'bg-emerald-700 text-white border-emerald-800 shadow-2xs'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    ★ Par Famille
                  </button>
                  <button
                    type="button"
                    onClick={() => c.setPrixVenteRegroupement('article')}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      c.prixVenteRegroupement === 'article'
                        ? 'bg-blue-700 text-white border-blue-800 shadow-2xs'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Par Article
                  </button>
                </div>
              </div>
            </>
          )}

          {(c.choixRapport === 'article' ||
            c.choixRapport === 'famille' ||
            c.choixRapport === 'gamme') && (
            <div className="flex items-center justify-between gap-2 p-2.5 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl">
              <span className="text-[11px] font-bold text-amber-950 dark:text-amber-200">
                Seuil Tolérance Rendus :
              </span>
              <select
                value={c.seuilAlerteRendus}
                onChange={(e) => c.setSeuilAlerteRendus(Number(e.target.value))}
                className="bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg px-2 py-1 text-xs font-bold text-amber-950 dark:text-amber-200 cursor-pointer"
              >
                <option value={2.0}>2.0% (Strict)</option>
                <option value={2.5}>2.5%</option>
                <option value={3.0}>3.0% (Standard)</option>
                <option value={4.0}>4.0%</option>
                <option value={5.0}>5.0%</option>
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function F32RecapReportSelector({ c }: { c: F32RecapController }) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-blue-600" />
          Choix du Rapport
        </span>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          10 États
        </span>
      </div>

      {REPORT_CATEGORIES.map((category) => (
        <div key={category.label} className="space-y-1.5">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-1">
            {category.label}
          </div>
          <div className="space-y-1.5">
            {category.items.map((itemId) => {
              const meta = REPORT_META[itemId]
              const IconComp = meta.icon
              const isSelected =
                c.choixRapport === itemId || (itemId === 'famille' && c.choixRapport === 'gamme')
              const countBadge = c.getReportCountBadge(itemId)

              return (
                <button
                  key={itemId}
                  type="button"
                  onClick={() => c.setChoixRapport(itemId)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                    isSelected
                      ? meta.activeCardClass
                      : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                      isSelected
                        ? meta.activeBadgeClass
                        : 'bg-white dark:bg-slate-700 text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-slate-600'
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-bold truncate">{meta.shortLabel}</span>
                      {countBadge && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                            isSelected
                              ? meta.activeBadgeClass
                              : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {countBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                      {meta.description}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

export function F32RecapQuickFilterToolbar({ c }: { c: F32RecapController }) {
  if (c.choixRapport !== 'article' && c.choixRapport !== 'famille' && c.choixRapport !== 'gamme') {
    return null
  }

  const totalCount =
    c.choixRapport === 'article' ? c.articlesData.length : c.famillesData.length
  const shownCount =
    c.choixRapport === 'article' ? c.filteredArticlesData.length : c.filteredFamillesData.length

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded-xl mb-4 print:hidden">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={
              c.choixRapport === 'article'
                ? 'Rechercher article ou code...'
                : 'Rechercher famille ou code...'
            }
            value={c.searchFilter}
            onChange={(e) => c.setSearchFilter(e.target.value)}
            className="pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium w-60 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <label className="flex items-center gap-2 cursor-pointer bg-white px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50">
          <input
            type="checkbox"
            checked={c.onlyWithRendus}
            onChange={(e) => c.setOnlyWithRendus(e.target.checked)}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
          />
          <Filter className="w-3.5 h-3.5 text-amber-600" />
          <span>Uniquement avec Rendus / Pertes &gt; 0</span>
        </label>

        {(c.searchFilter || c.onlyWithRendus) && (
          <button
            type="button"
            onClick={() => {
              c.setSearchFilter('')
              c.setOnlyWithRendus(false)
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Réinitialiser</span>
          </button>
        )}
      </div>

      <span className="text-xs font-bold text-slate-600 font-mono">
        {shownCount} / {totalCount} lignes
      </span>
    </div>
  )
}

export function F32RecapKpiStrip({ c }: { c: F32RecapController }) {
  if (c.choixRapport === 'article') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 print:hidden">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-slate-500 uppercase block">
            Réceptions (Qté)
          </span>
          <span className="text-xl font-black text-slate-900 font-mono">
            {c.totalsArticle.commande.toLocaleString('fr-FR')}
          </span>
          <span className="text-[10px] text-slate-500 block">
            {c.filteredArticlesData.length} articles affichés
          </span>
        </div>
        <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-blue-900 uppercase block">Valeur Nette</span>
          <span className="text-lg font-black text-blue-950 font-mono">
            {formatAccessNumber(c.totalsArticle.valeur)}{' '}
            <span className="text-xs font-normal">DH</span>
          </span>
          <span className="text-[10px] text-blue-700 block">Hors emballages</span>
        </div>
        <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-rose-900 uppercase block">
            Valeur Rendus / Jetés
          </span>
          <span className="text-lg font-black text-rose-800 font-mono">
            {formatAccessNumber(c.totalsArticle.vR)}{' '}
            <span className="text-xs font-normal">DH</span>
          </span>
          <span className="text-[10px] text-rose-700 block">
            {c.totalsArticle.totJetes.toLocaleString('fr-FR')} unités jetées
          </span>
        </div>
        <div
          className={`rounded-xl p-3 border ${
            c.globalArticlePercent > c.seuilAlerteRendus
              ? 'bg-amber-50 border-amber-300'
              : 'bg-emerald-50 border-emerald-200'
          }`}
        >
          <span className="text-[11px] font-bold text-slate-700 uppercase block">
            Taux Global Rendus
          </span>
          <span
            className={`text-xl font-black font-mono ${
              c.globalArticlePercent > c.seuilAlerteRendus ? 'text-rose-700' : 'text-emerald-800'
            }`}
          >
            {c.globalArticlePercent.toFixed(2)}%
          </span>
          <span className="text-[10px] text-slate-600 block">
            Seuil tolérance : {c.seuilAlerteRendus.toFixed(1)}%
          </span>
        </div>
      </div>
    )
  }

  if (c.choixRapport === 'famille' || c.choixRapport === 'gamme') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 print:hidden">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-slate-500 uppercase block">
            Familles Analysées
          </span>
          <span className="text-xl font-black text-slate-900 font-mono">
            {c.filteredFamillesData.length}
          </span>
          <span className="text-[10px] text-slate-500 block">
            Dont {c.uhtGammes.length} famille(s) UHT
          </span>
        </div>
        <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-blue-900 uppercase block">
            Total Réceptions
          </span>
          <span className="text-lg font-black text-blue-950 font-mono">
            {formatAccessNumber(c.totalGlobalGamme.rec)}{' '}
            <span className="text-xs font-normal">DH</span>
          </span>
          <span className="text-[10px] text-blue-700 block">Net sur la période</span>
        </div>
        <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-rose-900 uppercase block">Total Rendus</span>
          <span className="text-lg font-black text-rose-800 font-mono">
            {formatAccessNumber(c.totalGlobalGamme.rend)}{' '}
            <span className="text-xs font-normal">DH</span>
          </span>
          <span className="text-[10px] text-rose-700 block">
            {c.anomaliesRendus.length} famille(s) &gt; {c.seuilAlerteRendus}%
          </span>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-emerald-900 uppercase block">
            % Rendus Global
          </span>
          <span className="text-xl font-black text-emerald-800 font-mono">
            {c.totalGlobalGamme.pct.toFixed(2)}%
          </span>
          <span className="text-[10px] text-emerald-700 block">Standard Danone : ≤ 3.0%</span>
        </div>
      </div>
    )
  }

  if (c.choixRapport === 'etat_receptions') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 print:hidden">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-slate-500 uppercase block">
            Factures Reçues
          </span>
          <span className="text-xl font-black text-slate-900 font-mono">
            {c.etatReceptionsData.rows.length}
          </span>
          <span className="text-[10px] text-slate-500 block">Sur la période sélectionnée</span>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-slate-500 uppercase block">
            Montant Brut Total
          </span>
          <span className="text-lg font-black text-slate-900 font-mono">
            {formatAccessNumber(c.etatReceptionsData.totalMontantBrut)}{' '}
            <span className="text-xs font-normal">DH</span>
          </span>
          <span className="text-[10px] text-slate-500 block">Avant remises usine</span>
        </div>
        <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-rose-900 uppercase block">
            Total Remises Usine
          </span>
          <span className="text-lg font-black text-rose-800 font-mono">
            {formatAccessNumber(c.etatReceptionsData.totalRemise)}{' '}
            <span className="text-xs font-normal">DH</span>
          </span>
          <span className="text-[10px] text-rose-700 block">Déductions facturées</span>
        </div>
        <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-blue-900 uppercase block">
            Net Facture Total
          </span>
          <span className="text-lg font-black text-blue-950 font-mono">
            {formatAccessNumber(c.etatReceptionsData.totalNetFacture)}{' '}
            <span className="text-xs font-normal">DH</span>
          </span>
          <span className="text-[10px] text-blue-700 block">Total net à payer</span>
        </div>
      </div>
    )
  }

  if (c.choixRapport === 'achat_prix_vente') {
    const margePct =
      c.achatPrixVenteData.totalValeurAchat > 0
        ? (c.achatPrixVenteData.totalMarge / c.achatPrixVenteData.totalValeurAchat) * 100
        : 0
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 print:hidden">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-slate-500 uppercase block">
            Quantité Commandée
          </span>
          <span className="text-xl font-black text-slate-900 font-mono">
            {c.achatPrixVenteData.totalCommande.toLocaleString('fr-FR')}
          </span>
          <span className="text-[10px] text-slate-500 block">
            {c.achatPrixVenteData.rows.length} lignes ({c.prixVenteRegroupement})
          </span>
        </div>
        <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-blue-900 uppercase block">
            Valeur Prix d&apos;Achat
          </span>
          <span className="text-lg font-black text-blue-950 font-mono">
            {formatAccessNumber(c.achatPrixVenteData.totalValeurAchat)}{' '}
            <span className="text-xs font-normal">DH</span>
          </span>
          <span className="text-[10px] text-blue-700 block">Coût d&apos;achat net</span>
        </div>
        <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-indigo-900 uppercase block">
            Valeur Prix de Vente
          </span>
          <span className="text-lg font-black text-indigo-950 font-mono">
            {formatAccessNumber(c.achatPrixVenteData.totalValeurVente)}{' '}
            <span className="text-xs font-normal">DH</span>
          </span>
          <span className="text-[10px] text-indigo-700 block">Valorisation revente</span>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-emerald-900 uppercase block">
            Marge Brute Estimée
          </span>
          <span className="text-lg font-black text-emerald-800 font-mono">
            {formatAccessNumber(c.achatPrixVenteData.totalMarge)}{' '}
            <span className="text-xs font-normal">DH</span>
          </span>
          <span className="text-[10px] text-emerald-700 block">
            Taux moyen : +{margePct.toFixed(2)}%
          </span>
        </div>
      </div>
    )
  }

  if (c.choixRapport === 'manquants') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 print:hidden">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-slate-500 uppercase block">
            Familles Contrôlées
          </span>
          <span className="text-xl font-black text-slate-900 font-mono">
            {c.manquantsData.rows.length}
          </span>
          <span className="text-[10px] text-slate-500 block">
            {c.chauffeur || 'Tous les vendeurs'}
          </span>
        </div>
        <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-rose-900 uppercase block">
            Total Manquants (-)
          </span>
          <span className="text-lg font-black text-rose-800 font-mono">
            {formatAmount(c.manquantsData.totalValManqM)}{' '}
            <span className="text-xs font-normal">MAD</span>
          </span>
          <span className="text-[10px] text-rose-700 block">Déficits à la réception</span>
        </div>
        <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-emerald-900 uppercase block">
            Total Excédents (+)
          </span>
          <span className="text-lg font-black text-emerald-800 font-mono">
            {formatAmount(c.manquantsData.totalValManqP)}{' '}
            <span className="text-xs font-normal">MAD</span>
          </span>
          <span className="text-[10px] text-emerald-700 block">Surplus constatés</span>
        </div>
        <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-blue-900 uppercase block">
            Écart Net Final
          </span>
          <span className="text-lg font-black text-blue-950 font-mono">
            {formatAmount(c.manquantsData.ecart)}{' '}
            <span className="text-xs font-normal">MAD</span>
          </span>
          <span className="text-[10px] text-blue-700 block">Balance nette livraison</span>
        </div>
      </div>
    )
  }

  if (c.choixRapport === 'comparatif') {
    const isAchats = c.comparatifMode === 'achats'
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 print:hidden">
        <div className="bg-teal-50/80 border border-teal-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-teal-900 uppercase block">
            Période Cible (P1)
          </span>
          <span className="text-lg font-black text-teal-950 font-mono">
            {isAchats
              ? `${formatAccessNumber(c.comparatifData.totalVvNet1)} DH`
              : formatAccessNumber(c.comparatifData.totalRendus1, c.enMoyenneJournaliere ? 2 : 0)}
          </span>
          <span className="text-[10px] text-teal-700 block">{c.comparatifData.nbJoursP1} jour(s)</span>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-slate-500 uppercase block">
            Période Référence (P2)
          </span>
          <span className="text-lg font-black text-slate-900 font-mono">
            {isAchats
              ? `${formatAccessNumber(c.comparatifData.totalVvNet2)} DH`
              : formatAccessNumber(c.comparatifData.totalRendus2, c.enMoyenneJournaliere ? 2 : 0)}
          </span>
          <span className="text-[10px] text-slate-500 block">
            {c.comparatifData.nbJoursP2} jour(s)
          </span>
        </div>
        <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-blue-900 uppercase block">
            Écart Net (P1 - P2)
          </span>
          <span className="text-lg font-black text-blue-950 font-mono">
            {isAchats
              ? `${formatAccessNumber(c.comparatifData.totalEcartValeur)} DH`
              : formatAccessNumber(
                  c.comparatifData.totalEcartRendus,
                  c.enMoyenneJournaliere ? 2 : 0
                )}
          </span>
          <span className="text-[10px] text-blue-700 block">
            {c.comparatifData.rows.length} familles
          </span>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-emerald-900 uppercase block">
            {isAchats ? 'Évolution Valeur' : 'Taux Rendu P1'}
          </span>
          <span className="text-xl font-black text-emerald-800 font-mono">
            {isAchats
              ? `${c.comparatifData.totalEvolutionValeurPct >= 0 ? '+' : ''}${c.comparatifData.totalEvolutionValeurPct.toFixed(1)}%`
              : `${c.comparatifData.totalTauxRenduP1.toFixed(2)}%`}
          </span>
          <span className="text-[10px] text-emerald-700 block">
            {c.enMoyenneJournaliere ? 'Moyenne / jour active' : 'Cumul période'}
          </span>
        </div>
      </div>
    )
  }

  if (c.choixRapport === 'reception_mois') {
    const isCur = c.choixParMois === 'ventes_valeur'
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 print:hidden">
        <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-emerald-900 uppercase block">
            Total Annuel ({c.anneeParMois})
          </span>
          <span className="text-lg font-black text-emerald-950 font-mono">
            {formatAccessNumber(c.receptionParMoisData.totalGeneral, isCur ? 2 : 0)}{' '}
            <span className="text-xs font-normal">{c.receptionParMoisData.unite}</span>
          </span>
          <span className="text-[10px] text-emerald-700 block">
            {c.receptionParMoisData.choixLabel}
          </span>
        </div>
        <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-blue-900 uppercase block">
            Moyenne Mensuelle
          </span>
          <span className="text-lg font-black text-blue-950 font-mono">
            {formatAccessNumber(c.receptionParMoisData.moyenneGenerale, isCur ? 2 : 0)}{' '}
            <span className="text-xs font-normal">{c.receptionParMoisData.unite}</span>
          </span>
          <span className="text-[10px] text-blue-700 block">Moyenne sur 12 mois</span>
        </div>
        <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-indigo-900 uppercase block">
            Meilleur Mois
          </span>
          <span className="text-lg font-black text-indigo-950 font-mono">
            {c.bestMonthInfo.name}
          </span>
          <span className="text-[10px] text-indigo-700 block">
            {formatAccessNumber(c.bestMonthInfo.value, isCur ? 2 : 0)}{' '}
            {c.receptionParMoisData.unite}
          </span>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
          <span className="text-[11px] font-bold text-slate-500 uppercase block">
            Lignes Analysées
          </span>
          <span className="text-xl font-black text-slate-900 font-mono">
            {c.receptionParMoisData.rows.length}
          </span>
          <span className="text-[10px] text-slate-500 block">
            {c.regroupementParMois === 'famille' ? 'Par Famille' : 'Par Article'}
          </span>
        </div>
      </div>
    )
  }

  return null
}

export function F32RecapPrintableHeader({ c }: { c: F32RecapController }) {
  const activeMeta = REPORT_META[c.choixRapport] || REPORT_META.article

  return (
    <div className="flex flex-wrap justify-between items-start gap-4 border-b border-slate-300 pb-3 mb-4">
      <div>
        <div className="font-extrabold text-sm text-slate-900 tracking-wide">
          Dépositaire Danone Nador
        </div>
        <h1 className="text-2xl font-black uppercase text-slate-950 mt-0.5 tracking-tight">
          {activeMeta.printTitle}
        </h1>
        {c.choixRapport === 'comparatif' ? (
          <div className="text-xs font-bold text-slate-700 mt-1 flex flex-wrap gap-x-4 gap-y-1">
            <span>
              Période Cible (P1) : Du{' '}
              <span className="font-mono">{toDisplayDateFormat(c.dateDebut)}</span> Au{' '}
              <span className="font-mono">{toDisplayDateFormat(c.dateFin)}</span> (
              {c.comparatifData.nbJoursP1}j)
            </span>
            <span>
              Période Référence (P2) : Du{' '}
              <span className="font-mono">{toDisplayDateFormat(c.p2DateDebut)}</span> Au{' '}
              <span className="font-mono">{toDisplayDateFormat(c.p2DateFin)}</span> (
              {c.comparatifData.nbJoursP2}j)
            </span>
            <span className="text-teal-900 font-extrabold">
              Mode :{' '}
              {c.comparatifMode === 'achats' ? 'Achats (Volumes & Valeurs)' : 'Rendus (RC + RT)'}
              {c.enMoyenneJournaliere ? ' (En Moyenne Journalière)' : ''}
            </span>
          </div>
        ) : c.choixRapport === 'jetes_agence_usine' ? (
          <div className="text-xs font-bold text-slate-700 mt-1 flex flex-wrap gap-x-6 gap-y-1">
            <span>
              Période Facturation : Du{' '}
              <span className="font-mono text-slate-900 font-extrabold">
                {toDisplayDateFormat(c.dateDebut)}
              </span>{' '}
              Au{' '}
              <span className="font-mono text-slate-900 font-extrabold">
                {toDisplayDateFormat(c.dateFin)}
              </span>
            </span>
            <span>
              Période Réception : Du{' '}
              <span className="font-mono text-slate-900 font-extrabold">
                {toDisplayDateFormat(c.p2DateDebut)}
              </span>{' '}
              Au{' '}
              <span className="font-mono text-slate-900 font-extrabold">
                {toDisplayDateFormat(c.p2DateFin)}
              </span>
            </span>
            <span className="text-rose-800 font-extrabold">
              • Total Écart : {formatAccessNumber(c.jetesAgenceUsineData.totalEcartValeur)} DH
            </span>
          </div>
        ) : c.choixRapport === 'reception_mois' ? (
          <div className="text-xs font-bold text-slate-700 mt-1 flex flex-wrap items-center gap-3">
            <span>
              Année : <span className="font-mono text-slate-900 font-extrabold">{c.anneeParMois}</span>
            </span>
            <span>
              Mode :{' '}
              <span className="text-emerald-900 font-extrabold">
                {c.receptionParMoisData.choixLabel}
              </span>
            </span>
            <span className="text-emerald-800 font-bold">
              Unité : {c.receptionParMoisData.unite}
            </span>
          </div>
        ) : c.choixRapport === 'journal_achats' ? (
          <div className="text-xs font-bold text-slate-700 mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              Période : Du{' '}
              <span className="font-mono text-slate-900 font-extrabold">
                {toDisplayDateFormat(c.dateDebut)}
              </span>{' '}
              Au{' '}
              <span className="font-mono text-slate-900 font-extrabold">
                {toDisplayDateFormat(c.dateFin)}
              </span>
            </span>
            <span className="text-blue-900 font-extrabold">
              • {c.journalAchatsData.totalFactures} Factures dans le cumulatif
            </span>
            <span className="text-emerald-800 font-extrabold">
              • Grand Cumul Final : {formatAccessNumber(c.journalAchatsData.totalNetFacture)} DH
            </span>
          </div>
        ) : (
          <div className="text-xs font-bold text-slate-700 mt-1">
            Du <span className="font-mono">{toDisplayDateFormat(c.dateDebut)}</span> Au{' '}
            <span className="font-mono">{toDisplayDateFormat(c.dateFin)}</span>
          </div>
        )}
      </div>

      <div className="text-right text-xs text-slate-600 font-medium space-y-0.5">
        <div>
          Édité le :{' '}
          <span className="font-mono font-bold text-slate-900">
            {toDisplayDateFormat(c.dateFin) || '04/11/2026'}
          </span>
        </div>
        <div>
          {c.isChauffeurReport ? 'Vendeur : ' : 'Fournisseur : '}
          <span className="font-bold text-slate-900">
            {c.isChauffeurReport
              ? c.chauffeur || 'TOUS LES VENDEURS'
              : c.choixRapport === 'journal_achats' && !c.journalSupplierFilter
              ? 'TOUS LES FOURNISSEURS'
              : c.journalSupplierFilter || c.fournisseur || 'Centrale laitiére'}
          </span>
        </div>
      </div>
    </div>
  )
}

export function F32RecapAnomaliesBanner({ c }: { c: F32RecapController }) {
  if (c.anomaliesRendus.length === 0) return null

  return (
    <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden shadow-2xs">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs">
          <div className="font-bold text-amber-950 flex flex-wrap items-center gap-2">
            <span>
              Alerte Pertes &amp; Rendus : {c.anomaliesRendus.length} Référence(s) dépassent le
              seuil de {c.seuilAlerteRendus}%
            </span>
            <span className="px-1.5 py-0.5 bg-rose-200 text-rose-950 rounded text-[10px] font-mono font-bold">
              Surveillance recommandée
            </span>
          </div>
          <p className="text-amber-900/90 mt-0.5">
            {c.anomaliesRendus.map((a) => `${a.famille} (${a.pct.toFixed(2)}%)`).join(' • ')}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0 bg-white px-2.5 py-1 rounded-lg border border-amber-200">
        <span className="text-[11px] font-semibold text-slate-600">Seuil Tolérance :</span>
        <select
          value={c.seuilAlerteRendus}
          onChange={(e) => c.setSeuilAlerteRendus(Number(e.target.value))}
          className="text-xs font-bold bg-transparent text-amber-900 focus:outline-none cursor-pointer"
        >
          <option value={2.0}>2.0% (Strict)</option>
          <option value={2.5}>2.5%</option>
          <option value={3.0}>3.0% (Standard Danone)</option>
          <option value={4.0}>4.0%</option>
          <option value={5.0}>5.0%</option>
        </select>
      </div>
    </div>
  )
}

export function F32RecapPrintableFooter({ c }: { c: F32RecapController }) {
  return (
    <div className="mt-8 pt-4 border-t border-slate-300 grid grid-cols-2 text-center text-xs font-semibold text-slate-700">
      <div>
        <p className="font-bold text-slate-900">
          {c.choixRapport === 'manquants'
            ? 'Visa Livreur / Vendeur Usine'
            : 'Visa Responsable des Réceptions'}
        </p>
        <div className="h-14"></div>
        <p className="text-[11px] text-slate-400">Cachet &amp; Signature</p>
      </div>
      <div>
        <p className="font-bold text-slate-900">Visa Direction Commerciale &amp; Logistique</p>
        <div className="h-14"></div>
        <p className="text-[11px] text-slate-400">Cachet &amp; Signature</p>
      </div>
    </div>
  )
}
