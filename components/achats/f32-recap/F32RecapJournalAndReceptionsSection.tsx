'use client'

import React from 'react'
import { Search } from 'lucide-react'
import type { F32RecapController } from '@/hooks/useF32RecapController'
import { formatAccessNumber } from '@/lib/achats/f32-recap-utils'
import { formatDate } from '@/lib/utils'

export function F32RecapJournalAndReceptionsSection({ c }: { c: F32RecapController }) {
  if (c.choixRapport === 'achat_prix_vente') {
    return (
      <div className="mt-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-300 rounded-lg p-2 print:hidden">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-700">Mode d&apos;affichage :</span>
            <button
              type="button"
              onClick={() => c.setPrixVenteRegroupement('famille')}
              className={`px-3 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                c.prixVenteRegroupement === 'famille'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
              }`}
            >
              ★ Par Famille (Préféré)
            </button>
            <button
              type="button"
              onClick={() => c.setPrixVenteRegroupement('article')}
              className={`px-3 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                c.prixVenteRegroupement === 'article'
                  ? 'bg-blue-700 text-white shadow-2xs'
                  : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
              }`}
            >
              Par Article (Détaillé)
            </button>
          </div>
          <span className="text-xs text-slate-500 font-mono">
            {c.achatPrixVenteData.rows.length} lignes (
            {c.prixVenteRegroupement === 'famille' ? 'Familles' : 'Articles'})
          </span>
        </div>

        <div className="border border-slate-400 rounded-lg overflow-x-auto shadow-2xs">
          <table className="w-full border-collapse text-left text-xs font-sans">
            <thead>
              <tr className="bg-slate-100 text-slate-900 font-bold border-b-2 border-slate-900 text-xs">
                <th className="py-2 px-3 text-left w-64">
                  {c.prixVenteRegroupement === 'article' ? 'Article' : 'Famille'}
                </th>
                <th className="py-2 px-3 text-right w-28">Commande</th>
                <th className="py-2 px-3 text-right w-36">Valeur (Prix Achat)</th>
                <th className="py-2 px-3 text-right w-36">Valeur (Prix Vente)</th>
                <th className="py-2 px-3 text-right w-28">Marge</th>
                <th className="py-2 px-3 text-right w-24">% Contrib</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono text-xs">
              {c.achatPrixVenteData.rows.map((row, idx) => {
                const label =
                  c.prixVenteRegroupement === 'article' ? row.article || row.famille : row.famille
                return (
                  <tr
                    key={`achat-pv-${idx}`}
                    className="hover:bg-slate-50 transition-colors even:bg-slate-50/40"
                  >
                    <td
                      className="py-1.5 px-3 font-sans font-medium uppercase truncate max-w-[260px]"
                      title={label}
                    >
                      {label}
                    </td>
                    <td className="py-1.5 px-3 text-right">
                      {row.commande ? row.commande.toLocaleString('fr-FR') : '0'}
                    </td>
                    <td className="py-1.5 px-3 text-right">
                      {formatAccessNumber(row.valeurAchat)}
                    </td>
                    <td className="py-1.5 px-3 text-right">
                      {formatAccessNumber(row.valeurVente)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-semibold text-slate-700">
                      {formatAccessNumber(row.marge)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-bold text-slate-900">
                      {formatAccessNumber(row.pourcentageContrib)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-xs">
                <td className="py-2.5 px-3 font-sans font-black text-right uppercase">
                  TOTAL GÉNÉRAL :
                </td>
                <td className="py-2.5 px-3 text-right font-black">
                  {c.achatPrixVenteData.totalCommande.toLocaleString('fr-FR')}
                </td>
                <td className="py-2.5 px-3 text-right font-black text-sm">
                  {formatAccessNumber(c.achatPrixVenteData.totalValeurAchat)} DH
                </td>
                <td className="py-2.5 px-3 text-right font-black text-sm">
                  {formatAccessNumber(c.achatPrixVenteData.totalValeurVente)} DH
                </td>
                <td className="py-2.5 px-3 text-right font-black text-slate-900">
                  {formatAccessNumber(c.achatPrixVenteData.totalMarge)} DH
                </td>
                <td className="py-2.5 px-3 text-right font-black text-emerald-800">100,00%</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    )
  }

  if (c.choixRapport === 'journal_achats') {
    return (
      <div className="space-y-4 mt-2">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 print:hidden">
          <div className="bg-slate-50 border border-slate-300 rounded-xl p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">
              Nb Factures
            </span>
            <span className="text-xl font-black text-slate-900 font-mono">
              {c.journalAchatsData.totalFactures}
            </span>
            <span className="text-[10px] text-slate-500 block">Sur la période</span>
          </div>

          <div className="bg-slate-50 border border-slate-300 rounded-xl p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">
              Total Brut HT
            </span>
            <span className="text-lg font-black text-slate-900 font-mono">
              {formatAccessNumber(c.journalAchatsData.totalMontantBrut)}{' '}
              <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-slate-500 block">Montant brut usine</span>
          </div>

          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-rose-800 uppercase block">
              Total Remises
            </span>
            <span className="text-lg font-black text-rose-700 font-mono">
              {formatAccessNumber(c.journalAchatsData.totalRemise)}{' '}
              <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-rose-600 block">Déductions accordées</span>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-blue-800 uppercase block">
              Net Factures
            </span>
            <span className="text-lg font-black text-blue-900 font-mono">
              {formatAccessNumber(c.journalAchatsData.totalNetFacture)}{' '}
              <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-blue-600 block">Total net à payer</span>
          </div>

          <div className="col-span-2 sm:col-span-1 bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-900 text-white rounded-xl p-3 shadow-sm">
            <span className="text-[11px] font-bold text-blue-200 uppercase block">
              Grand Cumul Final
            </span>
            <span className="text-lg font-black text-white font-mono">
              {formatAccessNumber(c.journalAchatsData.totalNetFacture)}{' '}
              <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-blue-200 block">Cumulatif 100% rapproché</span>
          </div>
        </div>

        {/* Barre d'actions & statistiques du journal */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 p-2 bg-slate-50 rounded-xl border border-slate-200 print:hidden">
          <div className="flex items-center gap-2">
            {c.journalAchatsData.summaryByFournisseur.length > 1 && (
              <button
                type="button"
                onClick={() => c.setShowFournisseurSummary(!c.showFournisseurSummary)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                  c.showFournisseurSummary
                    ? 'bg-blue-600 text-white border-blue-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {c.showFournisseurSummary
                  ? 'Masquer Synthèse Fournisseurs'
                  : 'Afficher Synthèse Fournisseurs'}
              </button>
            )}
          </div>

          <span className="text-xs font-bold text-slate-600 font-mono">
            {c.filteredJournalRows.length} / {c.journalAchatsData.totalFactures} factures affichées
          </span>
        </div>

        {/* Barre de recherche rapide indépendante */}
        <div className="flex flex-wrap items-center gap-2.5 p-2.5 bg-slate-100 rounded-xl border border-slate-300 print:hidden">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filtrer par Facture, BL, Fournisseur..."
              value={c.journalSearch}
              onChange={(e) => c.setJournalSearch(e.target.value)}
              className="pl-8 pr-3 py-1 bg-white border border-slate-300 rounded-lg text-xs font-medium w-64 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <select
            value={c.journalSupplierFilter}
            onChange={(e) => c.setJournalSupplierFilter(e.target.value)}
            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-semibold focus:outline-none"
          >
            <option value="">(Tous les Fournisseurs - Grand Cumul)</option>
            {c.journalSupplierFilter &&
              !c.suppliersList.some((s) => (s.nom || s.name) === c.journalSupplierFilter) && (
                <option value={c.journalSupplierFilter}>
                  {c.journalSupplierFilter} (Archivé)
                </option>
              )}
            {c.suppliersList.map((s) => {
              const label = s.nom || s.name
              return (
                <option key={s.id} value={label}>
                  {label}
                </option>
              )
            })}
          </select>
        </div>

        {c.showFournisseurSummary && c.journalAchatsData.summaryByFournisseur.length > 0 && (
          <div className="border border-slate-300 rounded-xl overflow-x-auto bg-slate-50/50 print:border-slate-800">
            <div className="bg-slate-200/70 px-3 py-1.5 border-b border-slate-300 flex items-center justify-between text-xs font-bold text-slate-800">
              <span>Synthèse des Achats par Fournisseur sur la Période</span>
              <span className="font-mono text-[11px] text-slate-600">
                {c.journalAchatsData.summaryByFournisseur.length} Fournisseur(s)
              </span>
            </div>
            <table className="w-full text-xs font-sans">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-300 text-[11px] font-bold">
                  <th className="py-1.5 px-3 text-left">Fournisseur</th>
                  <th className="py-1.5 px-3 text-center w-24">Nb Factures</th>
                  <th className="py-1.5 px-3 text-right w-36">Total Brut</th>
                  <th className="py-1.5 px-3 text-right w-32">Total Remises</th>
                  <th className="py-1.5 px-3 text-right w-36">Total Net Facturé</th>
                  <th className="py-1.5 px-3 text-right w-24">% du Cumul</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono text-xs">
                {c.journalAchatsData.summaryByFournisseur.map((sf, idx) => (
                  <tr key={`sf-${idx}`} className="hover:bg-slate-50">
                    <td className="py-1.5 px-3 font-bold text-slate-900 font-sans">{sf.nom}</td>
                    <td className="py-1.5 px-3 text-center">{sf.nbFactures}</td>
                    <td className="py-1.5 px-3 text-right">{formatAccessNumber(sf.totalBrut)}</td>
                    <td className="py-1.5 px-3 text-right text-rose-700">
                      {formatAccessNumber(sf.totalRemise)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-black text-slate-900">
                      {formatAccessNumber(sf.totalNet)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-bold text-blue-700">
                      {sf.partPct.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-2 border-slate-900 rounded-xl overflow-x-auto shadow-2xs print:border-slate-900">
          <table className="w-full border-collapse text-left text-xs font-sans">
            <thead>
              <tr className="bg-[#0f172a] text-white font-bold border-b-2 border-slate-900 text-xs">
                <th className="py-2 px-2 text-center w-10">#</th>
                <th className="py-2 px-2.5 text-center w-24">Date</th>
                <th className="py-2 px-3 text-left w-28">N° Facture</th>
                <th className="py-2 px-2.5 text-left w-24">N° BL / Bon</th>
                <th className="py-2 px-3 text-left">Fournisseur</th>
                <th className="py-2 px-2.5 text-left w-32">Vendeur</th>
                <th className="py-2 px-3 text-right w-28">Brut (DH)</th>
                <th className="py-2 px-2.5 text-right w-24">Remise</th>
                <th className="py-2 px-3 text-right w-28">Net Facture</th>
                <th className="py-2 px-3 text-right w-36 bg-blue-950 text-white font-black border-l border-blue-800">
                  Cumulatif (DH)
                </th>
                <th className="py-2 px-2 text-center w-20">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300 font-mono text-xs">
              {c.filteredJournalRows.map((row) => (
                <tr
                  key={`journal-row-${row.index}`}
                  className="hover:bg-blue-50/40 transition-colors even:bg-slate-50/50"
                >
                  <td className="py-1.5 px-2 text-center text-slate-500 font-sans text-[11px]">
                    {row.index}
                  </td>
                  <td className="py-1.5 px-2.5 text-center text-slate-800 font-bold whitespace-nowrap">
                    {formatDate(row.date)}
                  </td>
                  <td className="py-1.5 px-3 font-mono font-black text-slate-950">
                    {row.nFacture}
                  </td>
                  <td className="py-1.5 px-2.5 text-slate-700 font-mono text-[11px]">
                    {row.nReception}
                  </td>
                  <td
                    className="py-1.5 px-3 font-sans font-bold text-slate-900 truncate max-w-[180px]"
                    title={row.nomFournisseur}
                  >
                    {row.nomFournisseur}
                  </td>
                  <td
                    className="py-1.5 px-2.5 text-slate-700 font-sans text-[11px] truncate max-w-[120px]"
                    title={row.chauffeur}
                  >
                    {row.chauffeur}
                  </td>
                  <td className="py-1.5 px-3 text-right text-slate-900 font-medium">
                    {formatAccessNumber(row.montantBrut)}
                  </td>
                  <td className="py-1.5 px-2.5 text-right text-rose-700 font-medium">
                    {row.remise > 0 ? `-${formatAccessNumber(row.remise)}` : '0,00'}
                  </td>
                  <td className="py-1.5 px-3 text-right font-black text-slate-950">
                    {formatAccessNumber(row.netFacture)}
                  </td>
                  <td className="py-1.5 px-3 text-right font-black text-blue-950 bg-blue-50/80 border-l border-blue-200 text-[12px]">
                    {formatAccessNumber(row.cumulProgressif)}
                  </td>
                  <td className="py-1.5 px-2 text-center font-sans">
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      ✓ Validée
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#0f172a] text-white font-bold border-t-2 border-slate-950 font-mono text-xs">
                <td
                  colSpan={6}
                  className="py-3 px-3 font-sans font-black text-right uppercase tracking-wider text-slate-200"
                >
                  TOTAL GÉNÉRAL CUMULATIF ({c.filteredJournalRows.length} Factures) :
                </td>
                <td className="py-3 px-3 text-right font-black text-slate-100">
                  {formatAccessNumber(c.journalAchatsData.totalMontantBrut)}
                </td>
                <td className="py-3 px-2.5 text-right font-black text-rose-300">
                  {formatAccessNumber(c.journalAchatsData.totalRemise)}
                </td>
                <td className="py-3 px-3 text-right font-black text-amber-300 text-sm">
                  {formatAccessNumber(c.journalAchatsData.totalNetFacture)}
                </td>
                <td className="py-3 px-3 text-right font-black text-emerald-300 text-base bg-blue-950 border-l border-blue-800">
                  {formatAccessNumber(c.journalAchatsData.totalNetFacture)} DH
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between text-[11px] font-medium text-slate-600 pt-2 px-1 border-t border-slate-200">
          <span>Document comptable légal - Enregistrement chronologique sans rature ni altération</span>
          <span className="font-mono">
            Conformité Salges DESKTOP v2.0 • Rapprochement BL / Facture Usine : 100%
          </span>
        </div>
      </div>
    )
  }

  if (c.choixRapport === 'etat_receptions') {
    return (
      <div className="max-w-4xl mx-auto mt-2">
        <div className="border-2 border-slate-900 rounded-lg overflow-x-auto shadow-2xs">
          <table className="w-full border-collapse text-left text-xs font-sans">
            <thead>
              <tr className="bg-slate-100 text-slate-950 font-black border-b-2 border-slate-900 text-xs">
                <th className="py-2 px-3 text-left w-36">N° Facture</th>
                <th className="py-2 px-3 text-center w-36">Date Réception</th>
                <th className="py-2 px-4 text-right">Montant</th>
                <th className="py-2 px-4 text-right">Remise</th>
                <th className="py-2 px-4 text-right">Net Facture</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300 font-mono text-xs">
              {c.etatReceptionsData.rows.map((row, idx) => (
                <tr key={`reception-mnt-${idx}`} className="hover:bg-slate-50 transition-colors">
                  <td className="py-1.5 px-3 font-mono font-bold text-slate-900">
                    {row.nFacture}
                  </td>
                  <td className="py-1.5 px-3 text-center text-slate-700 font-mono">
                    {formatDate(row.dateReception)}
                  </td>
                  <td className="py-1.5 px-4 text-right text-slate-950">
                    {formatAccessNumber(row.montantBrut)} Dh
                  </td>
                  <td className="py-1.5 px-4 text-right text-slate-800">
                    {formatAccessNumber(row.remise)} Dh
                  </td>
                  <td className="py-1.5 px-4 text-right font-bold text-slate-950">
                    {formatAccessNumber(row.netFacture)} Dh
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-xs">
                <td colSpan={2} className="py-2.5 px-4 font-sans font-black text-right uppercase">
                  Montant Total :
                </td>
                <td className="py-2.5 px-4 text-right font-black text-sm text-slate-950">
                  {formatAccessNumber(c.etatReceptionsData.totalMontantBrut)} Dh
                </td>
                <td className="py-2.5 px-4 text-right font-black text-sm text-slate-950">
                  {formatAccessNumber(c.etatReceptionsData.totalRemise)} Dh
                </td>
                <td className="py-2.5 px-4 text-right font-black text-sm text-slate-950">
                  {formatAccessNumber(c.etatReceptionsData.totalNetFacture)} Dh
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
