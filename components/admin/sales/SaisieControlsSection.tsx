'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Search, Package } from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import type { AdminSalesController, PriceTier } from '@/hooks/useAdminSalesController'

interface SaisieControlsSectionProps {
  ctx: AdminSalesController
  isAr: boolean
}

export const SaisieControlsSection = React.memo(function SaisieControlsSection({
  ctx,
  isAr,
}: SaisieControlsSectionProps) {
  const router = useRouter()
  const soldeVal = Number((ctx.currentClient as unknown as Record<string, unknown>)?.solde ?? (ctx.currentClient as unknown as Record<string, unknown>)?.balance ?? ctx.currentClient?.soldeActuel ?? 0)

  return (
    <>
      {/* Channel Selector Bar for Saisie BL */}
      <div className="px-3 pt-2">
        <div className="flex items-center justify-between gap-2 p-1.5 bg-slate-50 border border-slate-300 rounded-sm">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-700">
              {isAr ? 'قناة البيع والتوزيع :' : 'Canal de Vente :'}
            </span>
            <button
              type="button"
              onClick={() => {
                ctx.setSelectedChannel('depot')
                ctx.setCommercial('COMPTOIR DEPOT / SIEGE')
                ctx.setChauffeur('')
                toast.info(isAr ? 'تم تفعيل القناة: البيع المباشر من المستودع / الشباك' : 'Canal activé : Vente Directe Dépôt / Comptoir')
              }}
              className={`px-2.5 py-1 text-xs rounded font-bold transition flex items-center gap-1 cursor-pointer ${
                ctx.selectedChannel === 'depot' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-300'
              }`}
            >
              {isAr ? '🏬 البيع المباشر من المستودع' : '🏬 Vente Directe Dépôt'}
            </button>
            <button
              type="button"
              onClick={() => {
                ctx.setSelectedChannel('vendeur')
                ctx.setCommercial('105: SAID KENCHOUR (Vendeur)')
                ctx.setChauffeur('')
                toast.info(isAr ? 'تم تفعيل القناة: مبيعات البائعين والوكالات' : 'Canal activé : Ventes Vendeurs / Agence')
              }}
              className={`px-2.5 py-1 text-xs rounded font-bold transition flex items-center gap-1 cursor-pointer ${
                ctx.selectedChannel === 'vendeur' ? 'bg-[#0284c7] text-white shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-300'
              }`}
            >
              {isAr ? '🚐 مبيعات البائعين والوكالات' : '🚐 Ventes Vendeurs Agence'}
            </button>
            <button
              type="button"
              onClick={() => {
                ctx.setSelectedChannel('chauffeur')
                ctx.setChauffeur('MOHAMED CHAUFFEUR')
                ctx.setMatricule('CAMION-DANONE-01')
                toast.info(isAr ? 'تم تفعيل القناة: تحميل وتوصيل الشاحنات والبائعين' : 'Canal activé : Expéditions Vendeurs / Camion')
              }}
              className={`px-2.5 py-1 text-xs rounded font-bold transition flex items-center gap-1 cursor-pointer ${
                ctx.selectedChannel === 'chauffeur' ? 'bg-amber-600 text-white shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-300'
              }`}
            >
              {isAr ? '🚛 توصيل وتحميل البائعين' : '🚛 Chargement & Vendeurs'}
            </button>
          </div>
          {ctx.selectedChannel !== 'all' && (
            <span
              className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider text-white ${
                ctx.selectedChannel === 'depot' ? 'bg-emerald-700' : ctx.selectedChannel === 'chauffeur' ? 'bg-amber-700' : 'bg-sky-700'
              }`}
            >
              {ctx.selectedChannel === 'depot' ? 'DEPOT DIRECT' : ctx.selectedChannel === 'chauffeur' ? 'EXPEDITION VENDEUR' : 'AGENCE VENDEUR'}
            </span>
          )}
        </div>
      </div>

      {/* 1. GroupBox Details */}
      <div className="px-3 pt-2">
        <fieldset className="border border-slate-300 rounded-sm px-3 pt-1.5 pb-2 bg-transparent flex flex-col gap-1.5">
          <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Details</legend>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-700 font-medium">Clients :</span>
              <select value={ctx.selectedClientCode} onChange={(e) => ctx.setSelectedClientCode(e.target.value)} className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[220px]">
                {ctx.selectedClientCode && !ctx.clientsList.some((c) => c.code === ctx.selectedClientCode) && (
                  <option value={ctx.selectedClientCode}>⚠️ {ctx.selectedClientCode} (Client historique)</option>
                )}
                {ctx.clientsList.map((c) => (
                  <option key={c.id || c.code} value={c.code}>{c.code}: {c.nom}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-slate-700 font-medium">Code :</span>
              <input type="text" value={ctx.selectedClientCode} onChange={(e) => ctx.setSelectedClientCode(e.target.value)} className="h-6 w-16 px-1.5 text-center border border-slate-400 rounded-xs bg-white text-xs font-mono font-bold" />
            </div>
            <button type="button" onClick={() => router.push('/admin/clients')} className="w-5 h-5 rounded-full border border-sky-600 bg-white hover:bg-sky-50 text-sky-600 flex items-center justify-center shadow-2xs cursor-pointer" title="Gérer / Ajouter un client">
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (ctx.clientsList.length === 0) return
                const currentIdx = ctx.clientsList.findIndex((c) => c.code === ctx.selectedClientCode)
                const nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % ctx.clientsList.length
                ctx.setSelectedClientCode(ctx.clientsList[nextIdx].code)
                toast.info(`Client sélectionné : ${ctx.clientsList[nextIdx].nom} (${ctx.clientsList[nextIdx].code})`)
              }}
              className="w-5 h-5 rounded-full border border-emerald-600 bg-white hover:bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-2xs cursor-pointer"
              title="Parcourir / Sélectionner client suivant"
            >
              <Search className="w-3 h-3" />
            </button>
            <div className="flex items-center gap-1.5 ml-2">
              <span className="text-[11px] text-slate-700 font-medium">BL :</span>
              <input type="text" value={ctx.blNumber} onChange={(e) => ctx.setBlNumber(e.target.value)} className="h-6 w-32 px-2 text-center border border-slate-400 rounded-xs bg-white text-xs font-mono font-bold text-slate-800" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-700 font-medium">Date :</span>
              <input type="date" value={ctx.date} onChange={(e) => ctx.setDate(e.target.value)} className="h-6 px-1.5 border border-slate-400 rounded-xs bg-white text-xs" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-red-600">Solde</span>
              <span className="text-xs font-bold text-red-600 font-mono">
                {soldeVal > 0 ? `${formatAmount(soldeVal)} DH` : '0.00 DH'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-700">BL Manuel :</span>
              <input type="text" value={ctx.blManuel} onChange={(e) => ctx.setBlManuel(e.target.value)} className="h-6 w-28 px-1.5 border border-slate-400 rounded-xs bg-white text-xs font-mono" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-700">bon de commande :</span>
              <input type="text" value={ctx.bonDeCommande} onChange={(e) => ctx.setBonDeCommande(e.target.value)} className="h-6 w-40 px-1.5 border border-slate-400 rounded-xs bg-white text-xs font-mono" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-700">Com :</span>
              <select value={ctx.commercial} onChange={(e) => ctx.setCommercial(e.target.value)} className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[180px]">
                {ctx.userAgencies.map((ag) => (
                  <option key={ag} value={ag}>{ag}</option>
                ))}
              </select>
            </div>
          </div>
        </fieldset>
      </div>

      {/* 2. Middle Controls Strip */}
      <div className="px-3 pt-2 grid grid-cols-12 gap-3">
        <div className="col-span-4">
          <fieldset className="border border-slate-300 rounded-sm px-2.5 pt-1 pb-2 bg-transparent h-full flex flex-col justify-between">
            <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Reglement Espece</legend>
            <div className="flex items-center gap-2 pt-0.5">
              <span className="text-[11px] text-slate-700 font-medium">Montant Reglement :</span>
              <input type="text" value={ctx.montantReglement} onChange={(e) => ctx.setMontantReglement(e.target.value)} className="h-6 flex-1 px-2 text-right border border-slate-400 rounded-xs bg-white text-xs font-mono font-bold" />
            </div>

            <div className="flex items-center justify-between py-2 px-1">
              {(['Prix1', 'Prix2', 'Prix3', 'Prix4', 'Colis'] as PriceTier[]).map((tier) => (
                <div key={tier} className="flex flex-col items-center">
                  <button
                    onClick={() => ctx.setPriceTier(tier)}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-[10px] font-bold shadow-xs transition-all ${
                      ctx.priceTier === tier
                        ? `${tier === 'Prix1' ? 'bg-[#1d4ed8]' : 'bg-amber-500'} text-white border-2 border-red-500 ring-2 ${tier === 'Prix1' ? 'ring-blue-300' : 'ring-amber-300'}`
                        : tier === 'Prix1'
                        ? 'bg-white text-blue-800 border-2 border-dashed border-blue-400'
                        : 'bg-white text-amber-700 border-2 border-dashed border-amber-400'
                    }`}
                  >
                    {tier === 'Colis' ? <Package className="w-5 h-5 text-amber-700" /> : tier}
                  </button>
                  <span className="text-[10px] text-slate-600 font-mono mt-0.5">#</span>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-1.5 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-700 w-28">Espece Reçu :</span>
                <input type="text" value={ctx.especeRecu} onChange={(e) => ctx.setEspeceRecu(e.target.value)} placeholder="0.00" className="h-6 flex-1 px-2 text-right border border-slate-400 rounded-xs bg-white text-xs font-mono font-bold" />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-700 w-28">espece a rendre :</span>
                <input readOnly value={ctx.especeARendre} className="h-6 flex-1 px-2 text-right border border-slate-300 rounded-xs bg-white text-xs font-mono font-bold text-emerald-700" />
              </div>
            </div>
          </fieldset>
        </div>

        <div className="col-span-8 flex flex-col gap-1.5">
          <div className="flex justify-end">
            <label className="flex items-center gap-1.5 text-[11px] text-sky-700 cursor-pointer font-medium">
              <input type="checkbox" checked={ctx.ajouterDroitDeTimbre} onChange={(e) => ctx.setAjouterDroitDeTimbre(e.target.checked)} className="rounded text-sky-600" />
              <span>Ajouter Droit de timbre</span>
            </label>
          </div>

          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-3">
              <fieldset className="border border-slate-300 rounded-sm px-2 pt-1 pb-1.5 bg-transparent h-full">
                <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Facturation</legend>
                <div className="flex items-center gap-3 pt-1">
                  <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer"><input type="checkbox" checked={ctx.facturer} onChange={(e) => ctx.setFacturer(e.target.checked)} className="rounded text-sky-600" /><span>Facturer</span></label>
                  <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer"><input type="checkbox" checked={ctx.afficherFacture} onChange={(e) => ctx.setAfficherFacture(e.target.checked)} className="rounded text-sky-600" /><span>Afficher</span></label>
                </div>
              </fieldset>
            </div>
            <div className="col-span-9">
              <fieldset className="border border-slate-300 rounded-sm px-3 pt-1 pb-1.5 bg-transparent">
                <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Info Livraison</legend>
                <div className="grid grid-cols-12 gap-2 pt-0.5">
                  <div className="col-span-6 flex items-center gap-1.5"><span className="text-[11px] text-slate-600 w-16">vendeur :</span><input type="text" value={ctx.chauffeur} onChange={(e) => ctx.setChauffeur(e.target.value)} className="flex-1 h-5 px-1.5 border border-slate-300 rounded-xs bg-white text-xs" /></div>
                  <div className="col-span-6 flex items-center gap-1.5"><span className="text-[11px] text-slate-600 w-16">Matricule :</span><input type="text" value={ctx.matricule} onChange={(e) => ctx.setMatricule(e.target.value)} className="flex-1 h-5 px-1.5 border border-slate-300 rounded-xs bg-white text-xs" /></div>
                  <div className="col-span-12 flex items-center gap-1.5"><span className="text-[11px] text-slate-600 w-16">Adresse :</span><input type="text" value={ctx.adresseLivraison} onChange={(e) => ctx.setAdresseLivraison(e.target.value)} className="flex-1 h-5 px-1.5 border border-slate-300 rounded-xs bg-white text-xs" /></div>
                </div>
              </fieldset>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-7">
              <fieldset className="border border-slate-300 rounded-sm px-2 pt-1 pb-1.5 bg-transparent h-full">
                <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Bon de Livraison</legend>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer"><input type="checkbox" checked={ctx.afficherBl} onChange={(e) => ctx.setAfficherBl(e.target.checked)} className="rounded text-sky-600" /><span>Afficher</span></label>
                  <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer"><input type="checkbox" checked={ctx.cacherPu} onChange={(e) => ctx.setCacherPu(e.target.checked)} className="rounded text-sky-600" /><span>cacher PU</span></label>
                  <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer"><input type="checkbox" checked={ctx.impBs} onChange={(e) => ctx.setImpBs(e.target.checked)} className="rounded text-sky-600" /><span>IMP BS</span></label>
                  <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer"><input type="checkbox" checked={ctx.impDirect} onChange={(e) => ctx.setImpDirect(e.target.checked)} className="rounded text-sky-600" /><span>Imp Direct</span></label>
                </div>
              </fieldset>
            </div>
            <div className="col-span-5">
              <fieldset className="border border-slate-300 rounded-sm px-2 pt-1 pb-1.5 bg-transparent h-full flex items-center justify-between">
                <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Ticket</legend>
                <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer"><input type="checkbox" checked={ctx.ticketChecked} onChange={(e) => ctx.setTicketChecked(e.target.checked)} className="rounded text-sky-600" /><span>Ticket</span></label>
                <button
                  type="button"
                  onClick={() => {
                    window.print()
                    toast.success(`Impression du dernier ticket (${ctx.blNumber}) envoyée !`)
                  }}
                  className="h-6 px-3 border border-slate-300 rounded-xs bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-800 shadow-2xs cursor-pointer"
                >
                  Derniere Ticket
                </button>
              </fieldset>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button onClick={ctx.handleLoadArticlesWithStock} className="h-7 px-8 border border-slate-400 rounded-xs bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold shadow-2xs flex items-center gap-2">
              <span>Charger Liste Articles Avec Stock</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Tab Strip: Saisir | Fiche Article */}
      <div className="flex items-center border-b border-slate-300 mx-3 mt-2 bg-[#e2e8f0]/40">
        <button
          onClick={() => ctx.setActiveTab('Saisir')}
          className={`px-8 py-1.5 font-bold text-xs border-r border-slate-300 transition-colors ${ctx.activeTab === 'Saisir' ? 'bg-white text-sky-700 border-t-2 border-t-sky-600 -mb-[1px]' : 'text-slate-600 hover:bg-slate-200/60'}`}
        >
          Saisir
        </button>
        <button
          onClick={() => ctx.setActiveTab('FicheArticle')}
          className={`px-8 py-1.5 font-bold text-xs border-r border-slate-300 transition-colors ${ctx.activeTab === 'FicheArticle' ? 'bg-white text-sky-700 border-t-2 border-t-sky-600 -mb-[1px]' : 'text-slate-600 hover:bg-slate-200/60'}`}
        >
          Fiche Article
        </button>
      </div>
    </>
  )
})
