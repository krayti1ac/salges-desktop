'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import { toast } from 'sonner'
import { useLiveClients, useLiveSuppliers, mergeStringOptions } from '@/lib/use-live-master-data'

interface DelettrageItem {
  id: string
  facture: string
  date: string
  totalHT: number
  totalTTC: number
  montantRegler: number
  reste: number
  delettrer: boolean
  entity: string
  reglements: {
    pieceNo: string
    date: string
    mode: string
    montant: number
  }[]
}

const SEED_CLIENTS_DELETTRAGE: DelettrageItem[] = [
  {
    id: '1',
    facture: 'FAC-105-004600',
    date: '01/10/2026',
    totalHT: 10416.67,
    totalTTC: 12500.00,
    montantRegler: 12500.00,
    reste: 0.00,
    delettrer: false,
    entity: '027: SUPERMARCHE RIF NADOR',
    reglements: [
      { pieceNo: 'CHQ-BP-998231', date: '01/10/2026', mode: 'Chèque', montant: 12500.00 },
    ],
  },
  {
    id: '2',
    facture: 'FAC-105-004652',
    date: '03/10/2026',
    totalHT: 3600.42,
    totalTTC: 4320.50,
    montantRegler: 4320.50,
    reste: 0.00,
    delettrer: false,
    entity: '027: SUPERMARCHE RIF NADOR',
    reglements: [
      { pieceNo: 'REG-CS-105-0080', date: '03/10/2026', mode: 'Espèces', montant: 4320.50 },
    ],
  },
  {
    id: '3',
    facture: 'FAC-105-004720',
    date: '06/10/2026',
    totalHT: 4166.67,
    totalTTC: 5000.00,
    montantRegler: 5000.00,
    reste: 0.00,
    delettrer: false,
    entity: '041: ALIMENTATION AL OUKHOA',
    reglements: [
      { pieceNo: 'CHQ-AWB-44102', date: '06/10/2026', mode: 'Chèque', montant: 5000.00 },
    ],
  },
]

const SEED_FOURNISSEURS_DELETTRAGE: DelettrageItem[] = [
  {
    id: 'f1',
    facture: 'FAC-DANONE-9810',
    date: '28/09/2026',
    totalHT: 41666.67,
    totalTTC: 50000.00,
    montantRegler: 50000.00,
    reste: 0.00,
    delettrer: false,
    entity: 'CENTRALE DANONE SA',
    reglements: [
      { pieceNo: 'VIR-BP-00918', date: '30/09/2026', mode: 'Virement', montant: 50000.00 },
    ],
  },
  {
    id: 'f2',
    facture: 'FAC-TOTAL-3310',
    date: '02/10/2026',
    totalHT: 7500.00,
    totalTTC: 9000.00,
    montantRegler: 9000.00,
    reste: 0.00,
    delettrer: false,
    entity: 'TOTAL ENERGIES MAROC',
    reglements: [
      { pieceNo: 'CHQ-AWB-7719', date: '04/10/2026', mode: 'Chèque', montant: 9000.00 },
    ],
  },
]

const CLIENTS_LIST = ['027: SUPERMARCHE RIF NADOR', '041: ALIMENTATION AL OUKHOA', '082: EPICERIE DU PORT', '110: SUP BARKANI']

function DelettrageContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const typeParam = searchParams.get('type') || 'clients'

  const [activeType, setActiveType] = useState<'clients' | 'fournisseurs'>(
    typeParam === 'fournisseurs' ? 'fournisseurs' : 'clients'
  )

  const liveClients = useLiveClients(true)
  const liveSuppliers = useLiveSuppliers(true)
  const clientOptions = useMemo(
    () =>
      mergeStringOptions(
        CLIENTS_LIST,
        liveClients.map((c) => (c.code ? `${c.code}: ${c.nom}` : c.nom))
      ),
    [liveClients]
  )
  const supplierOptions = useMemo(
    () => mergeStringOptions(liveSuppliers.map((s) => s.nom || s.name)),
    [liveSuppliers]
  )

  const [selectedEntity, setSelectedEntity] = useState(
    activeType === 'fournisseurs' ? '' : CLIENTS_LIST[0]
  )

  useEffect(() => {
    if (activeType === 'fournisseurs' && !selectedEntity && supplierOptions.length > 0) {
      setSelectedEntity(supplierOptions[0])
    }
  }, [activeType, selectedEntity, supplierOptions])
  const [factureSearch, setFactureSearch] = useState('')
  const [selectedRowId, setSelectedRowId] = useState<string | null>('1')

  const [items, setItems] = useState<DelettrageItem[]>(
    activeType === 'fournisseurs' ? SEED_FOURNISSEURS_DELETTRAGE : SEED_CLIENTS_DELETTRAGE
  )

  // Filtered Items
  const filteredItems = useMemo(() => {
    return items.filter(item => {
      if (item.entity !== selectedEntity) return false
      if (factureSearch && !item.facture.toLowerCase().includes(factureSearch.toLowerCase())) return false
      return true
    })
  }, [items, selectedEntity, factureSearch])

  const activeItem = useMemo(() => {
    return items.find(i => i.id === selectedRowId) || filteredItems[0]
  }, [items, selectedRowId, filteredItems])

  const handleToggleDelettrer = (id: string) => {
    setItems(prev => prev.map(item => item.id === id ? { ...item, delettrer: !item.delettrer } : item))
  }

  const handleModifier = () => {
    const toDeletter = items.filter(i => i.delettrer)
    if (toDeletter.length === 0) {
      toast.warning('Veuillez cocher au moins une facture à délettrer.')
      return
    }

    setItems(prev => prev.filter(i => !i.delettrer))
    toast.success(`${toDeletter.length} facture(s) délettrée(s) avec succès. Les lettrages ont été dissociés !`)
  }

  const windowTitle = activeType === 'fournisseurs' ? 'Delettrage Fournisseurs' : 'Delettrage Clients'

  // Windows Title Bar Subcomponent
  const WindowTitleBar = ({ title }: { title: string }) => (
    <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 select-none">
      <div className="flex items-center gap-3 flex-wrap">
        <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">
          SALGES — Centre Lettrage & Délettrage ({title})
        </span>
        {/* Operation Switcher: Lettrage vs Delettrage */}
        <div className="flex items-center gap-1 bg-sky-50 p-0.5 rounded border border-sky-200">
          <button
            type="button"
            onClick={() =>
              router.push(`/admin/comptabilite/lettrage?type=${activeType}`)
            }
            className="px-2.5 py-0.5 text-[10px] rounded text-slate-700 hover:bg-white font-semibold cursor-pointer"
          >
            🔗 1. Lettrage (Rapprochement)
          </button>
          <button
            type="button"
            className="px-2.5 py-0.5 text-[10px] rounded bg-[#0284c7] text-white font-bold shadow-2xs"
          >
            🔓 2. Délettrage (Dissociation)
          </button>
        </div>
        {/* Toggle between Clients and Fournisseurs */}
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-300">
          <button
            type="button"
            onClick={() => {
              setActiveType('clients')
              setSelectedEntity(clientOptions[0] || CLIENTS_LIST[0])
              setItems(SEED_CLIENTS_DELETTRAGE)
            }}
            className={`px-2 py-0.5 text-[10px] rounded cursor-pointer ${activeType === 'clients' ? 'bg-[#1976d2] text-white font-bold' : 'text-slate-600 hover:bg-slate-200'}`}
          >
            Délettrage Clients
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveType('fournisseurs')
              setSelectedEntity(supplierOptions[0] || '')
              setItems(SEED_FOURNISSEURS_DELETTRAGE)
            }}
            className={`px-2 py-0.5 text-[10px] rounded cursor-pointer ${activeType === 'fournisseurs' ? 'bg-[#1976d2] text-white font-bold' : 'text-slate-600 hover:bg-slate-200'}`}
          >
            Délettrage Fournisseurs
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

  return (
    <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none overflow-hidden">
      {/* SCREENSHOTS 12 & 14: Delettrage Clients / Delettrage Fournisseurs */}
      <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
        <WindowTitleBar title={windowTitle} />

        <div className="p-3 bg-[#e4ebf2] border-b border-[#7fa2c4] flex flex-col gap-3">
          {/* Groupbox: Recherche */}
          <fieldset className="border border-slate-300 rounded-sm p-3 pt-2">
            <legend className="px-1 text-xs font-semibold text-slate-700">Recherche</legend>
            <div className="flex items-center justify-center gap-4">
              <span className="text-xs text-slate-700 font-medium">
                {activeType === 'fournisseurs' ? 'Fournisseurs :' : 'Clients :'}
              </span>
              <select
                value={selectedEntity}
                onChange={e => setSelectedEntity(e.target.value)}
                className="h-6 w-96 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
              >
                {activeType === 'fournisseurs' ? (
                  <>
                    {supplierOptions.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                    {selectedEntity && !supplierOptions.includes(selectedEntity) && (
                      <option value={selectedEntity}>{selectedEntity} (Archivé)</option>
                    )}
                  </>
                ) : (
                  mergeStringOptions(clientOptions, [], selectedEntity).map(c => <option key={c} value={c}>{c}</option>)
                )}
              </select>
            </div>
          </fieldset>

          {/* Search Row: Facture N° : [ ] [🔍] */}
          <div className="flex items-center gap-2 pl-2">
            <span className="text-xs text-slate-700 font-medium">Facture N° :</span>
            <input
              type="text"
              value={factureSearch}
              onChange={e => setFactureSearch(e.target.value)}
              className="h-6 w-44 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
            />
            {/* Red / Salmon search button */}
            <button
              type="button"
              onClick={() => toast.info('Recherche de facture...')}
              className="h-6 w-8 bg-[#f87171] hover:bg-[#ef4444] rounded-xs flex items-center justify-center text-white shadow-xs cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-slate-800" />
            </button>
          </div>
        </div>

        {/* Top Datagrid: Invoices */}
        <div className="flex-1 bg-white p-2 flex flex-col gap-2 overflow-auto">
          <div className="h-48 border border-[#7fa2c4] overflow-auto">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                <tr>
                  <th className="p-1 border-r border-[#7fa2c4] w-8 text-center">*</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-36">Facture</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-24">Date</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-28 text-right">TotalHT</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-28 text-right">TotalTTC</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-28 text-right">MontantRegler</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-24 text-right">Reste</th>
                  <th className="p-1 w-20 text-center">Delettrer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-slate-400 font-sans italic">
                      Aucune facture lettrée pour cette entité.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map(item => (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedRowId(item.id)}
                      className={`cursor-pointer ${activeItem?.id === item.id ? 'bg-sky-100 font-semibold' : 'hover:bg-sky-50'}`}
                    >
                      <td className="p-1 border-r border-[#7fa2c4] text-center font-bold text-slate-400">*</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-sky-800 font-bold">{item.facture}</td>
                      <td className="p-1 border-r border-[#7fa2c4] font-sans">{item.date}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right">{item.totalHT.toFixed(2)}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right font-bold">{item.totalTTC.toFixed(2)}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right text-emerald-700">{item.montantRegler.toFixed(2)}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right">{item.reste.toFixed(2)}</td>
                      <td className="p-1 text-center" onClick={e => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={item.delettrer}
                          onChange={() => handleToggleDelettrer(item.id)}
                          className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Middle separator >>>>> */}
          <div className="flex items-center justify-center py-0.5">
            <span className="text-slate-500 font-bold tracking-widest">&gt;&gt;&gt;&gt;&gt;</span>
          </div>

          {/* Bottom Datagrid: Settlements linked to selected invoice */}
          <div className="flex-1 border border-[#7fa2c4] overflow-auto min-h-[140px] bg-slate-50">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                <tr>
                  <th className="p-1 border-r border-[#7fa2c4] w-36">Règlement N°</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-24">Date</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-28">Mode</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-32 text-right">Montant Lettré</th>
                  <th className="p-1">Statut Règlement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {activeItem?.reglements?.map((reg, idx) => (
                  <tr key={idx} className="bg-white">
                    <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">{reg.pieceNo}</td>
                    <td className="p-1 border-r border-[#7fa2c4] font-sans">{reg.date}</td>
                    <td className="p-1 border-r border-[#7fa2c4] font-semibold">{reg.mode}</td>
                    <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-slate-900">{reg.montant.toFixed(2)}</td>
                    <td className="p-1 font-sans text-emerald-700">Comptabilisé & Rapproché</td>
                  </tr>
                )) || (
                  <tr>
                    <td colSpan={5} className="p-4 text-center text-slate-400 italic font-sans">
                      Sélectionnez une facture ci-dessus pour afficher ses règlements lettrés.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Bottom Button: Modifier (Screenshots 12 & 14) */}
          <div className="flex items-center justify-center pt-2 pb-1">
            <button
              type="button"
              onClick={handleModifier}
              className="w-40 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-800 shadow-xs active:translate-y-px cursor-pointer"
            >
              Modifier
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function DelettragePage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement du délettrage...</div>}>
      <DelettrageContent />
    </Suspense>
  )
}
