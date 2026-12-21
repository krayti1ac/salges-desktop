'use client'

import React from 'react'
import { Printer } from 'lucide-react'
import { formatAmount } from '@/lib/utils'
import { AccessRecordNavigator } from '@/components/admin/AccessRecordNavigator'
import type { useLoadingController } from '@/hooks/useLoadingController'

export interface R15BonChargementViewProps {
  controller: ReturnType<typeof useLoadingController>
}

export const R15BonChargementView = React.memo(function R15BonChargementView({
  controller,
}: R15BonChargementViewProps) {
  const {
    currentBon,
    currentBonIndex,
    bonsList,
    consigneSlots,
    totalEmballagesDepart,
    retourEmballageInput,
    ecartEmballages,
    setViewTab,
    handleSelectBonIndex,
    handleCreateNewBon,
  } = controller

  const sortedLines = React.useMemo(
    () => currentBon.lignes.slice().sort((a, b) => a.ord - b.ord),
    [currentBon.lignes]
  )

  return (
    <div className="flex-1 bg-slate-300 p-4 overflow-y-auto print:bg-white print:p-0">
      <div className="max-w-4xl mx-auto bg-white shadow-xl border border-slate-400 p-6 text-black font-sans print:shadow-none print:border-none print:p-2">
        {/* Barre d'action rapide en haut de l'aperçu (masquée à l'impression) */}
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-300 print:hidden">
          <button
            type="button"
            onClick={() => setViewTab('f15_saisie')}
            className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded cursor-pointer"
          >
            ← Retour aux Commandes Agences
          </button>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600 font-semibold">
              Changer de Bon pour voir l&apos;aperçu :
            </span>
            <button
              type="button"
              onClick={() => handleSelectBonIndex(0)}
              className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                currentBonIndex === 0 ? 'bg-blue-700 text-white' : 'bg-slate-200 text-slate-800'
              }`}
            >
              Bon 26/0180931 (AROUIT CENTRE)
            </button>
            <button
              type="button"
              onClick={() => handleSelectBonIndex(1)}
              className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                currentBonIndex === 1 ? 'bg-blue-700 text-white' : 'bg-slate-200 text-slate-800'
              }`}
            >
              Bon 26/0180959 (N1006 KASSITA / AKNOUL)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimer</span>
            </button>
          </div>
        </div>

        {/* EN-TÊTE OFFICIEL R15 BON CHARGEMENT */}
        <div className="grid grid-cols-12 items-start mb-2">
          <div className="col-span-5">
            <div className="text-sm font-black uppercase tracking-tight text-black">
              {currentBon.tourneeLabel}
            </div>
            <div className="text-xs font-bold text-black pl-20 mt-0.5">
              {currentBon.dateCommande}
            </div>
          </div>

          <div className="col-span-4 text-xs">
            <div className="flex items-baseline gap-1">
              <span className="font-normal text-[11px]">BON DE CHARGEMENT N°:</span>
              <span className="font-black text-xs">{currentBon.nCommande}</span>
            </div>
            <div className="flex items-baseline gap-3 text-[10px] mt-0.5">
              <span>
                Editer le: {currentBon.heureEdition || `${currentBon.dateCommande} 09:34:30`}
              </span>
              <span className="font-bold text-xs">Par: {currentBon.editePar || 'a'}</span>
            </div>
          </div>

          <div className="col-span-3 text-right pr-2">
            <div className="text-red-600 font-bold font-mono text-xs leading-tight">
              Dépositaire
              <br />
              Danone Nador
            </div>
          </div>
        </div>

        {/* TABLEAU R15 BON DE CHARGEMENT */}
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-dashed border-gray-500 text-black font-bold font-mono">
              <th className="py-1 text-left w-[38%] pl-4">Article</th>
              <th className="py-1 text-right w-[10%] pr-2 border-l border-dashed border-red-400">
                PVN
              </th>
              <th className="py-1 text-center w-[8%]">Quantité</th>
              <th className="py-1 text-center w-[7%] border-l border-dashed border-red-400">
                + / -
              </th>
              <th className="py-1 text-center w-[8%] border-l border-dashed border-red-400">
                Qte To
              </th>
              <th className="py-1 text-center w-[8%] border-l border-dashed border-red-400">
                R. RECU
              </th>
              <th className="py-1 text-center w-[7%]">R.TECH</th>
              <th className="py-1 text-center w-[7%]">.COMER.</th>
              <th className="py-1 text-right w-[7%] pr-1">Total</th>
            </tr>
          </thead>
          <tbody>
            {sortedLines.map((line) => {
              const hasQty = line.qteTotal !== 0
              const qteCmdDisplay =
                line.qteCommandee === 0 && line.qteTotal !== 0
                  ? '---'
                  : line.qteCommandee !== 0
                  ? String(line.qteCommandee)
                  : ''
              const qteSuppDisplay = line.qtesupp !== 0 ? String(line.qtesupp) : ''
              const qteToDisplay = line.qteTotal !== 0 ? String(line.qteTotal) : ''

              return (
                <React.Fragment key={line.id}>
                  <tr className="border-t border-dashed border-gray-400 align-top">
                    <td className="py-0.5 pr-1">
                      <div className="flex items-baseline gap-2 font-bold text-black text-[11px]">
                        <span className="w-10 shrink-0 font-semibold">{line.codeArticle}</span>
                        <span className="uppercase">{line.article}</span>
                      </div>
                    </td>

                    <td className="py-0.5 text-right pr-2 font-semibold">
                      {line.pvnHighlighted ? (
                        <span className="inline-block bg-[#777777] text-white font-bold px-1.5 py-0.2 text-[10px]">
                          {formatAmount(line.pvnDisplay)} Dh
                        </span>
                      ) : (
                        <span className="text-[10px] text-black">
                          {formatAmount(line.pvnDisplay)} Dh
                        </span>
                      )}
                    </td>

                    <td className="py-0.5 text-center font-bold text-black">{qteCmdDisplay}</td>
                    <td className="py-0.5 text-center font-bold text-black">{qteSuppDisplay}</td>
                    <td className="py-0.5 text-center font-bold text-black">{qteToDisplay}</td>
                    <td className="py-0.5 text-center font-mono text-emerald-800">
                      {line.rRecup !== 0 ? line.rRecup : ''}
                    </td>
                    <td className="py-0.5 text-center font-mono text-red-700">
                      {line.rTech !== 0 ? line.rTech : ''}
                    </td>
                    <td className="py-0.5 text-center font-mono text-amber-800">
                      {line.rComer !== 0 ? line.rComer : ''}
                    </td>
                    <td className="py-0.5 text-right pr-1 font-mono font-bold">
                      {line.totRend > 0 && hasQty ? line.qteTotal - line.totRend : ''}
                    </td>
                  </tr>

                  {line.subArticles &&
                    line.subArticles.map((sub) => (
                      <tr key={`${line.id}-${sub.code}`} className="text-[9px] text-gray-800">
                        <td colSpan={9} className="py-0.2 pl-0">
                          <div className="flex items-baseline gap-3">
                            <span className="w-10 shrink-0">{sub.code}</span>
                            <span className="uppercase">{sub.label}</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                </React.Fragment>
              )
            })}
          </tbody>
        </table>

        {/* GRILLE INFÉRIEURE DES EMBALLAGES (En Rouge Pointillé) */}
        <div className="mt-6 pt-3 border-t border-dashed border-gray-400 flex flex-wrap items-start justify-between gap-6">
          <table className="border-collapse border border-dashed border-gray-500 text-xs font-bold text-red-600">
            <tbody>
              <tr>
                <td className="border border-dashed border-gray-500 px-3 py-1.5 w-20 text-center">
                  DEPART
                </td>
                <td className="border border-dashed border-gray-500 px-3 py-1.5 w-16 text-left text-sm font-extrabold">
                  {totalEmballagesDepart || ''}
                </td>
              </tr>
              <tr>
                <td className="border border-dashed border-gray-500 px-3 py-1.5 text-center">
                  RETOUR
                </td>
                <td className="border border-dashed border-gray-500 px-3 py-1.5">
                  {retourEmballageInput || ''}
                </td>
              </tr>
              <tr>
                <td className="border border-dashed border-gray-500 px-3 py-1.5 text-center">=</td>
                <td className="border border-dashed border-gray-500 px-3 py-1.5">
                  {retourEmballageInput ? ecartEmballages : ''}
                </td>
              </tr>
            </tbody>
          </table>

          <table className="border-collapse border border-dashed border-gray-500 text-[10px] font-bold text-red-600 flex-1 max-w-2xl">
            <thead>
              <tr>
                <th className="border border-dashed border-gray-500 px-2 py-1 w-20 text-left">
                  DEPART
                </th>
                <th className="border border-dashed border-gray-500 px-2 py-1 w-24 text-left">
                  {currentBon.qteEmballage1 ? consigneSlots[0]?.abreviation || 'C24' : ''}
                </th>
                <th className="border border-dashed border-gray-500 px-2 py-1 w-24 text-left">
                  {currentBon.qteEmballage2 ? consigneSlots[1]?.abreviation || 'D40' : ''}
                </th>
                <th className="border border-dashed border-gray-500 px-2 py-1 w-24 text-left">
                  {currentBon.qteEmballage3 ? consigneSlots[2]?.abreviation || 'C.PLF' : ''}
                </th>
                <th className="border border-dashed border-gray-500 px-2 py-1 w-24 text-left">
                  {currentBon.qteEmballage4 ? consigneSlots[3]?.abreviation || 'TETRA' : ''}
                </th>
                <th className="border border-dashed border-gray-500 px-2 py-1 w-24 text-left">
                  {currentBon.qteEmballage6 ? consigneSlots[5]?.abreviation || 'CAL' : ''}
                </th>
                <th className="border border-dashed border-gray-500 px-2 py-1 w-20 text-left">
                  {currentBon.qteEmballage5 ? consigneSlots[4]?.abreviation || 'PA' : ''}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="h-7 text-xs font-extrabold">
                <td className="border border-dashed border-gray-500 px-2 py-1"></td>
                <td className="border border-dashed border-gray-500 px-2 py-1">
                  {currentBon.qteEmballage1 || ''}
                </td>
                <td className="border border-dashed border-gray-500 px-2 py-1">
                  {currentBon.qteEmballage2 || ''}
                </td>
                <td className="border border-dashed border-gray-500 px-2 py-1">
                  {currentBon.qteEmballage3 || ''}
                </td>
                <td className="border border-dashed border-gray-500 px-2 py-1">
                  {currentBon.qteEmballage4 || ''}
                </td>
                <td className="border border-dashed border-gray-500 px-2 py-1">
                  {currentBon.qteEmballage6 || ''}
                </td>
                <td className="border border-dashed border-gray-500 px-2 py-1">
                  {currentBon.qteEmballage5 || ''}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Barre de navigation d'enregistrement MS Access officielle */}
      <div className="bg-[#ece9d8] border-t-2 border-[#ffffff] px-3 py-1 flex items-center justify-between text-xs select-none">
        <AccessRecordNavigator
          currentIndex={currentBonIndex}
          totalRecords={bonsList.length}
          onNavigate={handleSelectBonIndex}
          onAddNew={handleCreateNewBon}
          labelPrefix="Enregistrement Bon :"
        />
        <div className="flex items-center gap-3 text-[11px] text-slate-700">
          <span>
            N° Commande : <strong className="text-blue-900">{currentBon.nCommande}</strong>
          </span>
          <span>
            Agence : <strong className="text-black">{currentBon.tourneeLabel}</strong>
          </span>
          <span>
            Vendeur : <strong className="text-slate-900">{currentBon.vendeurLabel}</strong>
          </span>
        </div>
      </div>
    </div>
  )
})
