'use client'

import React, { useState, useMemo } from 'react'
import { Plus, Edit2, Trash2, FileSpreadsheet, Search } from 'lucide-react'
import { toast } from 'sonner'
import { salgesConfirm } from '@/lib/ui-dialogs'
import { useLiveArticles, mergeStringOptions } from '@/lib/use-live-master-data'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'

interface ServiceItem {
  id: string
  ref: string
  nom: string
  nomFacture: string
  info: string
  famille: string
  pVente: number
  pMin: number
  tva: number
  remiseVente: number
  activer: boolean
  isService: boolean
}

const INITIAL_SERVICES: ServiceItem[] = [
  {
    id: '1',
    ref: 'SRV01',
    nom: 'Transport & Livraison Centrale Danone',
    nomFacture: 'Transport & Livraison',
    info: 'Livraison secteur Nador / Rif',
    famille: 'SERVICE',
    pVente: 50.0,
    pMin: 0.0,
    tva: 20,
    remiseVente: 0,
    activer: true,
    isService: true,
  },
  {
    id: '2',
    ref: 'SRV02',
    nom: 'Frais Manutention et Chargement',
    nomFacture: 'Frais Manutention',
    info: 'Chargement camions frigorifiques',
    famille: 'SERVICE',
    pVente: 20.0,
    pMin: 0.0,
    tva: 20,
    remiseVente: 0,
    activer: true,
    isService: true,
  },
  {
    id: '3',
    ref: 'SRV03',
    nom: 'Emballage et Palettisation Frigo',
    nomFacture: 'Emballage Frigo',
    info: 'Palettes et caisses sécurisées',
    famille: 'SERVICE',
    pVente: 15.0,
    pMin: 0.0,
    tva: 20,
    remiseVente: 0,
    activer: true,
    isService: true,
  },
  {
    id: '4',
    ref: 'SRV04',
    nom: 'Prestation Consigne Frigo & Matériel',
    nomFacture: 'Consigne Frigo',
    info: 'Mise à disposition armoires positives',
    famille: 'SERVICE',
    pVente: 100.0,
    pMin: 50.0,
    tva: 20,
    remiseVente: 0,
    activer: true,
    isService: true,
  },
]

export default function ServicesPage() {
  const [services, setServices] = useState<ServiceItem[]>(INITIAL_SERVICES)
  const [selectedId, setSelectedId] = useState<string>('1')
  const [showListView, setShowListView] = useState<boolean>(false)
  const { families: liveFamilies } = useLiveArticles()
  const familleOptions = useMemo(
    () =>
      mergeStringOptions(
        [...services.map((s) => s.famille), ...liveFamilies],
        ['SERVICE', 'TRANSPORT', 'LOGISTIQUE', 'EMBALLAGE']
      ),
    [services, liveFamilies]
  )

  // Form Fields
  const selected = services.find((s) => s.id === selectedId) || services[0]
  const [ref, setRef] = useState(selected?.ref || '')
  const [nom, setNom] = useState(selected?.nom || '')
  const [nomFacture, setNomFacture] = useState(selected?.nomFacture || '')
  const [info, setInfo] = useState(selected?.info || '')
  const [famille, setFamille] = useState(selected?.famille || 'SERVICE')
  const [pVente, setPVente] = useState(String(selected?.pVente || ''))
  const [pMin, setPMin] = useState(String(selected?.pMin || ''))
  const [tva, setTva] = useState(String(selected?.tva || '20'))
  const [remiseVente, setRemiseVente] = useState(String(selected?.remiseVente || '0'))
  const [activer, setActiver] = useState(selected?.activer ?? true)
  const [isService, setIsService] = useState(selected?.isService ?? true)

  // Search Fields
  const [searchRef, setSearchRef] = useState('')
  const [searchNom, setSearchNom] = useState('')
  const [searchInfo, setSearchInfo] = useState('')
  const [searchFamille, setSearchFamille] = useState('')

  const handleSelect = (item: ServiceItem) => {
    setSelectedId(item.id)
    setRef(item.ref)
    setNom(item.nom)
    setNomFacture(item.nomFacture)
    setInfo(item.info)
    setFamille(item.famille)
    setPVente(String(item.pVente))
    setPMin(String(item.pMin))
    setTva(String(item.tva))
    setRemiseVente(String(item.remiseVente))
    setActiver(item.activer)
    setIsService(item.isService)
  }

  const handleAjouter = () => {
    if (!nom.trim() || !ref.trim()) {
      toast.error('Veuillez renseigner la REF et le Nom du service')
      return
    }
    const newItem: ServiceItem = {
      id: String(Date.now()),
      ref,
      nom,
      nomFacture: nomFacture || nom,
      info,
      famille: famille || 'SERVICE',
      pVente: parseFloat(pVente) || 0,
      pMin: parseFloat(pMin) || 0,
      tva: parseFloat(tva) || 20,
      remiseVente: parseFloat(remiseVente) || 0,
      activer,
      isService,
    }
    setServices([newItem, ...services])
    toast.success('Nouveau service ajouté avec succès !')
  }

  const handleModifier = () => {
    setServices(
      services.map((s) =>
        s.id === selectedId
          ? {
              ...s,
              ref,
              nom,
              nomFacture,
              info,
              famille,
              pVente: parseFloat(pVente) || 0,
              pMin: parseFloat(pMin) || 0,
              tva: parseFloat(tva) || 20,
              remiseVente: parseFloat(remiseVente) || 0,
              activer,
              isService,
            }
          : s
      )
    )
    toast.success('Service mis à jour avec succès !')
  }

  const handleSupprimer = async () => {
    if (await salgesConfirm('Voulez-vous vraiment supprimer ce service ?', { variant: 'danger' })) {
      setServices(services.filter((s) => s.id !== selectedId))
      toast.success('Service supprimé avec succès !')
    }
  }

  const filtered = services.filter((s) => {
    if (searchRef && !s.ref.toLowerCase().includes(searchRef.toLowerCase())) return false
    if (searchNom && !s.nom.toLowerCase().includes(searchNom.toLowerCase())) return false
    if (searchInfo && !s.info.toLowerCase().includes(searchInfo.toLowerCase())) return false
    if (searchFamille && s.famille !== searchFamille) return false
    return true
  })

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[#c9dbe9] p-1 select-none font-sans text-xs">
      {/* Window Frame (media_1791627880644_c7852447.png) */}
      <div className="bg-[#f0f4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
        {/* Title Bar */}
        <div data-legacy-window-bar="true" className="bg-white border-b border-[#a8c6df] px-3 py-1.5 flex items-center justify-between">
          <span className="font-semibold text-slate-800 text-sm">
            {services.length} Services En cours
          </span>
          <div className="flex items-center gap-1 text-[11px] text-slate-500">
            <button className="px-2 hover:bg-slate-100 border border-transparent hover:border-slate-300">🗕</button>
            <button className="px-2 hover:bg-slate-100 border border-transparent hover:border-slate-300">🗖</button>
            <button className="px-2 hover:bg-red-500 hover:text-white border border-transparent">✕</button>
          </div>
        </div>

        {/* Top Action Buttons */}
        <div className="bg-[#edf2f7] p-2 border-b border-[#c2d7ea] flex flex-wrap items-center justify-between gap-2">
          <span className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[11px] font-bold text-slate-700 font-mono">
            {services.length} Services En cours
          </span>
          <div className="flex items-center justify-center gap-3 flex-wrap">
          <button
            onClick={handleAjouter}
            className="w-32 h-8 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer active:translate-y-px transition"
          >
            <span>Ajouter</span>
          </button>
          <button
            onClick={handleModifier}
            className="w-32 h-8 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold rounded-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer active:translate-y-px transition"
          >
            <span>Modifier</span>
          </button>
          <button
            onClick={handleSupprimer}
            className="w-32 h-8 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold rounded-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer active:translate-y-px transition"
          >
            <span>supprimer</span>
          </button>
          <button
            type="button"
            onClick={() => toast.success('Exportation Excel des services...')}
            className="h-8 px-3 bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-700 font-bold rounded-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer active:translate-y-px transition"
            title="Exporter Excel"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Excel</span>
          </button>
          <ModeSaisieListeToggle
            isListMode={showListView}
            onToggle={() => setShowListView((v) => !v)}
            saisieLabel="Mode Saisie"
            listLabel="Mode Liste"
            count={filtered.length}
            className="h-8"
          />
          </div>
        </div>

        {/* Tab: Services */}
        <div className="bg-[#e2edf7] border-b border-[#a8c6df] px-4 flex items-center text-xs">
          <div className="px-8 py-1.5 font-semibold bg-white text-[#0369a1] border-t border-l border-r border-[#88a9c7] border-b-2 border-b-white z-10">
            Services
          </div>
        </div>

        {/* Main Content Area */}
        <div className="p-3 space-y-2 flex-1 overflow-y-auto">
          {/* Groupbox: Ajouter/Modifier (Mode Saisie uniquement) */}
          {!showListView && (
          <fieldset className="border border-[#a0bcd4] bg-[#f8fafc] p-3 rounded-xs">
            <legend className="px-1 text-xs font-semibold text-slate-800">Ajouter/Modifier</legend>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-6 gap-y-2 text-xs">
              {/* Left Column */}
              <div className="lg:col-span-7 space-y-2 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="w-24 text-slate-700">REF:</span>
                  <input
                    type="text"
                    value={ref}
                    onChange={(e) => setRef(e.target.value)}
                    className="w-48 h-6 px-2 border border-[#8faec7] bg-white rounded-xs font-mono font-bold text-sky-800"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-24 text-slate-700">Nom:</span>
                  <input
                    type="text"
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    className="flex-1 h-6 px-2 border border-[#8faec7] bg-white rounded-xs"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-24 text-slate-700">Nom Facture :</span>
                  <input
                    type="text"
                    value={nomFacture}
                    onChange={(e) => setNomFacture(e.target.value)}
                    className="flex-1 h-6 px-2 border border-[#8faec7] bg-white rounded-xs"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-24 text-slate-700">Info :</span>
                  <textarea
                    rows={2}
                    value={info ?? ''}
                    onChange={(e) => setInfo(e.target.value)}
                    className="flex-1 px-2 py-1 border border-[#8faec7] bg-white rounded-xs resize-none"
                  />
                </div>
              </div>

              {/* Right Column */}
              <div className="lg:col-span-5 space-y-2 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="w-28 text-slate-700">Famille:</span>
                  <select
                    value={famille}
                    onChange={(e) => setFamille(e.target.value)}
                    className="flex-1 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
                  >
                    {familleOptions.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                  <button className="w-6 h-6 bg-white hover:bg-slate-100 border border-[#8faec7] rounded-xs font-bold text-slate-700 flex items-center justify-center">
                    +
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-28 text-slate-700">P.Vente :</span>
                  <input
                    type="text"
                    value={pVente}
                    onChange={(e) => setPVente(e.target.value)}
                    className="w-28 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs text-right font-mono"
                  />
                  <label className="flex items-center gap-1.5 ml-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activer}
                      onChange={(e) => setActiver(e.target.checked)}
                      className="accent-[#0284c7]"
                    />
                    <span className="text-slate-700">Activer</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-28 text-slate-700">P.Min :</span>
                  <input
                    type="text"
                    value={pMin}
                    onChange={(e) => setPMin(e.target.value)}
                    className="w-28 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs text-right font-mono"
                  />
                  <label className="flex items-center gap-1.5 ml-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isService}
                      onChange={(e) => setIsService(e.target.checked)}
                      className="accent-[#0284c7]"
                    />
                    <span className="text-slate-700">Service</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-28 text-slate-700">TVA :</span>
                  <input
                    type="text"
                    value={tva}
                    onChange={(e) => setTva(e.target.value)}
                    className="w-28 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs text-right font-mono"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-28 text-slate-700">Remise Vente % :</span>
                  <input
                    type="text"
                    value={remiseVente}
                    onChange={(e) => setRemiseVente(e.target.value)}
                    className="w-28 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs text-right font-mono"
                  />
                </div>
              </div>
            </div>
          </fieldset>
          )}

          {/* Groupbox: Recherche + DataGrid (Mode Liste uniquement) */}
          {showListView && (
          <>
          {/* Groupbox: Recherche */}
          <fieldset className="border border-[#a0bcd4] bg-[#f8fafc] p-2 rounded-xs">
            <legend className="px-1 text-xs font-semibold text-slate-800">Recherche</legend>

            <div className="grid grid-cols-12 gap-2 text-xs">
              <div className="col-span-12 flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <span className="w-10 text-slate-700">REF:</span>
                  <input
                    type="text"
                    value={searchRef}
                    onChange={(e) => setSearchRef(e.target.value)}
                    className="w-32 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
                  />
                </div>
                <div className="flex items-center gap-1 flex-1">
                  <span className="text-slate-700">Nom:</span>
                  <input
                    type="text"
                    value={searchNom}
                    onChange={(e) => setSearchNom(e.target.value)}
                    className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs"
                  />
                </div>
              </div>

              <div className="col-span-12 flex items-center gap-3">
                <div className="flex items-center gap-1 flex-1">
                  <span className="w-10 text-slate-700">Info :</span>
                  <input
                    type="text"
                    value={searchInfo}
                    onChange={(e) => setSearchInfo(e.target.value)}
                    className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs"
                  />
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-slate-700">Famille:</span>
                  <select
                    value={searchFamille}
                    onChange={(e) => setSearchFamille(e.target.value)}
                    className="w-40 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
                  >
                    <option value="">(Toutes)</option>
                    {familleOptions.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </fieldset>

          {/* Split DataGrid with Right Panel */}
          <div className="flex gap-2 min-h-[220px]">
            {/* Main DataGrid */}
            <div className="flex-1 border border-[#8faec7] bg-white rounded-xs overflow-auto">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="bg-[#e2ecf5] border-b border-[#8faec7] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="w-6 border-r border-[#cbd5e1] p-1 text-center"></th>
                    <th className="border-r border-[#cbd5e1] px-2 py-1">REF</th>
                    <th className="border-r border-[#cbd5e1] px-2 py-1 min-w-[220px] font-sans">Nom</th>
                    <th className="border-r border-[#cbd5e1] px-2 py-1 font-sans">Famille</th>
                    <th className="border-r border-[#cbd5e1] px-2 py-1 text-right">P.Vente</th>
                    <th className="border-r border-[#cbd5e1] px-2 py-1 text-right">P.Min</th>
                    <th className="border-r border-[#cbd5e1] px-1.5 py-1 text-right">TVA</th>
                    <th className="border-r border-[#cbd5e1] px-1.5 py-1 text-right">Remise %</th>
                    <th className="border-r border-[#cbd5e1] px-2 py-1 text-center font-sans">Activer</th>
                    <th className="px-2 py-1 text-center font-sans">Service</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((item) => {
                    const isSelected = item.id === selectedId
                    return (
                      <tr
                        key={item.id}
                        onClick={() => {
                          handleSelect(item)
                          setShowListView(false)
                        }}
                        className={`cursor-pointer transition ${
                          isSelected ? 'bg-[#dbeafe] font-bold text-sky-950' : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <td className="border-r border-[#cbd5e1] p-1 text-center text-[10px] text-sky-700">
                          {isSelected ? '▶' : ''}
                        </td>
                        <td className="border-r border-[#cbd5e1] px-2 py-1 font-bold text-sky-900">{item.ref}</td>
                        <td className="border-r border-[#cbd5e1] px-2 py-1 font-sans">{item.nom}</td>
                        <td className="border-r border-[#cbd5e1] px-2 py-1 font-sans text-slate-600">{item.famille}</td>
                        <td className="border-r border-[#cbd5e1] px-2 py-1 text-right text-emerald-700 font-bold">
                          {item.pVente.toFixed(2)}
                        </td>
                        <td className="border-r border-[#cbd5e1] px-2 py-1 text-right text-slate-500">
                          {item.pMin.toFixed(2)}
                        </td>
                        <td className="border-r border-[#cbd5e1] px-1.5 py-1 text-right">{item.tva}%</td>
                        <td className="border-r border-[#cbd5e1] px-1.5 py-1 text-right">{item.remiseVente}%</td>
                        <td className="border-r border-[#cbd5e1] px-2 py-1 text-center">
                          <input type="checkbox" checked={item.activer} readOnly className="accent-sky-600 pointer-events-none" />
                        </td>
                        <td className="px-2 py-1 text-center">
                          <input type="checkbox" checked={item.isService} readOnly className="accent-sky-600 pointer-events-none" />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Right Side Panel (from screenshot) */}
            <div className="w-32 border border-[#8faec7] bg-white rounded-xs p-2 flex flex-col justify-between text-[11px] text-slate-600">
              <div className="space-y-1">
                <span className="font-bold text-slate-800 block border-b pb-1">Statut</span>
                <div>Total: {services.length}</div>
                <div>Actifs: {services.filter((s) => s.activer).length}</div>
              </div>
              <button
                onClick={() => toast.info('Actualisation de la liste des services...')}
                className="w-full py-1 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded text-center text-slate-800 font-medium"
              >
                Actualiser
              </button>
            </div>
          </div>
          </>
          )}
        </div>
      </div>
    </div>
  )
}

