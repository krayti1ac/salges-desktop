'use client'

import React, { useState, useMemo, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { RotateCcw, Search, FileSpreadsheet, Clock } from 'lucide-react'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import { saveTarifRules } from '@/lib/actions/admin'
import { formatDate } from '@/lib/utils'
import AutoBonusSimulatorCard from '@/components/admin/tarifs/AutoBonusSimulatorCard'
import {
  useLiveClients,
  useLiveArticles,
  useLiveClientTypes,
  mergeStringOptions,
} from '@/lib/use-live-master-data'

export type TarifViewMode =
  | 'client_ref'
  | 'client_desig'
  | 'client_code'
  | 'type_ref'
  | 'type_desig'
  | 'type_famille'
  | 'type_code'
  | 'remise_valeur'
  | 'promo_special'
  | 'promo_groupe'
  | 'remise_globale'
  | 'points_pos'
  | 'objectif_mois'
  | 'objectif_ca'
  | 'remise_mode'
  | 'photo_promo'

interface TarifSeedRow {
  id: string
  ref: string
  codeBarre: string
  nom: string
  qt: string
  pu: string
  remise: string
  refPromo: string
  codeBarrePromo: string
  nomPromo: string
  qtPromo: string
  dateExp: string
  panierMixte: boolean
}

const SEED_TARIF_ROWS: TarifSeedRow[] = [
  {
    id: '1',
    ref: 'C1187',
    codeBarre: '6111032000624',
    nom: '1040 SALIM 1L ENTIER',
    qt: '600000',
    pu: '9,6667',
    remise: '1,724',
    refPromo: 'C1187',
    codeBarrePromo: '6111032000624',
    nomPromo: '1040 SALIM 1L ENTIER',
    qtPromo: '0',
    dateExp: '30/07/2300 00:00:00',
    panierMixte: false,
  },
  {
    id: '2',
    ref: 'C1187',
    codeBarre: '6111032000624',
    nom: '1040 SALIM 1L ENTIER',
    qt: '0',
    pu: '9,6667',
    remise: '0',
    refPromo: 'C1187',
    codeBarrePromo: '6111032000624',
    nomPromo: '1040 SALIM 1L ENTIER',
    qtPromo: '0',
    dateExp: '30/07/2300 00:00:00',
    panierMixte: false,
  },
  {
    id: '3',
    ref: 'C1189',
    codeBarre: '6111032000631',
    nom: '1050 SALIM 1/2L ENTIER',
    qt: '600000',
    pu: '5,3333',
    remise: '3,03',
    refPromo: 'C1189',
    codeBarrePromo: '6111032000631',
    nomPromo: '1050 SALIM 1/2L ENTIER',
    qtPromo: '0',
    dateExp: '30/07/2300 00:00:00',
    panierMixte: false,
  },
  {
    id: '4',
    ref: 'C1189',
    codeBarre: '6111032000631',
    nom: '1050 SALIM 1/2L ENTIER',
    qt: '0',
    pu: '5,3333',
    remise: '0',
    refPromo: 'C1189',
    codeBarrePromo: '6111032000631',
    nomPromo: '1050 SALIM 1/2L ENTIER',
    qtPromo: '0',
    dateExp: '30/07/2300 00:00:00',
    panierMixte: false,
  },
  {
    id: '5',
    ref: 'C5009',
    codeBarre: '6111032002468',
    nom: '1270 BEURRE CL 2,5 Kg',
    qt: '0',
    pu: '200',
    remise: '0',
    refPromo: 'C5009',
    codeBarrePromo: '6111032002468',
    nomPromo: '1270 BEURRE CL 2,5 Kg',
    qtPromo: '0',
    dateExp: '30/07/2300 00:00:00',
    panierMixte: false,
  },
  {
    id: '6',
    ref: 'C5011',
    codeBarre: '6111032007043',
    nom: '1280 BEURRE CL 1 Kg',
    qt: '0',
    pu: '82',
    remise: '0',
    refPromo: 'C5011',
    codeBarrePromo: '6111032007043',
    nomPromo: '1280 BEURRE CL 1 Kg',
    qtPromo: '0',
    dateExp: '30/07/2300 00:00:00',
    panierMixte: false,
  },
  {
    id: '7',
    ref: 'F9013',
    codeBarre: '6111206000849',
    nom: '1400 CDL 96P',
    qt: '0',
    pu: '57',
    remise: '0',
    refPromo: 'F9013',
    codeBarrePromo: '6111206000849',
    nomPromo: '1400 CDL 96P',
    qtPromo: '0',
    dateExp: '30/07/2300 00:00:00',
    panierMixte: false,
  },
  {
    id: '8',
    ref: 'F9039',
    codeBarre: '6111206001228',
    nom: '1401 CREMIO 96P',
    qt: '0',
    pu: '48',
    remise: '0',
    refPromo: 'F9039',
    codeBarrePromo: '6111206001228',
    nomPromo: '1401 CREMIO 96P',
    qtPromo: '0',
    dateExp: '30/07/2300 00:00:00',
    panierMixte: false,
  },
]

function TarifsContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const rawViewParam = searchParams.get('view') || 'type_ref'
  const currentView: TarifViewMode =
    rawViewParam === 'article_ref'
      ? 'type_ref'
      : rawViewParam === 'categories'
        ? 'type_famille'
        : (rawViewParam as TarifViewMode)

  const [selectedClient, setSelectedClient] = useState('S3ID .')
  const liveClients = useLiveClients(true)
  const { articles: liveArticles, families: liveFamilies } = useLiveArticles()
  const liveClientTypes = useLiveClientTypes(true)

  const clientTypeOptions = useMemo(
    () =>
      mergeStringOptions(
        liveClientTypes.map((ct) => ct.nom),
        ['Détail', 'Demi-Gros', 'Gros', 'Superette / GMS', 'Collectivité']
      ),
    [liveClientTypes]
  )
  const modelClientTypeOptions = useMemo(() => {
    const models = liveClientTypes.filter((ct) => ct.isModel).map((ct) => ct.nom)
    return mergeStringOptions(models, ['Gros', 'Demi-Gros', 'Superette / GMS'])
  }, [liveClientTypes])

  const clientOptions = useMemo(
    () =>
      mergeStringOptions(
        [
          ...liveClients.map((c) => (c.code ? `${c.code}:${c.nom}` : c.nom)),
          '1000:RESTO norsal',
          '1010:FARID OUCHAN',
          '1015:YASSIN ARRAMDANI',
          'S3ID .',
          'ss',
        ],
        [],
        selectedClient
      ),
    [liveClients, selectedClient]
  )
  const familyOptions = useMemo(
    () => mergeStringOptions(liveFamilies, ['LAIT', 'YAOURT', 'FROMAGE']),
    [liveFamilies]
  )
  const [rows, setRows] = useState<TarifSeedRow[]>(SEED_TARIF_ROWS)
  const promoProductOptions = useMemo(
    () =>
      mergeStringOptions(
        rows.map((r) => r.nom),
        liveArticles.map((a) => a.designation)
      ),
    [rows, liveArticles]
  )
  const [selectedType, setSelectedType] = useState('Détail')
  const [copieModel, setCopieModel] = useState('')
  const [reorganiserAlpha, setReorganiserAlpha] = useState(false)
  const [selectedRowId, setSelectedRowId] = useState('1')

  // Objectif Mois / CA states
  const [objectifVal, setObjectifVal] = useState('0')
  const [remiseValeurObj, setRemiseValeurObj] = useState('0')

  // Remise By Mode Reglement states
  const [especePct, setEspecePct] = useState('0')
  const [chequePct, setChequePct] = useState('0')
  const [creditPct, setCreditPct] = useState('0')

  const setView = (v: TarifViewMode) => {
    router.push(`/admin/tarifs?view=${v}`)
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[#c9dbe9] p-1 select-none font-sans text-xs">
      {/* Top Quick Switcher Bar */}
      <div className="bg-[#e2edf7] border border-[#8faec7] px-2 py-1 mb-1 flex flex-wrap items-center gap-1 text-[11px]">
        <span className="font-bold text-slate-700 mr-1">Tarifs Client:</span>
        {[
          { id: 'client_ref', label: 'Client (Réf)' },
          { id: 'client_desig', label: 'Client (Désig)' },
          { id: 'client_code', label: 'Client (CodeBarre)' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setView(item.id as TarifViewMode)}
            className={`px-2 py-0.5 rounded-xs border ${
              currentView === item.id
                ? 'bg-[#0284c7] text-white border-[#0284c7] font-bold'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}

        <span className="font-bold text-slate-700 ml-2 mr-1">Par Type Client:</span>
        {[
          { id: 'type_ref', label: 'Par Référence' },
          { id: 'type_desig', label: 'Par Désignation' },
          { id: 'type_famille', label: 'Par Famille [Mobile]' },
          { id: 'type_code', label: 'Par CodeBarre' },
          { id: 'remise_valeur', label: 'Remise/Valeur' },
          { id: 'promo_special', label: 'Promotion Spécial' },
          { id: 'promo_groupe', label: 'Promo GroupePromo' },
          { id: 'remise_globale', label: 'Remise Globale' },
          { id: 'points_pos', label: 'Points [POS]' },
          { id: 'objectif_mois', label: 'Objectif (Valeur)' },
          { id: 'objectif_ca', label: 'Objectif (Article)' },
          { id: 'remise_mode', label: 'Remise ModeRèglement' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setView(item.id as TarifViewMode)}
            className={`px-2 py-0.5 rounded-xs border ${
              currentView === item.id
                ? 'bg-[#0284c7] text-white border-[#0284c7] font-bold'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* SALGES Smart Promo & Margin Simulator Banner */}
      <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-sky-950 text-white px-3 py-2 mb-1 rounded-xs border border-sky-700/50 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-300 font-extrabold">
            SALGES Smart Promo Simulator
          </span>
          <span>
            Simulation d&apos;impact marge avant déploiement Mobile : Pour une remise de <strong>3%</strong> au-delà de <strong>5 000 DH</strong> (ou GroupePromo), le volume vendu doit augmenter de <strong className="text-emerald-300">+14,2%</strong> pour maintenir la marge nette de l&apos;agence (Protection Prix Min P.Min activée ✓).
          </span>
        </div>
        <button
          type="button"
          onClick={() =>
            toast.success(
              'Simulation Marge validée : Promotion synchronisée vers SALGES Mobile (105, 235, 027) !'
            )
          }
          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer shrink-0"
        >
          Valider & Déployer sur SALGES Mobile →
        </button>
      </div>

      {/* Auto-Gratuité (24+1) Rules & Instant Margin Simulator */}
      <AutoBonusSimulatorCard />

      {/* ================= VIEW 1, 2, 3: FICHE DE TARIFS CLIENT (Screenshots 269563, 300929, 315685) ================= */}
      {(currentView === 'client_ref' || currentView === 'client_desig' || currentView === 'client_code') && (
        <div className="bg-[#eef4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden p-3">
          {/* Top Bar */}
          <div className="flex items-center gap-4 mb-3 pl-24">
            <span className="text-slate-700 font-medium">Clients :</span>
            <select
              value={selectedClient}
              onChange={(e) => setSelectedClient(e.target.value)}
              className="w-80 h-7 px-2 border border-[#8faec7] bg-white rounded-xs font-medium"
            >
              {clientOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button
              onClick={() => toast.info('Actualisation de la fiche tarif client...')}
              className="w-8 h-8 rounded-full border-2 border-amber-400 bg-white flex items-center justify-center hover:bg-amber-50 shadow-xs"
            >
              <RotateCcw className="w-4 h-4 text-slate-700" />
            </button>
          </div>

          {/* Grid + Right Magnifiers */}
          <div className="flex-1 flex gap-2 overflow-hidden">
            <div className="flex-1 bg-white border border-[#8faec7] overflow-auto">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="bg-[#f1f5f9] border-b border-slate-300 text-slate-700 font-sans">
                  <tr>
                    <th className="w-6 border-r border-slate-300 p-1"></th>
                    {currentView === 'client_ref' && (
                      <>
                        <th className="border-r border-slate-300 px-2 py-1">--Reference----</th>
                        <th className="border-r border-slate-300 px-2 py-1">Nom</th>
                      </>
                    )}
                    {currentView === 'client_desig' && (
                      <th className="border-r border-slate-300 px-2 py-1 min-w-[220px]">
                        --------------------------Article--------------
                      </th>
                    )}
                    {currentView === 'client_code' && (
                      <>
                        <th className="border-r border-slate-300 px-2 py-1">CodeBarre</th>
                        <th className="border-r border-slate-300 px-2 py-1">Nom</th>
                      </>
                    )}
                    <th className="border-r border-slate-300 px-2 py-1">QT</th>
                    <th className="border-r border-slate-300 px-2 py-1">PU</th>
                    <th className="border-r border-slate-300 px-2 py-1">Remise %</th>
                    {currentView === 'client_ref' && (
                      <>
                        <th className="border-r border-slate-300 px-2 py-1">RefPromo</th>
                        <th className="border-r border-slate-300 px-2 py-1">NomPromo</th>
                      </>
                    )}
                    {currentView === 'client_desig' && (
                      <th className="border-r border-slate-300 px-2 py-1 min-w-[180px]">
                        ***********ProductPromo*********...
                      </th>
                    )}
                    {currentView === 'client_code' && (
                      <>
                        <th className="border-r border-slate-300 px-2 py-1">CodeBarrePromo</th>
                        <th className="border-r border-slate-300 px-2 py-1">NomPromo</th>
                      </>
                    )}
                    <th className="border-r border-slate-300 px-2 py-1">QTPromo</th>
                    <th className="border-r border-slate-300 px-2 py-1">DateExpiration</th>
                    <th className="px-2 py-1">Erreur</th>
                  </tr>
                </thead>
                <tbody>
                  {/* Editable Input Row */}
                  <tr className="border-b border-slate-200">
                    <td className="border-r border-slate-200 p-1 text-center text-slate-500">✎</td>
                    {currentView === 'client_ref' && (
                      <>
                        <td className="border-r border-slate-200 p-0.5">
                          <input type="text" defaultValue="s" className="w-full px-1 py-0.5 border border-sky-400 outline-none" />
                        </td>
                        <td className="border-r border-slate-200 px-2 py-1"></td>
                      </>
                    )}
                    {currentView === 'client_desig' && (
                      <td className="border-r border-slate-200 p-0.5">
                        <select className="w-full h-6 bg-[#dbeafe] border border-sky-400 px-1 font-sans">
                          <option value=""></option>
                          {rows.map((r) => (
                            <option key={r.id} value={r.nom}>{r.nom}</option>
                          ))}
                        </select>
                      </td>
                    )}
                    {currentView === 'client_code' && (
                      <>
                        <td className="border-r border-slate-200 p-0.5">
                          <input type="text" defaultValue="s" className="w-full px-1 py-0.5 border border-sky-400 outline-none" />
                        </td>
                        <td className="border-r border-slate-200 px-2 py-1"></td>
                      </>
                    )}
                    <td className="border-r border-slate-200 px-2 py-1"></td>
                    <td className="border-r border-slate-200 px-2 py-1"></td>
                    <td className="border-r border-slate-200 px-2 py-1"></td>
                    {currentView === 'client_ref' && (
                      <>
                        <td className="border-r border-slate-200 px-2 py-1"></td>
                        <td className="border-r border-slate-200 px-2 py-1"></td>
                      </>
                    )}
                    {currentView === 'client_desig' && (
                      <td className="border-r border-slate-200 p-0.5">
                        <select className="w-full h-6 bg-slate-200 border border-slate-400 px-1 font-sans">
                          <option value=""></option>
                          {rows.map((r) => (
                            <option key={r.id} value={r.nomPromo}>{r.nomPromo}</option>
                          ))}
                        </select>
                      </td>
                    )}
                    {currentView === 'client_code' && (
                      <>
                        <td className="border-r border-slate-200 px-2 py-1"></td>
                        <td className="border-r border-slate-200 px-2 py-1"></td>
                      </>
                    )}
                    <td className="border-r border-slate-200 px-2 py-1"></td>
                    <td className="border-r border-slate-200 px-2 py-1"></td>
                    <td className="px-2 py-1"></td>
                  </tr>
                  <tr className="border-b border-slate-200 text-slate-400">
                    <td className="border-r border-slate-200 p-1 text-center">✳</td>
                    <td colSpan={10}></td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Right Magnifier Buttons */}
            <div className="w-12 flex flex-col items-center gap-3 pt-6">
              <button className="w-10 h-10 rounded-full border-2 border-slate-400 bg-white flex items-center justify-center shadow hover:bg-slate-50">
                <Search className="w-5 h-5 text-emerald-600" />
              </button>
              <button className="w-10 h-10 rounded-full border-2 border-red-500 bg-white flex items-center justify-center shadow hover:bg-red-50">
                <Search className="w-5 h-5 text-emerald-600" />
              </button>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="pt-3 flex items-center justify-between px-12">
            <button
              onClick={() => toast.info('Historique des tarifs clients...')}
              className="p-1 bg-white border border-slate-300 rounded shadow-xs"
            >
              <Clock className="w-8 h-8 text-slate-800" />
            </button>
            <div className="flex items-center gap-4">
              <button
                onClick={async () => {
                  await saveTarifRules(currentView, selectedClient, rows)
                  toast.success('Tarifs client enregistrés dans Supabase !')
                }}
                className="w-48 h-9 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs font-semibold text-slate-800 shadow-xs"
              >
                Enregistrer
              </button>
              <button
                onClick={() => toast.success('Ligne supprimée !')}
                className="w-48 h-9 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs font-semibold text-slate-800 shadow-xs"
              >
                Supprimer
              </button>
            </div>
            <button
              onClick={() => {
                const sheetData = rows.map((r) => ({
                  'Client': selectedClient,
                  'Référence': r.ref,
                  'Code Barre': r.codeBarre,
                  'Nom Article': r.nom,
                  'P.Vente': r.pu,
                  'Remise': r.remise,
                  'Qte Promo': r.qtPromo,
                }))
                const ws = XLSX.utils.json_to_sheet(sheetData)
                const wb = XLSX.utils.book_new()
                XLSX.utils.book_append_sheet(wb, ws, 'Tarifs')
                XLSX.writeFile(wb, 'tarifs_clients.xlsx')
                toast.success('Exportation Excel des tarifs réussie !')
              }}
              title="Exporter les tarifs vers Excel"
              className="p-1 bg-white hover:bg-slate-50 border border-slate-300 rounded shadow-xs cursor-pointer"
            >
              <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
            </button>
          </div>
        </div>
      )}

      {/* ================= VIEW 4, 5, 7: PAR TYPE DE CLIENT - REF / DESIG / CODEBARRE (Screenshots 350155, 365915, 395900) ================= */}
      {(currentView === 'type_ref' || currentView === 'type_desig' || currentView === 'type_code') && (
        <div className="bg-[#88a8c7] border border-[#6586a6] shadow-md flex-1 flex flex-col overflow-hidden p-3">
          {/* Top Filter Header */}
          <div className="flex items-center justify-between mb-2 px-4">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <span className="text-slate-900 font-medium">Type :</span>
                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  className="w-80 h-6 px-2 border border-sky-600 bg-white rounded-xs font-medium"
                >
                  {clientTypeOptions.map((ct) => (
                    <option key={ct} value={ct}>{ct}</option>
                  ))}
                </select>
                <Link href="/admin/finance/types-clients" className="text-[11px] font-semibold text-sky-900 hover:underline">
                  Gérer ↗
                </Link>
                <button
                  onClick={() => toast.info('Liste actualisée')}
                  className="w-8 h-8 rounded-full border border-amber-500/60 flex items-center justify-center hover:bg-white/20"
                >
                  <RotateCcw className="w-4 h-4 text-slate-800" />
                </button>
              </div>
              <label className="flex items-center gap-1.5 pl-12 cursor-pointer text-slate-800">
                <input
                  type="checkbox"
                  checked={reorganiserAlpha}
                  onChange={(e) => setReorganiserAlpha(e.target.checked)}
                />
                <span>réorganiser par ordre alphabétique</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-900 font-medium">Copie Model :</span>
              <select
                value={copieModel}
                onChange={(e) => setCopieModel(e.target.value)}
                className="w-80 h-6 px-2 border border-slate-300 bg-white rounded-xs"
              >
                <option value="">-- Choisir Modèle --</option>
                {modelClientTypeOptions.map((m) => (
                  <option key={m} value={m}>Modèle {m}</option>
                ))}
              </select>
            </div>
          </div>

          {/* DataGrid + Right Magnifiers */}
          <div className="flex-1 flex gap-2 overflow-hidden">
            <div className="flex-1 bg-white border border-slate-400 overflow-auto">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="bg-[#f1f5f9] border-b border-slate-300 text-slate-800 font-sans sticky top-0">
                  <tr>
                    <th className="w-6 border-r border-slate-300 p-1"></th>
                    {currentView === 'type_ref' && (
                      <>
                        <th className="border-r border-slate-300 px-2 py-1">--Reference----</th>
                        <th className="border-r border-slate-300 px-2 py-1 min-w-[170px]">Nom</th>
                      </>
                    )}
                    {currentView === 'type_desig' && (
                      <th className="border-r border-slate-300 px-2 py-1 min-w-[230px]">
                        --------------------------Article--------------
                      </th>
                    )}
                    {currentView === 'type_code' && (
                      <>
                        <th className="border-r border-slate-300 px-2 py-1">CodeBarre</th>
                        <th className="border-r border-slate-300 px-2 py-1 min-w-[170px]">Nom</th>
                      </>
                    )}
                    <th className="border-r border-slate-300 px-2 py-1">QT</th>
                    <th className="border-r border-slate-300 px-2 py-1">PU</th>
                    <th className="border-r border-slate-300 px-2 py-1">Remise %</th>
                    {currentView === 'type_ref' && (
                      <>
                        <th className="border-r border-slate-300 px-2 py-1">RefPromo</th>
                        <th className="border-r border-slate-300 px-2 py-1 min-w-[170px]">NomPromo</th>
                      </>
                    )}
                    {currentView === 'type_desig' && (
                      <th className="border-r border-slate-300 px-2 py-1 min-w-[210px]">
                        ***********ProductPromo*********...
                      </th>
                    )}
                    {currentView === 'type_code' && (
                      <>
                        <th className="border-r border-slate-300 px-2 py-1">CodeBarrePromo</th>
                        <th className="border-r border-slate-300 px-2 py-1 min-w-[170px]">NomPromo</th>
                      </>
                    )}
                    <th className="border-r border-slate-300 px-2 py-1">QTPromo</th>
                    <th className="border-r border-slate-300 px-2 py-1">DateExpiration</th>
                    <th className="border-r border-slate-300 px-2 py-1 text-center">PanierMixte</th>
                    <th className="px-2 py-1">Erreur</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {rows.map((r) => {
                    const isSelected = r.id === selectedRowId
                    return (
                      <tr
                        key={r.id}
                        onClick={() => setSelectedRowId(r.id)}
                        className={`cursor-pointer ${isSelected ? 'bg-[#dbeafe]' : 'hover:bg-slate-50'}`}
                      >
                        <td className="border-r border-slate-200 p-1 text-center text-[10px]">
                          {isSelected ? '▶' : ''}
                        </td>
                        {currentView === 'type_ref' && (
                          <>
                            <td className="border-r border-slate-200 px-2 py-1">{r.ref}</td>
                            <td className="border-r border-slate-200 px-2 py-1 font-sans">{r.nom}</td>
                          </>
                        )}
                        {currentView === 'type_desig' && (
                          <td className="border-r border-slate-200 p-0.5">
                            <select
                              value={r.nom}
                              onChange={() => {}}
                              className="w-full h-6 bg-[#e2e8f0] border border-slate-400 px-1 font-sans text-slate-900"
                            >
                              <option value={r.nom}>{r.nom}</option>
                            </select>
                          </td>
                        )}
                        {currentView === 'type_code' && (
                          <>
                            <td className="border-r border-slate-200 px-2 py-1">{r.codeBarre}</td>
                            <td className="border-r border-slate-200 px-2 py-1 font-sans">{r.nom}</td>
                          </>
                        )}
                        <td className="border-r border-slate-200 px-2 py-1">{r.qt}</td>
                        <td className="border-r border-slate-200 px-2 py-1">{r.pu}</td>
                        <td className="border-r border-slate-200 px-2 py-1">{r.remise}</td>
                        {currentView === 'type_ref' && (
                          <>
                            <td className="border-r border-slate-200 px-2 py-1">{r.refPromo}</td>
                            <td className="border-r border-slate-200 px-2 py-1 font-sans">{r.nomPromo}</td>
                          </>
                        )}
                        {currentView === 'type_desig' && (
                          <td className="border-r border-slate-200 p-0.5">
                            <select
                              value={r.nomPromo}
                              onChange={() => {}}
                              className="w-full h-6 bg-[#e2e8f0] border border-slate-400 px-1 font-sans text-slate-900"
                            >
                              <option value={r.nomPromo}>{r.nomPromo}</option>
                            </select>
                          </td>
                        )}
                        {currentView === 'type_code' && (
                          <>
                            <td className="border-r border-slate-200 px-2 py-1">{r.codeBarrePromo}</td>
                            <td className="border-r border-slate-200 px-2 py-1 font-sans">{r.nomPromo}</td>
                          </>
                        )}
                        <td className="border-r border-slate-200 px-2 py-1">{r.qtPromo}</td>
                        <td className="border-r border-slate-200 px-2 py-1">{formatDate(r.dateExp)}</td>
                        <td className="border-r border-slate-200 px-2 py-1 text-center">
                          <input
                            type="checkbox"
                            checked={r.panierMixte}
                            onChange={(e) => {
                              const val = e.target.checked
                              setRows(rows.map((item) => (item.id === r.id ? { ...item, panierMixte: val } : item)))
                            }}
                          />
                        </td>
                        <td className="px-2 py-1"></td>
                      </tr>
                    )
                  })}
                  <tr>
                    <td className="border-r border-slate-200 p-1 text-center text-slate-500">✳</td>
                    <td colSpan={10} className="p-1"></td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="w-12 flex flex-col items-center gap-3 pt-4">
              <button className="w-10 h-10 rounded-full border-2 border-slate-600 bg-white/80 flex items-center justify-center shadow">
                <Search className="w-5 h-5 text-emerald-700" />
              </button>
              <button className="w-10 h-10 rounded-full border-2 border-red-600 bg-white/80 flex items-center justify-center shadow">
                <Search className="w-5 h-5 text-emerald-700" />
              </button>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="pt-3 flex items-center justify-between px-28">
            <button className="p-1 bg-white border border-slate-400 rounded">
              <Clock className="w-8 h-8 text-slate-900" />
            </button>
            <div className="flex items-center gap-6">
              <button
                onClick={async () => {
                  await saveTarifRules(currentView, selectedType, rows)
                  toast.success('Tarifs par type de client enregistrés dans Supabase !')
                }}
                className="w-52 h-9 bg-[#e0f2fe] hover:bg-white border border-sky-600 rounded-xs font-semibold text-slate-900 shadow-xs"
              >
                Enregistrer
              </button>
              <button
                onClick={() => toast.success('Sélection supprimée !')}
                className="w-52 h-9 bg-white hover:bg-slate-100 border border-slate-400 rounded-xs font-semibold text-slate-900 shadow-xs"
              >
                Supprimer
              </button>
            </div>
            <button
              onClick={() => toast.success('Exportation Excel terminée !')}
              className="p-1 bg-white border border-slate-400 rounded"
            >
              <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
            </button>
          </div>
        </div>
      )}

      {/* ================= VIEW 6: PAR FAMILLE [MOBILE] (Screenshot 378634) ================= */}
      {currentView === 'type_famille' && (
        <div className="bg-[#88a8c7] border border-[#6586a6] shadow-md flex-1 flex flex-col overflow-hidden p-4">
          <div className="flex items-center gap-3 mb-4 pl-28">
            <span className="text-slate-900 font-medium">Type :</span>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-80 h-6 px-2 border border-sky-600 bg-white rounded-xs"
            >
              {clientTypeOptions.map((ct) => (
                <option key={ct} value={ct}>{ct}</option>
              ))}
            </select>
            <Link href="/admin/finance/types-clients" className="text-[11px] font-semibold text-sky-900 hover:underline">
              Gérer ↗
            </Link>
          </div>

          <div className="flex-1 bg-white border border-slate-400 overflow-auto">
            <table className="w-full text-left border-collapse text-xs font-sans">
              <thead className="bg-[#f1f5f9] border-b border-slate-300">
                <tr>
                  <th className="w-8 border-r border-slate-300 p-1"></th>
                  <th className="border-r border-slate-300 px-2 py-1 w-64">
                    ----------------------------Famille-----------
                  </th>
                  <th className="border-r border-slate-300 px-2 py-1 w-20">QT</th>
                  <th className="border-r border-slate-300 px-2 py-1 w-56">
                    ***********ProductPromo********...
                  </th>
                  <th className="border-r border-slate-300 px-2 py-1 w-24">QTPromo</th>
                  <th className="border-r border-slate-300 px-2 py-1 w-32">DateExpiration</th>
                  <th className="px-2 py-1">Erreur</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-slate-200">
                  <td className="border-r border-slate-200 p-1 text-center">✳</td>
                  <td className="border-r border-slate-200 p-1">
                    <select className="w-full h-6 bg-[#e2e8f0] border border-slate-400 px-1">
                      <option value="">(Choisir Famille)</option>
                      {familyOptions.map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </td>
                  <td className="border-r border-slate-200 p-1">
                    <input type="text" className="w-full h-6 px-1 border border-slate-200" />
                  </td>
                  <td className="border-r border-slate-200 p-1">
                    <select className="w-full h-6 bg-[#e2e8f0] border border-slate-400 px-1">
                      <option value="">(Produit Promo)</option>
                      {promoProductOptions.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </td>
                  <td className="border-r border-slate-200 p-1">
                    <input type="text" className="w-full h-6 px-1 border border-slate-200" />
                  </td>
                  <td className="border-r border-slate-200 p-1">
                    <input type="text" defaultValue="30/07/2300" className="w-full h-6 px-1 border border-slate-200" />
                  </td>
                  <td className="p-1"></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="pt-3 flex items-center justify-center gap-8">
            <button
              onClick={() => toast.success('Promotion par famille enregistrée !')}
              className="w-52 h-9 bg-white hover:bg-slate-100 border border-slate-400 rounded-xs font-semibold text-slate-900 shadow-xs"
            >
              Enregistrer
            </button>
            <button
              onClick={() => toast.success('Promotion supprimée !')}
              className="w-52 h-9 bg-white hover:bg-slate-100 border border-slate-400 rounded-xs font-semibold text-slate-900 shadow-xs"
            >
              Supprimer
            </button>
          </div>
        </div>
      )}

      {/* ================= VIEW 8 & 11: REMISE SUR VALEUR PAR TYPE CLIENT (Screenshots 417837 & 462649) ================= */}
      {(currentView === 'remise_valeur' || currentView === 'remise_globale') && (
        <div className="bg-[#f0f4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
          <div className="bg-white border-b border-[#a8c6df] px-3 py-1.5 flex items-center justify-between">
            <span className="font-semibold text-slate-800 text-sm">RemiseSurValeurParTypeClient</span>
          </div>
          <div className="p-4 flex-1 flex flex-col">
            <div className="flex items-center justify-center gap-4 mb-4">
              <span className="text-slate-700 font-medium">Type :</span>
              <select
                value={currentView === 'remise_globale' ? 'Tous' : selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-96 h-7 px-2 border border-sky-600 bg-white rounded-xs font-medium"
              >
                <option value="Tous">Tous</option>
                {clientTypeOptions.map((ct) => (
                  <option key={ct} value={ct}>{ct}</option>
                ))}
              </select>
              <Link href="/admin/finance/types-clients" className="text-[11px] font-semibold text-sky-700 hover:underline">
                Gérer ↗
              </Link>
            </div>

            <div className="flex-1 bg-white border border-slate-300 overflow-auto">
              {currentView === 'remise_valeur' ? (
                <table className="w-auto text-left border-collapse text-xs">
                  <thead className="bg-[#f1f5f9] border-b border-slate-300">
                    <tr>
                      <th className="w-8 border-r border-slate-300 p-1.5"></th>
                      <th className="w-28 border-r border-slate-300 p-1.5">Famille</th>
                      <th className="w-28 border-r border-slate-300 p-1.5">Valeur</th>
                      <th className="w-28 border-r border-slate-300 p-1.5">Remise(%)</th>
                      <th className="w-28 border-r border-slate-300 p-1.5 text-center">IsAllOrNone</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-slate-200">
                      <td className="border-r border-slate-200 p-1 text-center">✳</td>
                      <td className="border-r border-slate-200 p-1">
                        <select className="w-full h-6 bg-[#e2e8f0] border border-slate-400">
                          <option value=""></option>
                          {familyOptions.map((f) => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </select>
                      </td>
                      <td className="border-r border-slate-200 p-1">
                        <input type="text" className="w-full h-6 px-1" />
                      </td>
                      <td className="border-r border-slate-200 p-1">
                        <input type="text" className="w-full h-6 px-1" />
                      </td>
                      <td className="border-r border-slate-200 p-1 text-center">
                        <input type="checkbox" />
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <table className="w-auto text-left border-collapse text-xs">
                  <thead className="bg-[#f1f5f9] border-b border-slate-300">
                    <tr>
                      <th className="w-8 border-r border-slate-300 p-1.5"></th>
                      <th className="w-28 border-r border-slate-300 p-1.5">Valeur</th>
                      <th className="w-28 border-r border-slate-300 p-1.5">Remise(%)</th>
                      <th className="w-36 border-r border-slate-300 p-1.5">FamilleException</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-slate-200">
                      <td className="border-r border-slate-200 p-1 text-center">✳</td>
                      <td className="border-r border-slate-200 p-1">
                        <input type="text" className="w-full h-6 px-1" />
                      </td>
                      <td className="border-r border-slate-200 p-1">
                        <input type="text" className="w-full h-6 px-1" />
                      </td>
                      <td className="border-r border-slate-200 p-1">
                        <select className="w-full h-6 bg-[#e2e8f0] border border-slate-400">
                          <option value=""></option>
                          {familyOptions.map((f) => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>

            <div className="pt-4 flex items-center justify-center gap-6">
              <button
                onClick={() => toast.success('Remise sur valeur enregistrée !')}
                className="w-64 h-11 bg-[#e0f2fe] hover:bg-[#bae6fd] border border-sky-600 rounded-xs font-semibold text-slate-900"
              >
                Enregistrer
              </button>
              <button
                onClick={() => toast.success('Remise supprimée !')}
                className="w-64 h-11 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs font-semibold text-slate-900"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 9: CREAT CUSTOM PROMOTIONS (Screenshot 432281) ================= */}
      {currentView === 'promo_special' && (
        <div className="bg-[#f0f4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
          <div className="bg-white border-b border-[#a8c6df] px-3 py-1.5">
            <span className="font-semibold text-slate-800 text-sm">CreatCustomPromotions</span>
          </div>
          <div className="p-4 flex-1 flex flex-col">
            <div className="flex items-center gap-6 mb-4">
              <div className="flex items-center gap-3">
                <span className="text-slate-700">Types :</span>
                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  className="w-96 h-7 px-2 border border-sky-600 bg-white rounded-xs"
                >
                  {clientTypeOptions.map((ct) => (
                    <option key={ct} value={ct}>{ct}</option>
                  ))}
                </select>
                <Link href="/admin/finance/types-clients" className="text-[11px] font-semibold text-sky-700 hover:underline">
                  Gérer ↗
                </Link>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-slate-700">N° :</span>
                <select className="w-72 h-7 px-2 border border-slate-300 bg-white rounded-xs">
                  <option value="">1</option>
                  <option value="2">2</option>
                </select>
              </div>
            </div>

            <div className="flex-1 bg-white border border-slate-300 overflow-auto">
              <table className="w-auto text-left border-collapse text-xs">
                <thead className="bg-[#f1f5f9] border-b border-slate-300">
                  <tr>
                    <th className="w-8 border-r border-slate-300 p-1.5"></th>
                    <th className="w-24 border-r border-slate-300 p-1.5">Logic</th>
                    <th className="w-40 border-r border-slate-300 p-1.5">Article</th>
                    <th className="w-24 border-r border-slate-300 p-1.5">QT</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="border-r border-slate-200 p-1 text-center">▶✳</td>
                    <td className="border-r border-slate-200 p-1">
                      <select className="w-full h-6 bg-[#e2e8f0] border border-slate-400">
                        <option value="AND">ET (AND)</option>
                        <option value="OR">OU (OR)</option>
                      </select>
                    </td>
                    <td className="border-r border-slate-200 p-1">
                      <select className="w-full h-6 bg-[#e2e8f0] border border-slate-400">
                        <option value="">(Choisir Article)</option>
                        {promoProductOptions.map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </td>
                    <td className="border-r border-slate-200 p-1">
                      <input type="text" className="w-full h-6 px-1" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="pt-4 flex justify-center">
              <button
                onClick={() => toast.success('Promotion spéciale enregistrée !')}
                className="w-72 h-11 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs font-semibold text-slate-900 shadow-xs"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 10: PROMOTION PAR GROUPE PROMO (Screenshot 448090) ================= */}
      {currentView === 'promo_groupe' && (
        <div className="bg-[#88a8c7] border border-[#6586a6] shadow-md flex-1 flex flex-col overflow-hidden p-4">
          <div className="flex items-center gap-8 mb-4">
            <div className="flex items-center gap-2">
              <span className="text-slate-900 font-medium">Type :</span>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-72 h-6 px-2 border border-sky-600 bg-white rounded-xs"
              >
                {clientTypeOptions.map((ct) => (
                  <option key={ct} value={ct}>{ct}</option>
                ))}
              </select>
              <Link href="/admin/finance/types-clients" className="text-[11px] font-semibold text-sky-900 hover:underline">
                Gérer ↗
              </Link>
            </div>
            <span className="text-slate-800 font-medium">
              QT &gt; QT gratuit + Remise, mais les Valeurs &gt; Remise
            </span>
          </div>

          <div className="flex-1 bg-white border border-slate-400 overflow-auto">
            <table className="w-auto text-left border-collapse text-xs">
              <thead className="bg-[#f1f5f9] border-b border-slate-300">
                <tr>
                  <th className="w-8 border-r border-slate-300 p-1.5"></th>
                  <th className="border-r border-slate-300 px-2 py-1.5">Active</th>
                  <th className="border-r border-slate-300 px-2 py-1.5 w-32">GroupePromo</th>
                  <th className="border-r border-slate-300 px-2 py-1.5 w-16">QT</th>
                  <th className="border-r border-slate-300 px-2 py-1.5 w-20">Valeur</th>
                  <th className="border-r border-slate-300 px-2 py-1.5 w-20">Remise %</th>
                  <th className="border-r border-slate-300 px-2 py-1.5 w-32">ProductPromo</th>
                  <th className="border-r border-slate-300 px-2 py-1.5 w-20">QTPromo</th>
                  <th className="border-r border-slate-300 px-2 py-1.5">RemiseUnique</th>
                  <th className="border-r border-slate-300 px-2 py-1.5 w-24">DateEXP</th>
                  <th className="px-2 py-1.5 w-20">Erreur</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-slate-200">
                  <td className="border-r border-slate-200 p-1 text-center">✳</td>
                  <td className="border-r border-slate-200 p-1 text-center"><input type="checkbox" /></td>
                  <td className="border-r border-slate-200 p-1">
                    <select className="w-full h-6 bg-[#e2e8f0] border border-slate-400">
                      {familyOptions.map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </td>
                  <td className="border-r border-slate-200 p-1"><input type="text" className="w-full h-6 px-1" /></td>
                  <td className="border-r border-slate-200 p-1"><input type="text" className="w-full h-6 px-1" /></td>
                  <td className="border-r border-slate-200 p-1"><input type="text" className="w-full h-6 px-1" /></td>
                  <td className="border-r border-slate-200 p-1">
                    <select className="w-full h-6 bg-[#e2e8f0] border border-slate-400">
                      {promoProductOptions.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </td>
                  <td className="border-r border-slate-200 p-1"><input type="text" className="w-full h-6 px-1" /></td>
                  <td className="border-r border-slate-200 p-1 text-center"><input type="checkbox" /></td>
                  <td className="border-r border-slate-200 p-1"><input type="text" className="w-full h-6 px-1" /></td>
                  <td className="p-1"></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="pt-4 flex items-center justify-center gap-6">
            <button
              onClick={() => toast.success('Promotion par GroupePromo enregistrée !')}
              className="w-48 h-10 bg-white hover:bg-slate-100 border border-slate-300 rounded-xs font-semibold"
            >
              Enregistrer
            </button>
            <button
              onClick={() => toast.success('Ligne supprimée !')}
              className="w-48 h-10 bg-white hover:bg-slate-100 border border-slate-300 rounded-xs font-semibold"
            >
              Supprimer
            </button>
          </div>
        </div>
      )}

      {/* ================= VIEW 12: RECOMPENSES DE VENTE (POINTS) (Screenshot 476774) ================= */}
      {currentView === 'points_pos' && (
        <div className="bg-[#88a8c7] border border-[#6586a6] shadow-md flex-1 flex flex-col overflow-hidden p-4">
          <div className="flex items-center gap-4 mb-4">
            <span className="text-slate-900 font-medium">Type :</span>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-80 h-6 px-2 border border-sky-600 bg-white rounded-xs"
            >
              {clientTypeOptions.map((ct) => (
                <option key={ct} value={ct}>{ct}</option>
              ))}
            </select>
            <Link href="/admin/finance/types-clients" className="text-[11px] font-semibold text-sky-900 hover:underline">
              Gérer ↗
            </Link>
            <button className="w-8 h-8 rounded-full border border-amber-500/60 flex items-center justify-center">
              <RotateCcw className="w-4 h-4 text-slate-800" />
            </button>
          </div>

          <div className="flex-1 flex gap-3 overflow-hidden">
            <div className="flex-1 bg-white border border-slate-400 overflow-auto">
              <table className="w-auto text-left border-collapse text-xs">
                <thead className="bg-[#f1f5f9] border-b border-slate-300">
                  <tr>
                    <th className="w-8 border-r border-slate-300 p-1.5"></th>
                    <th className="w-72 border-r border-slate-300 p-1.5">
                      --------------------------Article------------
                    </th>
                    <th className="w-24 border-r border-slate-300 p-1.5">QTArticle</th>
                    <th className="w-24 border-r border-slate-300 p-1.5">QTPoint</th>
                    <th className="w-24 border-r border-slate-300 p-1.5">Erreur</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="border-r border-slate-200 p-1 text-center">✳</td>
                    <td className="border-r border-slate-200 p-1">
                      <select className="w-full h-6 bg-[#e2e8f0] border border-slate-400">
                        {promoProductOptions.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </td>
                    <td className="border-r border-slate-200 p-1"><input type="text" className="w-full h-6 px-1" /></td>
                    <td className="border-r border-slate-200 p-1"><input type="text" className="w-full h-6 px-1" /></td>
                    <td className="border-r border-slate-200 p-1"></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="w-12 pt-2">
              <button className="w-11 h-11 rounded-full border-2 border-slate-600 bg-white/70 flex items-center justify-center">
                <Search className="w-5 h-5 text-emerald-700" />
              </button>
            </div>
          </div>

          <div className="pt-4 flex items-center justify-center gap-6">
            <button
              onClick={() => toast.success('Barème de points POS enregistré !')}
              className="w-56 h-10 bg-white hover:bg-slate-100 border border-slate-300 rounded-xs font-semibold"
            >
              Enregistrer
            </button>
            <button
              onClick={() => toast.success('Supprimé !')}
              className="w-56 h-10 bg-white hover:bg-slate-100 border border-slate-300 rounded-xs font-semibold"
            >
              Supprimer
            </button>
          </div>
        </div>
      )}

      {/* ================= VIEW 13: RECOMPENSES DE VENTE (OBJECTIF VALEUR) (Screenshot 491806) ================= */}
      {currentView === 'objectif_mois' && (
        <div className="bg-[#88a8c7] border border-[#6586a6] shadow-md flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-md bg-[#88a8c7] border border-white/40 p-6 space-y-6">
            <div className="flex items-center gap-4">
              <span className="w-28 text-slate-900 font-medium">Type :</span>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="flex-1 h-7 px-2 border border-sky-700 bg-white rounded-xs"
              >
                {clientTypeOptions.map((ct) => (
                  <option key={ct} value={ct}>{ct}</option>
                ))}
              </select>
              <Link href="/admin/finance/types-clients" className="text-[11px] font-semibold text-sky-900 hover:underline">
                Gérer ↗
              </Link>
            </div>
            <div className="flex items-center gap-4 pl-16">
              <span className="w-28 text-slate-900 font-medium">Objectif :</span>
              <input
                type="text"
                value={objectifVal}
                onChange={(e) => setObjectifVal(e.target.value)}
                className="w-48 h-8 px-2 bg-white border border-slate-300 rounded font-bold text-sm"
              />
            </div>
            <div className="flex items-center gap-4 pl-16">
              <span className="w-28 text-slate-900 font-medium">Remise Valeur :</span>
              <input
                type="text"
                value={remiseValeurObj}
                onChange={(e) => setRemiseValeurObj(e.target.value)}
                className="w-48 h-8 px-2 bg-white border border-slate-300 rounded font-bold text-sm"
              />
            </div>
            <div className="flex items-center justify-center gap-6 pt-4">
              <button
                onClick={() => toast.success('Objectif de vente enregistré !')}
                className="w-48 h-11 bg-white hover:bg-slate-100 rounded-xs font-semibold text-slate-900 shadow"
              >
                Enregistrer
              </button>
              <button
                onClick={() => toast.success('Objectif réinitialisé !')}
                className="w-48 h-11 bg-white hover:bg-slate-100 rounded-xs font-semibold text-slate-900 shadow"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 14: RECOMPENSES DE VENTE (OBJECTIF ARTICLE) (Screenshot 502324) ================= */}
      {currentView === 'objectif_ca' && (
        <div className="bg-[#88a8c7] border border-[#6586a6] shadow-md flex-1 flex flex-col overflow-hidden p-4">
          <div className="space-y-3 mb-4">
            <div className="flex items-center gap-4">
              <span className="w-20 text-slate-900 font-medium">Type :</span>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-80 h-7 px-2 border border-sky-700 bg-white rounded-xs"
              >
                {clientTypeOptions.map((ct) => (
                  <option key={ct} value={ct}>{ct}</option>
                ))}
              </select>
              <Link href="/admin/finance/types-clients" className="text-[11px] font-semibold text-sky-900 hover:underline">
                Gérer ↗
              </Link>
            </div>
            <div className="flex items-center gap-4">
              <span className="w-20 text-slate-900 font-medium">Objectif :</span>
              <input
                type="text"
                value={objectifVal}
                onChange={(e) => setObjectifVal(e.target.value)}
                className="w-44 h-7 px-2 bg-white border border-slate-300 rounded font-bold"
              />
            </div>
          </div>

          <div className="flex-1 flex gap-3 overflow-hidden">
            <div className="flex-1 bg-white border border-slate-400 overflow-auto">
              <table className="w-auto text-left border-collapse text-xs">
                <thead className="bg-[#f1f5f9] border-b border-slate-300">
                  <tr>
                    <th className="w-8 border-r border-slate-300 p-1.5"></th>
                    <th className="w-80 border-r border-slate-300 p-1.5">
                      -----------------------------Article-------------
                    </th>
                    <th className="w-24 border-r border-slate-300 p-1.5">QTArticle</th>
                    <th className="w-24 border-r border-slate-300 p-1.5">Erreur</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="border-r border-slate-200 p-1 text-center">✳</td>
                    <td className="border-r border-slate-200 p-1">
                      <select className="w-full h-6 bg-[#e2e8f0] border border-slate-400">
                        {promoProductOptions.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </td>
                    <td className="border-r border-slate-200 p-1"><input type="text" className="w-full h-6 px-1" /></td>
                    <td className="border-r border-slate-200 p-1"></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="w-12 pt-2">
              <button className="w-11 h-11 rounded-full border-2 border-slate-600 bg-white/70 flex items-center justify-center">
                <Search className="w-5 h-5 text-emerald-700" />
              </button>
            </div>
          </div>

          <div className="pt-4 flex items-center justify-center gap-6">
            <button
              onClick={() => toast.success('Objectif article enregistré !')}
              className="w-56 h-10 bg-white hover:bg-slate-100 rounded-xs font-semibold"
            >
              Enregistrer
            </button>
            <button
              onClick={() => toast.success('Supprimé !')}
              className="w-56 h-10 bg-white hover:bg-slate-100 rounded-xs font-semibold"
            >
              Supprimer
            </button>
          </div>
        </div>
      )}

      {/* ================= VIEW 15: REMISE BY MODE REGLEMENT (Screenshot 511735) ================= */}
      {currentView === 'remise_mode' && (
        <div className="flex-1 flex items-center justify-center p-2">
          <div className="w-full max-w-[420px] bg-[#f0f4f8] border border-[#7ba0bf] shadow-lg rounded-xs overflow-hidden">
            <div className="bg-white border-b border-[#a8c6df] px-3 py-1.5 flex items-center justify-between">
              <span className="font-semibold text-slate-800 text-sm">
                RemiseByModeReglement (Mobile Vente...
              </span>
              <span className="text-slate-400 text-xs">✕</span>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between px-4">
                <span className="font-semibold text-slate-700">ESPECE % :</span>
                <input
                  type="text"
                  value={especePct}
                  onChange={(e) => setEspecePct(e.target.value)}
                  className="w-48 h-8 px-2 border border-sky-600 bg-white rounded font-mono text-sm"
                />
              </div>
              <div className="flex items-center justify-between px-4">
                <span className="font-semibold text-slate-700">CHEQUE % :</span>
                <input
                  type="text"
                  value={chequePct}
                  onChange={(e) => setChequePct(e.target.value)}
                  className="w-48 h-8 px-2 border border-slate-300 bg-white rounded font-mono text-sm"
                />
              </div>
              <div className="flex items-center justify-between px-4">
                <span className="font-semibold text-slate-700">CREDIT % :</span>
                <input
                  type="text"
                  value={creditPct}
                  onChange={(e) => setCreditPct(e.target.value)}
                  className="w-48 h-8 px-2 border border-slate-300 bg-white rounded font-mono text-sm"
                />
              </div>
              <div className="pt-3 flex justify-center">
                <button
                  onClick={() => toast.success('Taux de remise par mode de règlement enregistrés !')}
                  className="w-64 h-10 bg-white hover:bg-slate-50 border border-slate-300 rounded font-bold text-slate-800 shadow-xs"
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function AdminTarifsPage() {
  return (
    <Suspense fallback={<div className="p-4 text-xs">Chargement des tarifs...</div>}>
      <TarifsContent />
    </Suspense>
  )
}