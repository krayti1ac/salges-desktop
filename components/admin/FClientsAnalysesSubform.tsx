// components/admin/FClientsAnalysesSubform.tsx
'use client'

import React, { useState } from 'react'
import type { EvaluatedClientProfile } from '@/lib/msAccessControlVentesEngine'
import { useLanguage } from '@/lib/context/LanguageContext'

interface FClientsAnalysesSubformProps {
  profile: EvaluatedClientProfile
  onRequestMdfAction?: (clientCode: string, actionType: 'DMD_MDF' | 'SAV_REPARATION') => void
}

export default function FClientsAnalysesSubform({
  profile,
  onRequestMdfAction,
}: FClientsAnalysesSubformProps) {
  const { isAr } = useLanguage()
  const [showHistory, setShowHistory] = useState(false)

  const days = [
    { key: 'lundi', label: isAr ? 'Lun (الإثنين)' : 'Lun', val: profile.lundi },
    { key: 'mardi', label: isAr ? 'Mar (الثلاثاء)' : 'Mar', val: profile.mardi },
    { key: 'mercredi', label: isAr ? 'Mer (الأربعاء)' : 'Mer', val: profile.mercredi },
    { key: 'jeudi', label: isAr ? 'Jeu (الخميس)' : 'Jeu', val: profile.jeudi },
    { key: 'Vendredi', label: isAr ? 'Ven (الجمعة)' : 'Ven', val: profile.Vendredi },
    { key: 'Samedi', label: isAr ? 'Sam (السبت)' : 'Sam', val: profile.Samedi },
    { key: 'Dimanche', label: isAr ? 'Dim (الأحد)' : 'Dim', val: profile.Dimanche },
  ]

  const contratBadge = {
    CONTRAT_RENDU: { text: isAr ? 'عقد مستلم (Contrat Rendu)' : 'Contrat Rendu', cls: 'bg-emerald-700 text-white' },
    CONTRAT_NON_RENDU: { text: isAr ? 'عقد غير مستلم (Non Rendu)' : 'Contrat Non Rendu', cls: 'bg-red-700 text-white' },
    EN_ATTENTE: { text: isAr ? 'في الانتظار (En Attente)' : 'En Attente', cls: 'bg-amber-500 text-black' },
    AUCUN: { text: isAr ? 'بدون عقد ثلاجة' : 'Sans contrat frigo', cls: 'bg-gray-300 text-gray-800' },
  }[profile.contratStatus] || { text: isAr ? 'بدون عقد' : 'Sans contrat', cls: 'bg-gray-300 text-gray-800' }

  return (
    <div className="bg-[#d4d0c8] border-2 border-white border-r-gray-700 border-b-gray-700 p-2.5 text-xs select-none space-y-2.5">
      {/* 1. شريط عنوان نموذج F_Clients & Parc MDF */}
      <div className="bg-[#000080] text-white px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm">
            🧊 Indicateurs Commerciaux &amp; Suivi Frigos — {profile.Code} : {profile.Nom}
          </span>
          <span className="bg-blue-900 border border-white/40 px-2 py-0.5 text-[11px] font-bold">
            Secteur: {profile.secteur} | Vendeur: {profile.Vendeur}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {profile.gpsLink && (
            <a
              href={profile.gpsLink}
              target="_blank"
              rel="noreferrer"
              className="bg-emerald-400 text-black font-bold px-2.5 py-0.5 border border-black hover:bg-emerald-300 cursor-pointer shadow-2xs"
            >
              📍 Maps ({profile.ClassementDistanceKm} Km)
            </a>
          )}
          {onRequestMdfAction && (
            <>
              <button
                type="button"
                onClick={() => onRequestMdfAction(profile.Code, 'DMD_MDF')}
                className="bg-amber-300 text-black font-bold px-2.5 py-0.5 border border-black hover:bg-amber-200 cursor-pointer shadow-2xs"
              >
                {isAr ? '+ طلب ثلاجة (DMD)' : '+ Demande Frigo (DMD)'}
              </button>
              <button
                type="button"
                onClick={() => onRequestMdfAction(profile.Code, 'SAV_REPARATION')}
                className="bg-red-200 text-red-900 font-bold px-2.5 py-0.5 border border-black hover:bg-red-100 cursor-pointer shadow-2xs"
              >
                {isAr ? '🔧 صيانة ثلاجة (SAV)' : '🔧 Maintenance Frigo (SAV)'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* 2. لوحة مؤشرات الزيارة والثلاجة (F_Clients Header Controls) */}
      <div className="grid grid-cols-12 gap-2">
        {/* بطاقة الثلاجة والعقد */}
        <div className="col-span-12 lg:col-span-5 bg-[#c0c0c0] border border-gray-600 p-2 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-gray-800">Code MDF / N° Série Frigo:</span>
            <div className="flex items-center gap-1.5">
              <span className="bg-[#ffffcc] border border-gray-700 px-2 py-0.5 font-mono font-bold text-[#800000]">
                {profile.codeMdff || profile.codeMdf || (isAr ? '— غير مسجل —' : '— Non enregistré —')}
              </span>
              {profile.modeleMdf && (
                <span className="bg-sky-100 text-sky-900 border border-sky-600 px-1.5 py-0.5 font-bold text-[10px]">
                  {profile.modeleMdf}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-bold text-gray-800">Type MDF / Statut Contrat:</span>
            <div className="flex items-center gap-1.5">
              {profile.typeMdf && (
                <span className="bg-white border border-gray-700 px-1.5 py-0.5 font-bold">
                  {profile.typeMdf}
                </span>
              )}
              <span className={`px-2 py-0.5 font-bold text-[11px] ${contratBadge.cls}`}>
                {contratBadge.text}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-bold text-gray-800">Éligibilité Nouvelle MDF (mdf_Avoir_Autres):</span>
            <span
              className={`px-2 py-0.5 font-bold ${
                profile.isEligibleForNewMdf
                  ? 'bg-emerald-200 text-emerald-900 border border-emerald-700'
                  : 'bg-gray-200 text-gray-700'
              }`}
            >
              {profile.isEligibleForNewMdf
                ? isAr ? '✅ مؤهل لثلاجة جديدة (Éligible)' : '✅ Éligible nouveau frigo'
                : isAr ? 'غير طالب / مكتفٍ' : 'Non demandeur / Satisfait'}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-bold text-gray-800">Dernière Réparation SAV:</span>
            <div className="flex items-center gap-1">
              <span className="bg-white border border-gray-600 px-2 py-0.5 font-mono font-bold max-w-[200px] truncate" title={profile.DernierReparation}>
                {profile.DernierReparation || (isAr ? 'لا يوجد سجل عطل' : 'Aucune panne enregistrée')}
              </span>
              {profile.actionsHistory && profile.actionsHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHistory(!showHistory)}
                  className="bg-gray-700 text-white px-1.5 py-0.5 text-[10px] font-bold hover:bg-black"
                  title={isAr ? 'عرض سجل التدخلات التاريخية' : "Afficher l'historique des interventions"}
                >
                  {showHistory
                    ? isAr ? 'إخفاء' : 'Masquer'
                    : isAr ? `السجل (${profile.actionsHistory.length})` : `Historique (${profile.actionsHistory.length})`}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* بطاقة أيام الزيارة السبعة وتكرار المرور */}
        <div className="col-span-12 lg:col-span-7 bg-[#c0c0c0] border border-gray-600 p-2 flex flex-col justify-between shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-500 pb-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-black">Dernière Visite:</span>
              <span className="bg-white border border-gray-700 px-2 py-0.5 font-mono font-bold text-blue-900">
                {profile.DernierVisite || profile.DernierVisitec}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-bold text-black">Période Inactivité:</span>
              <span
                className={`px-2 py-0.5 font-mono font-bold border ${
                  profile.Periode > 7
                    ? 'bg-red-600 text-white border-red-900'
                    : 'bg-emerald-100 text-emerald-900 border-emerald-700'
                }`}
              >
                {profile.Periode} {isAr ? 'يوم' : 'j'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-bold text-black">Fréquence / Semaine:</span>
              <span className="bg-[#ffffcc] border border-gray-700 px-2.5 py-0.5 font-mono font-bold text-[#800000]">
                {profile.Frequance} / 7
              </span>
            </div>
          </div>

          {/* خانات أيام الأسبوع السبعة */}
          <div className="grid grid-cols-7 gap-1 pt-1.5">
            {days.map((d) => (
              <div
                key={d.key}
                className={`border px-1.5 py-1 text-center font-bold ${
                  d.val
                    ? 'bg-[#000080] text-white border-black'
                    : 'bg-gray-200 text-gray-500 border-gray-400'
                }`}
              >
                <div className="text-[10px]">{d.label}</div>
                <div className="text-xs mt-0.5">{d.val ? '✔' : '—'}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* سجل التدخلات التاريخية T00ACTIONS (إذا تم تفعيله) */}
      {showHistory && profile.actionsHistory && profile.actionsHistory.length > 0 && (
        <div className="bg-[#f0f0e8] border border-gray-600 p-2 space-y-1">
          <div className="font-bold text-gray-800 text-[11px] flex justify-between">
            <span>
              {isAr
                ? `🔧 سجل الأعطال والصيانة التاريخي للزبون (${profile.actionsHistory.length} عملية):`
                : `🔧 Historique des pannes et maintenance client (${profile.actionsHistory.length} action(s)) :`}
            </span>
            <span className="text-gray-500 font-mono text-[10px]">Historique Actions &amp; Maintenance</span>
          </div>
          <div className="max-h-32 overflow-y-auto space-y-1">
            {profile.actionsHistory.map((act) => (
              <div key={act.id} className="bg-white border border-gray-400 p-1 flex justify-between items-center text-[10px]">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-blue-900">{act.dateReparation || act.dateAction}</span>
                  <span className="font-bold text-gray-800">{act.obsFrigo || act.obsReparation || (isAr ? 'صيانة' : 'Maintenance')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-1.5 py-0.2 font-bold ${act.traite ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {act.traite ? (isAr ? 'معالج' : 'Traité') : isAr ? 'قيد المعالجة' : 'En cours'}
                  </span>
                  {act.localisation && (
                    <a href={act.localisation} target="_blank" rel="noreferrer" className="text-blue-700 underline font-bold">
                      📍 GPS
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. الجدول الفرعي F_Clients_Analyses (استعلام التقييم الشهري r00) */}
      <div className="bg-white border-2 border-gray-700 shadow-xs">
        <div className="bg-[#5a6be6] text-white px-2.5 py-1 flex items-center justify-between">
          <span className="font-bold">
            📊 Indicateurs Mensuels de Tirage Client
          </span>
          <span className="text-[11px]">
            Derivé (CA/J arrondi 50 DH) | UHT (Pack/Sem) | Raibi (Pack/Sem) | LP (U/Jour) | FDD (U/Mois)
          </span>
        </div>

        <div className="overflow-x-auto max-h-[260px]">
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-[#e0e0e0] text-black font-bold border-b border-gray-600 sticky top-0 z-10">
                <th className="border border-gray-400 px-2 py-1 text-center">MOIS (yyyymm)</th>
                <th className="border border-gray-400 px-2 py-1 text-center">NBJ Ouvrables</th>
                <th className="border border-gray-400 px-2 py-1 text-right bg-yellow-100 text-[#800000]">
                  Derivé (CA/J)
                </th>
                <th className="border border-gray-400 px-2 py-1 text-right bg-blue-50 text-blue-900">
                  UHT (Pack/Sem)
                </th>
                <th className="border border-gray-400 px-2 py-1 text-right bg-pink-50 text-pink-900">
                  Raibi (Sem)
                </th>
                <th className="border border-gray-400 px-2 py-1 text-right bg-emerald-50 text-emerald-900">
                  LP 47CL (U/J)
                </th>
                <th className="border border-gray-400 px-2 py-1 text-right bg-amber-50 text-amber-900">
                  FDD CDL (U/Mois)
                </th>
                <th className="border border-gray-400 px-1.5 py-1 text-center">Lun</th>
                <th className="border border-gray-400 px-1.5 py-1 text-center">Mar</th>
                <th className="border border-gray-400 px-1.5 py-1 text-center">Mer</th>
                <th className="border border-gray-400 px-1.5 py-1 text-center">Jeu</th>
                <th className="border border-gray-400 px-1.5 py-1 text-center">Ven</th>
                <th className="border border-gray-400 px-1.5 py-1 text-center">Sam</th>
                <th className="border border-gray-400 px-1.5 py-1 text-center">Dim</th>
              </tr>
            </thead>
            <tbody>
              {profile.monthlyAnalyses.length === 0 ? (
                <tr>
                  <td colSpan={14} className="text-center py-4 text-gray-500 font-bold">
                    {isAr
                      ? 'لا توجد حركات مبيعات شهرية مسجلة لهذا الزبون في الأرشيف'
                      : 'Aucun mouvement de vente mensuel enregistré pour ce client dans les archives'}
                  </td>
                </tr>
              ) : (
                profile.monthlyAnalyses.map((row) => (
                  <tr key={row.MOIS} className="hover:bg-yellow-50 border-b border-gray-300">
                    <td className="border border-gray-400 px-2 py-1 text-center font-mono font-bold bg-[#ffffcc]">
                      {row.MOIS}
                    </td>
                    <td className="border border-gray-400 px-2 py-1 text-center font-mono">
                      {row.NBJ} j
                    </td>
                    <td className="border border-gray-400 px-2 py-1 text-right font-mono font-bold text-[#800000] bg-yellow-50/60">
                      {row.Derive} DH/j
                    </td>
                    <td className="border border-gray-400 px-2 py-1 text-right font-mono font-bold text-blue-900">
                      {row.UHT}
                    </td>
                    <td className="border border-gray-400 px-2 py-1 text-right font-mono font-bold text-pink-900">
                      {row.Raibi}
                    </td>
                    <td className="border border-gray-400 px-2 py-1 text-right font-mono font-bold text-emerald-900">
                      {row.LP}
                    </td>
                    <td className="border border-gray-400 px-2 py-1 text-right font-mono font-bold text-amber-900">
                      {row.FDD}
                    </td>
                    <td className="border border-gray-400 px-1.5 py-1 text-center font-mono">
                      {row.lundi || ''}
                    </td>
                    <td className="border border-gray-400 px-1.5 py-1 text-center font-mono">
                      {row.mardi || ''}
                    </td>
                    <td className="border border-gray-400 px-1.5 py-1 text-center font-mono">
                      {row.mercredi || ''}
                    </td>
                    <td className="border border-gray-400 px-1.5 py-1 text-center font-mono">
                      {row.jeudi || ''}
                    </td>
                    <td className="border border-gray-400 px-1.5 py-1 text-center font-mono">
                      {row.vendredi || ''}
                    </td>
                    <td className="border border-gray-400 px-1.5 py-1 text-center font-mono">
                      {row.samedi || ''}
                    </td>
                    <td className="border border-gray-400 px-1.5 py-1 text-center font-mono">
                      {row.dimanche || ''}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
