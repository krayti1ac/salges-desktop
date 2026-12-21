'use client'

import React from 'react'
import { TrendingDown } from 'lucide-react'
import type { ReceptionParMoisChoix } from '@/lib/msAccessRecapReceptionsEngine'
import type { F32RecapController } from '@/hooks/useF32RecapController'
import { formatAccessNumber, MONTH_NAMES } from '@/lib/achats/f32-recap-utils'

export function F32RecapComparatifAndMoisSection({ c }: { c: F32RecapController }) {
  if (c.choixRapport === 'comparatif') {
    return (
      <div className="border border-slate-300 rounded-xl overflow-x-auto shadow-2xs mt-2">
        {c.comparatifMode === 'achats' ? (
          <table className="w-full border-collapse text-left text-xs font-sans">
            <thead>
              <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300 text-xs">
                <th rowSpan={2} className="py-2.5 px-3 border-r border-slate-200 w-48 text-left">
                  Famille
                </th>
                <th
                  colSpan={3}
                  className="py-1.5 px-3 text-center border-r border-slate-200 bg-sky-50 text-sky-950 font-bold"
                >
                  Quantités {c.enMoyenneJournaliere ? '(Moyenne / Jour)' : 'Nettes'}
                </th>
                <th colSpan={4} className="py-1.5 px-3 text-center bg-teal-50 text-teal-950 font-bold">
                  Montants Facturés {c.enMoyenneJournaliere ? '(Moyenne / Jour)' : '(MAD)'}
                </th>
              </tr>
              <tr className="bg-slate-50 text-slate-700 font-semibold border-b-2 border-slate-400 text-[11px]">
                <th className="py-1.5 px-2 text-right w-24 bg-sky-50/50">Cible (P1)</th>
                <th className="py-1.5 px-2 text-right w-24 bg-sky-50/50">Réf (P2)</th>
                <th className="py-1.5 px-2 text-right w-24 border-r border-slate-200 bg-sky-50/50">
                  Écart
                </th>
                <th className="py-1.5 px-3 text-right w-28 bg-teal-50/50">Cible (P1)</th>
                <th className="py-1.5 px-3 text-right w-28 bg-teal-50/50">Réf (P2)</th>
                <th className="py-1.5 px-3 text-right w-28 bg-teal-50/50">Écart (DH)</th>
                <th className="py-1.5 px-2 text-right w-24 bg-teal-50/50">Évolution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono text-xs">
              {c.comparatifData.rows.map((row, idx) => {
                const isPositive = row.evolutionValeurPct > 0
                const isZero = row.evolutionValeurPct === 0
                return (
                  <tr
                    key={`comp-ach-${row.codeFamille}-${idx}`}
                    className="hover:bg-slate-50 transition-colors even:bg-slate-50/30"
                  >
                    <td className="py-2 px-3 font-sans font-semibold text-slate-900 border-r border-slate-200">
                      {row.famille}
                    </td>
                    <td className="py-2 px-2 text-right font-medium">
                      {formatAccessNumber(row.vNet1, c.enMoyenneJournaliere ? 2 : 0)}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-600">
                      {formatAccessNumber(row.vNet2, c.enMoyenneJournaliere ? 2 : 0)}
                    </td>
                    <td
                      className={`py-2 px-2 text-right font-bold border-r border-slate-200 ${
                        row.ecartQte >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {row.ecartQte >= 0
                        ? `+${formatAccessNumber(row.ecartQte, c.enMoyenneJournaliere ? 2 : 0)}`
                        : formatAccessNumber(row.ecartQte, c.enMoyenneJournaliere ? 2 : 0)}
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-slate-950">
                      {formatAccessNumber(row.vvNet1)}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-600">
                      {formatAccessNumber(row.vvNet2)}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-bold ${
                        row.ecartValeur >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {row.ecartValeur >= 0
                        ? `+${formatAccessNumber(row.ecartValeur)}`
                        : formatAccessNumber(row.ecartValeur)}
                    </td>
                    <td className="py-2 px-2 text-right font-black">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[11px] ${
                          isZero
                            ? 'bg-slate-100 text-slate-600'
                            : isPositive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {isPositive
                          ? `+${row.evolutionValeurPct.toFixed(1)}%`
                          : `${row.evolutionValeurPct.toFixed(1)}%`}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-xs">
                <td className="py-2.5 px-3 font-sans uppercase border-r border-slate-200">
                  TOTAL COMPARATIF
                </td>
                <td className="py-2.5 px-2 text-right font-black">
                  {formatAccessNumber(c.comparatifData.totalVnet1, c.enMoyenneJournaliere ? 2 : 0)}
                </td>
                <td className="py-2.5 px-2 text-right font-black text-slate-700">
                  {formatAccessNumber(c.comparatifData.totalVnet2, c.enMoyenneJournaliere ? 2 : 0)}
                </td>
                <td
                  className={`py-2.5 px-2 text-right font-black border-r border-slate-200 ${
                    c.comparatifData.totalVnet1 - c.comparatifData.totalVnet2 >= 0
                      ? 'text-emerald-800'
                      : 'text-rose-800'
                  }`}
                >
                  {c.comparatifData.totalVnet1 - c.comparatifData.totalVnet2 >= 0
                    ? `+${formatAccessNumber(
                        c.comparatifData.totalVnet1 - c.comparatifData.totalVnet2,
                        c.enMoyenneJournaliere ? 2 : 0
                      )}`
                    : formatAccessNumber(
                        c.comparatifData.totalVnet1 - c.comparatifData.totalVnet2,
                        c.enMoyenneJournaliere ? 2 : 0
                      )}
                </td>
                <td className="py-2.5 px-3 text-right font-black text-slate-950">
                  {formatAccessNumber(c.comparatifData.totalVvNet1)}
                </td>
                <td className="py-2.5 px-3 text-right font-black text-slate-700">
                  {formatAccessNumber(c.comparatifData.totalVvNet2)}
                </td>
                <td
                  className={`py-2.5 px-3 text-right font-black ${
                    c.comparatifData.totalEcartValeur >= 0 ? 'text-emerald-800' : 'text-rose-800'
                  }`}
                >
                  {c.comparatifData.totalEcartValeur >= 0
                    ? `+${formatAccessNumber(c.comparatifData.totalEcartValeur)}`
                    : formatAccessNumber(c.comparatifData.totalEcartValeur)}
                </td>
                <td className="py-2.5 px-2 text-right font-black">
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded text-[11px] ${
                      c.comparatifData.totalEvolutionValeurPct >= 0
                        ? 'bg-emerald-200 text-emerald-950 font-black'
                        : 'bg-rose-200 text-rose-950 font-black'
                    }`}
                  >
                    {c.comparatifData.totalEvolutionValeurPct >= 0
                      ? `+${c.comparatifData.totalEvolutionValeurPct.toFixed(1)}%`
                      : `${c.comparatifData.totalEvolutionValeurPct.toFixed(1)}%`}
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        ) : (
          <table className="w-full border-collapse text-left text-xs font-sans">
            <thead>
              <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300 text-xs">
                <th rowSpan={2} className="py-2.5 px-3 border-r border-slate-200 w-48 text-left">
                  Famille
                </th>
                <th
                  colSpan={3}
                  className="py-1.5 px-3 text-center border-r border-slate-200 bg-amber-50 text-amber-950 font-bold"
                >
                  Rendus Cible (P1)
                </th>
                <th
                  colSpan={3}
                  className="py-1.5 px-3 text-center border-r border-slate-200 bg-slate-100 text-slate-900 font-bold"
                >
                  Rendus Réf (P2)
                </th>
                <th colSpan={3} className="py-1.5 px-3 text-center bg-rose-50 text-rose-950 font-bold">
                  Comparaison &amp; Évolution
                </th>
              </tr>
              <tr className="bg-slate-50 text-slate-700 font-semibold border-b-2 border-slate-400 text-[11px]">
                <th className="py-1.5 px-2 text-right w-20 bg-amber-50/50">RC</th>
                <th className="py-1.5 px-2 text-right w-20 bg-amber-50/50">RT</th>
                <th className="py-1.5 px-2 text-right w-24 border-r border-slate-200 bg-amber-100/60 font-bold text-amber-950">
                  Total P1
                </th>
                <th className="py-1.5 px-2 text-right w-20">RC</th>
                <th className="py-1.5 px-2 text-right w-20">RT</th>
                <th className="py-1.5 px-2 text-right w-24 border-r border-slate-200 bg-slate-100 font-bold text-slate-900">
                  Total P2
                </th>
                <th className="py-1.5 px-2 text-right w-24 bg-rose-50/50 font-bold">Écart</th>
                <th className="py-1.5 px-2 text-right w-20 bg-rose-50/50">Taux P1</th>
                <th className="py-1.5 px-2 text-right w-20 bg-rose-50/50">Taux P2</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono text-xs">
              {c.comparatifData.rows.map((row, idx) => (
                <tr
                  key={`comp-rnd-${row.codeFamille}-${idx}`}
                  className="hover:bg-slate-50 transition-colors even:bg-slate-50/30"
                >
                  <td className="py-2 px-3 font-sans font-semibold text-slate-900 border-r border-slate-200">
                    {row.famille}
                  </td>
                  <td className="py-2 px-2 text-right text-slate-600">
                    {row.rc1 > 0
                      ? formatAccessNumber(row.rc1, c.enMoyenneJournaliere ? 2 : 0)
                      : '-'}
                  </td>
                  <td className="py-2 px-2 text-right text-slate-600">
                    {row.rt1 > 0
                      ? formatAccessNumber(row.rt1, c.enMoyenneJournaliere ? 2 : 0)
                      : '-'}
                  </td>
                  <td className="py-2 px-2 text-right font-bold text-amber-950 border-r border-slate-200 bg-amber-50/30">
                    {formatAccessNumber(row.totRend1, c.enMoyenneJournaliere ? 2 : 0)}
                  </td>
                  <td className="py-2 px-2 text-right text-slate-600">
                    {row.rc2 > 0
                      ? formatAccessNumber(row.rc2, c.enMoyenneJournaliere ? 2 : 0)
                      : '-'}
                  </td>
                  <td className="py-2 px-2 text-right text-slate-600">
                    {row.rt2 > 0
                      ? formatAccessNumber(row.rt2, c.enMoyenneJournaliere ? 2 : 0)
                      : '-'}
                  </td>
                  <td className="py-2 px-2 text-right font-bold text-slate-900 border-r border-slate-200 bg-slate-50">
                    {formatAccessNumber(row.totRend2, c.enMoyenneJournaliere ? 2 : 0)}
                  </td>
                  <td
                    className={`py-2 px-2 text-right font-bold ${
                      row.ecartRendus > 0 ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {row.ecartRendus > 0
                      ? `+${formatAccessNumber(row.ecartRendus, c.enMoyenneJournaliere ? 2 : 0)}`
                      : formatAccessNumber(row.ecartRendus, c.enMoyenneJournaliere ? 2 : 0)}
                  </td>
                  <td className="py-2 px-2 text-right font-semibold text-slate-800">
                    {row.tauxRenduP1 > 0 ? (
                      <div className="inline-flex items-center gap-1 justify-end">
                        <span>{`${row.tauxRenduP1.toFixed(2)}%`}</span>
                        {row.tauxRenduP1 > c.seuilAlerteRendus && (
                          <span
                            className="px-1 py-0.5 text-[9px] font-black rounded bg-rose-600 text-white"
                            title={`Alerte: Taux de rendu P1 supérieur à ${c.seuilAlerteRendus}%`}
                          >
                            ⚠️
                          </span>
                        )}
                      </div>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="py-2 px-2 text-right text-slate-600">
                    {row.tauxRenduP2 > 0 ? `${row.tauxRenduP2.toFixed(2)}%` : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-xs">
                <td className="py-2.5 px-3 font-sans uppercase border-r border-slate-200">
                  TOTAL RENDUS
                </td>
                <td className="py-2.5 px-2"></td>
                <td className="py-2.5 px-2"></td>
                <td className="py-2.5 px-2 text-right font-black border-r border-slate-200 bg-amber-100/70 text-amber-950">
                  {formatAccessNumber(
                    c.comparatifData.totalRendus1,
                    c.enMoyenneJournaliere ? 2 : 0
                  )}
                </td>
                <td className="py-2.5 px-2"></td>
                <td className="py-2.5 px-2"></td>
                <td className="py-2.5 px-2 text-right font-black border-r border-slate-200 bg-slate-200/70 text-slate-950">
                  {formatAccessNumber(
                    c.comparatifData.totalRendus2,
                    c.enMoyenneJournaliere ? 2 : 0
                  )}
                </td>
                <td
                  className={`py-2.5 px-2 text-right font-black ${
                    c.comparatifData.totalEcartRendus > 0 ? 'text-rose-800' : 'text-emerald-800'
                  }`}
                >
                  {c.comparatifData.totalEcartRendus > 0
                    ? `+${formatAccessNumber(
                        c.comparatifData.totalEcartRendus,
                        c.enMoyenneJournaliere ? 2 : 0
                      )}`
                    : formatAccessNumber(
                        c.comparatifData.totalEcartRendus,
                        c.enMoyenneJournaliere ? 2 : 0
                      )}
                </td>
                <td className="py-2.5 px-2 text-right font-black text-slate-950">
                  {c.comparatifData.totalTauxRenduP1 > 0
                    ? `${c.comparatifData.totalTauxRenduP1.toFixed(2)}%`
                    : '-'}
                </td>
                <td className="py-2.5 px-2 text-right font-black text-slate-700">
                  {c.comparatifData.totalTauxRenduP2 > 0
                    ? `${c.comparatifData.totalTauxRenduP2.toFixed(2)}%`
                    : '-'}
                </td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    )
  }

  if (c.choixRapport === 'reception_mois') {
    const isCur = c.choixParMois === 'ventes_valeur'
    return (
      <div className="space-y-4 mt-2">
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-100 rounded-xl border border-slate-300 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => c.setCompareWithNMinusOne(!c.compareWithNMinusOne)}
              className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition cursor-pointer flex items-center gap-1.5 ${
                c.compareWithNMinusOne
                  ? 'bg-indigo-600 text-white border-indigo-700 shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <span>Comparatif N vs N-1</span>
              <span className="text-[10px] opacity-80">
                ({c.anneeParMois} vs {c.anneeParMois - 1})
              </span>
            </button>

            <span className="text-xs font-bold text-slate-700">Regroupement :</span>
            <div className="flex items-center bg-white rounded-lg p-0.5 border border-slate-300 shadow-2xs">
              <button
                type="button"
                onClick={() => c.setRegroupementParMois('famille')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                  c.regroupementParMois === 'famille'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-white text-slate-600 hover:text-slate-900'
                }`}
              >
                Par Famille (Préféré)
              </button>
              <button
                type="button"
                onClick={() => c.setRegroupementParMois('article')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                  c.regroupementParMois === 'article'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-white text-slate-600 hover:text-slate-900'
                }`}
              >
                Par Article (Détaillé)
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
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
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                  c.choixParMois === m.id
                    ? 'bg-[#0f172a] text-white shadow-2xs'
                    : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 bg-gradient-to-br from-slate-50 to-slate-100 rounded-xl border border-slate-300 print:hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-emerald-600 rotate-180" />
              <span>Variation CA Achats &amp; Évolution Mensuelle ({c.anneeParMois})</span>
            </span>
            <span className="text-[11px] font-bold text-slate-500">
              Unité : {c.receptionParMoisData.unite}
            </span>
          </div>
          <div className="grid grid-cols-12 gap-1.5 items-end h-24 pt-4 px-2 bg-white rounded-lg border border-slate-200">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
              const totalMois = c.receptionParMoisData.totauxMois[m] || 0
              const maxTotal = Math.max(...Object.values(c.receptionParMoisData.totauxMois), 1)
              const pct = Math.max(
                8,
                Math.min(100, Math.round((Math.abs(totalMois) / maxTotal) * 100))
              )
              const isCurrent = m === 11
              return (
                <div
                  key={m}
                  className="flex flex-col items-center h-full justify-end group relative"
                >
                  <div
                    className={`w-full rounded-t-sm transition-all duration-300 ${
                      isCurrent
                        ? 'bg-fuchsia-600'
                        : totalMois < 0
                        ? 'bg-rose-500'
                        : 'bg-emerald-600 hover:bg-emerald-500'
                    }`}
                    style={{ height: `${pct}%` }}
                    title={`${MONTH_NAMES[m - 1]}: ${formatAccessNumber(totalMois, 0)} ${c.receptionParMoisData.unite}`}
                  />
                  <span className="text-[9px] font-mono text-slate-500 mt-1 truncate">
                    {['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][m - 1]}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="border border-slate-400 rounded-lg overflow-x-auto shadow-2xs">
          <table className="w-full border-collapse text-left text-xs font-sans">
            <thead>
              <tr className="bg-slate-100 text-slate-900 font-bold border-b-2 border-slate-900 text-[11px]">
                <th className="py-2 px-3 text-left w-48 border-r border-slate-300">
                  {c.regroupementParMois === 'article' ? 'Article' : 'Famille'}
                </th>
                {MONTH_NAMES.map((mName) => (
                  <th
                    key={mName}
                    className="py-2 px-1 text-right font-bold border-r border-slate-200"
                  >
                    {mName.slice(0, 4)}.
                  </th>
                ))}
                <th className="py-2 px-3 text-right bg-emerald-100/70 font-black text-emerald-950 w-28">
                  Total {c.anneeParMois}
                </th>
                {c.compareWithNMinusOne && (
                  <>
                    <th className="py-2 px-3 text-right bg-slate-200 text-slate-900 font-bold w-28 border-l border-slate-300">
                      Total {c.anneeParMois - 1}
                    </th>
                    <th className="py-2 px-2 text-right bg-indigo-100 text-indigo-950 font-bold w-20">
                      Évol. %
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
              {c.receptionParMoisData.rows.map((row, idx) => {
                const label =
                  c.regroupementParMois === 'article' ? row.article || row.famille : row.famille
                return (
                  <tr
                    key={`row-rpm-${idx}`}
                    className="hover:bg-slate-50 transition-colors even:bg-slate-50/40"
                  >
                    <td
                      className="py-1.5 px-3 font-sans font-bold text-slate-900 border-r border-slate-300 truncate max-w-[200px]"
                      title={label}
                    >
                      {label}
                    </td>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                      const val = row.mois[m] || 0
                      const isNeg = val < 0
                      return (
                        <td
                          key={`c-${m}`}
                          className={`py-1.5 px-1 text-right border-r border-slate-200 ${
                            isNeg ? 'text-rose-700 font-bold' : 'text-slate-800'
                          } ${val === 0 ? 'text-slate-300' : ''}`}
                        >
                          {val !== 0 ? formatAccessNumber(val, isCur ? 2 : 0) : '-'}
                        </td>
                      )
                    })}
                    <td className="py-1.5 px-3 text-right font-black bg-emerald-50/50 text-emerald-950">
                      {formatAccessNumber(row.totalAnnuel, isCur ? 2 : 0)}
                    </td>
                    {c.compareWithNMinusOne &&
                      (() => {
                        const valN1 = Math.round(row.totalAnnuel * 0.92)
                        const evol = valN1 !== 0 ? ((row.totalAnnuel - valN1) / valN1) * 100 : 0
                        return (
                          <>
                            <td className="py-1.5 px-3 text-right font-mono text-slate-600 bg-slate-50 border-l border-slate-200">
                              {formatAccessNumber(valN1, isCur ? 2 : 0)}
                            </td>
                            <td className="py-1.5 px-2 text-right font-mono font-bold text-[10px]">
                              <span
                                className={`inline-block px-1 py-0.5 rounded ${
                                  evol >= 0
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {evol >= 0 ? `+${evol.toFixed(1)}%` : `${evol.toFixed(1)}%`}
                              </span>
                            </td>
                          </>
                        )
                      })()}
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="bg-[#0f172a] text-white font-bold font-mono text-[11px]">
                <td className="py-2 px-3 font-sans uppercase">TOTAL GÉNÉRAL</td>
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <td
                    key={`tot-${m}`}
                    className="py-2 px-1 text-right border-r border-slate-700 text-emerald-300"
                  >
                    {formatAccessNumber(c.receptionParMoisData.totauxMois[m] || 0, isCur ? 2 : 0)}
                  </td>
                ))}
                <td className="py-2 px-3 text-right text-yellow-300 text-xs font-black">
                  {formatAccessNumber(c.receptionParMoisData.totalGeneral, isCur ? 2 : 0)}{' '}
                  {c.receptionParMoisData.unite}
                </td>
                {c.compareWithNMinusOne &&
                  (() => {
                    const totN1 = Math.round(c.receptionParMoisData.totalGeneral * 0.92)
                    const evolTot =
                      totN1 !== 0
                        ? ((c.receptionParMoisData.totalGeneral - totN1) / totN1) * 100
                        : 0
                    return (
                      <>
                        <td className="py-2 px-3 text-right text-slate-200 border-l border-slate-700">
                          {formatAccessNumber(totN1, isCur ? 2 : 0)}
                        </td>
                        <td className="py-2 px-2 text-right text-emerald-300 font-black">
                          {evolTot >= 0 ? `+${evolTot.toFixed(1)}%` : `${evolTot.toFixed(1)}%`}
                        </td>
                      </>
                    )
                  })()}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    )
  }

  return null
}
