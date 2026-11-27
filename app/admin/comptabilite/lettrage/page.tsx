'use client'

import React, { useState, useEffect, useMemo, useCallback, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { formatAmount } from '@/lib/utils'
import { loadDanoneAccountingState, toggleDanonePaymentLettrage } from '@/lib/danoneAccountingBridge'
import { useLiveSuppliers } from '@/lib/use-live-master-data'
import {
  getLettrageFormData,
  getLettrageInvoices,
  getLettragePayments,
  reconcileLettrage,
  LettrageInvoiceItem,
  LettragePaymentItem,
} from '@/lib/actions/treasury'

interface EntityOption {
  id: string
  name: string
  code: string
}

function LettrageContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const typeParam = searchParams.get('type') || 'clients'

  const [activeType, setActiveType] = useState<'clients' | 'fournisseurs' | 'bl_clients'>(
    typeParam === 'fournisseurs' ? 'fournisseurs' : typeParam === 'bl_clients' ? 'bl_clients' : 'clients'
  )

  // Master Data
  const [clients, setClients] = useState<EntityOption[]>([])
  const [dbSuppliers, setDbSuppliers] = useState<EntityOption[]>([])
  const liveSuppliers = useLiveSuppliers(true)
  const suppliers = useMemo<EntityOption[]>(() => {
    return liveSuppliers.map((s) => {
      const nameLower = (s.name || '').toLowerCase()
      const nomLower = (s.nom || '').toLowerCase()
      const codeLower = (s.code || '').toLowerCase()
      const matchedDb = dbSuppliers.find(
        (d) =>
          d.id === s.id ||
          (!!codeLower && (d.code || '').toLowerCase() === codeLower) ||
          (!!nameLower && (d.name || '').toLowerCase() === nameLower) ||
          (!!nomLower && (d.name || '').toLowerCase() === nomLower)
      )
      return {
        id: matchedDb?.id || s.id,
        name: s.nom || s.name,
        code: s.code || matchedDb?.code || '',
      }
    })
  }, [liveSuppliers, dbSuppliers])
  const [selectedEntityId, setSelectedEntityId] = useState<string>('')
  const [invoices, setInvoices] = useState<LettrageInvoiceItem[]>([])
  const [reglements, setReglements] = useState<LettragePaymentItem[]>([])
  const [selectedReglementId, setSelectedReglementId] = useState<string>('')
  const [loadingData, setLoadingData] = useState(false)
  const [danoneState, setDanoneState] = useState(() => loadDanoneAccountingState())
  const [submitting, setSubmitting] = useState(false)

  // Charger la liste des clients et fournisseurs
  useEffect(() => {
    async function loadEntities() {
      try {
        const data = await getLettrageFormData()
        setClients(data.clients)
        setDbSuppliers(data.suppliers)
      } catch (err) {
        console.error('Error loading entities for lettrage:', err)
      }
    }
    loadEntities()
  }, [])

  useEffect(() => {
    const list = activeType === 'fournisseurs' ? suppliers : clients
    if (list.length === 0) {
      if (selectedEntityId) setSelectedEntityId('')
      return
    }
    if (!selectedEntityId || !list.some((ent) => ent.id === selectedEntityId)) {
      setSelectedEntityId(list[0].id)
    }
  }, [activeType, suppliers, clients, selectedEntityId])

  // Charger les factures et règlements pour l'entité sélectionnée
  const fetchInvoicesAndPayments = useCallback(async (entityId: string, type: 'clients' | 'fournisseurs' | 'bl_clients') => {
    try {
      setLoadingData(true)
      const domainType = type === 'fournisseurs' ? 'fournisseur' : 'client'
      const [invs, pays] = await Promise.all([
        getLettrageInvoices(entityId || undefined, domainType),
        getLettragePayments(entityId || undefined, domainType),
      ])
      setInvoices(invs)
      setReglements(pays)
      if (pays.length > 0) {
        setSelectedReglementId(pays[0].id)
      } else {
        setSelectedReglementId('')
      }
    } catch (err) {
      console.error('fetchInvoicesAndPayments error:', err)
      toast.error('Erreur lors du chargement des pièces à lettrer')
    } finally {
      setLoadingData(false)
    }
  }, [])

  useEffect(() => {
    if (selectedEntityId) {
      fetchInvoicesAndPayments(selectedEntityId, activeType)
    }
  }, [selectedEntityId, activeType, fetchInvoicesAndPayments])

  const currentReglement = useMemo(() => {
    return reglements.find(r => r.id === selectedReglementId)
  }, [reglements, selectedReglementId])

  const montantReglement = currentReglement ? currentReglement.montant : 0

  // Toggle selection
  const handleToggleRow = (id: string) => {
    setInvoices(prev => prev.map(inv => inv.id === id ? { ...inv, selected: !inv.selected } : inv))
  }

  // Totaux calculés
  const totalARegler = useMemo(() => {
    return invoices.filter(i => i.selected).reduce((sum, i) => sum + i.resteARegler, 0)
  }, [invoices])

  const soldeReglement = useMemo(() => {
    return Math.max(0, montantReglement - totalARegler)
  }, [montantReglement, totalARegler])

  const fEnCours = useMemo(() => {
    return invoices.reduce((sum, i) => sum + i.resteARegler, 0)
  }, [invoices])

  const handleComptabiliser = async () => {
    const selected = invoices.filter(i => i.selected)
    if (selected.length === 0) {
      toast.warning('Veuillez cocher au moins une facture / BL à lettrer.')
      return
    }

    try {
      setSubmitting(true)
      const res = await reconcileLettrage({
        invoiceIds: selected.map(i => i.id),
        paymentIds: selectedReglementId ? [selectedReglementId] : [],
        totalAmount: totalARegler,
        type: activeType === 'fournisseurs' ? 'fournisseur' : 'client',
      })

      if (res.success) {
        toast.success(`Lettrage N° ${res.lettrageCode} comptabilisé avec succès ! (${selected.length} pièce(s))`)
        if (selectedEntityId) {
          fetchInvoicesAndPayments(selectedEntityId, activeType)
        }
      } else {
        toast.error(res.error || 'Erreur lors du lettrage')
      }
    } catch (err) {
      console.error('handleComptabiliser error:', err)
      toast.error('Une erreur inattendue est survenue')
    } finally {
      setSubmitting(false)
    }
  }

  // Window Title Bar Subcomponent
  const windowTitle = activeType === 'fournisseurs' ? 'LettrageFournisseur' : 'LettrageClient'

  const WindowTitleBar = ({ title }: { title: string }) => (
    <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 select-none">
      <div className="flex items-center gap-3 flex-wrap">
        <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">
          SALGES — Centre Lettrage &amp; Délettrage ({title})
        </span>
        {/* Operation Switcher */}
        <div className="flex items-center gap-1 bg-sky-50 p-0.5 rounded border border-sky-200">
          <button
            type="button"
            className="px-2.5 py-0.5 text-[10px] rounded bg-[#0284c7] text-white font-bold shadow-2xs"
          >
            🔗 1. Lettrage (Rapprochement)
          </button>
          <button
            type="button"
            onClick={() =>
              router.push(
                `/admin/comptabilite/delettrage?type=${
                  activeType === 'fournisseurs' ? 'fournisseurs' : 'clients'
                }`
              )
            }
            className="px-2.5 py-0.5 text-[10px] rounded text-slate-700 hover:bg-white font-semibold cursor-pointer"
          >
            🔓 2. Délettrage (Dissociation)
          </button>
        </div>
        {/* Sub-modes Switcher */}
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-300">
          <button
            type="button"
            onClick={() => setActiveType('clients')}
            className={`px-2 py-0.5 text-[10px] rounded cursor-pointer ${activeType === 'clients' ? 'bg-[#1976d2] text-white font-bold' : 'text-slate-600 hover:bg-slate-200'}`}
          >
            Clients (Factures)
          </button>
          <button
            type="button"
            onClick={() => setActiveType('bl_clients')}
            className={`px-2 py-0.5 text-[10px] rounded cursor-pointer ${activeType === 'bl_clients' ? 'bg-[#1976d2] text-white font-bold' : 'text-slate-600 hover:bg-slate-200'}`}
          >
            BL Clients
          </button>
          <button
            type="button"
            onClick={() => setActiveType('fournisseurs')}
            className={`px-2 py-0.5 text-[10px] rounded cursor-pointer ${activeType === 'fournisseurs' ? 'bg-[#1976d2] text-white font-bold' : 'text-slate-600 hover:bg-slate-200'}`}
          >
            Fournisseurs
          </button>
        </div>
      </div>
      <div data-legacy-window-bar="true" className="flex items-center gap-1">
        <button type="button" className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-[10px]">_</button>
        <button type="button" className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-[10px]">□</button>
        <button type="button" onClick={() => router.push('/admin')} className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]">✕</button>
      </div>
    </div>
  )

  const entityOptions = activeType === 'fournisseurs' ? suppliers : clients
  const selectedSupplierEntity =
    activeType === 'fournisseurs' ? suppliers.find((s) => s.id === selectedEntityId) : undefined
  const isDanoneSelected = Boolean(
    selectedSupplierEntity &&
      /danone|cen_dan|centrale\s+lait/i.test(`${selectedSupplierEntity.code} ${selectedSupplierEntity.name}`)
  )

  return (
    <div className="flex flex-col h-full flex-1 min-h-0 bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none overflow-y-auto">
      <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
        <WindowTitleBar title={windowTitle} />

        <div className="p-3 bg-[#e4ebf2] border-b border-[#7fa2c4] flex flex-col gap-3">
          {/* Top Selection Box */}
          <div className="flex items-start justify-between">
            <div className="flex flex-col gap-2.5 max-w-xl">
              {/* Client or Fournisseur Row */}
              <div className="flex items-center">
                <span className="text-xs text-slate-700 w-28">
                  {activeType === 'fournisseurs' ? 'Fournisseur :' : 'Client :'}
                </span>
                <select
                  value={selectedEntityId}
                  onChange={e => setSelectedEntityId(e.target.value)}
                  className="h-6 w-96 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                >
                  {entityOptions.map(ent => (
                    <option key={ent.id} value={ent.id}>
                      {ent.code ? `${ent.name} (${ent.code})` : ent.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Reglement Dropdown */}
              <div className="flex items-center">
                <span className="text-xs text-slate-700 w-28">Règlement :</span>
                <select
                  value={selectedReglementId}
                  onChange={e => setSelectedReglementId(e.target.value)}
                  className="h-6 w-96 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-semibold"
                >
                  {reglements.length === 0 ? (
                    <option value="">(Aucun règlement enregistré)</option>
                  ) : (
                    reglements.map(r => (
                      <option key={r.id} value={r.id}>{r.reference} - {formatAmount(r.montant)} DH ({r.date})</option>
                    ))
                  )}
                </select>
              </div>

              {/* Montant Field */}
              <div className="flex items-center">
                <span className="text-xs text-slate-700 w-28">Montant Règl. :</span>
                <input
                  type="text"
                  readOnly
                  value={formatAmount(montantReglement)}
                  className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-slate-900"
                />
              </div>
            </div>

            {/* Comptabiliser Button */}
            <div className="pr-4 pt-4">
              <button
                type="button"
                onClick={handleComptabiliser}
                disabled={submitting}
                className="w-36 h-10 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-800 shadow-xs active:translate-y-px flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin text-sky-600" />}
                <span>Comptabiliser</span>
              </button>
            </div>
          </div>

          {/* Middle Summary Row */}
          <div className="flex items-center gap-8 pt-1 px-4 border-t border-slate-300">
            {activeType !== 'fournisseurs' && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-700 font-medium">F.EnCours :</span>
                <input
                  type="text"
                  readOnly
                  value={formatAmount(fEnCours)}
                  className="h-6 w-32 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-slate-900 text-center"
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-700 font-medium">T.Regler :</span>
              <input
                type="text"
                readOnly
                value={formatAmount(totalARegler)}
                className="h-6 w-32 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-slate-900 text-center"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-700 font-medium">Solde Reste :</span>
              <input
                type="text"
                readOnly
                value={formatAmount(soldeReglement)}
                className="h-6 w-36 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-emerald-700 text-center"
              />
            </div>
          </div>
        </div>

        {/* Datagrid Table */}
        <div className="flex-1 bg-white p-2 flex flex-col overflow-auto">
          {isDanoneSelected ? (
            <div className="flex-1 border border-[#7fa2c4] overflow-auto min-h-[300px] flex flex-col">
              <div className="bg-[#000080] text-white p-2 flex items-center justify-between font-bold text-xs">
                <span>🏦 Lettrage Officiel Danone — 27 Chèques Banque Populaire / 85 Factures ({danoneState.periode})</span>
                <span className="bg-blue-900 border border-white/40 px-2 py-0.5 text-[11px]">
                  Taux: {danoneState.tauxLettragePct}% Lettré | Solde: {formatAmount(danoneState.soldeActuel)} DH
                </span>
              </div>
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="p-1 border-r border-[#7fa2c4] text-center w-12 bg-yellow-100 text-blue-950 font-bold">Code</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-36">Chèque / Réf BP</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-24 text-center">Date Op.</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-20 text-center">Nb Fact.</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-32 text-right">Montant Chèque</th>
                    <th className="p-1 border-r border-[#7fa2c4] min-w-[200px]">Factures Rapprochées</th>
                    <th className="p-1 w-28 text-center">Action Lettrage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  {danoneState.reglements.map(r => (
                    <tr key={r.id} className="hover:bg-sky-50">
                      <td className="p-1 border-r border-[#7fa2c4] text-center font-bold text-blue-900 bg-yellow-50">
                        {r.codeLettrage || '—'}
                      </td>
                      <td className="p-1 border-r border-[#7fa2c4] font-bold text-[#800000]">{r.refPaiement}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-center font-sans">{r.dateOperation}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-center font-bold">{r.facturesLiees.length}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-blue-900">
                        {formatAmount(r.montantReglement)} DH
                      </td>
                      <td className="p-1 border-r border-[#7fa2c4] text-[10px] text-slate-600 truncate max-w-xs font-sans">
                        {r.facturesLiees.join(', ') || '(Aucune facture)'}
                      </td>
                      <td className="p-1 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = toggleDanonePaymentLettrage(r.refPaiement)
                            setDanoneState(updated)
                            toast.success(`Statut lettrage inversé pour ${r.refPaiement}`)
                          }}
                          className={`px-2 py-0.5 text-[10px] font-bold rounded-xs border border-slate-400 cursor-pointer ${
                            r.lettre ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200' : 'bg-red-100 text-red-900 hover:bg-red-200'
                          }`}
                        >
                          {r.lettre ? '✓ Lettré' : '🔓 Délettré'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
          <div className="flex-1 border border-[#7fa2c4] overflow-auto min-h-[300px]">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                <tr>
                  <th className="p-1 border-r border-[#7fa2c4] w-32">{activeType === 'bl_clients' ? 'BL' : 'Facture'}</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-24">Date</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-28 text-right">TotalTTC</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-28 text-right">MontantRegler</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-28 text-right">MontantARegl...</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-28 text-right">ResteARegler</th>
                  <th className="p-1 w-20 text-center">Lettrer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {loadingData ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-500 font-sans">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-sky-600" />
                      Chargement des pièces à lettrer...
                    </td>
                  </tr>
                ) : invoices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400 font-sans italic">
                      Toutes les pièces de ce client sont déjà lettrées ou aucun document trouvé.
                    </td>
                  </tr>
                ) : (
                  invoices.map(inv => (
                    <tr
                      key={inv.id}
                      onClick={() => handleToggleRow(inv.id)}
                      className={`cursor-pointer ${inv.selected ? 'bg-sky-100 font-semibold' : 'hover:bg-sky-50'}`}
                    >
                      <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">{inv.pieceNo}</td>
                      <td className="p-1 border-r border-[#7fa2c4] font-sans">{inv.date}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right">{formatAmount(inv.totalTTC)}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right text-emerald-700">{formatAmount(inv.montantRegler)}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right text-sky-700">{formatAmount(inv.montantARegler)}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-slate-900">{formatAmount(inv.resteARegler)}</td>
                      <td className="p-1 text-center">
                        <input
                          type="checkbox"
                          checked={inv.selected}
                          onChange={() => {}}
                          className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function LettragePage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement du lettrage...</div>}>
      <LettrageContent />
    </Suspense>
  )
}
