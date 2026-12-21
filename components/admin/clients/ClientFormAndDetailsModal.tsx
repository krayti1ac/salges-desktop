'use client'

import React from 'react'
import Link from 'next/link'
import {
  Plus,
  Edit2,
  Trash2,
  Image as ImageIcon,
  Upload,
  Maximize2,
  ClipboardPaste,
  Sparkles,
  Lock,
  Unlock,
} from 'lucide-react'
import FClientsAnalysesSubform from '@/components/admin/FClientsAnalysesSubform'
import type { AdminClientsController } from '@/hooks/useAdminClientsController'
import { isClientClosed } from '@/lib/clients/admin-clients-utils'

export { ClientActionModals } from './ClientModals'

export function ClientFormAndDetailsModal({ c }: { c: AdminClientsController }) {
  const { isAr, selectedClient, evaluatedProfile, selectedClientVisitStats } = c

  if (c.activeTab === 'analyses') {
    return (
      <div>
        {evaluatedProfile ? (
          <FClientsAnalysesSubform
            profile={evaluatedProfile}
            onRequestMdfAction={c.handleRequestMdfAction}
          />
        ) : (
          <div className="p-8 text-center text-slate-500 font-bold bg-white border border-slate-300">
            {isAr
              ? 'يرجى اختيار زبون من الجدول لعرض تقييم مسحوباته الشهرية وحظيرة الثلاجات'
              : 'Veuillez sélectionner un client dans le tableau pour afficher son évaluation mensuelle et son parc frigos.'}
          </div>
        )}
      </div>
    )
  }

  return (
    <div>
      <fieldset className="border border-[#a0bcd4] bg-[#f8fafc] p-3 rounded-xs relative">
        <legend className="px-1 text-xs font-semibold text-slate-800">Clients</legend>

        <div className="grid grid-cols-12 gap-x-4 gap-y-2 text-xs">
          {/* Col 1 */}
          <div className="col-span-3 space-y-2">
            <div className="flex items-center gap-1">
              <span className="w-16 text-slate-700">Nom :</span>
              <input
                type="text"
                value={c.formNom ?? ''}
                onChange={(e) => c.setFormNom(e.target.value)}
                placeholder="Nom du client / Magasin"
                className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-bold text-sky-950"
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="w-16 text-slate-700">Adresse:</span>
              <textarea
                rows={2}
                value={c.formAdresse ?? ''}
                onChange={(e) => c.setFormAdresse(e.target.value)}
                placeholder="Adresse ou repère"
                className="flex-1 px-1.5 py-0.5 border border-[#8faec7] bg-white rounded-xs resize-none"
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="w-16 text-slate-700">ICE:</span>
              <input
                type="text"
                value={c.formIce ?? ''}
                onChange={(e) => c.setFormIce(e.target.value)}
                placeholder="15 chiffres ICE"
                className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="w-16 text-slate-700">N° Frigo:</span>
              <input
                type="text"
                value={c.formFridge ?? ''}
                onChange={(e) => c.setFormFridge(e.target.value)}
                placeholder="ex: UGUR6850"
                className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="w-16 text-slate-700">Plafond:</span>
              <input
                type="text"
                value={c.formPlafond ?? '0'}
                onChange={(e) => c.setFormPlafond(e.target.value)}
                className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono text-right"
              />
            </div>
          </div>

          {/* Col 2 */}
          <div className="col-span-3 space-y-2">
            <div className="flex items-center gap-1">
              <span className="w-16 text-slate-700">Tel:</span>
              <input
                type="text"
                value={c.formTel ?? ''}
                onChange={(e) => c.setFormTel(e.target.value)}
                placeholder="06XXXXXXXX"
                className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="w-16 text-slate-700">Type :</span>
              <select
                value={c.formType ?? 'Standard'}
                onChange={(e) => c.setFormType(e.target.value)}
                className="flex-1 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
              >
                {c.effectiveClientTypes.map((t) => (
                  <option key={t} value={t}>
                    {isAr && t === 'Boutique' ? 'Boutique حانوت' : t}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => c.setAddTypeModalOpen(true)}
                className="w-6 h-6 bg-white hover:bg-slate-100 border border-[#8faec7] rounded-xs font-bold text-sky-800 cursor-pointer active:scale-95"
                title="Ajouter un nouveau type de client"
              >
                +
              </button>
              <Link
                href="/admin/finance/types-clients"
                className="text-[10px] font-semibold text-sky-700 hover:underline px-1 whitespace-nowrap"
                title="Gérer les types de clients"
              >
                Gérer ↗
              </Link>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-16 text-slate-700">Email :</span>
              <input
                type="text"
                value={c.formEmail ?? ''}
                onChange={(e) => c.setFormEmail(e.target.value)}
                placeholder="client@domaine.ma"
                className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs"
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="w-16 text-slate-700">CIN :</span>
              <input
                type="text"
                value={c.formCin ?? ''}
                onChange={(e) => c.setFormCin(e.target.value)}
                placeholder="CIN gérant"
                className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="w-16 text-slate-700">Secteur :</span>
              <select
                value={c.formSecteur ?? 'Clients Camion'}
                onChange={(e) => c.setFormSecteur(e.target.value)}
                className="flex-1 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
              >
                {c.effectiveSecteursList.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => c.setAddSecteurModalOpen(true)}
                className="w-6 h-6 bg-white hover:bg-slate-100 border border-[#8faec7] rounded-xs font-bold text-sky-800 cursor-pointer active:scale-95"
                title="Ajouter un secteur / tournée"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => c.setAddVilleZoneModalOpen(true)}
                className="w-6 h-6 bg-white hover:bg-slate-100 border border-[#8faec7] rounded-xs font-bold text-sky-800 cursor-pointer active:scale-95"
                title="Gestion des Villes & Zones géographiques"
              >
                +
              </button>
            </div>
            <label className="flex items-center gap-1 cursor-pointer pl-16">
              <input
                type="checkbox"
                checked={c.formPlafonner}
                onChange={(e) => c.setFormPlafonner(e.target.checked)}
                className="accent-sky-600"
              />
              <span className="text-slate-700 font-medium">Client plafonner</span>
            </label>
          </div>

          {/* Col 3 */}
          <div className="col-span-3 space-y-2">
            <div className="flex items-center gap-1">
              <span className="w-24 text-slate-700">Commercial :</span>
              <select
                value={c.formCommercial ?? 'CAT 050-200'}
                onChange={(e) => c.setFormCommercial(e.target.value)}
                className="flex-1 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
              >
                {c.commerciauxList.map((comm) => (
                  <option key={comm} value={comm}>
                    {comm}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => c.setAddCommercialModalOpen(true)}
                className="w-6 h-6 bg-white hover:bg-slate-100 border border-[#8faec7] rounded-xs font-bold text-sky-800 cursor-pointer active:scale-95"
                title="Ajouter un commercial ou catégorie"
              >
                +
              </button>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-24 text-slate-700">QRCODE :</span>
              <input
                type="text"
                value={c.formQrCode ?? ''}
                onChange={(e) => c.setFormQrCode(e.target.value)}
                placeholder="Scan QR"
                className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="w-24 text-slate-700">PrixType :</span>
              <select
                value={c.formPrixType ?? '1'}
                onChange={(e) => c.setFormPrixType(e.target.value)}
                className="flex-1 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
              >
                <option value="1">1 (Détail standard)</option>
                <option value="2">2 (Demi-gros)</option>
                <option value="3">3 (Gros)</option>
                <option value="4">4 (Superette / GMS)</option>
              </select>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-24 text-slate-700">Solde Point :</span>
              <input
                type="text"
                value={c.formSoldePoint ?? '0'}
                onChange={(e) => c.setFormSoldePoint(e.target.value)}
                className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono text-right"
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="w-24 text-slate-700">IF :</span>
              <input
                type="text"
                value={c.formIf ?? ''}
                onChange={(e) => c.setFormIf(e.target.value)}
                placeholder="Identifiant fiscal"
                className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
              />
            </div>
          </div>

          {/* Col 4: Statistiques Visites & Photo */}
          <div className="col-span-3 flex flex-col gap-2 p-0.5">
            <div className="bg-white border border-[#94a3b8] rounded-xs p-2 shadow-2xs">
              <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-slate-200">
                <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-sky-600" />
                  <span>Fréquence des Visites</span>
                </span>
                <span
                  className="text-[9px] font-bold px-1.5 py-0.5 bg-sky-50 text-sky-700 border border-sky-200 rounded-xs cursor-help"
                  title={
                    isAr
                      ? 'بيانات إحصائية محسوبة تلقائياً من سجلات المبيعات والزيارات الفعلية - غير مسجلة يدوياً'
                      : 'Statistiques calculées automatiquement depuis les ventes et visites réelles — non saisies manuellement'
                  }
                >
                  {isAr ? '📊 إحصائيات آلية' : '📊 Stats auto'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-1 mb-2.5 text-xs">
                <div className="flex items-center gap-1.5">
                  <label className="font-semibold text-slate-800 text-[11px] whitespace-nowrap cursor-default">
                    DernierVisite
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={selectedClientVisitStats?.dernierVisite || '-'}
                    placeholder="JJ/MM/AAAA"
                    className="w-24 h-6 px-1 border border-[#94a3b8] bg-[#f8fafc] text-center font-bold text-slate-900 rounded-xs text-[11px] cursor-default select-all"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <label className="font-semibold text-slate-800 text-[11px] whitespace-nowrap cursor-default">
                    Frequance
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={String(selectedClientVisitStats?.frequence ?? 0)}
                    className="w-9 h-6 px-1 border border-[#94a3b8] bg-[#f8fafc] text-center font-bold text-sky-900 rounded-xs text-[11px] cursor-default"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs pt-1 border-t border-slate-100">
                <div className="space-y-1.5">
                  <label className="flex items-center justify-between pr-2 cursor-default select-none group">
                    <span className="text-slate-700 font-medium group-hover:text-slate-950">lundi</span>
                    <input
                      type="checkbox"
                      checked={selectedClientVisitStats.jours.lundi}
                      disabled
                      className="w-4 h-4 accent-sky-600 rounded-xs cursor-default disabled:opacity-100"
                    />
                  </label>
                  <label className="flex items-center justify-between pr-2 cursor-default select-none group">
                    <span className="text-slate-700 font-medium group-hover:text-slate-950">mercredi</span>
                    <input
                      type="checkbox"
                      checked={selectedClientVisitStats.jours.mercredi}
                      disabled
                      className="w-4 h-4 accent-sky-600 rounded-xs cursor-default disabled:opacity-100"
                    />
                  </label>
                  <label className="flex items-center justify-between pr-2 cursor-default select-none group">
                    <span className="text-slate-700 font-medium group-hover:text-slate-950">Samedi</span>
                    <input
                      type="checkbox"
                      checked={selectedClientVisitStats.jours.samedi}
                      disabled
                      className="w-4 h-4 accent-sky-600 rounded-xs cursor-default disabled:opacity-100"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center justify-between pr-2 cursor-default select-none group">
                    <span className="text-slate-700 font-medium group-hover:text-slate-950">mardi</span>
                    <input
                      type="checkbox"
                      checked={selectedClientVisitStats.jours.mardi}
                      disabled
                      className="w-4 h-4 accent-sky-600 rounded-xs cursor-default disabled:opacity-100"
                    />
                  </label>
                  <label className="flex items-center justify-between pr-2 cursor-default select-none group">
                    <span className="text-slate-700 font-medium group-hover:text-slate-950">jeudi</span>
                    <input
                      type="checkbox"
                      checked={selectedClientVisitStats.jours.jeudi}
                      disabled
                      className="w-4 h-4 accent-sky-600 rounded-xs cursor-default disabled:opacity-100"
                    />
                  </label>
                  <label className="flex items-center justify-between pr-2 cursor-default select-none group">
                    <span className="text-slate-700 font-medium group-hover:text-slate-950">Dimanche</span>
                    <input
                      type="checkbox"
                      checked={selectedClientVisitStats.jours.dimanche}
                      disabled
                      className="w-4 h-4 accent-sky-600 rounded-xs cursor-default disabled:opacity-100"
                    />
                  </label>
                </div>
              </div>

              <div className="mt-2 pt-1 text-[9px] text-slate-400 text-center italic border-t border-slate-100">
                {selectedClientVisitStats.sourceLabel}
              </div>
            </div>

            <div
              onClick={() => c.photoInputRef.current?.click()}
              className="w-full h-16 border border-dashed border-[#8faec7] bg-slate-50 hover:bg-slate-100 rounded-xs flex items-center justify-center gap-2.5 text-slate-400 relative overflow-hidden group cursor-pointer transition shadow-2xs"
              title="Cliquer pour importer ou voir une photo du magasin ou façade"
            >
              {c.formPhotoUrl ? (
                <>
                  <img src={c.formPhotoUrl} alt="Photo Client" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        c.setPhotoViewerOpen(true)
                      }}
                      className="p-1 bg-white/90 hover:bg-white rounded-full text-slate-800"
                      title="Agrandir la photo"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        c.photoInputRef.current?.click()
                      }}
                      className="p-1 bg-white/90 hover:bg-white rounded-full text-sky-800"
                      title="Changer de photo"
                    >
                      <Upload className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={c.handleRemovePhoto}
                      className="p-1 bg-white/90 hover:bg-white rounded-full text-rose-700"
                      title="Supprimer la photo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-2 text-slate-500">
                  <ImageIcon className="w-5 h-5 text-slate-400 group-hover:scale-110 transition" />
                  <div className="text-left">
                    <div className="text-[10px] font-semibold text-slate-700">
                      Photo Magasin / Façade
                    </div>
                    <div className="text-[9px] text-slate-400">Cliquer pour importer</div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Checkbox Row Below Form */}
          <div className="col-span-12 flex flex-wrap items-center gap-6 pt-2 border-t border-slate-200">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={c.formDefaultPos}
                onChange={(e) => c.setFormDefaultPos(e.target.checked)}
                className="accent-sky-600"
              />
              <span className="text-slate-700">Client Par default (POS)</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={c.formComptant}
                onChange={(e) => c.setFormComptant(e.target.checked)}
                className="accent-sky-600"
              />
              <span className="text-slate-700">Client Comptant</span>
            </label>

            <div className="flex items-center gap-1">
              <span className="text-slate-700">Échéance :</span>
              <input
                type="number"
                value={c.formEcheance}
                onChange={(e) => c.setFormEcheance(e.target.value)}
                className="w-14 h-6 px-1 border border-[#8faec7] bg-white rounded-xs text-center font-mono"
              />
              <span className="text-slate-700">Jour</span>
            </div>

            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={c.formDesactGps}
                onChange={(e) => c.setFormDesactGps(e.target.checked)}
                className="accent-sky-600"
              />
              <span className="text-slate-700">Désact. restrictions GPS</span>
            </label>

            <div
              className={`flex items-center gap-1.5 px-2 py-0.5 border rounded-xs ${
                c.formStatutMagasin === 'FERME'
                  ? 'bg-rose-50 border-rose-300 text-rose-900'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-900'
              }`}
            >
              <span className="font-bold text-[11px]">
                {isAr ? 'حالة المحل :' : 'État Magasin :'}
              </span>
              <select
                value={c.formStatutMagasin}
                onChange={(e) => {
                  const val = e.target.value as 'ACTIF' | 'FERME'
                  c.setFormStatutMagasin(val)
                  if (val === 'FERME' && !c.formDateFermeture) {
                    c.setFormDateFermeture(new Date().toLocaleDateString('fr-FR'))
                  }
                }}
                className="h-6 px-1 border border-slate-300 bg-white rounded-xs font-bold text-xs cursor-pointer"
              >
                <option value="ACTIF">{isAr ? '🟢 نشط (مفتوح)' : '🟢 Actif (Ouvert)'}</option>
                <option value="FERME">
                  {isAr ? '🔒 محل مغلق نهائياً' : '🔒 Fermé définitivement'}
                </option>
              </select>
              {c.formStatutMagasin === 'FERME' && (
                <input
                  type="text"
                  value={c.formMotifFermeture}
                  onChange={(e) => c.setFormMotifFermeture(e.target.value)}
                  placeholder={isAr ? 'سبب الإغلاق...' : 'Motif fermeture...'}
                  className="h-6 w-36 px-1.5 border border-rose-300 bg-white rounded-xs text-[11px] text-slate-800"
                />
              )}
            </div>

            <button
              type="button"
              onClick={c.handleQuickPasteFromClipboard}
              className="px-2.5 py-1 bg-sky-50 hover:bg-sky-100 border border-sky-300 rounded text-sky-800 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition active:scale-95 shadow-2xs"
              title="Définir la position GPS du client en collant un lien WhatsApp ou Google Maps"
            >
              <ClipboardPaste className="w-3.5 h-3.5 text-sky-600" />
              <span>Coller Lien GPS (Presse-papier)</span>
            </button>
          </div>
        </div>

        {/* Quick Indicators Bar [r00] & MDF */}
        {selectedClient && evaluatedProfile && (
          <div className="mt-3 p-2 bg-gradient-to-r from-blue-50 to-amber-50 border border-blue-200 rounded-xs flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 flex-wrap font-mono">
              <span className="font-sans font-bold text-slate-800 flex items-center gap-1">
                {isAr ? '📊 مؤشرات السحب التجاري:' : '📊 Indicateurs de Tirage Commercial :'}
              </span>
              <span className="bg-yellow-100 text-[#800000] px-2 py-0.5 rounded border border-yellow-300 font-bold">
                Derivé: {evaluatedProfile.monthlyAnalyses[0]?.Derive || 0} DH/j
              </span>
              <span className="bg-blue-100 text-blue-900 px-2 py-0.5 rounded border border-blue-300 font-bold">
                UHT: {evaluatedProfile.monthlyAnalyses[0]?.UHT || 0} P/sem
              </span>
              <span className="bg-pink-100 text-pink-900 px-2 py-0.5 rounded border border-pink-300 font-bold">
                Raibi: {evaluatedProfile.monthlyAnalyses[0]?.Raibi || 0} P/sem
              </span>
              <span className="bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded border border-emerald-300 font-bold">
                LP: {evaluatedProfile.monthlyAnalyses[0]?.LP || 0} U/j
              </span>
              <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded border border-amber-300 font-bold">
                FDD: {evaluatedProfile.monthlyAnalyses[0]?.FDD || 0} U/m
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="bg-white px-2 py-0.5 border border-slate-300 font-bold text-slate-700">
                🧊 {evaluatedProfile.codeMdff || (isAr ? 'بدون ثلاجة مسجلة' : 'Sans frigo enregistré')}
              </span>
              <button
                type="button"
                onClick={() => c.setActiveTab('analyses')}
                className="px-3 py-1 bg-blue-700 hover:bg-blue-600 text-white font-bold rounded-xs flex items-center gap-1 cursor-pointer transition shadow-xs"
              >
                <span>
                  {isAr ? 'عرض التقييم الكامل و MDF ↗' : 'Voir évaluation complète & MDF ↗'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Action Buttons (+ Ajouter, Modifier, Supprimer, Statut) */}
        <div className="flex items-center justify-center gap-6 pt-4">
          <button
            onClick={c.handleAjouter}
            className="w-36 h-8 bg-white hover:bg-sky-50 active:scale-95 border border-slate-300 rounded-xs flex items-center justify-center gap-2 font-bold text-sky-800 shadow-xs cursor-pointer transition"
            title="Enregistrer comme nouveau client"
          >
            <Plus className="w-4 h-4 text-sky-600" />
            <span>Ajouter</span>
          </button>
          <button
            onClick={c.handleModifier}
            className="w-36 h-8 bg-white hover:bg-slate-50 active:scale-95 border border-slate-300 rounded-xs flex items-center justify-center gap-2 font-bold text-sky-800 shadow-xs cursor-pointer transition"
            title="Mettre à jour les informations du client sélectionné"
          >
            <Edit2 className="w-4 h-4 text-sky-600" />
            <span>Modifier</span>
          </button>
          <button
            onClick={c.handleSupprimer}
            className="w-36 h-8 bg-white hover:bg-amber-50 active:scale-95 border border-slate-300 rounded-xs flex items-center justify-center gap-2 font-bold text-amber-800 shadow-xs cursor-pointer transition"
            title="Supprimer ce client"
          >
            <Trash2 className="w-4 h-4 text-amber-600" />
            <span>Supprimer</span>
          </button>
          {selectedClient && c.selectedId !== 'NEW' && (
            <button
              type="button"
              onClick={() => c.handleToggleClientShopStatus(selectedClient)}
              className={`px-4 h-8 active:scale-95 border rounded-xs flex items-center justify-center gap-2 font-bold shadow-xs cursor-pointer transition ${
                isClientClosed(selectedClient)
                  ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-400 text-emerald-800'
                  : 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-800'
              }`}
              title={
                isClientClosed(selectedClient)
                  ? isAr
                    ? 'إعادة تفعيل المحل وإرجاعه للزبناء النشطين'
                    : 'Réactiver ce client dans les magasins actifs'
                  : isAr
                    ? 'تصنيف المحل كمغلق وفصله عن الزبناء النشطين'
                    : 'Marquer ce magasin comme fermé définitivement'
              }
            >
              {isClientClosed(selectedClient) ? (
                <Unlock className="w-4 h-4 text-emerald-600" />
              ) : (
                <Lock className="w-4 h-4 text-rose-600" />
              )}
              <span>
                {isClientClosed(selectedClient)
                  ? isAr
                    ? 'إعادة تفعيل المحل'
                    : 'Réactiver Magasin'
                  : isAr
                    ? 'تصنيف كمحل مغلق'
                    : 'Marquer Fermé'}
              </span>
            </button>
          )}
        </div>
      </fieldset>
    </div>
  )
}

export default ClientFormAndDetailsModal
