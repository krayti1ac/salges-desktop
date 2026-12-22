'use client'

import React from 'react'
import { formatAmount } from '@/lib/utils'
import type { UnifiedStockRow, InventoryCycleInfo, DisplayUnitMode } from '@/lib/inventory/admin-inventory-types'
import { decomposeStockEnCaissesEtQte, recomposeStockDepuisCaissesEtQte } from '@/lib/msAccessFrigoEngine'

interface InventoryTableProps {
  filteredItems: UnifiedStockRow[]
  displayUnitMode: DisplayUnitMode
  cycleInfo: InventoryCycleInfo
  onUpdateRowField: (
    id: string,
    field: 'qteEmbPhysique' | 'qteUnitePhysique' | 'stockPhysique' | 'qteRecupNonVenduVeilleSoir' | 'qteRecupNonVenduCeSoir',
    val: number
  ) => void
}

// Render a stock cell according to MS Access formulas and display mode.
// STOCKACT_uniteF: Ent(Somme([STOCKACT])/[UniteEmballage])
// STOCKACT_qteF: Somme([STOCKACT])-([STOCKACT_uniteF]*[UniteEmballage])
function renderStockCell(
  qty: number,
  uniteEmb: number,
  displayUnitMode: DisplayUnitMode,
  signPrefix: string = ''
): React.ReactNode {
  if (displayUnitMode === 'unites_only') {
    return <span>{qty !== 0 ? `${signPrefix}${qty}` : '0'}</span>
  }

  const d = decomposeStockEnCaissesEtQte(qty, uniteEmb)

  if (displayUnitMode === 'caisses_only') {
    return (
      <div className="flex flex-col items-end leading-tight">
        <span className="font-bold whitespace-nowrap">
          {d.uniteF !== 0 ? `${signPrefix}${d.uniteF}` : '0'}{' '}
          <span className="text-[9px] font-normal opacity-80">Caisses</span>
        </span>
        <span className="text-[9px] text-slate-400 font-normal">
          {d.qteF !== 0 ? `Reste: ${Math.abs(d.qteF)} u` : `${d.caissesDecimales} C`}
        </span>
      </div>
    )
  }

  // Mode par défaut : 'caisses_qte' (STOCKACT_uniteF / STOCKACT_qteF + total unités)
  return (
    <div className="flex flex-col items-end leading-tight">
      <span className="font-bold whitespace-nowrap">
        {d.uniteF !== 0 ? `${signPrefix}${d.uniteF}` : '0'}
        <span className="text-[9px] opacity-75 ml-0.5">C</span>
        {d.qteF !== 0 && (
          <span className="ml-0.5 text-[10px] font-semibold">
            /{Math.abs(d.qteF)}
            <span className="text-[8px] opacity-70">u</span>
          </span>
        )}
      </span>
      <span className="text-[9px] text-slate-400 font-normal">
        ({qty !== 0 ? `${signPrefix}${qty}` : '0'} u)
      </span>
    </div>
  )
}

export const InventoryTable = React.memo(function InventoryTable({
  filteredItems,
  displayUnitMode,
  cycleInfo,
  onUpdateRowField,
}: InventoryTableProps) {
  return (
    <div className="flex-1 border border-[#7fa2c4] overflow-auto">
      <table className="w-full text-left border-collapse text-[11px]">
        <thead className="bg-[#f0f4f8] border-b-2 border-[#7fa2c4] text-slate-800 sticky top-0 z-10 font-bold">
          <tr>
            <th className="p-1.5 border-r border-[#7fa2c4] w-8 text-center">Ord</th>
            <th className="p-1.5 border-r border-[#7fa2c4] w-14">Code</th>
            <th className="p-1.5 border-r border-[#7fa2c4] min-w-[165px]">
              Désignation Article
            </th>
            <th
              className="p-1.5 border-r border-[#7fa2c4] w-14 text-center bg-sky-50 text-sky-950"
              title="[UniteEmballage] : Nombre d'unités par Caisse / Casier / Pack"
            >
              U.Emb
            </th>
            {/* 1. Report de la Veille Ouvrée (St.Veille H15 + Récupérés Non Vendus Soir) */}
            <th
              className="p-1.5 border-r border-[#7fa2c4] w-22 text-right bg-indigo-50 text-indigo-950"
              title={`St.Veille = Inventaire Physique Frigo du ${cycleInfo.jourVeilleNom} ${cycleInfo.dateVeilleOuvreeFR} (en Caisses/Qté)`}
            >
              <div>St.Veille (Frigo)</div>
              <div className="text-[9px] font-normal text-indigo-700">Caisses / Qté</div>
            </th>
            <th
              className="p-1.5 border-r border-[#7fa2c4] w-28 text-right bg-emerald-50 text-emerald-900"
              title={`+ Entrée : Marchandises récupérées non vendues le soir du ${cycleInfo.jourVeilleNom} ${cycleInfo.dateVeilleOuvreeFR} (Saisie Caisses / Qté)`}
            >
              <div>+Récup.Soir (Veille)</div>
              <div className="text-[9px] font-normal text-emerald-700">Caisses / Qté</div>
            </th>
            {/* 2. Mouvements du Jour (J) */}
            <th
              className="p-1.5 border-r border-[#7fa2c4] w-20 text-right bg-blue-50/70 text-emerald-800"
              title="Réceptions Usine Nettes (Rec - Manq) en Caisses / Qté"
            >
              <div>+Rec.Net</div>
              <div className="text-[9px] font-normal text-emerald-700">Caisses / Qté</div>
            </th>
            <th
              className="p-1.5 border-r border-[#7fa2c4] w-20 text-right bg-blue-50/70 text-orange-800"
              title="Sorties Agences (Chargements/Ventes + Dégustation + Jetés) en Caisses / Qté"
            >
              <div>-Sorties</div>
              <div className="text-[9px] font-normal text-orange-700">Caisses / Qté</div>
            </th>
            <th
              className="p-1.5 border-r border-[#7fa2c4] w-16 text-right bg-blue-50/70 text-rose-800"
              title="Abîmés Dépôt + Redressements Stock"
            >
              -Abim/Red
            </th>
            <th
              className="p-1.5 border-r border-[#7fa2c4] w-22 text-right bg-blue-100/80 text-blue-950"
              title="Stock Théorique Attendu = St.Veille + Récup.Soir(Veille) + Rec.Net - Sorties - Abim/Red (en Caisses / Qté)"
            >
              <div>St.Théo (Calculé)</div>
              <div className="text-[9px] font-normal text-blue-800">Caisses / Reste</div>
            </th>
            {/* 3. Comptage Physique Frigo Aujourd'hui */}
            <th
              className="p-1.5 border-r border-[#7fa2c4] w-18 text-right bg-cyan-100/70 text-cyan-950"
              title="Nombre de Caisses / Casiers / Packs pleins comptés au Frigo"
            >
              <div>Caisses Frigo</div>
              <div className="text-[9px] font-normal text-cyan-800">(Pleines)</div>
            </th>
            <th
              className="p-1.5 border-r border-[#7fa2c4] w-15 text-right bg-cyan-100/70 text-cyan-950"
              title="Reste en Unités (Vrac) comptées au Frigo"
            >
              <div>Qté Vrac</div>
              <div className="text-[9px] font-normal text-cyan-800">(Unités)</div>
            </th>
            <th
              className="p-1.5 border-r border-[#7fa2c4] w-22 text-right bg-cyan-200/80 text-slate-950"
              title={`Stock Physique Total Frigo aujourd'hui -> Deviendra le St.Veille du ${cycleInfo.jourProchainNom} ${cycleInfo.dateProchainOuvreFR}`}
            >
              <div>St.Phys (Frigo)</div>
              <div className="text-[9px] font-normal text-slate-700">Caisses / Qté</div>
            </th>
            {/* 4. Écart du Jour */}
            <th
              className="p-1.5 border-r border-[#7fa2c4] w-20 text-right"
              title="Écart = Stock Physique Frigo - Stock Théorique (en Caisses / Qté)"
            >
              <div>Écart</div>
              <div className="text-[9px] font-normal text-slate-500">Caisses / Qté</div>
            </th>
            {/* 5. Récupérés Non Vendus Ce Soir (Pour Demain Ouvré) */}
            <th
              className="p-1.5 border-r border-[#7fa2c4] w-28 text-right bg-amber-50 text-amber-950"
              title={`Récupérés Non Vendus rentrés ce soir -> S'ajouteront en +Entrée Récup.Soir pour ${cycleInfo.jourProchainNom} ${cycleInfo.dateProchainOuvreFR}`}
            >
              <div>Récup.Ce Soir (➔Demain)</div>
              <div className="text-[9px] font-normal text-amber-800">Caisses / Qté</div>
            </th>
            <th className="p-1.5 w-24 text-right bg-emerald-50 text-emerald-950">
              Total Stock (DH)
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 font-mono">
          {filteredItems.map((item) => {
            const dRecupVeille = decomposeStockEnCaissesEtQte(
              item.qteRecupNonVenduVeilleSoir,
              item.uniteEmb
            )
            const dRecupCeSoir = decomposeStockEnCaissesEtQte(
              item.qteRecupNonVenduCeSoir,
              item.uniteEmb
            )

            return (
              <tr key={item.id} className="hover:bg-sky-50/70">
                <td className="p-1 border-r border-[#7fa2c4] text-center text-slate-400">
                  {item.ord}
                </td>
                <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-900">
                  {item.reference}
                </td>
                <td className="p-1 border-r border-[#7fa2c4] font-sans font-semibold text-slate-800 truncate max-w-[185px]">
                  <div>{item.designation}</div>
                </td>
                {/* [UniteEmballage] */}
                <td className="p-1 border-r border-[#7fa2c4] text-center bg-sky-50/40">
                  <div className="font-bold text-sky-950">{item.uniteEmb}</div>
                  <div className="text-[8px] font-sans text-slate-500">{item.emballage}</div>
                </td>
                {/* St.Veille (= H15 Veille Ouvrée en Caisses / Qté) */}
                <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-indigo-900 bg-indigo-50/30">
                  {renderStockCell(item.stockInitialVeille, item.uniteEmb, displayUnitMode)}
                </td>
                {/* + Entrée Récupérés Non Vendus (Soir Veille Ouvrée) : Saisie directe Caisses / Qté ou Unités */}
                <td className="p-1 border-r border-[#7fa2c4] text-right bg-emerald-50/40">
                  {displayUnitMode === 'unites_only' ? (
                    <input
                      type="number"
                      value={item.qteRecupNonVenduVeilleSoir}
                      onChange={(e) =>
                        onUpdateRowField(
                          item.id,
                          'qteRecupNonVenduVeilleSoir',
                          parseFloat(e.target.value) || 0
                        )
                      }
                      className="h-5 w-16 px-1 border border-emerald-400 rounded-xs bg-white text-right font-bold text-emerald-800"
                    />
                  ) : (
                    <div className="flex flex-col items-end gap-0.5">
                      <div className="flex items-center justify-end gap-0.5">
                        <input
                          type="number"
                          value={dRecupVeille.uniteF}
                          onChange={(e) => {
                            const nextC = parseFloat(e.target.value) || 0
                            onUpdateRowField(
                              item.id,
                              'qteRecupNonVenduVeilleSoir',
                              recomposeStockDepuisCaissesEtQte(
                                nextC,
                                dRecupVeille.qteF,
                                item.uniteEmb
                              )
                            )
                          }}
                          className="h-5 w-11 px-1 border border-emerald-500 rounded-xs bg-white text-right font-bold text-emerald-900 text-[10px]"
                          title="Nombre de Caisses récupérées non vendues"
                        />
                        <span className="text-[9px] text-emerald-700 font-bold">C</span>
                        <input
                          type="number"
                          value={dRecupVeille.qteF}
                          onChange={(e) => {
                            const nextU = parseFloat(e.target.value) || 0
                            onUpdateRowField(
                              item.id,
                              'qteRecupNonVenduVeilleSoir',
                              recomposeStockDepuisCaissesEtQte(
                                dRecupVeille.uniteF,
                                nextU,
                                item.uniteEmb
                              )
                            )
                          }}
                          className="h-5 w-9 px-0.5 border border-emerald-300 rounded-xs bg-white text-right font-semibold text-emerald-800 text-[10px]"
                          title="Reste en unités récupérées non vendues"
                        />
                      </div>
                      <span className="text-[8px] text-emerald-700/80">
                        (+{item.qteRecupNonVenduVeilleSoir} u)
                      </span>
                    </div>
                  )}
                </td>
                {/* Flux du jour en Caisses / Qté */}
                <td className="p-1 border-r border-[#7fa2c4] text-right text-emerald-700 bg-blue-50/20">
                  {renderStockCell(item.qteReceptionNet, item.uniteEmb, displayUnitMode, '+')}
                </td>
                <td className="p-1 border-r border-[#7fa2c4] text-right text-orange-700 bg-blue-50/20">
                  {renderStockCell(item.qteSortiesVentes, item.uniteEmb, displayUnitMode, '-')}
                </td>
                <td className="p-1 border-r border-[#7fa2c4] text-right text-rose-700 bg-blue-50/20">
                  {renderStockCell(
                    item.qteAbimesDepot + item.qteRedressement,
                    item.uniteEmb,
                    displayUnitMode
                  )}
                </td>
                {/* Stock Théorique F45 en Caisses / Qté */}
                <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-blue-950 bg-blue-50/60">
                  {renderStockCell(item.stockTheorique, item.uniteEmb, displayUnitMode)}
                </td>
                {/* Comptage H15 FRIGO Aujourd'hui : STOCKACT_uniteF (Caisses) & STOCKACT_qteF (Vrac) */}
                <td className="p-1 border-r border-[#7fa2c4] text-right bg-cyan-50/60">
                  <input
                    type="number"
                    value={item.qteEmbPhysique}
                    onChange={(e) =>
                      onUpdateRowField(
                        item.id,
                        'qteEmbPhysique',
                        parseFloat(e.target.value) || 0
                      )
                    }
                    className="h-5 w-14 px-1 border border-cyan-500 rounded-xs bg-white text-right font-bold text-slate-900"
                    title="Nombre de Caisses pleines au Frigo"
                  />
                </td>
                <td className="p-1 border-r border-[#7fa2c4] text-right bg-cyan-50/60">
                  <input
                    type="number"
                    value={item.qteUnitePhysique}
                    onChange={(e) =>
                      onUpdateRowField(
                        item.id,
                        'qteUnitePhysique',
                        parseFloat(e.target.value) || 0
                      )
                    }
                    className="h-5 w-11 px-1 border border-cyan-400 rounded-xs bg-white text-right font-semibold text-slate-900"
                    title="Reste en unités (vrac) au Frigo"
                  />
                </td>
                <td className="p-1 border-r border-[#7fa2c4] text-right font-extrabold text-slate-950 bg-cyan-100/70">
                  {renderStockCell(item.stockPhysique, item.uniteEmb, displayUnitMode)}
                </td>
                {/* Écart en Caisses / Qté */}
                <td
                  className={`p-1 border-r border-[#7fa2c4] text-right font-bold ${
                    item.ecartUnite < 0
                      ? 'text-red-600 bg-red-50'
                      : item.ecartUnite > 0
                      ? 'text-emerald-700 bg-emerald-50'
                      : 'text-slate-400'
                  }`}
                >
                  {item.ecartUnite === 0
                    ? '0'
                    : renderStockCell(
                        item.ecartUnite,
                        item.uniteEmb,
                        displayUnitMode,
                        item.ecartUnite > 0 ? '+' : ''
                      )}
                </td>
                {/* Récupérés Non Vendus Ce Soir (Pour Demain Ouvré) : Saisie directe Caisses / Qté ou Unités */}
                <td className="p-1 border-r border-[#7fa2c4] text-right bg-amber-50/60">
                  {displayUnitMode === 'unites_only' ? (
                    <input
                      type="number"
                      value={item.qteRecupNonVenduCeSoir}
                      onChange={(e) =>
                        onUpdateRowField(
                          item.id,
                          'qteRecupNonVenduCeSoir',
                          parseFloat(e.target.value) || 0
                        )
                      }
                      className="h-5 w-16 px-1 border border-amber-400 rounded-xs bg-white text-right font-bold text-amber-950"
                    />
                  ) : (
                    <div className="flex flex-col items-end gap-0.5">
                      <div className="flex items-center justify-end gap-0.5">
                        <input
                          type="number"
                          value={dRecupCeSoir.uniteF}
                          onChange={(e) => {
                            const nextC = parseFloat(e.target.value) || 0
                            onUpdateRowField(
                              item.id,
                              'qteRecupNonVenduCeSoir',
                              recomposeStockDepuisCaissesEtQte(
                                nextC,
                                dRecupCeSoir.qteF,
                                item.uniteEmb
                              )
                            )
                          }}
                          className="h-5 w-11 px-1 border border-amber-500 rounded-xs bg-white text-right font-bold text-amber-950 text-[10px]"
                          title="Caisses récupérées non vendues ce soir"
                        />
                        <span className="text-[9px] text-amber-800 font-bold">C</span>
                        <input
                          type="number"
                          value={dRecupCeSoir.qteF}
                          onChange={(e) => {
                            const nextU = parseFloat(e.target.value) || 0
                            onUpdateRowField(
                              item.id,
                              'qteRecupNonVenduCeSoir',
                              recomposeStockDepuisCaissesEtQte(
                                dRecupCeSoir.uniteF,
                                nextU,
                                item.uniteEmb
                              )
                            )
                          }}
                          className="h-5 w-9 px-0.5 border border-amber-300 rounded-xs bg-white text-right font-semibold text-amber-900 text-[10px]"
                          title="Reste en unités récupérées non vendues ce soir"
                        />
                      </div>
                      <span className="text-[8px] text-amber-800/80">
                        (+{item.qteRecupNonVenduCeSoir} u)
                      </span>
                    </div>
                  )}
                </td>
                <td className="p-1 text-right font-bold text-emerald-950 bg-emerald-50/40">
                  {formatAmount(item.valeurPhysiqueVente)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
})