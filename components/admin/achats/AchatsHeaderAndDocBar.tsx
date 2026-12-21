'use client'

import React from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileText,
  Hash,
  Save,
  Truck,
  UploadCloud,
  User,
  Warehouse,
} from 'lucide-react'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'
import { downloadSalgesBackup } from '@/lib/master-dropdowns'
import { resolveDisplaySupplier } from '@/lib/user-suppliers'
import { resolveDisplayChauffeur } from '@/lib/user-chauffeurs'
import type { PurchaseDocumentRecord } from '@/app/api/achats/route'
import type { useAchatsController } from '@/hooks/useAchatsController'

export interface AchatsHeaderAndDocBarProps {
  controller: ReturnType<typeof useAchatsController>
}

export const AchatsHeaderAndDocBar = React.memo(function AchatsHeaderAndDocBar({
  controller,
}: AchatsHeaderAndDocBarProps) {
  const {
    isAr,
    pdfInputRef,
    handlePdfImportChange,
    docType,
    setDocType,
    viewMode,
    setViewMode,
    isImportingPdf,
    importProgress,
    isEditing,
    modeMaj,
    records,
    currentIndex,
    showListView,
    setShowListView,
    statusBanner,
    setStatusBanner,
    summaryTotals,
    setRecapModalConfig,
    bonReception,
    setBonReception,
    handleBonReceptionBlur,
    nFacture,
    setNFacture,
    fournisseur,
    setFournisseur,
    purchaseSuppliers,
    chauffeur,
    setChauffeur,
    receptionChauffeurs,
    dateAchat,
    setDateAchat,
    dueDate,
    setDueDate,
    agency,
    setAgency,
    purchaseAgencies,
  } = controller

  const displayFournisseur = resolveDisplaySupplier(fournisseur)
  const supplierExistsInTable = purchaseSuppliers.some(
    (s) =>
      s.nom.trim().toLowerCase() === displayFournisseur.trim().toLowerCase() ||
      s.name.trim().toLowerCase() === displayFournisseur.trim().toLowerCase()
  )
  const displayChauffeur = resolveDisplayChauffeur(chauffeur)
  const chauffeurExistsInTable = receptionChauffeurs.some(
    (c) => c.nom.trim().toLowerCase() === displayChauffeur.trim().toLowerCase()
  )
  const agencyExistsInTable = purchaseAgencies.some(
    (a) => a.nom.trim().toLowerCase() === agency.trim().toLowerCase()
  )

  return (
    <>
      {/* Hidden PDF Multi-File Input */}
      <input
        ref={pdfInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        onChange={handlePdfImportChange}
        className="hidden"
      />

      {/* 1. Header Toolbar */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 shadow-xs flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center text-white shadow-sm">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  Gestion des Achats &amp; Réceptions
                </h1>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  SALGES DESKTOP
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Centrale Danone &amp; Réceptions Usine
              </p>
            </div>
          </div>

          <div className="h-7 w-px bg-slate-200 dark:bg-slate-700 hidden lg:block" />

          {/* Document Type */}
          <div className="flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-slate-400 hidden sm:inline" />
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value as PurchaseDocumentRecord['docType'])}
              className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all cursor-pointer"
            >
              <option value="RECEPTION_IMP">Réceptions (Importation Usine)</option>
              <option value="BL_ACHAT">Bons de Réception Achats</option>
              <option value="AVOIR_FOURN">Avoirs Fournisseurs</option>
              <option value="FACTURE_ACHAT">Facturation Achats</option>
              <option value="BC_FOURN">Bons de Commande Fournisseurs</option>
            </select>
          </div>

          {/* Mode Switcher: Réception vs Rendus vs Rapprochement */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-900/80 p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('reception')}
              className={`px-3 py-1 rounded-md transition-all ${
                viewMode === 'reception'
                  ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-400 font-bold shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Réceptions Achats
            </button>
            <button
              type="button"
              onClick={() => setViewMode('rendus')}
              className={`px-3 py-1 rounded-md transition-all ${
                viewMode === 'rendus'
                  ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-400 font-bold shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Rendus &amp; Facturation
            </button>
            <button
              type="button"
              onClick={() => setViewMode('rapprochement')}
              className={`px-3 py-1 rounded-md transition-all flex items-center gap-1.5 ${
                viewMode === 'rapprochement'
                  ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-400 font-bold shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>🏦 Rapprochement Danone</span>
              <span className="bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300 text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                BP (27)
              </span>
            </button>
          </div>

          {/* Multi-PDF Import */}
          <button
            type="button"
            disabled={isImportingPdf}
            onClick={() => pdfInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            title={
              isAr
                ? 'ارفع ملفات فواتير أو وصولات استلام متعددة بصيغة PDF لاستيرادها دفعة واحدة'
                : 'Importer plusieurs factures ou bons de réception PDF en lot'
            }
          >
            <UploadCloud className="w-4 h-4" />
            <span>
              {isImportingPdf ? `Importation (${importProgress}%)` : 'Importer PDF Multiples'}
            </span>
          </button>

          {/* Sauvegarde Express */}
          <button
            type="button"
            onClick={() => downloadSalgesBackup()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white shadow-xs transition-colors cursor-pointer"
            title="Télécharger une sauvegarde complète et instantanée de toutes les tables SALGES (Sauvegarde Express)"
          >
            <Save className="w-4 h-4" />
            <span>Sauvegarde Express</span>
          </button>

          {isImportingPdf && (
            <div
              dir="rtl"
              className="flex items-center gap-2 bg-slate-900 text-white px-2.5 py-1 rounded-lg border border-cyan-400/50 shadow-sm animate-pulse"
            >
              <div className="w-20 bg-slate-700 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-emerald-400 to-teal-300 h-full transition-all duration-300"
                  style={{ width: `${importProgress}%` }}
                />
              </div>
              <span className="font-mono font-bold text-amber-300 text-xs">{importProgress}%</span>
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-3">
          {isEditing ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
              <Edit3 className="w-3.5 h-3.5" />
              {modeMaj === 'Création' ? 'Mode Création' : 'Mode Modification'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300">
              <Eye className="w-3.5 h-3.5" />
              Consultation
            </span>
          )}

          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-mono">
            Doc {records.length > 0 ? currentIndex + 1 : 1} / {Math.max(1, records.length)}
          </span>

          <ModeSaisieListeToggle
            isListMode={showListView}
            onToggle={() => setShowListView(!showListView)}
            saisieLabel="Mode Saisie"
            listLabel="Mode Liste"
            count={records.length}
          />
        </div>
      </div>

      {/* Status Notification Banner */}
      {statusBanner && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className={`p-3 rounded-xl font-medium text-xs flex items-center justify-between border shadow-xs transition-all ${
            statusBanner.type === 'error'
              ? 'bg-rose-50 text-rose-900 border-rose-200 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-900/50'
              : 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-900/50'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusBanner.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            <span>{statusBanner.text}</span>
          </div>
          <button
            onClick={() => setStatusBanner(null)}
            className="font-bold text-slate-400 hover:text-slate-700 px-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* 1.5 Audit & Discrepancy Live Bar (Shortage Manque > 0) */}
      {summaryTotals.manque > 0 && (
        <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2 shadow-xs shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {isAr ? (
                <>
                  <strong>تدقيق الاستلام (Audit Réception) :</strong> تم رصد فارق نقص بقيمة{' '}
                  <strong>{summaryTotals.manque}</strong> وحدة/صندوق في تفاصيل هذه الشحنة.
                </>
              ) : (
                <>
                  <strong>Audit Réception :</strong> Écart manquant détecté de{' '}
                  <strong>{summaryTotals.manque}</strong> unité(s)/caisse(s) dans ce chargement.
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRecapModalConfig({ isOpen: true, initialType: 'manquants' })}
            className="text-[11px] font-bold text-amber-800 dark:text-amber-300 underline hover:text-amber-950 cursor-pointer"
          >
            {isAr ? 'عرض تقرير الفوارق ↗' : 'Voir rapport des écarts ↗'}
          </button>
        </div>
      )}

      {/* 2. Master Document Bar */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 shadow-xs shrink-0">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 items-center text-xs">
          {/* N° Bon Réception */}
          <div className="col-span-1">
            <label className="block text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-tight mb-0.5 truncate flex items-center gap-1">
              <Hash className="w-3 h-3 text-indigo-500" />
              N° Bon Réception
            </label>
            <input
              type="text"
              disabled={!isEditing || modeMaj !== 'Création'}
              value={bonReception}
              onChange={(e) => setBonReception(e.target.value)}
              onBlur={handleBonReceptionBlur}
              placeholder="26/1584445"
              className="w-full bg-slate-50 dark:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-2 py-0.5 text-[11px] font-mono font-bold text-indigo-700 dark:text-indigo-400 h-7 outline-none"
            />
          </div>

          {/* N° Facture */}
          <div className="col-span-1">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 truncate">
              N° Facture
            </label>
            <input
              type="text"
              disabled={!isEditing}
              value={nFacture}
              onChange={(e) => setNFacture(e.target.value)}
              placeholder="26/9256358"
              className="w-full bg-slate-50 dark:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-2 py-0.5 text-[11px] font-mono font-semibold h-7 outline-none"
            />
          </div>

          {/* Fournisseur */}
          <div className="col-span-1">
            <div className="flex items-center justify-between mb-0.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-tight truncate flex items-center gap-1">
                <Building2 className="w-3 h-3 text-slate-400" />
                Fournisseur
              </label>
              <Link
                href="/admin/fournisseurs"
                title="Gérer le référentiel des fournisseurs (table T04 Fournisseurs)"
                className="text-[9px] font-semibold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
              >
                Gérer ↗
              </Link>
            </div>
            <select
              disabled={!isEditing}
              value={displayFournisseur}
              onChange={(e) => setFournisseur(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-1.5 py-0.5 text-[11px] font-semibold h-7 outline-none cursor-pointer focus:ring-1 focus:ring-indigo-500"
            >
              {displayFournisseur && !supplierExistsInTable && (
                <option value={displayFournisseur}>
                  ⚠️ {displayFournisseur} (Fournisseur historique)
                </option>
              )}
              {purchaseSuppliers.map((s) => (
                <option key={s.id} value={s.nom || s.name}>
                  🏭 {s.nom || s.name} {s.code ? `[${s.code}]` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Vendeur / Chauffeur */}
          <div className="col-span-1">
            <div className="flex items-center justify-between mb-0.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-tight truncate flex items-center gap-1">
                <User className="w-3 h-3 text-slate-400" />
                Vendeur
              </label>
            </div>
            <select
              disabled={!isEditing}
              value={displayChauffeur}
              onChange={(e) => setChauffeur(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-1.5 py-0.5 text-[11px] font-semibold h-7 outline-none cursor-pointer focus:ring-1 focus:ring-indigo-500"
            >
              {chauffeur && !chauffeurExistsInTable && (
                <option value={chauffeur}>⚠️ {chauffeur} (Vendeur historique)</option>
              )}
              {receptionChauffeurs.map((c) => (
                <option key={c.id} value={c.nom}>
                  🚚 {c.nom} {c.code ? `(${c.code})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Date */}
          <div className="col-span-1">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 truncate flex items-center gap-1">
              <Calendar className="w-3 h-3 text-slate-400" />
              Date
            </label>
            <input
              type="date"
              disabled={!isEditing}
              value={dateAchat}
              onChange={(e) => setDateAchat(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-1 py-0.5 text-[11px] font-mono font-semibold h-7 outline-none"
            />
          </div>

          {/* Due Date */}
          <div className="col-span-1">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 truncate flex items-center gap-1">
              <Clock className="w-3 h-3 text-slate-400" />
              {isAr ? 'تاريخ الاستحقاق' : 'Date Échéance'}
            </label>
            <input
              type="date"
              disabled={!isEditing}
              value={dueDate || ''}
              onChange={(e) => setDueDate(e.target.value || null)}
              className="w-full bg-slate-50 dark:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-1 py-0.5 text-[11px] font-mono font-semibold h-7 outline-none"
            />
          </div>

          {/* Agence / Dépôt */}
          <div className="col-span-1">
            <div className="flex items-center justify-between mb-0.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-tight truncate flex items-center gap-1">
                <Warehouse className="w-3 h-3 text-indigo-500" />
                Agence / Dépôt
              </label>
              <Link
                href="/admin/finance/agences"
                title="Gérer le référentiel des agences et dépôts (table agences)"
                className="text-[9px] font-semibold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
              >
                Gérer ↗
              </Link>
            </div>
            <select
              disabled={!isEditing}
              value={agency}
              onChange={(e) => setAgency(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-1.5 py-0.5 text-[11px] font-semibold h-7 outline-none cursor-pointer focus:ring-1 focus:ring-indigo-500"
            >
              {agency && !agencyExistsInTable && (
                <option value={agency}>⚠️ {agency} (Non répertoriée)</option>
              )}
              {purchaseAgencies.length === 0 && !agency ? (
                <option value="">Chargement...</option>
              ) : null}
              {purchaseAgencies.map((ag) => (
                <option key={ag.id || ag.nom} value={ag.nom}>
                  🏬 {ag.nom} {ag.ste ? `(${ag.ste})` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </>
  )
})
