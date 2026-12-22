'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { Search, MapPin, FileBarChart, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import type { AdminSalesController } from '@/hooks/useAdminSalesController'

interface FilterBarProps {
  ctx: AdminSalesController
  isAr: boolean
}

export const FilterBar = React.memo(function FilterBar({ ctx, isAr }: FilterBarProps) {
  const router = useRouter()

  return (
    <>
      {/* CANAL DE VENTE FILTER BAR */}
      <div className="flex items-center justify-between gap-2 p-1.5 bg-slate-100 border border-slate-300 rounded-sm">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-bold text-slate-800">
            {isAr ? 'قناة البيع والتوزيع :' : 'Canal de Vente :'}
          </span>
          <button
            type="button"
            onClick={() => ctx.setSelectedChannel('all')}
            className={`px-2 py-0.5 text-xs rounded font-semibold transition cursor-pointer ${
              ctx.selectedChannel === 'all'
                ? 'bg-slate-800 text-white shadow-2xs font-bold'
                : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-300'
            }`}
          >
            {isAr ? '🌐 جميع القنوات (الكل)' : '🌐 Tous les canaux'}
          </button>
          <button
            type="button"
            onClick={() => ctx.setSelectedChannel('depot')}
            className={`px-2.5 py-0.5 text-xs rounded font-semibold transition flex items-center gap-1 cursor-pointer ${
              ctx.selectedChannel === 'depot'
                ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                : 'bg-white text-slate-700 hover:bg-emerald-50 border border-slate-300'
            }`}
          >
            {isAr ? '🏬 البيع المباشر من المستودع' : '🏬 Ventes Directes Dépôt'}
          </button>
          <button
            type="button"
            onClick={() => ctx.setSelectedChannel('vendeur')}
            className={`px-2.5 py-0.5 text-xs rounded font-semibold transition flex items-center gap-1 cursor-pointer ${
              ctx.selectedChannel === 'vendeur'
                ? 'bg-[#0284c7] text-white shadow-2xs font-bold'
                : 'bg-white text-slate-700 hover:bg-sky-50 border border-slate-300'
            }`}
          >
            {isAr ? '🚐 مبيعات البائعين والوكالات' : '🚐 Ventes Vendeurs Agence'}
          </button>
          <button
            type="button"
            onClick={() => ctx.setSelectedChannel('chauffeur')}
            className={`px-2.5 py-0.5 text-xs rounded font-semibold transition flex items-center gap-1 cursor-pointer ${
              ctx.selectedChannel === 'chauffeur'
                ? 'bg-amber-600 text-white shadow-2xs font-bold'
                : 'bg-white text-slate-700 hover:bg-amber-50 border border-slate-300'
            }`}
          >
            {isAr ? '🚛 تحميل الشاحنات والبائعين' : '🚛 Expéditions & Vendeurs'}
          </button>
        </div>
        <div className="text-[11px] font-bold text-slate-600">
          {ctx.filteredConsultList.length} BL(s) affiché(s)
        </div>
      </div>

      {/* Filter Section Top */}
      <div className="grid grid-cols-12 gap-3">
        <div className="col-span-8 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-slate-700">Client :</span>
              <input
                type="text"
                value={ctx.consultClientSearch}
                onChange={(e) => ctx.setConsultClientSearch(e.target.value)}
                className="h-6 w-36 px-1.5 border border-slate-400 rounded-xs bg-white text-xs"
              />
              <button
                type="button"
                onClick={() => toast.info(`Recherche des BLs pour le client "${ctx.consultClientSearch || 'Tous'}"...`)}
                className="w-6 h-6 border border-slate-400 rounded-xs bg-white hover:bg-slate-50 active:scale-95 flex items-center justify-center shadow-2xs cursor-pointer"
                title="Lancer la recherche"
              >
                <Search className="w-3.5 h-3.5 text-slate-600" />
              </button>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[11px] text-slate-700">Type :</span>
              <select
                value={ctx.consultType}
                onChange={(e) => ctx.setConsultType(e.target.value)}
                className="h-6 px-1.5 border border-slate-400 rounded-xs bg-white text-xs w-28"
              >
                <option value=""></option>
                <option value="Standard">Standard</option>
              </select>
            </div>

            <select
              value={ctx.consultPeriod}
              onChange={(e) => ctx.setConsultPeriod(e.target.value)}
              className="h-6 px-1.5 border border-slate-400 rounded-xs bg-white text-xs w-32 font-semibold"
            >
              <option value="aujourd'hui">aujourd&apos;hui</option>
              <option value="hier">hier</option>
              <option value="ce_mois">ce mois</option>
              <option value="tout">Tous</option>
            </select>

            <div className="flex items-center gap-1">
              <span className="text-[11px] text-slate-700">Mois :</span>
              <input type="text" className="h-6 w-14 text-center border border-slate-400 rounded-xs bg-white text-xs" />
            </div>
          </div>

          <div className="flex gap-2">
            <div className="w-48 h-20 border border-slate-400 rounded-xs bg-white p-1 overflow-auto text-[10px] flex flex-col gap-0.5 shrink-0">
              <label className="flex items-center gap-1 font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={ctx.agenciesChecklist.all}
                  onChange={(e) => ctx.setAgenciesChecklist({ all: e.target.checked, a027: e.target.checked, a041: e.target.checked, a082: e.target.checked })}
                />
                <span>S.TOUS</span>
              </label>
              <label className="flex items-center gap-1">
                <input type="checkbox" checked={ctx.agenciesChecklist.a027} onChange={(e) => ctx.setAgenciesChecklist({ ...ctx.agenciesChecklist, a027: e.target.checked })} />
                <span>027:ABDELAILAH BOUKATCHA</span>
              </label>
              <label className="flex items-center gap-1">
                <input type="checkbox" checked={ctx.agenciesChecklist.a041} onChange={(e) => ctx.setAgenciesChecklist({ ...ctx.agenciesChecklist, a041: e.target.checked })} />
                <span>041:KAMAL FAYAD</span>
              </label>
              <label className="flex items-center gap-1">
                <input type="checkbox" checked={ctx.agenciesChecklist.a082} onChange={(e) => ctx.setAgenciesChecklist({ ...ctx.agenciesChecklist, a082: e.target.checked })} />
                <span>082:DAFOUNE ISSAM</span>
              </label>
            </div>

            <div className="flex flex-col gap-1 flex-1">
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1 text-[10px]">
                  <input type="checkbox" />
                  <span>dateCreation CL</span>
                </label>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-slate-600">Debut :</span>
                  <input type="date" value={ctx.consultDateDebut} onChange={(e) => ctx.setConsultDateDebut(e.target.value)} className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-[10px]" />
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-slate-600">Fin :</span>
                  <input type="date" value={ctx.consultDateFin} onChange={(e) => ctx.setConsultDateFin(e.target.value)} className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-[10px]" />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-600 w-12">Secteurs :</span>
                <select value={ctx.consultSecteur} onChange={(e) => ctx.setConsultSecteur(e.target.value)} className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-[10px] flex-1">
                  <option value="">Tous les secteurs</option>
                  {ctx.sectorsList.map((sec) => (
                    <option key={sec.id} value={sec.code}>{sec.nom}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-600 w-12">COM :</span>
                <select value={ctx.consultCom} onChange={(e) => ctx.setConsultCom(e.target.value)} className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-[10px] flex-1">
                  <option value="">Tous les commerciaux</option>
                  {ctx.userAgencies.map((ag) => (
                    <option key={ag} value={ag}>{ag}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-0.5">
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-slate-700">BL N° :</span>
              <input type="text" value={ctx.consultBlNo} onChange={(e) => ctx.setConsultBlNo(e.target.value)} className="h-5 w-24 px-1 border border-slate-400 rounded-xs bg-white text-xs font-mono" />
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-slate-700">CMD N° :</span>
              <input type="text" value={ctx.consultCmdNo} onChange={(e) => ctx.setConsultCmdNo(e.target.value)} className="h-5 w-24 px-1 border border-slate-400 rounded-xs bg-white text-xs font-mono" />
            </div>
            <label className="flex items-center gap-1 text-[11px] text-sky-700">
              <input type="checkbox" />
              <span>Utili.CMDS</span>
            </label>
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-slate-600">Utilisateur :</span>
              <input type="text" className="h-5 w-24 px-1 border border-slate-400 rounded-xs bg-white text-xs" />
            </div>
          </div>
        </div>

        <div className="col-span-4 flex flex-col items-end gap-2">
          <div className="flex items-center gap-2 w-full justify-end">
            <Button
              onClick={() => {
                if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('salges_pos_sales_updated'))
                toast.info('Actualisation des Bons de Livraison')
              }}
              className="h-9 px-10 text-xs font-bold text-white bg-red-600 hover:bg-red-700 border border-red-700 shadow-sm rounded-md"
            >
              Actualiser
            </Button>
            <label className="flex items-center gap-1 text-[10px] text-slate-600">
              <input type="checkbox" />
              <span>A.Autre Infos</span>
            </label>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={() => router.push('/admin/ventes/visites')}
              className="h-7 px-4 bg-[#65a30d] hover:bg-[#4d7c0f] text-white rounded-xs text-xs font-bold flex items-center gap-1 shadow-2xs cursor-pointer"
              title="Afficher la carte GPS en temps réel"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Carte(GPS)</span>
            </button>
            <label className="flex items-center gap-1 text-[10px] text-slate-600">
              <input type="checkbox" />
              <span>A.GPS Detail</span>
            </label>
          </div>

          <div className="flex flex-col items-end gap-1 pt-1">
            <div className="flex items-center gap-2">
              <button
                onClick={() => router.push('/admin/statistiques?view=pos_vente')}
                className="text-xs text-slate-800 hover:underline flex items-center gap-1 cursor-pointer font-semibold"
                title="Consulter le rapport des ventes"
              >
                <FileBarChart className="w-3.5 h-3.5" />
                <span>Rapport de Vente</span>
              </button>
              <label className="flex items-center gap-1 text-[10px] text-slate-600">
                <input type="checkbox" defaultChecked />
                <span>Local</span>
              </label>
            </div>
            <button
              onClick={() => router.push('/admin/statistiques/ventes')}
              className="text-xs text-slate-800 hover:underline flex items-center gap-1 cursor-pointer"
              title="Consulter le rapport des remises par famille"
            >
              <span>🏷 Rapport des Remises (Familles)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Printing Parameters Box */}
      <fieldset className="border border-slate-300 rounded-sm px-2.5 pt-0.5 pb-1 bg-transparent flex flex-wrap items-center justify-between">
        <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Parametre d&apos;impression</legend>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer"><input type="checkbox" /><span>Imp Ticket</span></label>
          <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer"><input type="checkbox" /><span>Imp Direct</span></label>
          <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer"><input type="checkbox" /><span>cacher PU</span></label>
          <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer"><input type="checkbox" /><span>IMP BS</span></label>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-slate-700">NBR Copie :</span>
            <select value={ctx.consultNbrCopie} onChange={(e) => ctx.setConsultNbrCopie(Number(e.target.value))} className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-xs">
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </select>
          </div>
          <Button onClick={() => toast.success('Impression groupée lancée')} className="h-6 px-4 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs shadow-2xs">
            <Printer className="w-3.5 h-3.5 mr-1" />
            Imprimer Tous
          </Button>
        </div>
      </fieldset>

      {/* Colored Status Badges Bar */}
      <div className="grid grid-cols-4 gap-1 pt-1 font-sans font-bold text-xs text-center text-white select-none">
        <div
          onClick={() => ctx.setConsultFilterStatus(ctx.consultFilterStatus === 'non_regle' ? null : 'non_regle')}
          className={`py-1 rounded-xs cursor-pointer bg-black hover:opacity-90 transition-opacity ${ctx.consultFilterStatus === 'non_regle' ? 'ring-2 ring-yellow-400' : ''}`}
        >
          BL Non réglé
        </div>
        <div
          onClick={() => ctx.setConsultFilterStatus(ctx.consultFilterStatus === 'regle' ? null : 'regle')}
          className={`py-1 rounded-xs cursor-pointer bg-[#0d9488] hover:opacity-90 transition-opacity ${ctx.consultFilterStatus === 'regle' ? 'ring-2 ring-yellow-400' : ''}`}
        >
          BL réglé
        </div>
        <div
          onClick={() => ctx.setConsultFilterStatus(ctx.consultFilterStatus === 'partiel' ? null : 'partiel')}
          className={`py-1 rounded-xs cursor-pointer bg-[#ea580c] hover:opacity-90 transition-opacity ${ctx.consultFilterStatus === 'partiel' ? 'ring-2 ring-yellow-400' : ''}`}
        >
          BL réglé partiellement
        </div>
        <div
          onClick={() => ctx.setConsultFilterStatus(ctx.consultFilterStatus === 'facture' ? null : 'facture')}
          className={`py-1 rounded-xs cursor-pointer bg-[#1d4ed8] hover:opacity-90 transition-opacity ${ctx.consultFilterStatus === 'facture' ? 'ring-2 ring-yellow-400' : ''}`}
        >
          BL facturé
        </div>
      </div>
    </>
  )
})
