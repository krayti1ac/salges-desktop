'use client'

import React from 'react'
import { Search } from 'lucide-react'
import type { F32RecapController } from '@/hooks/useF32RecapController'
import { formatAccessNumber } from '@/lib/achats/f32-recap-utils'
import { formatAmount } from '@/lib/utils'

export function F32RecapEmballagesAndManquantsSection({ c }: { c: F32RecapController }) {
  if (c.choixRapport === 'jetes_agence_usine') {
    return (
      <div className="space-y-4 mt-2">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 print:hidden">
          <div className="bg-slate-50 border border-slate-300 rounded-xl p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">
              Jetés Agence (Qté)
            </span>
            <span className="text-lg font-black text-slate-900 font-mono">
              {formatAccessNumber(c.jetesAgenceUsineData.totalJetesAgence)}
            </span>
            <span className="text-[10px] text-slate-500 block">Déclarés par l&apos;agence</span>
          </div>

          <div className="bg-slate-50 border border-slate-300 rounded-xl p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">
              Jetés Usine (Qté)
            </span>
            <span className="text-lg font-black text-slate-900 font-mono">
              {formatAccessNumber(c.jetesAgenceUsineData.totalJetesUsine)}
            </span>
            <span className="text-[10px] text-slate-500 block">Acceptés par l&apos;usine</span>
          </div>

          <div className="bg-amber-50 border border-amber-300 rounded-xl p-3">
            <span className="text-[11px] font-bold text-amber-900 uppercase block">
              Écart Global (Qté)
            </span>
            <span
              className={`text-lg font-black font-mono ${
                c.jetesAgenceUsineData.totalEcartQte >= 0 ? 'text-amber-800' : 'text-rose-700'
              }`}
            >
              {c.jetesAgenceUsineData.totalEcartQte >= 0
                ? `+${formatAccessNumber(c.jetesAgenceUsineData.totalEcartQte)}`
                : formatAccessNumber(c.jetesAgenceUsineData.totalEcartQte)}
            </span>
            <span className="text-[10px] text-amber-700 block">Différence nette physique</span>
          </div>

          <div className="bg-rose-50 border border-rose-300 rounded-xl p-3">
            <span className="text-[11px] font-bold text-rose-900 uppercase block">
              Familles avec Écarts
            </span>
            <span className="text-lg font-black text-rose-800 font-mono">
              {c.filteredJetesRows.length}
            </span>
            <span className="text-[10px] text-rose-600 block">HAVING Ecart ≠ 0</span>
          </div>

          <div className="col-span-2 sm:col-span-1 bg-gradient-to-br from-rose-600 via-rose-700 to-red-800 text-white rounded-xl p-3 shadow-sm">
            <span className="text-[11px] font-bold text-rose-100 uppercase block">
              Écart Total Valeur
            </span>
            <span className="text-lg font-black text-white font-mono">
              {formatAccessNumber(c.jetesAgenceUsineData.totalEcartValeur)}{' '}
              <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-rose-200 block">Solde Référentiel : 6 138,41</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 bg-slate-100 rounded-xl border border-slate-300 print:hidden">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Rechercher par Code Gamme ou Famille..."
                value={c.jetesSearch}
                onChange={(e) => c.setJetesSearch(e.target.value)}
                className="pl-8 pr-3 py-1 bg-white border border-slate-300 rounded-lg text-xs font-medium w-64 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>

            <label className="flex items-center gap-2 cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={c.onlyNonZeroJetesEcarts}
                onChange={(e) => c.setOnlyNonZeroJetesEcarts(e.target.checked)}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              <span>Masquer écarts nuls (HAVING Ecart ≠ 0)</span>
            </label>
          </div>

          <span className="text-xs font-bold text-slate-600 font-mono">
            {c.filteredJetesRows.length} lignes affichées
          </span>
        </div>

        <div className="border-2 border-slate-900 rounded-lg overflow-x-auto shadow-2xs">
          <table className="w-full border-collapse text-left text-xs font-sans">
            <thead>
              <tr className="bg-slate-100 text-slate-950 font-black border-b-2 border-slate-900 text-xs">
                <th className="py-2 px-3 text-left w-20 border-r border-slate-300">Gamme</th>
                <th className="py-2 px-3 text-left border-r border-slate-300">
                  Famille / Description
                </th>
                <th className="py-2 px-3 text-right w-28 border-r border-slate-300 bg-sky-50 text-sky-950">
                  Jetés Agence
                </th>
                <th className="py-2 px-3 text-right w-28 border-r border-slate-300 bg-amber-50 text-amber-950">
                  Jetés Usine
                </th>
                <th className="py-2 px-3 text-right w-28 border-r border-slate-300 bg-slate-50 text-slate-950">
                  Ecart (Qte)
                </th>
                <th className="py-2 px-3 text-right w-36 bg-rose-50 text-rose-950">
                  Ecart (Valeur)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300 font-mono text-xs">
              {c.filteredJetesRows.map((row, idx) => {
                const isNegative = row.ecartValeur < 0
                return (
                  <tr
                    key={`r48-${row.codeFamille}-${idx}`}
                    className="hover:bg-slate-50 transition-colors even:bg-slate-50/40"
                  >
                    <td className="py-1 px-3 font-mono font-bold text-slate-800 border-r border-slate-200">
                      {row.codeFamille}
                    </td>
                    <td
                      className="py-1 px-3 font-sans font-medium uppercase truncate max-w-[280px] border-r border-slate-200"
                      title={row.famille}
                    >
                      {row.famille}
                    </td>
                    <td className="py-1 px-3 text-right border-r border-slate-200">
                      {formatAccessNumber(row.jetesAgence)}
                    </td>
                    <td className="py-1 px-3 text-right border-r border-slate-200">
                      {formatAccessNumber(row.jetesUsine)}
                    </td>
                    <td
                      className={`py-1 px-3 text-right border-r border-slate-200 font-semibold ${
                        row.ecartQte >= 0 ? 'text-slate-900' : 'text-rose-700'
                      }`}
                    >
                      {formatAccessNumber(row.ecartQte)}
                    </td>
                    <td
                      className={`py-1 px-3 text-right font-black ${
                        isNegative ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {formatAccessNumber(row.ecartValeur)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-xs">
                <td
                  colSpan={2}
                  className="py-2.5 px-3 font-sans font-black text-right uppercase border-r border-slate-300"
                >
                  Total :
                </td>
                <td className="py-2.5 px-3 text-right font-black border-r border-slate-300">
                  {formatAccessNumber(c.jetesAgenceUsineData.totalJetesAgence)}
                </td>
                <td className="py-2.5 px-3 text-right font-black border-r border-slate-300">
                  {formatAccessNumber(c.jetesAgenceUsineData.totalJetesUsine)}
                </td>
                <td className="py-2.5 px-3 text-right font-black border-r border-slate-300">
                  {formatAccessNumber(c.jetesAgenceUsineData.totalEcartQte)}
                </td>
                <td className="py-2 px-3 text-right font-black text-sm text-slate-950 bg-white border-2 border-slate-900">
                  {formatAccessNumber(c.jetesAgenceUsineData.totalEcartValeur)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between text-[11px] font-medium text-slate-600 pt-2 px-1 border-t border-slate-200">
          <span>
            État récapitulatif des jetés déclarés agence et acceptés par l&apos;usine (par famille /
            article)
          </span>
          <span className="font-mono font-bold text-slate-800">
            Dépositaire Danone Nador • Solde Net des Écarts :{' '}
            {formatAccessNumber(c.jetesAgenceUsineData.totalEcartValeur)} DH
          </span>
        </div>
      </div>
    )
  }

  if (c.choixRapport === 'manquants') {
    return (
      <div className="border border-slate-300 rounded-xl overflow-x-auto shadow-2xs mt-2">
        <table className="w-full border-collapse text-left text-xs font-sans">
          <thead>
            <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
              <th colSpan={2} className="py-2.5 px-3 border-r border-slate-200">
                Famille
              </th>
              <th
                colSpan={2}
                className="py-2.5 px-3 border-r border-slate-200 text-center bg-rose-50 text-rose-900"
              >
                Manquants (-)
              </th>
              <th colSpan={2} className="py-2.5 px-3 text-center bg-emerald-50 text-emerald-900">
                Excédents (+)
              </th>
            </tr>
            <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-300 text-[11px]">
              <th className="py-1.5 px-3 w-24 text-center">Code</th>
              <th className="py-1.5 px-3">Désignation</th>
              <th className="py-1.5 px-2 text-right w-24 bg-rose-50/50">Qté</th>
              <th className="py-1.5 px-3 text-right w-32 border-r border-slate-200 bg-rose-50/50">
                Valeur (MAD)
              </th>
              <th className="py-1.5 px-2 text-right w-24 bg-emerald-50/50">Qté</th>
              <th className="py-1.5 px-3 text-right w-32 bg-emerald-50/50">Valeur (MAD)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 font-mono text-xs">
            {c.manquantsData.rows.map((row, idx) => (
              <tr
                key={`manq-${row.codeFamille}-${idx}`}
                className="hover:bg-slate-50 transition-colors even:bg-slate-50/30"
              >
                <td className="py-2 px-3 text-center text-slate-600 font-semibold">
                  {row.codeFamille}
                </td>
                <td className="py-2 px-3 font-sans font-medium text-slate-900">{row.famille}</td>
                <td className="py-2 px-2 text-right text-rose-700">
                  {row.qteManqM !== 0 ? row.qteManqM : '-'}
                </td>
                <td className="py-2 px-3 text-right font-bold text-rose-800 border-r border-slate-200">
                  {row.valManqM !== 0 ? formatAmount(row.valManqM) : '-'}
                </td>
                <td className="py-2 px-2 text-right text-emerald-700">
                  {row.qteManqP !== 0 ? row.qteManqP : '-'}
                </td>
                <td className="py-2 px-3 text-right font-bold text-emerald-800">
                  {row.valManqP !== 0 ? formatAmount(row.valManqP) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-xs">
              <td colSpan={2} className="py-2.5 px-3 font-sans uppercase">
                TOTAL CUMULÉ
              </td>
              <td className="py-2.5 px-2"></td>
              <td className="py-2.5 px-3 text-right font-black text-rose-900 border-r border-slate-200">
                {formatAmount(c.manquantsData.totalValManqM)}
              </td>
              <td className="py-2.5 px-2"></td>
              <td className="py-2.5 px-3 text-right font-black text-emerald-900">
                {formatAmount(c.manquantsData.totalValManqP)}
              </td>
            </tr>
            <tr className="bg-[#0f172a] text-white font-bold font-mono text-xs">
              <td colSpan={2} className="py-2.5 px-3 font-sans uppercase text-slate-300">
                ÉCART NET DE LIVRAISON (MAD)
              </td>
              <td colSpan={4} className="py-2.5 px-3 text-right text-sm font-black text-emerald-400">
                {formatAmount(c.manquantsData.ecart)} MAD
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    )
  }

  if (c.choixRapport === 'mvt_emballages') {
    const t = c.mvtEmballagesData.totaux
    return (
      <div className="space-y-4 mt-2">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print:hidden">
          <div className="bg-amber-50/70 border border-amber-300 rounded-xl p-3">
            <span className="text-[11px] font-bold text-amber-900 uppercase">
              Total Casiers Reçus (Plein)
            </span>
            <div className="text-xl font-black text-amber-950 mt-0.5">
              {formatAccessNumber(
                t.casier24.depart +
                  t.d40Haut.depart +
                  t.cPlf.depart +
                  t.casierTetra.depart +
                  t.paletteBois.depart +
                  t.caLait.depart,
                0
              )}
            </div>
          </div>
          <div className="bg-emerald-50/70 border border-emerald-300 rounded-xl p-3">
            <span className="text-[11px] font-bold text-emerald-900 uppercase">
              Total Casiers Restitués (Vide)
            </span>
            <div className="text-xl font-black text-emerald-950 mt-0.5">
              {formatAccessNumber(
                t.casier24.retour +
                  t.d40Haut.retour +
                  t.cPlf.retour +
                  t.casierTetra.retour +
                  t.paletteBois.retour +
                  t.caLait.retour,
                0
              )}
            </div>
          </div>
          <div className="bg-blue-50/70 border border-blue-300 rounded-xl p-3">
            <span className="text-[11px] font-bold text-blue-900 uppercase">
              Écart Net Consigné
            </span>
            <div className="text-xl font-black text-blue-950 mt-0.5">
              {formatAccessNumber(
                t.casier24.ecart +
                  t.d40Haut.ecart +
                  t.cPlf.ecart +
                  t.casierTetra.ecart +
                  t.paletteBois.ecart +
                  t.caLait.ecart,
                0
              )}
            </div>
          </div>
          <div className="bg-purple-50/70 border border-purple-300 rounded-xl p-3 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-purple-900 uppercase">
                Livreurs Usine
              </span>
              <div className="text-xl font-black text-purple-950 mt-0.5">
                {c.mvtEmballagesData.rows.length} Vendeurs
              </div>
            </div>
            <a
              href="/admin/chauffeurs"
              target="_blank"
              rel="noreferrer"
              className="text-xs font-bold text-purple-700 hover:underline"
            >
              Gérer ↗
            </a>
          </div>
        </div>

        <div className="border border-slate-400 rounded-lg overflow-x-auto shadow-2xs">
          <table className="w-full border-collapse text-left text-xs font-sans">
            <thead>
              <tr className="bg-slate-100 text-slate-900 font-bold border-b border-slate-300 text-center text-[11px]">
                <th rowSpan={2} className="py-2 px-3 text-left w-44 border-r border-slate-300">
                  Vendeur
                </th>
                <th colSpan={3} className="py-1 px-2 border-r border-slate-300 bg-sky-50/80">
                  {c.mvtColAbbr.c24}
                </th>
                <th colSpan={3} className="py-1 px-2 border-r border-slate-300 bg-emerald-50/80">
                  {c.mvtColAbbr.d40}
                </th>
                <th colSpan={3} className="py-1 px-2 border-r border-slate-300 bg-slate-50">
                  {c.mvtColAbbr.cplf}
                </th>
                <th colSpan={3} className="py-1 px-2 border-r border-slate-300 bg-slate-50">
                  {c.mvtColAbbr.tetra}
                </th>
                <th colSpan={3} className="py-1 px-2 border-r border-slate-300 bg-amber-50/80">
                  {c.mvtColAbbr.palette}
                </th>
                <th colSpan={3} className="py-1 px-2 bg-indigo-50/80">
                  {c.mvtColAbbr.cLait}
                </th>
              </tr>
              <tr className="bg-slate-50 text-slate-700 font-semibold border-b-2 border-slate-900 text-[10px]">
                {Array.from({ length: 6 }, (_, i) => (
                  <React.Fragment key={`mvt-sub-${i}`}>
                    <th className="py-1 px-1.5 text-right w-14">Depart</th>
                    <th className="py-1 px-1.5 text-right w-14">Retour</th>
                    <th
                      className={`py-1 px-1.5 text-right w-14 font-bold ${
                        i < 5 ? 'border-r border-slate-300' : ''
                      }`}
                    >
                      Ecart
                    </th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
              {c.mvtEmballagesData.rows.map((row, idx) => (
                <tr
                  key={`mvt-emb-${row.codeChauffeur}-${idx}`}
                  className="hover:bg-slate-50 transition-colors even:bg-slate-50/40"
                >
                  <td className="py-1.5 px-3 font-sans font-bold text-slate-900 border-r border-slate-300 truncate">
                    {row.nomChauffeur}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-slate-800">
                    {row.casier24.depart || 0}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-slate-800">
                    {row.casier24.retour || 0}
                  </td>
                  <td
                    className={`py-1.5 px-1.5 text-right font-bold border-r border-slate-300 ${
                      row.casier24.ecart < 0 ? 'text-rose-700' : 'text-slate-900'
                    }`}
                  >
                    {row.casier24.ecart}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-slate-800">
                    {row.d40Haut.depart || 0}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-slate-800">
                    {row.d40Haut.retour || 0}
                  </td>
                  <td
                    className={`py-1.5 px-1.5 text-right font-bold border-r border-slate-300 ${
                      row.d40Haut.ecart < 0 ? 'text-rose-700' : 'text-slate-900'
                    }`}
                  >
                    {row.d40Haut.ecart}
                  </td>
                  <td className="py-1.5 px-1 text-right text-slate-500">
                    {row.cPlf.depart || 0}
                  </td>
                  <td className="py-1.5 px-1 text-right text-slate-500">
                    {row.cPlf.retour || 0}
                  </td>
                  <td className="py-1.5 px-1 text-right font-bold border-r border-slate-300 text-slate-500">
                    {row.cPlf.ecart || 0}
                  </td>
                  <td className="py-1.5 px-1 text-right text-slate-500">
                    {row.casierTetra.depart || 0}
                  </td>
                  <td className="py-1.5 px-1 text-right text-slate-500">
                    {row.casierTetra.retour || 0}
                  </td>
                  <td className="py-1.5 px-1 text-right font-bold border-r border-slate-300 text-slate-500">
                    {row.casierTetra.ecart || 0}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-slate-800">
                    {row.paletteBois.depart || 0}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-slate-800">
                    {row.paletteBois.retour || 0}
                  </td>
                  <td
                    className={`py-1.5 px-1.5 text-right font-bold border-r border-slate-300 ${
                      row.paletteBois.ecart < 0 ? 'text-rose-700 font-extrabold' : 'text-slate-900'
                    }`}
                  >
                    {row.paletteBois.ecart}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-slate-800">
                    {row.caLait.depart || 0}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-slate-800">
                    {row.caLait.retour || 0}
                  </td>
                  <td
                    className={`py-1.5 px-1.5 text-right font-bold ${
                      row.caLait.ecart < 0 ? 'text-rose-700' : 'text-slate-900'
                    }`}
                  >
                    {row.caLait.ecart}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-[11px]">
                <td className="py-2 px-3 font-sans uppercase border-r border-slate-300 font-black">
                  Total
                </td>
                <td className="py-2 px-1.5 text-right font-black">{t.casier24.depart}</td>
                <td className="py-2 px-1.5 text-right font-black">{t.casier24.retour}</td>
                <td className="py-2 px-1.5 text-right font-black border-r border-slate-300 text-blue-900">
                  {t.casier24.ecart}
                </td>
                <td className="py-2 px-1.5 text-right font-black">{t.d40Haut.depart}</td>
                <td className="py-2 px-1.5 text-right font-black">{t.d40Haut.retour}</td>
                <td className="py-2 px-1.5 text-right font-black border-r border-slate-300 text-blue-900">
                  {t.d40Haut.ecart}
                </td>
                <td className="py-2 px-1 text-right font-black">{t.cPlf.depart}</td>
                <td className="py-2 px-1 text-right font-black">{t.cPlf.retour}</td>
                <td className="py-2 px-1 text-right font-black border-r border-slate-300">
                  {t.cPlf.ecart}
                </td>
                <td className="py-2 px-1 text-right font-black">{t.casierTetra.depart}</td>
                <td className="py-2 px-1 text-right font-black">{t.casierTetra.retour}</td>
                <td className="py-2 px-1 text-right font-black border-r border-slate-300">
                  {t.casierTetra.ecart}
                </td>
                <td className="py-2 px-1.5 text-right font-black">{t.paletteBois.depart}</td>
                <td className="py-2 px-1.5 text-right font-black">{t.paletteBois.retour}</td>
                <td
                  className={`py-2 px-1.5 text-right font-black border-r border-slate-300 ${
                    t.paletteBois.ecart < 0 ? 'text-rose-700' : 'text-slate-900'
                  }`}
                >
                  {t.paletteBois.ecart}
                </td>
                <td className="py-2 px-1.5 text-right font-black">{t.caLait.depart}</td>
                <td className="py-2 px-1.5 text-right font-black">{t.caLait.retour}</td>
                <td className="py-2 px-1.5 text-right font-black text-blue-900">
                  {t.caLait.ecart}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    )
  }

  return null
}
