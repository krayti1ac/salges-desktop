'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Minus,
  Square,
  X,
  Search,
  Plus,
  Save,
  Trash2,
  RefreshCw,
  FileSpreadsheet,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { useLiveSuppliers, mergeStringOptions } from '@/lib/use-live-master-data'

interface ImportLine {
  id: string
  reference: string
  designation: string
  qtCarton: number
  qt: number
  puDevise: number
  puTtc: number
  puCharges: number
  tva: number
  ht: number
  total: number
  remisePercent: number
}

const DANONE_IMPORT_CATALOG = [
  { ref: 'IMP-DAN-01', nom: 'Danone Poudre de Lait 25kg (Import)', puDevise: 82.50, tva: 0, pCarton: 1 },
  { ref: 'IMP-DAN-02', nom: 'Ferments Lactiques Activia ProBio', puDevise: 145.00, tva: 0, pCarton: 10 },
  { ref: 'IMP-DAN-03', nom: 'Aromes Fraise Naturels Danone', puDevise: 38.00, tva: 0, pCarton: 12 },
]

function ImportationContent() {
  const router = useRouter()

  // Header State
  const [fournisseur, setFournisseur] = useState('')
  const [searchFournisseur, setSearchFournisseur] = useState('')
  const liveSuppliers = useLiveSuppliers(true)
  const supplierOptions = useMemo(
    () => mergeStringOptions(liveSuppliers.map((s) => s.nom || s.name)),
    [liveSuppliers]
  )
  useEffect(() => {
    if (!fournisseur && supplierOptions.length > 0) {
      setFournisseur(supplierOptions[0])
    }
  }, [supplierOptions, fournisseur])
  const [blNumber, setBlNumber] = useState('BL-IMP-2026-881')
  const [date, setDate] = useState('2026-10-08')
  const [dumNumber, setDumNumber] = useState('DUM-N-091823/2026')
  const [tauxChange, setTauxChange] = useState('10.85')
  const [devise, setDevise] = useState('EUR')
  const [isPuTtc, setIsPuTtc] = useState(true)
  const [chauffeur, setChauffeur] = useState('')
  const [matricule, setMatricule] = useState('')
  const [info, setInfo] = useState('')
  const [remarque, setRemarque] = useState('Importation Usine Centrale Danone')

  // Tabs
  const [activeTab, setActiveTab] = useState<'Articles' | 'Charges'>('Articles')

  // Lines
  const [lines, setLines] = useState<ImportLine[]>([
    {
      id: '1',
      reference: 'IMP-DAN-01',
      designation: 'Danone Poudre de Lait 25kg (Import)',
      qtCarton: 20,
      qt: 20,
      puDevise: 82.50,
      puTtc: 895.12,
      puCharges: 25.00,
      tva: 0,
      ht: 17902.40,
      total: 17902.40,
      remisePercent: 0,
    },
  ])

  const [afficherDocument, setAfficherDocument] = useState(true)

  const handleAddLine = () => {
    const prod = DANONE_IMPORT_CATALOG[lines.length % DANONE_IMPORT_CATALOG.length]
    const tc = Number(tauxChange) || 1
    const puMad = prod.puDevise * tc
    const newLine: ImportLine = {
      id: Date.now().toString(),
      reference: prod.ref,
      designation: prod.nom,
      qtCarton: 10,
      qt: 10,
      puDevise: prod.puDevise,
      puTtc: puMad,
      puCharges: 0,
      tva: 0,
      ht: 10 * puMad,
      total: 10 * puMad,
      remisePercent: 0,
    }
    setLines([...lines, newLine])
  }

  const updateLine = (id: string, updates: Partial<ImportLine>) => {
    setLines(prev =>
      prev.map(l => {
        if (l.id !== id) return l
        const updated = { ...l, ...updates }
        const tc = Number(tauxChange) || 1
        if (updates.puDevise !== undefined) {
          updated.puTtc = (updates.puDevise || 0) * tc
        }
        updated.ht = (updated.qt || 0) * updated.puTtc
        updated.total = updated.ht * (1 - (updated.remisePercent || 0) / 100)
        return updated
      })
    )
  }

  // Totals
  const totalDevise = useMemo(
    () => lines.reduce((acc, l) => acc + (l.qt || 0) * (l.puDevise || 0), 0),
    [lines]
  )
  const totalHt = useMemo(() => lines.reduce((acc, l) => acc + (l.ht || 0), 0), [lines])
  const totalTtc = useMemo(() => lines.reduce((acc, l) => acc + (l.total || 0), 0), [lines])
  const totalCharges = useMemo(
    () => lines.reduce((acc, l) => acc + (l.qt || 0) * (l.puCharges || 0), 0),
    [lines]
  )
  const totalConversion = useMemo(() => totalHt + totalCharges, [totalHt, totalCharges])

  return (
    <div className="flex flex-col h-full bg-[#cbd5e1]/40 text-slate-800 text-xs font-sans select-none pb-2">
      <div className="bg-[#edf3f8] border border-slate-400 rounded-md shadow-lg overflow-hidden flex flex-col flex-1">
        {/* Title Bar */}
        <div data-legacy-window-bar="true" className="bg-[#f0f4f8] border-b border-slate-300 px-3 py-1 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-800">MAchats (Importation)</span>
          <div className="flex items-center gap-1">
            <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">_</span>
            <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">□</span>
            <span
              onClick={() => router.push('/admin')}
              className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer"
            >
              ✕
            </span>
          </div>
        </div>

        {/* Top Search Groupbox */}
        <div className="p-2 mx-3 mt-2 border border-slate-300 rounded bg-[#f4f7fa] flex items-center gap-6">
          <div className="font-semibold text-slate-700 text-[11px] underline">Recherche</div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-600">Fournisseur :</span>
            <select
              value={searchFournisseur}
              onChange={(e) => setSearchFournisseur(e.target.value)}
              className="h-6 px-2 border border-slate-400 rounded bg-white text-xs"
            >
              <option value="">-- Tous les fournisseurs --</option>
              {supplierOptions.map((sup) => (
                <option key={sup} value={sup}>
                  {sup}
                </option>
              ))}
              {searchFournisseur && !supplierOptions.includes(searchFournisseur) && (
                <option value={searchFournisseur}>{searchFournisseur} (Archivé)</option>
              )}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-600">Date :</span>
            <input type="date" defaultValue="2026-10-08" className="h-6 px-1.5 border border-slate-400 rounded bg-white text-xs" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-600">BL :</span>
            <input type="text" placeholder="BL N°" defaultValue="BL-IMP-2026-881" className="h-6 px-2 border border-slate-400 rounded bg-white text-xs w-28" />
          </div>
        </div>

        {/* Header fields */}
        <div className="p-3 mx-3 mt-1 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-700">Fournisseur :</span>
              <select
                value={fournisseur}
                onChange={e => setFournisseur(e.target.value)}
                className="h-6 px-2 border border-slate-400 rounded bg-white text-xs min-w-[180px]"
              >
                {supplierOptions.map((sup) => (
                  <option key={sup} value={sup}>
                    {sup}
                  </option>
                ))}
                {fournisseur && !supplierOptions.includes(fournisseur) && (
                  <option value={fournisseur}>{fournisseur} (Archivé)</option>
                )}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-700">BL :</span>
              <input
                type="text"
                value={blNumber}
                onChange={e => setBlNumber(e.target.value)}
                className="h-6 px-2 border border-slate-400 rounded bg-white text-xs w-28"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-700">Date :</span>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="h-6 px-1.5 border border-slate-400 rounded bg-white text-xs"
              />
            </div>

            {/* Info Groupbox on the right */}
            <div className="ml-auto border border-slate-300 rounded p-1.5 bg-slate-50 flex items-center gap-3">
              <span className="text-[10px] font-bold text-slate-500 uppercase">Info</span>
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-slate-600">vendeur :</span>
                <input
                  type="text"
                  value={chauffeur}
                  onChange={e => setChauffeur(e.target.value)}
                  className="h-5 px-1 border border-slate-300 rounded bg-white text-xs w-20"
                />
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-slate-600">Matricule :</span>
                <input
                  type="text"
                  value={matricule}
                  onChange={e => setMatricule(e.target.value)}
                  className="h-5 px-1 border border-slate-300 rounded bg-white text-xs w-20"
                />
              </div>
            </div>
          </div>

          {/* DUM, Change, Devise row */}
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-700">N DUM :</span>
              <input
                type="text"
                value={dumNumber}
                onChange={e => setDumNumber(e.target.value)}
                className="h-6 px-2 border border-slate-400 rounded bg-white text-xs w-36"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-700">T.CHANGE :</span>
              <input
                type="text"
                value={tauxChange}
                onChange={e => setTauxChange(e.target.value)}
                className="h-6 px-2 border border-slate-400 rounded bg-white text-xs w-20 font-mono font-bold"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-700">DEVISE :</span>
              <input
                type="text"
                value={devise}
                onChange={e => setDevise(e.target.value)}
                className="h-6 px-2 border border-slate-400 rounded bg-white text-xs w-16 text-center font-bold"
              />
            </div>

            <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer ml-2">
              <input
                type="checkbox"
                checked={isPuTtc}
                onChange={e => setIsPuTtc(e.target.checked)}
                className="rounded text-sky-600"
              />
              <span>PU TTC</span>
            </label>

            <button
              onClick={() => toast.info('Ouverture création article rapide')}
              className="h-6 px-2.5 text-[11px] font-semibold border border-slate-400 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
            >
              Creation Articles Rapide
            </button>
          </div>

          {/* Remarque row */}
          <div className="flex items-center gap-2 pt-1">
            <span className="text-[11px] font-semibold text-slate-700">Remarque :</span>
            <input
              type="text"
              value={remarque}
              onChange={e => setRemarque(e.target.value)}
              className="flex-1 h-6 px-2 border border-slate-400 rounded bg-white text-xs"
            />
          </div>
        </div>

        {/* Tab Header Strip */}
        <div className="flex items-center border-b border-slate-300 mx-3 mt-1 bg-[#e2e8f0]/60">
          <button
            onClick={() => setActiveTab('Articles')}
            className={`px-6 py-1.5 font-bold text-xs border-r border-slate-300 transition-colors ${
              activeTab === 'Articles'
                ? 'bg-white text-sky-700 border-t-2 border-t-sky-600 -mb-[1px]'
                : 'text-slate-600 hover:bg-slate-200/60'
            }`}
          >
            Articles
          </button>
          <button
            onClick={() => setActiveTab('Charges')}
            className={`px-6 py-1.5 font-bold text-xs border-r border-slate-300 transition-colors ${
              activeTab === 'Charges'
                ? 'bg-white text-sky-700 border-t-2 border-t-sky-600 -mb-[1px]'
                : 'text-slate-600 hover:bg-slate-200/60'
            }`}
          >
            Charges
          </button>
        </div>

        {/* Table Area */}
        <div className="flex-1 mx-3 flex gap-2 relative min-h-[220px] overflow-hidden bg-white border border-slate-300">
          <div className="flex-1 overflow-auto">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 sticky top-0 font-semibold">
                <tr>
                  <th className="p-1.5 border-r border-slate-200 text-center w-6">*</th>
                  <th className="p-1.5 border-r border-slate-200 min-w-[200px]">---------------- Article ----------------</th>
                  <th className="p-1.5 border-r border-slate-200 bg-amber-500 text-white font-bold text-center">QT.Carton</th>
                  <th className="p-1.5 border-r border-slate-200 text-right">QT</th>
                  <th className="p-1.5 border-r border-slate-200 text-right">PUDevise</th>
                  <th className="p-1.5 border-r border-slate-200 text-right">PU TTC</th>
                  <th className="p-1.5 border-r border-slate-200 text-right">PUCharges</th>
                  <th className="p-1.5 border-r border-slate-200 text-right">TVA</th>
                  <th className="p-1.5 border-r border-slate-200 text-right">HT</th>
                  <th className="p-1.5 border-r border-slate-200 text-right">TOTAL</th>
                  <th className="p-1.5 border-r border-slate-200 text-right">Remise %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {lines.map((l, index) => (
                  <tr key={l.id} className="hover:bg-sky-50">
                    <td className="p-1 border-r border-slate-200 text-center font-sans">{index + 1}</td>
                    <td className="p-1 border-r border-slate-200 font-sans font-semibold">{l.designation}</td>
                    <td className="p-1 border-r border-slate-200 text-center bg-amber-50">
                      <input
                        type="number"
                        value={l.qtCarton}
                        onChange={e => updateLine(l.id, { qtCarton: Number(e.target.value), qt: Number(e.target.value) })}
                        className="w-14 h-5 text-center font-bold bg-white border border-amber-300 rounded"
                      />
                    </td>
                    <td className="p-1 border-r border-slate-200 text-right font-bold">{l.qt}</td>
                    <td className="p-1 border-r border-slate-200 text-right text-indigo-700 font-bold">
                      {formatAmount(l.puDevise)} {devise}
                    </td>
                    <td className="p-1 border-r border-slate-200 text-right">{formatAmount(l.puTtc)}</td>
                    <td className="p-1 border-r border-slate-200 text-right">{formatAmount(l.puCharges)}</td>
                    <td className="p-1 border-r border-slate-200 text-right">{l.tva}%</td>
                    <td className="p-1 border-r border-slate-200 text-right font-bold text-slate-800">{formatAmount(l.ht)}</td>
                    <td className="p-1 border-r border-slate-200 text-right font-bold text-sky-800">{formatAmount(l.total)}</td>
                    <td className="p-1 border-r border-slate-200 text-right">0%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Right Floating Actions */}
          <div className="w-10 border-l border-slate-200 bg-[#f8fafc] flex flex-col items-center py-2 gap-3 shrink-0">
            <button
              title="Ajouter ligne"
              onClick={handleAddLine}
              className="w-8 h-8 rounded-full border-2 border-emerald-600 bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shadow-xs"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom Totals and Actions */}
        <div className="p-3 mx-3 mt-1 flex flex-col gap-2 font-mono">
          <div className="grid grid-cols-3 gap-4 text-[11px] text-slate-700 border-t border-slate-300 pt-1">
            <div className="flex items-center gap-1.5">
              <span>Total (Conversion) :</span>
              <input readOnly value={formatAmount(totalConversion)} className="h-5 flex-1 text-right px-1 bg-white border border-slate-300 rounded font-bold" />
            </div>
            <div className="flex items-center gap-1.5">
              <span>T.DEVISE :</span>
              <input readOnly value={`${formatAmount(totalDevise)} ${devise}`} className="h-5 flex-1 text-right px-1 bg-white border border-slate-300 rounded font-bold text-indigo-700" />
            </div>
            <div className="flex items-center gap-1.5">
              <span>T.Charges:</span>
              <input readOnly value={formatAmount(totalCharges)} className="h-5 flex-1 text-right px-1 bg-white border border-slate-300 rounded font-bold" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 text-[11px] text-slate-700">
            <div className="flex items-center gap-1.5">
              <span>Total Remise :</span>
              <input readOnly value="0,00" className="h-5 flex-1 text-right px-1 bg-white border border-slate-300 rounded" />
            </div>
            <div className="flex items-center gap-1.5">
              <span>Total HT :</span>
              <input readOnly value={formatAmount(totalHt)} className="h-5 flex-1 text-right px-1 bg-white border border-slate-300 rounded font-bold" />
            </div>
            <div className="flex items-center gap-1.5">
              <span>Total TTC :</span>
              <input readOnly value={formatAmount(totalTtc)} className="h-5 flex-1 text-right px-1 bg-white border border-slate-300 rounded font-bold text-sky-800" />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-1.5 text-slate-800 font-sans cursor-pointer text-[11px]">
              <input
                type="checkbox"
                checked={afficherDocument}
                onChange={e => setAfficherDocument(e.target.checked)}
                className="rounded text-sky-600"
              />
              <span>Afficher le document</span>
            </label>

            <div className="flex items-center gap-4">
              <Button
                onClick={() => toast.success('Achat Importation enregistré avec succès !')}
                className="h-8 px-10 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-400 shadow-xs"
              >
                Enregistrer
              </Button>
              <Button
                onClick={() => toast.info('Achat Importation supprimé')}
                className="h-8 px-10 text-xs font-semibold bg-white hover:bg-red-50 text-red-700 border border-red-300 shadow-xs"
              >
                Supprimer
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ImportationPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement de la fenêtre Importation...</div>}>
      <ImportationContent />
    </Suspense>
  )
}

