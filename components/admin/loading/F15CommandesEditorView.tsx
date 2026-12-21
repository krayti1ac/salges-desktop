'use client'

import React from 'react'
import { AlertTriangle, ArrowDown } from 'lucide-react'
import { formatAmount } from '@/lib/utils'
import { AccessRecordNavigator } from '@/components/admin/AccessRecordNavigator'
import {
  T04_CHAUFFEURS_CATALOG,
  type T01ArticleCommandeCatalogItem,
  type T15CommandeDetail,
} from '@/lib/msAccessCommandesTourneesEngine'
import { resolveEmballageDisplayAbbreviation, type EmballageRecord } from '@/lib/user-emballages'
import {
  formatExpiryBadgeLabel,
  lookupNearestExpiry,
  type NearestExpirySummary,
} from '@/lib/fefo-engine'
import type { useLoadingController } from '@/hooks/useLoadingController'

const ACCESS_BTN_CLASS =
  'bg-[#e0dfe3] hover:bg-[#ecebe9] active:bg-[#c8c7cb] border border-t-white border-l-white border-r-[#555] border-b-[#555] px-3 py-1 font-bold text-black text-xs shadow-2xs select-none cursor-pointer disabled:opacity-50'

interface F15CommandeLineRowProps {
  line: T15CommandeDetail
  idx: number
  isSelected: boolean
  rowExpiry: NearestExpirySummary | null
  isAr: boolean
  articlesCommandeCatalog: T01ArticleCommandeCatalogItem[]
  liveEmballages: EmballageRecord[]
  onSelectRow: (idx: number) => void
  onUpdateLine: (
    detailId: string,
    field: 'codeArticle' | 'qteCommandee' | 'qtesupp',
    rawValue: string | number
  ) => void
}

const F15CommandeLineRow = React.memo(function F15CommandeLineRow({
  line,
  idx,
  isSelected,
  rowExpiry,
  isAr,
  articlesCommandeCatalog,
  liveEmballages,
  onSelectRow,
  onUpdateLine,
}: F15CommandeLineRowProps) {
  const showRowFefo =
    rowExpiry &&
    (rowExpiry.status === 'EXPIRED' ||
      rowExpiry.status === 'CRITICAL' ||
      rowExpiry.status === 'WARNING')

  return (
    <tr
      onClick={() => onSelectRow(idx)}
      className="border-b border-gray-500 hover:bg-gray-200/60"
    >
      {/* Sélecteur d'enregistrement Access ► */}
      <td className="bg-[#c0c0c0] border-r border-gray-500 text-center font-black text-black w-6 p-0">
        {isSelected ? '►' : ''}
      </td>

      {/* Article + Badge FEFO H15 FRIGO */}
      <td className="bg-[#c0c0c0] border-r border-gray-500 p-0">
        <div className="flex items-center gap-1 pr-1">
          <select
            value={line.codeArticle}
            onChange={(e) => onUpdateLine(line.id, 'codeArticle', e.target.value)}
            className="flex-1 min-w-0 bg-[#c0c0c0] text-black font-semibold px-1.5 py-0.5 outline-none cursor-pointer"
          >
            {articlesCommandeCatalog.map((art) => (
              <option key={art.codeArticle} value={art.codeArticle}>
                {art.article}
                {art.codeSusp ? ' [SUSPENDU]' : ''}
              </option>
            ))}
          </select>
          {showRowFefo && (
            <span
              title={`FEFO H15 FRIGO — DLC: ${rowExpiry.nearestDlcDate}${rowExpiry.lotNumber ? ` · Lot: ${rowExpiry.lotNumber}` : ''} (${rowExpiry.totalActiveUnits} u)`}
              className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${
                rowExpiry.status === 'EXPIRED'
                  ? 'bg-rose-600 text-white border-rose-700'
                  : rowExpiry.status === 'CRITICAL'
                    ? 'bg-red-100 text-red-800 border-red-400'
                    : 'bg-amber-100 text-amber-900 border-amber-400'
              }`}
            >
              {formatExpiryBadgeLabel(rowExpiry, isAr)}
              {rowExpiry.lotNumber ? ` · ${rowExpiry.lotNumber}` : ''}
            </span>
          )}
        </div>
      </td>

      {/* Qte en Emb */}
      <td
        className={`border-r border-gray-500 p-0 ${line.modifie ? 'bg-[#ffae88]' : 'bg-white'}`}
      >
        <input
          type="number"
          value={line.qteCommandee === 0 ? '' : line.qteCommandee}
          placeholder="0"
          onChange={(e) => onUpdateLine(line.id, 'qteCommandee', e.target.value)}
          className={`w-full px-2 py-0.5 text-right outline-none ${
            line.modifie
              ? 'bg-[#ffae88] text-red-700 font-extrabold'
              : 'bg-white text-black font-semibold'
          }`}
        />
      </td>

      {/* + / - (qtesupp) */}
      <td className="bg-white border-r border-gray-500 p-0">
        <input
          type="number"
          value={line.qtesupp === 0 ? '' : line.qtesupp}
          onChange={(e) => onUpdateLine(line.id, 'qtesupp', e.target.value)}
          className="w-full bg-white text-black font-semibold px-1.5 py-0.5 text-right outline-none"
        />
      </td>

      {/* QteTotal */}
      <td className="bg-[#c0c0c0] border-r border-gray-500 px-2 py-0.5 text-right font-bold text-black">
        {line.qteTotal}
      </td>

      {/* Chargement */}
      <td
        className={`bg-[#c0c0c0] border-r border-gray-500 px-2 py-0.5 text-right font-bold ${
          line.priceBlueInForm ? 'text-[#0000ee]' : 'text-black'
        }`}
      >
        {formatAmount(line.chargement)} DH
      </td>

      {/* Unite Emb. */}
      <td className="bg-[#c0c0c0] border-r border-gray-500 px-2 py-0.5 text-right font-bold text-black">
        {line.uniteEmballage}
      </td>

      {/* Prix Unitaire */}
      <td
        className={`bg-[#c0c0c0] border-r border-gray-500 px-2 py-0.5 text-right font-bold ${
          line.priceBlueInForm ? 'text-[#0000ee]' : 'text-black'
        }`}
      >
        {formatAmount(line.prixUnitaireC)}
      </td>

      {/* Emballage */}
      <td
        title={line.codeEmballage}
        className="bg-[#c0c0c0] px-2 py-0.5 text-left font-bold text-black truncate"
      >
        {resolveEmballageDisplayAbbreviation(line.codeEmballage, liveEmballages)}
      </td>
    </tr>
  )
})

export interface F15CommandesEditorViewProps {
  controller: ReturnType<typeof useLoadingController>
}

export const F15CommandesEditorView = React.memo(function F15CommandesEditorView({
  controller,
}: F15CommandesEditorViewProps) {
  const {
    isAr,
    currentBon,
    modeMaj,
    pendingPosRequestsCount,
    setViewTab,
    updateHeaderField,
    tourneesList,
    liveVendeurs,
    vehiculeOptions,
    frigoExpiryMap,
    frigoExpirySummary,
    filterOnlyNonZero,
    handleToggleFilterOrInsertArticles,
    selectedLine,
    displayedLines,
    selectedRowIndex,
    setSelectedRowIndex,
    articlesCommandeCatalog,
    liveEmballages,
    handleUpdateDetailLine,
    handleShowAllCatalogForAdd,
    consigneSlots,
    totalEmballagesDepart,
    retourEmballageInput,
    setRetourEmballageInput,
    ecartEmballages,
    handleCalculerEmballage,
    handleCreateNewBon,
    handleActivateModifyMode,
    handleDeleteSelectedLine,
    handleValidateCurrentBon,
    handleCancelEdits,
    handleGoToInventory,
  } = controller

  const vendeurOptions = liveVendeurs.length > 0 ? liveVendeurs : T04_CHAUFFEURS_CATALOG
  const hasCurrentVendeur =
    !currentBon.codeChauffeur ||
    vendeurOptions.some((c) => c.codeChauffeur === currentBon.codeChauffeur)

  return (
    <div className="flex-1 flex flex-col bg-[#c0c0c0] border-2 border-white shadow-lg">
      {/* Barre de titre bleue MS Access : COMMANDES AGENCES | Affichage */}
      <div className="bg-[#5b6ee1] text-white px-3 py-1 flex items-center justify-between border-b border-[#3b4cca]">
        <div className="flex items-center gap-8">
          <span className="text-base font-extrabold tracking-wide uppercase">
            COMMANDES AGENCES
          </span>
          <button
            type="button"
            onClick={() => setViewTab('r15_etat')}
            className="text-xs font-semibold text-white/95 hover:underline cursor-pointer"
          >
            Affichage
          </button>
          <button
            type="button"
            onClick={() => setViewTab('pos_requests')}
            className="inline-flex items-center gap-1.5 rounded bg-amber-400 hover:bg-amber-300 text-black px-2.5 py-0.5 text-xs font-extrabold shadow-2xs cursor-pointer"
          >
            <span>{isAr ? 'طلبات تحضير الشحن (الهاتف)' : 'Demandes Chargement POS'}</span>
            {pendingPosRequestsCount > 0 && (
              <span className="rounded-full bg-rose-600 text-white px-1.5 py-0 text-[10px] font-black">
                {pendingPosRequestsCount}
              </span>
            )}
          </button>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="bg-white/20 px-2 py-0.5 rounded font-mono">
            TYPTRN: {currentBon.typtrn} (
            {currentBon.typtrn === 'G'
              ? 'Grossiste'
              : currentBon.typtrn === 'S'
              ? 'Spécial'
              : 'Normal'}
            )
          </span>
          <span className="bg-amber-400 text-black font-bold px-2 py-0.5 rounded">
            Mode : {modeMaj}
          </span>
        </div>
      </div>

      {/* En-tête du Formulaire Maître [T15 Commandes entetes] */}
      <div className="bg-[#c0c0c0] px-4 py-2 border-b border-gray-500 grid grid-cols-12 gap-4 items-center">
        {/* Colonne Gauche : N° Commande & Date */}
        <div className="col-span-12 md:col-span-3 space-y-1.5">
          <div className="flex items-center justify-between max-w-[240px]">
            <label className="font-bold text-black text-xs">N° Commande:</label>
            <input
              type="text"
              value={currentBon.nCommande}
              onChange={(e) => updateHeaderField('nCommande', e.target.value)}
              className="bg-[#dcdcdc] border border-gray-600 px-2 py-0.5 w-32 font-bold text-[#a52a2a] text-center shadow-inner"
            />
          </div>
          <div className="flex items-center justify-between max-w-[240px]">
            <label className="font-bold text-black text-xs pl-8">Date :</label>
            <input
              type="text"
              value={currentBon.dateCommande}
              onChange={(e) => updateHeaderField('dateCommande', e.target.value)}
              className="bg-[#ffff99] border border-gray-600 px-2 py-0.5 w-32 font-bold text-black text-center shadow-inner"
            />
          </div>
        </div>

        {/* Colonne Centrale : Agence & Vendeur */}
        <div className="col-span-12 md:col-span-5 space-y-1.5">
          <div className="flex items-center gap-2">
            <label className="font-bold text-black text-xs w-20 text-right">Agence:</label>
            <select
              value={currentBon.codeTournee}
              onChange={(e) => updateHeaderField('codeTournee', e.target.value)}
              className="bg-[#ffffcc] border border-gray-600 px-2 py-0.5 flex-1 font-bold text-black h-6 shadow-inner cursor-pointer"
            >
              {currentBon.codeTournee &&
                !tourneesList.some((t) => t.codeTournee === currentBon.codeTournee) && (
                  <option value={currentBon.codeTournee}>
                    {currentBon.tourneeLabel || currentBon.codeTournee}
                  </option>
                )}
              {tourneesList.map((t) => (
                <option key={t.codeTournee} value={t.codeTournee}>
                  {t.tournee}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="font-bold text-black text-xs w-20 text-right">Vendeur:</label>
            <select
              value={currentBon.codeChauffeur}
              onChange={(e) => updateHeaderField('codeChauffeur', e.target.value)}
              className="bg-[#ffffcc] border border-gray-600 px-2 py-0.5 flex-1 font-bold text-black h-6 shadow-inner cursor-pointer"
            >
              {!hasCurrentVendeur && (
                <option value={currentBon.codeChauffeur}>
                  {currentBon.vendeurLabel || currentBon.codeChauffeur}
                </option>
              )}
              {vendeurOptions.map((c) => (
                <option key={c.codeChauffeur} value={c.codeChauffeur}>
                  {c.displayLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Colonne Droite : Véhicule & Facturé */}
        <div className="col-span-12 md:col-span-4 space-y-1.5">
          <div className="flex items-center gap-2">
            <label className="font-bold text-black text-xs w-20 text-right">Véhicule:</label>
            <select
              value={currentBon.codeVehicule}
              onChange={(e) => updateHeaderField('codeVehicule', e.target.value)}
              className="bg-[#ffffcc] border border-gray-600 px-2 py-0.5 w-44 font-bold text-black h-6 shadow-inner cursor-pointer"
            >
              {vehiculeOptions.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="font-bold text-black text-xs w-20 text-right">Facturé :</label>
            <input
              type="checkbox"
              checked={currentBon.afacturer}
              onChange={(e) => updateHeaderField('afacturer', e.target.checked)}
              className="w-4 h-4 border border-gray-700 bg-white cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* BANDEAU ALERTE FEFO (H15 FRIGO) */}
      {frigoExpirySummary.urgentCount > 0 && (
        <div className="bg-amber-50 border-t border-amber-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-950">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {isAr
                ? `تنبيه FEFO (غرفة التبريد H15): ${frigoExpirySummary.expiredCount} منتهي · ${frigoExpirySummary.criticalCount} حرج · ${frigoExpirySummary.warningCount} قريب الانتهاء — يُرجى تحميل الأقدم صلاحية أولاً.`
                : `Priorité FEFO (H15 FRIGO) : ${frigoExpirySummary.expiredCount} expiré(s) · ${frigoExpirySummary.criticalCount} critique(s) · ${frigoExpirySummary.warningCount} proche(s) DLC — Charger les lots les plus anciens en premier.`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {frigoExpirySummary.urgentItems.slice(0, 4).map((it) => (
              <span
                key={`${it.productCode}-${it.nearestDlcDate}`}
                className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border ${
                  it.status === 'EXPIRED'
                    ? 'bg-rose-600 text-white border-rose-700'
                    : it.status === 'CRITICAL'
                      ? 'bg-red-100 text-red-800 border-red-300'
                      : 'bg-amber-100 text-amber-900 border-amber-300'
                }`}
              >
                {it.productCode} {formatExpiryBadgeLabel(it, isAr)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* SOUS-FORMULAIRE [T15 Commandes Détails] */}
      <div className="flex-1 flex flex-col bg-[#c0c0c0] overflow-hidden">
        <div className="flex-1 overflow-y-auto border-t border-b border-gray-600 bg-[#c0c0c0]">
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-[#5b6ee1] text-white border-b border-gray-700">
              <tr>
                <th className="w-6 border-r border-[#4a5cd0] p-0.5 text-center"></th>
                <th className="border-r border-[#4a5cd0] px-2 py-1 text-left min-w-[260px]">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleToggleFilterOrInsertArticles}
                      className="bg-white hover:bg-emerald-50 text-emerald-700 border border-gray-600 px-1.5 py-0.5 rounded-2xs flex items-center gap-1 font-bold text-[10px] shadow-2xs cursor-pointer"
                      title={
                        filterOnlyNonZero
                          ? 'Cliquer pour afficher tous les articles actifs (Commande67_Click : add_produits_commandes)'
                          : 'Cliquer pour filtrer uniquement les articles commandés (Commande17_Click : nz(QteCommandée)+nz(qtesupp) <> 0)'
                      }
                    >
                      <ArrowDown className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                    </button>
                    <span className="font-semibold text-gray-100">Article</span>
                    <input
                      type="text"
                      readOnly
                      value={selectedLine?.codeArticle || ''}
                      className="bg-white text-black font-bold text-xs px-1.5 py-0.5 w-16 border border-gray-600 text-center"
                      title="Me![idselect] = Me![CodeArticle].Value"
                    />
                  </div>
                </th>
                <th className="border-r border-[#4a5cd0] px-2 py-1 text-center w-24 font-semibold">
                  Qte en Emb
                </th>
                <th className="border-r border-[#4a5cd0] px-2 py-1 text-center w-16 font-semibold">
                  + / -
                </th>
                <th className="border-r border-[#4a5cd0] px-2 py-1 text-right w-24 font-semibold">
                  QteTotal
                </th>
                <th className="border-r border-[#4a5cd0] px-2 py-1 text-right w-32 font-semibold">
                  Chargement
                </th>
                <th className="border-r border-[#4a5cd0] px-2 py-1 text-right w-20 font-semibold">
                  Unite Emb.
                </th>
                <th className="border-r border-[#4a5cd0] px-2 py-1 text-right w-24 font-semibold">
                  Prix Unitaire
                </th>
                <th className="px-2 py-1 text-left w-28 font-semibold">Casier</th>
              </tr>
            </thead>
            <tbody>
              {displayedLines.map((line, idx) => (
                <F15CommandeLineRow
                  key={line.id}
                  line={line}
                  idx={idx}
                  isSelected={idx === selectedRowIndex}
                  rowExpiry={lookupNearestExpiry(frigoExpiryMap, line.codeArticle)}
                  isAr={isAr}
                  articlesCommandeCatalog={articlesCommandeCatalog}
                  liveEmballages={liveEmballages}
                  onSelectRow={setSelectedRowIndex}
                  onUpdateLine={handleUpdateDetailLine}
                />
              ))}
            </tbody>
          </table>
        </div>

        {/* Barre Bleue de Pied de Sous-formulaire */}
        <div className="bg-[#5b6ee1] text-white px-4 py-1 flex flex-wrap items-center justify-between border-t border-white">
          <div className="font-bold text-xs">Stock : /</div>
          <div className="flex items-center gap-12 font-bold text-xs">
            <span>{formatAmount(currentBon.mntArt)} DH</span>
            <div className="flex items-center gap-3">
              <span className="text-[#00ff00]">Chargement :</span>
              <span className="text-[#00ff00] font-extrabold">
                {formatAmount(currentBon.mntArtPVN)} DH
              </span>
            </div>
          </div>
          <div className="w-24"></div>
        </div>

        {/* Navigateur d'enregistrements MS Access */}
        <div className="bg-[#e0dfe3] border-t border-gray-400 px-2 py-0.5 flex items-center justify-between text-[11px]">
          <AccessRecordNavigator
            currentIndex={selectedRowIndex}
            totalRecords={displayedLines.length}
            onNavigate={setSelectedRowIndex}
            onAddNew={handleShowAllCatalogForAdd}
            labelPrefix="Ligne :"
            isFiltered={filterOnlyNonZero}
          />
          <span className="text-[10px] text-slate-600 font-bold">
            Article sélectionné :{' '}
            <span className="text-blue-900">
              {selectedLine?.codeArticle} - {selectedLine?.article}
            </span>
          </span>
        </div>
      </div>

      {/* PIED DE FORMULAIRE BLEU ROYAL (Emballages + Actions) */}
      <div className="bg-[#5b6ee1] text-white px-3 py-2 border-t-2 border-white flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-end gap-2">
            <div className="pb-2 font-bold text-xs text-white pr-1">Départ</div>

            {consigneSlots.map((slot) => {
              const field = `qteEmballage${slot.accessSlot}` as
                | 'qteEmballage1'
                | 'qteEmballage2'
                | 'qteEmballage3'
                | 'qteEmballage4'
                | 'qteEmballage5'
                | 'qteEmballage6'
              return (
                <div key={`load-emb-${slot.key}`} className="flex flex-col items-center">
                  <span
                    title={`${slot.nom} (${slot.code})`}
                    className="text-[10px] font-bold text-white mb-0.5 truncate max-w-[68px] text-center"
                  >
                    {slot.abreviation}
                  </span>
                  <input
                    type="number"
                    value={currentBon[field] || ''}
                    onChange={(e) => updateHeaderField(field, parseInt(e.target.value) || 0)}
                    className="w-16 h-8 bg-[#ffff99] border border-gray-700 text-center font-extrabold text-black text-base shadow-inner"
                  />
                </div>
              )
            })}

            {/* Compteur Total Emballages Départ / Retour */}
            <div className="flex flex-col items-end ml-6 text-black font-bold">
              <span className="text-xs text-black">{totalEmballagesDepart}</span>
              <div className="flex items-center gap-1">
                <span className="text-xs text-black">-</span>
                <input
                  type="number"
                  value={retourEmballageInput || ''}
                  onChange={(e) => setRetourEmballageInput(parseInt(e.target.value) || 0)}
                  className="w-16 h-5 bg-white border border-gray-600 text-right px-1 text-xs font-bold text-black"
                />
              </div>
              <span className="text-xs text-black">{ecartEmballages}</span>
            </div>

            <button
              type="button"
              onClick={handleCalculerEmballage}
              className={`${ACCESS_BTN_CLASS} h-11 w-24 flex flex-col items-center justify-center text-gray-700 ml-3`}
            >
              <span>Calculer</span>
              <span>Casier</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setViewTab('r15_etat')}
            className={`${ACCESS_BTN_CLASS} h-16 w-28 text-sm font-extrabold flex items-center justify-center mr-4`}
          >
            Imprimer
          </button>
        </div>

        {/* Barre d'actions inférieure */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={handleCreateNewBon} className={`${ACCESS_BTN_CLASS} w-20 h-8`}>
              <u>A</u>jouter
            </button>
            <button
              type="button"
              onClick={handleActivateModifyMode}
              className={`${ACCESS_BTN_CLASS} w-20 h-8`}
            >
              <u>M</u>odifier
            </button>
            <button
              type="button"
              onClick={handleDeleteSelectedLine}
              className={`${ACCESS_BTN_CLASS} w-22 h-8`}
            >
              <u>S</u>upprimer
            </button>
            <button
              type="button"
              onClick={handleValidateCurrentBon}
              className={`${ACCESS_BTN_CLASS} w-20 h-8 text-gray-700`}
            >
              <u>V</u>alider
            </button>
            <button
              type="button"
              onClick={handleCancelEdits}
              className={`${ACCESS_BTN_CLASS} w-20 h-8 text-gray-700`}
            >
              A<u>n</u>nuler
            </button>
          </div>

          <button
            type="button"
            onClick={handleGoToInventory}
            className={`${ACCESS_BTN_CLASS} w-24 h-8 text-sm font-extrabold`}
          >
            stock
          </button>
        </div>
      </div>
    </div>
  )
})
