'use client'

import React from 'react'
import { computePosRequestTotals } from '@/lib/loading/loading-utils'
import type { useLoadingController } from '@/hooks/useLoadingController'

export interface PosLoadingRequestsViewProps {
  controller: ReturnType<typeof useLoadingController>
}

export const PosLoadingRequestsView = React.memo(function PosLoadingRequestsView({
  controller,
}: PosLoadingRequestsViewProps) {
  const {
    isAr,
    posRequests,
    loadingPosRequests,
    depotStockByCode,
    posEditsById,
    posAdminNotes,
    fetchPosLoadingRequests,
    setViewTab,
    setPosLineDraftQty,
    handlePosAdminNoteChange,
    handleCapPosRequestToDepotStock,
    handleResetPosRequestToRequested,
    updatePosRequestStatus,
    handleConvertPosRequestToBon,
  } = controller

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="flex-1 bg-slate-100 p-4 overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#0f4c81] px-4 py-3 text-white shadow-sm">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wide">
              {isAr
                ? 'طلبات تحضير الشحن المقبل الواردة من هواتف البائعين (Chargement POS)'
                : 'Demandes de Chargement Prochain (Terminaux Vendeurs POS)'}
            </h2>
            <p className="text-[11px] text-sky-100">
              {isAr
                ? 'افحص الكميات المطلوبة من كل بائع وعدّلها حسب الستوك المتوفر والتوزيع المناسب، ثم اعتمدها ليظهر للبائع ما تم قبول شحنه وتاريخ قبوله.'
                : 'Examinez les quantités demandées, ajustez-les selon le stock dépôt et la répartition, puis validez pour notifier le vendeur.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchPosLoadingRequests()}
              className="rounded bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              {loadingPosRequests
                ? isAr
                  ? 'جاري التحديث...'
                  : 'Actualisation...'
                : isAr
                  ? 'تحديث الطلبات'
                  : 'Actualiser'}
            </button>
            <button
              type="button"
              onClick={() => setViewTab('f15_saisie')}
              className="rounded bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-extrabold text-black cursor-pointer"
            >
              {isAr ? '← العودة لوصولات الشحن F15' : '← Retour Saisie Bons F15'}
            </button>
          </div>
        </div>

        {posRequests.length === 0 ? (
          <div className="rounded-lg border border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
            {isAr
              ? 'لا توجد طلبات تحضير شحن واردة من هواتف البائعين حالياً.'
              : 'Aucune demande de chargement reçue depuis le POS pour le moment.'}
          </div>
        ) : (
          <div className="space-y-4">
            {posRequests.map((reqItem) => {
              const reqDraft = posEditsById[reqItem.id] || {}
              const { sumReqCas, sumReqVal, sumAppCas, sumAppVal } = computePosRequestTotals(
                reqItem,
                reqDraft
              )

              return (
                <div
                  key={reqItem.id}
                  className="rounded-xl border border-slate-300 bg-white p-4 shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-black text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded">
                          {reqItem.id}
                        </span>
                        <span className="text-sm font-extrabold text-slate-900">
                          {reqItem.sellerName} ({reqItem.sellerCode})
                        </span>
                        <span className="text-xs font-semibold text-slate-600">
                          {isAr
                            ? `الوكالة ${reqItem.agencyName || reqItem.agencyCode} · لتاريخ الشحن ${reqItem.targetDate}`
                            : `Agence ${reqItem.agencyName || reqItem.agencyCode} · Pour le ${reqItem.targetDate}`}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span>
                          {isAr ? 'أُرسل الطلب:' : 'Envoyé le:'}{' '}
                          <b className="font-mono">
                            {new Date(reqItem.createdAt).toLocaleString(isAr ? 'ar-MA' : 'fr-FR')}
                          </b>
                        </span>
                        {reqItem.approvedAt && (
                          <span className="text-emerald-700 font-bold">
                            {isAr ? 'تم قبول الشحن بتاريخ:' : 'Accepté le:'}{' '}
                            <b className="font-mono">
                              {new Date(reqItem.approvedAt).toLocaleString(
                                isAr ? 'ar-MA' : 'fr-FR'
                              )}
                            </b>
                          </span>
                        )}
                        {reqItem.notes && (
                          <span className="text-indigo-700 font-semibold">
                            {isAr
                              ? `ملاحظة البائع: ${reqItem.notes}`
                              : `Note vendeur: ${reqItem.notes}`}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                          reqItem.status === 'EN_ATTENTE_MAGASINIER'
                            ? 'bg-amber-100 text-amber-800'
                            : reqItem.status === 'PREPAREE_DEPOT'
                              ? 'bg-sky-100 text-sky-800'
                              : reqItem.status === 'CHARGEE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {reqItem.status === 'EN_ATTENTE_MAGASINIER'
                          ? isAr
                            ? 'بانتظار الاعتماد'
                            : 'En attente'
                          : reqItem.status === 'PREPAREE_DEPOT'
                            ? isAr
                              ? 'مقبول ومجهز بالمستودع ✓'
                              : 'Acceptée & Préparée ✓'
                            : reqItem.status === 'CHARGEE'
                              ? isAr
                                ? 'تم الشحن الفعلي ✓'
                                : 'Chargée ✓'
                              : isAr
                                ? 'مرفوض'
                                : 'Refusée'}
                      </span>
                      <span className="rounded bg-indigo-50 border border-indigo-200 px-2 py-0.5 font-mono text-xs font-bold text-indigo-900">
                        {isAr ? 'المطلوب:' : 'Demandé:'} {sumReqCas}C ({sumReqVal.toFixed(2)} DH)
                      </span>
                      <span className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-xs font-extrabold text-emerald-900">
                        {isAr ? 'المعتمد:' : 'Accordé:'} {sumAppCas}C ({sumAppVal.toFixed(2)} DH)
                      </span>
                    </div>
                  </div>

                  {/* Quick Stock / Distribution Helpers */}
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 rounded-lg px-3 py-2 border border-slate-200">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCapPosRequestToDepotStock(reqItem)}
                        className="rounded bg-white hover:bg-sky-50 border border-sky-300 px-2.5 py-1 text-[11px] font-bold text-sky-900 cursor-pointer"
                      >
                        {isAr
                          ? 'تعديل تلقائي حسب الستوك المتاح بالمستودع'
                          : 'Plafonner au stock dépôt disponible'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetPosRequestToRequested(reqItem)}
                        className="rounded bg-white hover:bg-slate-100 border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-slate-700 cursor-pointer"
                      >
                        {isAr ? 'إعادة للكمية المطلوبة' : 'Réinitialiser au demandé'}
                      </button>
                    </div>

                    <div className="flex items-center gap-2 flex-1 min-w-[240px] max-w-md">
                      <label className="text-[11px] font-bold text-slate-700 shrink-0">
                        {isAr ? 'ملاحظة التوزيع للبائع:' : 'Note répartition POS:'}
                      </label>
                      <input
                        type="text"
                        value={posAdminNotes[reqItem.id] ?? reqItem.adminNote ?? ''}
                        onChange={(e) => handlePosAdminNoteChange(reqItem.id, e.target.value)}
                        placeholder={
                          isAr
                            ? 'سبب التعديل أو التوزيع (يظهر بهاتف البائع)...'
                            : 'Motif ajustement / répartition...'
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 outline-none"
                      />
                    </div>
                  </div>

                  {/* Editable Review & Adjustment Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700">
                          <th className="text-start px-2 py-1.5 border border-slate-200">
                            {isAr ? 'الرمز' : 'Code'}
                          </th>
                          <th className="text-start px-2 py-1.5 border border-slate-200">
                            {isAr ? 'المنتج' : 'Article'}
                          </th>
                          <th className="text-center px-2 py-1.5 border border-slate-200">
                            {isAr ? 'ستوك المستودع' : 'Stock Dépôt'}
                          </th>
                          <th className="text-center px-2 py-1.5 border border-slate-200 bg-indigo-50/70 text-indigo-900">
                            {isAr ? 'الكمية المطلوبة (البائع)' : 'Qté Demandée (POS)'}
                          </th>
                          <th className="text-center px-2 py-1.5 border border-slate-200 bg-emerald-50/70 text-emerald-900">
                            {isAr ? 'الصناديق المقبولة (تعديل)' : 'Casiers Accordés (Modif.)'}
                          </th>
                          <th className="text-center px-2 py-1.5 border border-slate-200 bg-emerald-50/70 text-emerald-900">
                            {isAr ? 'الوحدات المقبولة' : 'Unités Accordées'}
                          </th>
                          <th className="text-center px-2 py-1.5 border border-slate-200">
                            {isAr ? 'الفرق' : 'Écart'}
                          </th>
                          <th className="text-end px-2 py-1.5 border border-slate-200">
                            {isAr ? 'القيمة المعتمدة' : 'Valeur Accordée'}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {(reqItem.items || []).map((ln, idx) => {
                          const pack = Number(ln.packagingQty) > 1 ? Number(ln.packagingQty) : 1
                          const rCas = Number(ln.requestedCasiers ?? ln.casiers ?? 0)
                          const rUn = Number(ln.requestedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0)
                          const rTotU = pack > 1 ? rCas * pack + rUn : rUn || rCas

                          const ed = reqDraft[ln.code]
                          const aCas = Number(ed?.casiers ?? ln.approvedCasiers ?? ln.casiers ?? 0)
                          const aUn = Number(
                            ed?.units ?? ln.approvedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0
                          )
                          const aTotU = pack > 1 ? aCas * pack + aUn : aUn || aCas
                          const diffU = aTotU - rTotU
                          const diffCas = aCas - rCas
                          const lineVal = aTotU * Number(ln.pu || 0)

                          const depotU = depotStockByCode[String(ln.code).trim().toUpperCase()]
                          const depotCas =
                            depotU !== undefined && pack > 1 ? Math.floor(depotU / pack) : null
                          const overStock = depotU !== undefined && aTotU > depotU

                          return (
                            <tr
                              key={`${reqItem.id}-${ln.code}-${idx}`}
                              className={
                                diffU !== 0
                                  ? 'bg-amber-50/40 hover:bg-amber-50/70'
                                  : 'hover:bg-slate-50'
                              }
                            >
                              <td className="px-2 py-1.5 border border-slate-200 font-mono font-bold text-sky-900">
                                {ln.code}
                              </td>
                              <td className="px-2 py-1.5 border border-slate-200 font-semibold">
                                <span>{ln.designation}</span>
                                <span className="ml-1.5 text-[10px] font-mono text-slate-400">
                                  (×{pack}U · {Number(ln.pu || 0).toFixed(2)})
                                </span>
                              </td>
                              <td
                                className={`px-2 py-1.5 border border-slate-200 text-center font-mono ${
                                  overStock
                                    ? 'text-rose-700 font-extrabold bg-rose-50'
                                    : 'text-slate-700'
                                }`}
                              >
                                {depotU !== undefined
                                  ? pack > 1
                                    ? `${depotCas}C (${depotU}U)`
                                    : `${depotU}U`
                                  : '—'}
                              </td>
                              <td className="px-2 py-1.5 border border-slate-200 text-center font-mono font-bold text-indigo-900 bg-indigo-50/30">
                                {pack > 1
                                  ? `${rCas}C${rUn > 0 ? ` + ${rUn}U` : ''}`
                                  : `${rTotU}U`}
                              </td>
                              <td className="px-2 py-1.5 border border-slate-200 text-center bg-emerald-50/30">
                                {pack > 1 ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPosLineDraftQty(
                                          reqItem.id,
                                          ln.code,
                                          'casiers',
                                          aCas - 1,
                                          pack
                                        )
                                      }
                                      className="w-6 h-6 rounded border border-slate-300 bg-white font-bold hover:bg-slate-100 cursor-pointer"
                                    >
                                      -
                                    </button>
                                    <input
                                      type="number"
                                      min={0}
                                      value={aCas}
                                      onChange={(e) =>
                                        setPosLineDraftQty(
                                          reqItem.id,
                                          ln.code,
                                          'casiers',
                                          parseInt(e.target.value || '0', 10) || 0,
                                          pack
                                        )
                                      }
                                      className="w-16 rounded border border-emerald-500 bg-white py-0.5 text-center font-mono font-extrabold text-slate-900"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPosLineDraftQty(
                                          reqItem.id,
                                          ln.code,
                                          'casiers',
                                          aCas + 1,
                                          pack
                                        )
                                      }
                                      className="w-6 h-6 rounded border border-slate-300 bg-white font-bold hover:bg-slate-100 cursor-pointer"
                                    >
                                      +
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="px-2 py-1.5 border border-slate-200 text-center bg-emerald-50/30">
                                <input
                                  type="number"
                                  min={0}
                                  value={aUn}
                                  onChange={(e) =>
                                    setPosLineDraftQty(
                                      reqItem.id,
                                      ln.code,
                                      'units',
                                      parseInt(e.target.value || '0', 10) || 0,
                                      pack
                                    )
                                  }
                                  className="w-16 rounded border border-emerald-400 bg-white py-0.5 text-center font-mono font-bold text-slate-900"
                                />
                              </td>
                              <td className="px-2 py-1.5 border border-slate-200 text-center font-mono font-bold">
                                {diffU === 0 ? (
                                  <span className="text-emerald-700">
                                    {isAr ? 'مطابق' : '0'}
                                  </span>
                                ) : (
                                  <span className="text-amber-800">
                                    {pack > 1
                                      ? `${diffCas > 0 ? '+' : ''}${diffCas}C`
                                      : `${diffU > 0 ? '+' : ''}${diffU}U`}
                                  </span>
                                )}
                              </td>
                              <td className="px-2 py-1.5 border border-slate-200 text-end font-mono font-bold text-slate-900">
                                {lineVal.toFixed(2)}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void updatePosRequestStatus(reqItem, 'PREPAREE_DEPOT')}
                      className="rounded bg-sky-700 hover:bg-sky-800 px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                    >
                      {isAr
                        ? 'قبول واعتماد الكميات المعدلة (إشعار البائع)'
                        : 'Accepter & Valider Quantités (Notifier POS)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleConvertPosRequestToBon(reqItem)}
                      className="rounded bg-[#0f4c81] hover:bg-[#0c3c66] px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                    >
                      {isAr
                        ? 'اعتماد وتوليد وصل الشحن F15'
                        : 'Valider & Générer Bon de Chargement F15'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void updatePosRequestStatus(reqItem, 'CHARGEE')}
                      className="rounded bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      {isAr ? 'تأكيد إتمام الشحن (CHARGEE)' : 'Marquer Chargée (CHARGEE)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void updatePosRequestStatus(reqItem, 'REFUSEE')}
                      className="rounded bg-rose-600 hover:bg-rose-700 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      {isAr ? 'رفض الطلب' : 'Refuser'}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
})
