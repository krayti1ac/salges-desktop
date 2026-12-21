'use client'

import React from 'react'
import type { F32RecapController } from '@/hooks/useF32RecapController'
import { formatAccessNumber } from '@/lib/achats/f32-recap-utils'

export function F32RecapRendusSection({ c }: { c: F32RecapController }) {
  if (c.choixRapport === 'article') {
    return (
      <>
        <div className="border border-slate-400 rounded-lg overflow-x-auto shadow-2xs mt-2">
          <table className="w-full border-collapse text-left text-xs font-sans">
            <thead>
              <tr className="bg-slate-100 text-slate-900 font-bold border-b-2 border-slate-400 text-[11px]">
                <th className="py-1.5 px-2 text-left">Article</th>
                <th className="py-1.5 px-1.5 text-right">Réception</th>
                <th className="py-1.5 px-1.5 text-right">R.Recup</th>
                <th className="py-1.5 px-1.5 text-right">R.TECH</th>
                <th className="py-1.5 px-1.5 text-right">R.Comer.</th>
                <th className="py-1.5 px-1.5 text-right">Tot. Jetés</th>
                <th className="py-1.5 px-1.5 text-right">V.net</th>
                <th className="py-1.5 px-2 text-right">Valeur</th>
                <th className="py-1.5 px-2 text-right">V.RENDUS</th>
                <th className="py-1.5 px-2 text-right">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
              {c.filteredArticlesData.map((row, idx) => {
                const hasWaste = row.totJetes > 0 || (row.vR && row.vR > 0)
                return (
                  <tr
                    key={`art-${row.codeArticle}-${idx}`}
                    className={`transition-colors ${
                      hasWaste
                        ? 'bg-yellow-300 font-bold text-black border-y border-amber-400 print:bg-yellow-300'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <td
                      className="py-1 px-2 font-sans font-medium uppercase truncate max-w-[220px]"
                      title={row.article}
                    >
                      {row.article}
                    </td>
                    <td className="py-1 px-1.5 text-right">{row.commande ? row.commande : ''}</td>
                    <td className="py-1 px-1.5 text-right">{row.rRecup ? row.rRecup : ''}</td>
                    <td className="py-1 px-1.5 text-right">{row.rTech ? row.rTech : ''}</td>
                    <td className="py-1 px-1.5 text-right">{row.rComer ? row.rComer : ''}</td>
                    <td className="py-1 px-1.5 text-right">{row.totJetes ? row.totJetes : ''}</td>
                    <td className="py-1 px-1.5 text-right font-medium">
                      {formatAccessNumber(row.vNet)}
                    </td>
                    <td className="py-1 px-2 text-right font-medium">
                      {formatAccessNumber(row.valeur)}
                    </td>
                    <td className="py-1 px-2 text-right font-medium">
                      {row.vR && row.vR > 0 ? formatAccessNumber(row.vR) : ''}
                    </td>
                    <td className="py-1 px-2 text-right font-medium">
                      {row.pourcentageRend > 0
                        ? `${(row.pourcentageRend * 100).toFixed(2)}%`
                        : row.vNet < 0
                        ? '-100,00%'
                        : ''}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Synthèse KPI Vert */}
        <div className="flex justify-end mt-4">
          <div className="bg-emerald-100 border border-emerald-300 rounded-md px-4 py-2 flex flex-wrap items-center gap-6 font-mono font-bold text-xs text-emerald-950">
            <div>
              Valeur Totale :{' '}
              <span className="text-sm font-black text-slate-900">
                {formatAccessNumber(c.totalsArticle.valeur, 4)}
              </span>
            </div>
            <div>
              V.Rendus :{' '}
              <span className="text-sm font-black text-rose-800">
                {formatAccessNumber(c.totalsArticle.vR, 4)}
              </span>
            </div>
            <div>
              % Perte :{' '}
              <span className="text-sm font-black text-emerald-900">
                {c.globalArticlePercent.toFixed(2)}%
              </span>
            </div>
          </div>
        </div>

        {/* 3 Panneaux Emballages Dynamiques (connectés à emballagesSummary) */}
        <div className="mt-6 pt-4 border-t-2 border-slate-900 grid grid-cols-1 md:grid-cols-3 gap-6 font-sans">
          {/* Panneau 1 : Retour Emballage */}
          <div className="border border-slate-300 rounded-lg p-3 bg-slate-50/60">
            <div className="font-bold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
              Retour Emballage
            </div>
            <div className="space-y-1.5 text-xs font-mono">
              {[
                c.emballagesSummary.retourEmballage1,
                c.emballagesSummary.retourEmballage2,
                c.emballagesSummary.retourEmballage3,
              ].map((ret, idx) => (
                <div
                  key={`ret-emb-${idx}`}
                  className="flex justify-between items-center bg-white px-2 py-1 rounded border border-slate-200"
                >
                  <span className="font-sans font-medium text-slate-700">
                    {c.resolveEmbPanelLabel(ret.code, ret.label)}
                  </span>
                  <span className="font-bold text-slate-900">
                    {ret.qteR.toLocaleString('fr-FR')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Panneau 2 : Total Valeur manquants */}
          <div className="border border-slate-300 rounded-lg p-3 bg-slate-50/60">
            <div className="flex justify-between items-center border-b border-slate-300 pb-1 mb-2">
              <span className="font-bold text-xs uppercase tracking-wider text-slate-800">
                Total Valeur manquants :
              </span>
              <span className="font-mono font-bold text-rose-700">
                {formatAccessNumber(c.emballagesSummary.totalValeurManquants)} DH
              </span>
            </div>
            <div className="space-y-1.5 text-xs font-mono">
              {[
                c.emballagesSummary.manquantsEmballage1,
                c.emballagesSummary.manquantsEmballage2,
                c.emballagesSummary.manquantsEmballage3,
              ].map((manq, idx) => (
                <div
                  key={`manq-emb-${idx}`}
                  className="flex justify-between items-center bg-white px-2 py-1 rounded border border-slate-200"
                >
                  <span className="font-sans font-medium text-slate-700">
                    {c.resolveEmbPanelLabel(manq.code, manq.label)}
                  </span>
                  <span className="font-bold text-slate-900">
                    {manq.qteM.toLocaleString('fr-FR')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Panneau 3 : Total Valeur (7 Emballages) & Chiffre d'Affaire */}
          <div className="border border-slate-300 rounded-lg p-3 bg-slate-50/60">
            <div className="flex justify-between items-center border-b border-slate-300 pb-1 mb-2">
              <span className="font-bold text-xs uppercase tracking-wider text-slate-800">
                Total Valeur :
              </span>
              <span className="font-mono font-bold text-slate-900">
                {formatAccessNumber(c.emballagesSummary.totalValeur)} DH
              </span>
            </div>
            <div className="space-y-1 text-[11px] font-mono">
              {c.emballagesSummary.lignesEmballages.map((emb, idx) => (
                <div
                  key={`emb-line-${idx}`}
                  className="flex justify-between items-center bg-white px-2 py-0.5 rounded border border-slate-200"
                >
                  <span className="font-sans font-medium text-slate-700 truncate max-w-[130px]">
                    {emb.label}
                  </span>
                  <span className="text-slate-600">{emb.qteNet}</span>
                  <span className="font-bold text-slate-900">
                    {emb.valeurNet === 0 ? '0,00' : formatAccessNumber(emb.valeurNet)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-3 pt-2 border-t-2 border-slate-800 flex justify-between items-center">
              <span className="font-black text-xs uppercase text-slate-900">
                Chiffre D&apos; Affaire :
              </span>
              <span className="font-mono font-black text-base text-emerald-800">
                {formatAccessNumber(c.emballagesSummary.chiffreAffaire)} DH
              </span>
            </div>
          </div>
        </div>
      </>
    )
  }

  if (c.choixRapport === 'famille' || c.choixRapport === 'gamme') {
    return (
      <>
        <div className="border border-slate-400 rounded-lg overflow-hidden shadow-2xs max-w-3xl mx-auto mt-2">
          <table className="w-full border-collapse text-left text-xs font-sans">
            <thead>
              <tr className="bg-slate-100 text-slate-900 font-bold border-b-2 border-slate-400 text-xs">
                <th className="py-2 px-3 text-left w-1/2">Famille</th>
                <th className="py-2 px-3 text-right">Réception</th>
                <th className="py-2 px-3 text-right">RENDUS</th>
                <th className="py-2 px-3 text-right w-28">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono text-xs">
              {c.mainGammes.map((row, idx) => {
                const hasReturns = row.vRendus > 0 || (row.por && row.por > 0)
                return (
                  <tr
                    key={`gamme-main-${row.codeFamille}-${idx}`}
                    className={`transition-colors ${
                      hasReturns
                        ? 'bg-yellow-300 font-bold text-black border-y border-amber-400 print:bg-yellow-300'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <td className="py-1 px-3 font-sans font-medium uppercase">{row.famille}</td>
                    <td className="py-1 px-3 text-right">{formatAccessNumber(row.vVNet)}</td>
                    <td className="py-1 px-3 text-right">
                      {row.vRendus > 0 ? `${formatAccessNumber(row.vRendus)} DH` : ''}
                    </td>
                    <td className="py-1 px-3 text-right">
                      {row.por !== 0 ? (
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <span>{`${(row.por * 100).toFixed(2)}%`}</span>
                          {row.por * 100 > c.seuilAlerteRendus && (
                            <span
                              className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-black rounded bg-rose-600 text-white shadow-2xs"
                              title={`Alerte: Rendus de ${(row.por * 100).toFixed(2)}% supérieurs au seuil de ${c.seuilAlerteRendus}%`}
                            >
                              ⚠️ &gt;{c.seuilAlerteRendus}%
                            </span>
                          )}
                        </div>
                      ) : (
                        ''
                      )}
                    </td>
                  </tr>
                )
              })}

              {/* Sous-total Section Principale */}
              <tr className="bg-emerald-100/80 font-bold border-y-2 border-emerald-400 text-slate-950">
                <td className="py-1.5 px-3 font-sans">Sous-total Produits Frais</td>
                <td className="py-1.5 px-3 text-right font-black">
                  {formatAccessNumber(c.subtotalMainGamme.rec)}
                </td>
                <td className="py-1.5 px-3 text-right font-black text-rose-900">
                  {formatAccessNumber(c.subtotalMainGamme.rend)} DH
                </td>
                <td className="py-1.5 px-3 text-right font-black">
                  {c.subtotalMainGamme.pct.toFixed(2)}%
                </td>
              </tr>

              {c.uhtGammes.length > 0 && (
                <>
                  <tr className="h-2 bg-slate-50 border-none">
                    <td colSpan={4}></td>
                  </tr>

                  {c.uhtGammes.map((row, idx) => (
                    <tr key={`gamme-uht-${idx}`} className="hover:bg-slate-50 text-slate-800">
                      <td className="py-1 px-3 font-sans font-medium uppercase">{row.famille}</td>
                      <td className="py-1 px-3 text-right">{formatAccessNumber(row.vVNet)}</td>
                      <td className="py-1 px-3 text-right">
                        {formatAccessNumber(row.vRendus)} DH
                      </td>
                      <td className="py-1 px-3 text-right text-rose-700">-100,00%</td>
                    </tr>
                  ))}

                  <tr className="bg-emerald-100/80 font-bold border-y border-emerald-400 text-slate-950">
                    <td className="py-1.5 px-3 font-sans">Sous-total Lait U.H.T</td>
                    <td className="py-1.5 px-3 text-right font-black">
                      {formatAccessNumber(c.subtotalUhtGamme.rec)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-black text-rose-900">
                      {formatAccessNumber(c.subtotalUhtGamme.rend)} DH
                    </td>
                    <td className="py-1.5 px-3 text-right font-black text-rose-700">
                      {c.subtotalUhtGamme.pct.toFixed(2)}%
                    </td>
                  </tr>
                </>
              )}

              <tr className="h-2 bg-slate-50 border-none">
                <td colSpan={4}></td>
              </tr>

              <tr className="bg-emerald-200/90 font-black border-y-2 border-emerald-600 text-slate-950 text-xs">
                <td className="py-2 px-3 font-sans uppercase">TOTAL GLOBAL</td>
                <td className="py-2 px-3 text-right text-sm">
                  {formatAccessNumber(c.totalGlobalGamme.rec)}
                </td>
                <td className="py-2 px-3 text-right text-sm text-rose-950">
                  {formatAccessNumber(c.totalGlobalGamme.rend)} DH
                </td>
                <td className="py-2 px-3 text-right text-sm">
                  {c.totalGlobalGamme.pct.toFixed(2)}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-4 max-w-3xl mx-auto text-xs font-bold text-slate-800">
          N.B : Les Qtes du Lait, U.H.T et Lben sont en Litres
        </div>
      </>
    )
  }

  return null
}
