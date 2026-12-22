'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { RotateCcw, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { formatAmount } from '@/lib/utils'
import { mergeStringOptions } from '@/lib/use-live-master-data'
import type { AdminSalesController } from '@/hooks/useAdminSalesController'

interface MVenteSectionProps {
  ctx: AdminSalesController
}

export const MVenteSection = React.memo(function MVenteSection({ ctx }: MVenteSectionProps) {
  const router = useRouter()

  return (
    <div className="p-3 flex flex-col flex-1 gap-2">
      {/* Top Groupbox Recherche */}
      <fieldset className="border border-slate-300 rounded-sm px-3 pt-1 pb-2 bg-transparent flex flex-wrap items-center gap-6">
        <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Recherche</legend>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-600">Clients :</span>
          <select value={ctx.mSearchClient} onChange={(e) => ctx.setMSearchClient(e.target.value)} className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[200px]">
            <option value="">-- Tous les clients --</option>
            {ctx.clientsList.map((c) => (
              <option key={c.id || c.code} value={c.code}>{c.code}: {c.nom}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-600">Code :</span>
          <input type="text" value={ctx.mSearchCode} onChange={(e) => ctx.setMSearchCode(e.target.value)} className="h-6 w-20 px-1 border border-slate-400 rounded-xs bg-white text-xs" />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-600">Date :</span>
          <input type="date" value={ctx.mSearchDate} onChange={(e) => ctx.setMSearchDate(e.target.value)} className="h-6 px-1.5 border border-slate-400 rounded-xs bg-white text-xs" />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-600">BL :</span>
          <select value={ctx.mSearchBl} onChange={(e) => ctx.setMSearchBl(e.target.value)} className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[140px]">
            <option value=""></option>
            {mergeStringOptions(ctx.consultList.map((b) => b.blNo), ['33-268478', '33-268479'], ctx.mSearchBl).map((bl) => (
              <option key={bl} value={bl}>{bl}</option>
            ))}
          </select>
        </div>
      </fieldset>

      {/* Tab Strip: Generale | Info Livraison */}
      <div className="flex items-center border-b border-slate-300 bg-[#e2e8f0]/40">
        <button
          onClick={() => ctx.setMTab('Generale')}
          className={`px-8 py-1 font-bold text-xs border-r border-slate-300 transition-colors ${ctx.mTab === 'Generale' ? 'bg-white text-sky-700 border-t-2 border-t-sky-600 -mb-[1px]' : 'text-slate-600 hover:bg-slate-200/60'}`}
        >
          Generale
        </button>
        <button
          onClick={() => ctx.setMTab('InfoLivraison')}
          className={`px-8 py-1 font-bold text-xs border-r border-slate-300 transition-colors ${ctx.mTab === 'InfoLivraison' ? 'bg-white text-sky-700 border-t-2 border-t-sky-600 -mb-[1px]' : 'text-slate-600 hover:bg-slate-200/60'}`}
        >
          Info Livraison
        </button>
      </div>

      {/* Groupbox Modification */}
      <fieldset className="border border-slate-300 rounded-sm px-3 pt-1.5 pb-2 bg-transparent flex flex-col gap-1.5">
        <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Modification</legend>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-700">Clients :</span>
            <select value={ctx.mModClient} onChange={(e) => ctx.setMModClient(e.target.value)} className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[200px]">
              {ctx.mModClient && !ctx.clientsList.some((c) => c.nom === ctx.mModClient) && (
                <option value={ctx.mModClient}>⚠️ {ctx.mModClient}</option>
              )}
              {ctx.clientsList.map((c) => (
                <option key={c.id || c.code} value={c.nom}>{c.code}: {c.nom}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-700">BL :</span>
            <input type="text" value={ctx.mModBl} onChange={(e) => ctx.setMModBl(e.target.value)} className="h-6 w-32 px-1 border border-slate-400 rounded-xs bg-white text-xs font-mono" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-700">Date :</span>
            <input type="date" value={ctx.mModDate} onChange={(e) => ctx.setMModDate(e.target.value)} className="h-6 px-1.5 border border-slate-400 rounded-xs bg-white text-xs" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-700">BL Manuel:</span>
            <input type="text" value={ctx.mModBlManuel} onChange={(e) => ctx.setMModBlManuel(e.target.value)} className="h-6 w-28 px-1 border border-slate-400 rounded-xs bg-white text-xs" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 pt-0.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-700">Com :</span>
            <select value={ctx.mModCom} onChange={(e) => ctx.setMModCom(e.target.value)} className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[160px]">
              <option value="">(Tous)</option>
              {ctx.userAgencies.map((ag) => (
                <option key={ag} value={ag}>{ag}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-700">bon de commande:</span>
            <input type="text" value={ctx.mModCmd} onChange={(e) => ctx.setMModCmd(e.target.value)} className="h-6 w-36 px-1 border border-slate-400 rounded-xs bg-white text-xs" />
          </div>
          <label className="flex items-center gap-1 text-[11px] text-sky-700 cursor-pointer">
            <input type="checkbox" checked={ctx.mModDroitTimbre} onChange={(e) => ctx.setMModDroitTimbre(e.target.checked)} />
            <span>Ajouter Droit de timbre</span>
          </label>
        </div>
      </fieldset>

      {/* Table MVente */}
      <div className="flex-1 mx-1 flex gap-2 relative min-h-[220px] overflow-hidden bg-white border border-slate-300 mt-1">
        <div className="flex-1 overflow-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 sticky top-0 font-semibold">
              <tr>
                <th className="p-1 border-r border-slate-200 text-center w-6">*</th>
                <th className="p-1 border-r border-slate-200 min-w-[200px]">-------------------- Article --------------------</th>
                <th className="p-1 border-r border-slate-200">CodeBarre</th>
                <th className="p-1 border-r border-slate-200">Ref</th>
                <th className="p-1 border-r border-slate-200">Variant</th>
                <th className="p-1 border-r border-slate-200">Nom</th>
                <th className="p-1 border-r border-slate-200 text-right">QT</th>
                <th className="p-1 border-r border-slate-200 text-right">PU</th>
                <th className="p-1 border-r border-slate-200 text-right">TVA</th>
                <th className="p-1 border-r border-slate-200 text-right">HT</th>
                <th className="p-1 border-r border-slate-200 text-right">TOTAL</th>
                <th className="p-1">Remarques</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {ctx.lines.map((l, index) => (
                <tr key={l.id} className="hover:bg-sky-50">
                  <td className="p-1 border-r border-slate-200 text-center font-sans">{index + 1}</td>
                  <td className="p-1 border-r border-slate-200 font-sans font-semibold">{l.nom}</td>
                  <td className="p-1 border-r border-slate-200">{l.codeBarre}</td>
                  <td className="p-1 border-r border-slate-200 font-bold text-sky-800">{l.reference}</td>
                  <td className="p-1 border-r border-slate-200 font-sans">-</td>
                  <td className="p-1 border-r border-slate-200 font-sans">{l.nom}</td>
                  <td className="p-1 border-r border-slate-200 text-right font-bold">{l.qt}</td>
                  <td className="p-1 border-r border-slate-200 text-right">{formatAmount(l.pu)}</td>
                  <td className="p-1 border-r border-slate-200 text-right">{l.tva}%</td>
                  <td className="p-1 border-r border-slate-200 text-right font-bold text-slate-800">{formatAmount(l.ht)}</td>
                  <td className="p-1 border-r border-slate-200 text-right font-bold text-sky-800">{formatAmount(l.total)}</td>
                  <td className="p-1 font-sans">{l.remarques}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="w-10 border-l border-slate-200 bg-[#f8fafc] flex flex-col items-center py-3 gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (ctx.effectiveCatalog.length > 0) {
                ctx.handleAddProduct(ctx.effectiveCatalog[ctx.lines.length % ctx.effectiveCatalog.length])
              }
            }}
            className="w-8 h-8 rounded-full border-2 border-amber-600 bg-white hover:bg-amber-50 text-amber-700 flex items-center justify-center shadow-xs cursor-pointer"
            title="Ajouter premier article"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              let addedCount = 0
              ctx.effectiveCatalog.forEach((p) => {
                if (!ctx.lines.some((l) => l.reference === p.ref || l.codeBarre === p.codeBarre)) {
                  ctx.handleAddProduct(p)
                  addedCount++
                }
              })
              if (addedCount > 0) toast.success(`${addedCount} article(s) du catalogue ajoutés aux lignes de vente !`)
              else toast.info('Tous les articles du catalogue sont déjà présents dans les lignes.')
            }}
            className="w-8 h-8 rounded-full border-2 border-emerald-500 bg-white hover:bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-xs cursor-pointer"
            title="Charger tous les articles disponibles"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const withQty = ctx.lines.filter((l) => l.qt > 0)
              if (withQty.length > 0 && withQty.length < ctx.lines.length) {
                ctx.setLines(withQty)
                toast.info(`Filtrage appliqué : ${withQty.length} ligne(s) avec quantité conservée(s)`)
              } else if (ctx.lines.length > 0) {
                ctx.setLines([])
                toast.info('Lignes de vente réinitialisées')
              }
            }}
            className="w-8 h-8 rounded-full border-2 border-red-500 bg-white hover:bg-red-50 text-red-600 flex items-center justify-center shadow-xs cursor-pointer"
            title="Filtrer lignes avec quantité ou réinitialiser"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Footer Row 1: Remise & Totals */}
      <div className="flex items-center justify-between gap-6 pt-1 font-mono text-[11px]">
        <div className="flex items-center gap-1.5 font-sans">
          <span>Remise :</span>
          <input type="text" value={ctx.mRemise} onChange={(e) => ctx.setMRemise(e.target.value)} className="h-6 w-20 text-center border border-slate-400 rounded-xs bg-white text-xs font-mono" />
          <button onClick={() => toast.success(`Remise ${ctx.mRemise} appliquée`)} className="h-6 px-2.5 border border-slate-400 rounded-xs bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 shadow-2xs">
            OK
          </button>
        </div>

        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2">
            <span className="font-sans text-xs text-slate-700">Total HT :</span>
            <input readOnly value={ctx.totalHt > 0 ? formatAmount(ctx.totalHt) : ''} className="h-6 w-32 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-slate-800" />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-sans text-xs text-slate-700">Total TTC :</span>
            <input readOnly value={ctx.totalTtc > 0 ? formatAmount(ctx.totalTtc) : '0'} className="h-6 w-32 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-sky-800" />
          </div>
        </div>
      </div>

      {/* Footer Row 2 */}
      <div className="flex items-center justify-between pt-2">
        <label className="flex items-center gap-1.5 text-[11px] text-sky-700 cursor-pointer font-medium pl-6">
          <input type="checkbox" checked={ctx.mAfficherDoc} onChange={(e) => ctx.setMAfficherDoc(e.target.checked)} />
          <span>Afficher le document</span>
        </label>

        <div className="flex items-center gap-4 pr-32">
          <Button onClick={() => toast.success('Vente modifiée avec succès')} className="h-9 px-10 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-sm rounded-md">
            Enregistrer
          </Button>
          <Button
            onClick={() => {
              ctx.setLines([])
              toast.info('Vente supprimée')
            }}
            className="h-9 px-10 text-xs font-semibold bg-white hover:bg-red-50 text-red-700 border border-slate-300 shadow-sm rounded-md flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4 text-orange-600" />
            <span>Supprimer</span>
          </Button>
          <Button onClick={() => router.push('/admin')} className="h-9 px-10 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-600 border border-slate-300 shadow-sm rounded-md">
            Annuler
          </Button>
        </div>
        <div></div>
      </div>
    </div>
  )
})
