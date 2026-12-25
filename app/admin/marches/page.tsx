'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import {
  Briefcase,
  Plus,
  Save,
  Printer,
  Calendar,
  Building2,
  FileText,
  DollarSign,
  Search,
  CheckCircle,
  Clock,
  ArrowRight,
  TrendingDown,
} from 'lucide-react'
import { ALL_SALGES_AGENCIES } from '@/lib/user-agencies'

interface MarcheItem {
  id: string
  numMarche: string
  clientNom: string
  objet: string
  dateDebut: string
  dateFin: string
  montantGlobalHT: number
  tauxRetenueGarantie: number // e.g. 7% or 10%
  totalLivreHT: number
  statut: 'ACTIF' | 'CLOTURE' | 'EN_COURS'
}

interface BlMarche {
  id: string
  numBL: string
  marcheId: string
  date: string
  article: string
  qte: number
  prixUnitHT: number
  totalHT: number
}

const DEFAULT_MARCHES: MarcheItem[] = [
  {
    id: 'm-01',
    numMarche: 'MP-2026/04-CHU',
    clientNom: 'CENTRE HOSPITALIER UNIVERSITAIRE (CHU)',
    objet: 'Fourniture régulière de produits laitiers et yaourts diététiques',
    dateDebut: '2026-01-01',
    dateFin: '2026-12-31',
    montantGlobalHT: 450000.0,
    tauxRetenueGarantie: 7.0,
    totalLivreHT: 185400.0,
    statut: 'ACTIF',
  },
  {
    id: 'm-02',
    numMarche: 'CONV-2026/12-ENS',
    clientNom: 'CITÉ UNIVERSITAIRE & FOYER SCOLAIRE',
    objet: 'Approvisionnement hebdomadaire lait pasteurisé et dérivés',
    dateDebut: '2026-09-01',
    dateFin: '2027-06-30',
    montantGlobalHT: 280000.0,
    tauxRetenueGarantie: 10.0,
    totalLivreHT: 94250.0,
    statut: 'ACTIF',
  },
  {
    id: 'm-03',
    numMarche: 'MP-2025/18-FAR',
    clientNom: 'INTENDANCE MILITAIRE FAR',
    objet: 'Fourniture de produits frais et dérivés laitiers',
    dateDebut: '2025-01-01',
    dateFin: '2025-12-31',
    montantGlobalHT: 600000.0,
    tauxRetenueGarantie: 10.0,
    totalLivreHT: 600000.0,
    statut: 'CLOTURE',
  },
]

const DEFAULT_BLS_MARCHE: BlMarche[] = [
  { id: 'bl-1', numBL: 'BLM-0084', marcheId: 'm-01', date: '2026-10-24', article: 'LP SALIM ELO 47CL', qte: 1500, prixUnitHT: 3.65, totalHT: 5475 },
  { id: 'bl-2', numBL: 'BLM-0085', marcheId: 'm-01', date: '2026-10-25', article: 'NATURE 110G', qte: 2200, prixUnitHT: 1.85, totalHT: 4070 },
  { id: 'bl-3', numBL: 'BLM-0086', marcheId: 'm-02', date: '2026-10-26', article: 'SALIM 1L ENTIER', qte: 800, prixUnitHT: 8.2, totalHT: 6560 },
]

function MarchesPublicsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabParam = (searchParams.get('tab') as 'bl' | 'garantie' | 'decomptes') || 'bl'
  const [activeMarcheTab, setActiveMarcheTab] = useState<'bl' | 'garantie' | 'decomptes'>(tabParam)

  useEffect(() => {
    if (tabParam === 'bl' || tabParam === 'garantie' || tabParam === 'decomptes') {
      setActiveMarcheTab(tabParam)
    }
  }, [tabParam])
  const [marches, setMarches] = useState<MarcheItem[]>(DEFAULT_MARCHES)
  const [selectedMarcheId, setSelectedMarcheId] = useState<string>('m-01')
  const [bls, setBls] = useState<BlMarche[]>(DEFAULT_BLS_MARCHE)
  const [search, setSearch] = useState('')
  const [showNewMarcheModal, setShowNewMarcheModal] = useState(false)

  // New marché form state
  const [newNum, setNewNum] = useState('')
  const [newClient, setNewClient] = useState('')
  const [newObjet, setNewObjet] = useState('')
  const [newMontant, setNewMontant] = useState('')
  const [newRetenue, setNewRetenue] = useState('7')

  const selectedMarche = useMemo(() => {
    return marches.find((m) => m.id === selectedMarcheId) || marches[0]
  }, [marches, selectedMarcheId])

  const marcheBLs = useMemo(() => {
    return bls.filter((b) => b.marcheId === selectedMarche?.id)
  }, [bls, selectedMarche])

  const resteALivrer = useMemo(() => {
    if (!selectedMarche) return 0
    return Math.max(0, selectedMarche.montantGlobalHT - selectedMarche.totalLivreHT)
  }, [selectedMarche])

  const retenueGarantieDH = useMemo(() => {
    if (!selectedMarche) return 0
    return (selectedMarche.totalLivreHT * selectedMarche.tauxRetenueGarantie) / 100
  }, [selectedMarche])

  const netAPayerMarche = useMemo(() => {
    if (!selectedMarche) return 0
    return selectedMarche.totalLivreHT - retenueGarantieDH
  }, [selectedMarche, retenueGarantieDH])

  const handleCreateMarche = () => {
    if (!newNum || !newClient) {
      toast.error('Veuillez renseigner le N° de Marché et le client')
      return
    }
    const created: MarcheItem = {
      id: 'm-' + Date.now(),
      numMarche: newNum,
      clientNom: newClient,
      objet: newObjet || 'Convention de fourniture',
      dateDebut: new Date().toISOString().split('T')[0],
      dateFin: '2027-12-31',
      montantGlobalHT: parseFloat(newMontant) || 100000,
      tauxRetenueGarantie: parseFloat(newRetenue) || 7,
      totalLivreHT: 0,
      statut: 'ACTIF',
    }
    setMarches([created, ...marches])
    setSelectedMarcheId(created.id)
    setShowNewMarcheModal(false)
    toast.success(`Marché ${created.numMarche} enregistré avec succès !`)
  }

  return (
    <div className="flex flex-col h-full bg-[#f1f5f9] font-sans select-none text-slate-800 text-xs">
      {/* Top Banner */}
      <div className="bg-[#0f3b60] text-white px-4 py-2 flex items-center justify-between shadow-xs border-b border-[#0c2f4d]">
        <div className="flex items-center gap-3">
          <Briefcase className="h-4 w-4 text-sky-300" />
          <span className="font-bold text-sm tracking-wide">
            Marchés Publics & Conventions
          </span>
          <span className="px-2 py-0.5 rounded bg-[#1e4d74] text-sky-100 text-[11px] font-semibold">
            {activeMarcheTab === 'garantie'
              ? 'Vue Retenue Garantie'
              : activeMarcheTab === 'decomptes'
                ? 'Vue Décomptes Provisoires'
                : 'Suivi BLs HT'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowNewMarcheModal(true)}
          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-xs transition flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Nouveau Marché / Convention</span>
        </button>
      </div>

      {/* Main Container */}
      <div className="flex-1 p-3 flex gap-3 overflow-hidden">
        {/* Left Column: Marches List */}
        <div className="w-96 bg-white rounded border border-slate-300 shadow-2xs flex flex-col overflow-hidden">
          <div className="p-2.5 bg-[#f8fafc] border-b border-slate-200">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Rechercher marché ou client..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-2.5 py-1.5 border border-slate-300 rounded text-xs"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {marches
              .filter(
                (m) =>
                  m.numMarche.toLowerCase().includes(search.toLowerCase()) ||
                  m.clientNom.toLowerCase().includes(search.toLowerCase())
              )
              .map((m) => {
                const isSel = m.id === selectedMarcheId
                const pct = Math.min(100, Math.round((m.totalLivreHT / m.montantGlobalHT) * 100))
                return (
                  <div
                    key={m.id}
                    onClick={() => setSelectedMarcheId(m.id)}
                    className={`p-3 cursor-pointer transition ${
                      isSel ? 'bg-sky-50 border-l-4 border-sky-600' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-mono font-bold text-sky-900">{m.numMarche}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          m.statut === 'ACTIF'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {m.statut}
                      </span>
                    </div>

                    <div className="font-semibold text-xs text-slate-800 line-clamp-1">{m.clientNom}</div>

                    <div className="mt-2 space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <span>Consommation :</span>
                        <span className="font-bold text-slate-700">
                          {m.totalLivreHT.toLocaleString('fr-FR')} / {m.montantGlobalHT.toLocaleString('fr-FR')} DH
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-sky-600 h-full rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )
              })}
          </div>
        </div>

        {/* Right Column: Active Marché Details & BL Deliveries */}
        <div className="flex-1 flex flex-col gap-3 overflow-y-auto">
          {/* Overview Card */}
          {selectedMarche && (
            <div className="bg-white p-4 rounded border border-slate-300 shadow-2xs space-y-3">
              <div className="flex justify-between items-start border-b border-slate-200 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-base font-black text-sky-900">
                      {selectedMarche.numMarche}
                    </span>
                    <span className="bg-sky-100 text-sky-800 font-bold px-2 py-0.5 rounded text-[11px]">
                      RG: {selectedMarche.tauxRetenueGarantie}%
                    </span>
                  </div>
                  <div className="font-bold text-slate-800 text-sm mt-0.5">
                    {selectedMarche.clientNom}
                  </div>
                  <p className="text-slate-500 text-xs mt-1">{selectedMarche.objet}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      toast.info(`Impression Décompte Provisoire ${selectedMarche.numMarche}...`)
                    }
                    className="px-3 py-1.5 border border-slate-300 hover:bg-slate-100 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5 text-slate-600" />
                    <span>Imprimer Décompte</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      toast.success(`Facture Marché générée pour ${selectedMarche.clientNom} !`)
                    }
                    className="px-3 py-1.5 bg-sky-700 hover:bg-sky-800 text-white rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Générer Facture Marché</span>
                  </button>
                </div>
              </div>

              {/* Financial KPIs */}
              <div className="grid grid-cols-4 gap-3 pt-1">
                <div className="bg-slate-50 p-2.5 rounded border border-slate-200">
                  <span className="text-[10px] text-slate-500 block font-semibold">
                    Montant Engagé HT :
                  </span>
                  <span className="text-base font-black text-slate-900">
                    {selectedMarche.montantGlobalHT.toLocaleString('fr-FR')} DH
                  </span>
                </div>
                <div className="bg-sky-50 p-2.5 rounded border border-sky-100">
                  <span className="text-[10px] text-sky-700 block font-semibold">
                    Total Livré (BLs) :
                  </span>
                  <span className="text-base font-black text-sky-900">
                    {selectedMarche.totalLivreHT.toLocaleString('fr-FR')} DH
                  </span>
                </div>
                <div className="bg-emerald-50 p-2.5 rounded border border-emerald-100">
                  <span className="text-[10px] text-emerald-700 block font-semibold">
                    Reste à Livrer :
                  </span>
                  <span className="text-base font-black text-emerald-800">
                    {resteALivrer.toLocaleString('fr-FR')} DH
                  </span>
                </div>
                <div className="bg-amber-50 p-2.5 rounded border border-amber-100">
                  <span className="text-[10px] text-amber-700 block font-semibold">
                    Retenue Garantie ({selectedMarche.tauxRetenueGarantie}%) :
                  </span>
                  <span className="text-base font-black text-amber-800">
                    {retenueGarantieDH.toLocaleString('fr-FR')} DH
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Deliveries on Contract (BLs) Table */}
          <div className="bg-white rounded border border-slate-300 shadow-2xs overflow-hidden flex flex-col flex-1">
            <div className="bg-[#f8fafc] px-3 py-2 border-b border-slate-200 flex items-center justify-between font-bold text-slate-700">
              <span>Bons de Livraison rattachés au Marché</span>
              <button
                type="button"
                onClick={() => router.push('/admin/sales?mode=fournisseur')}
                className="text-xs text-sky-700 hover:text-sky-900 font-bold flex items-center gap-1"
              >
                <span>➕ Saisir BL Vente Marché</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#f1f5f9] text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="py-1.5 px-3 text-left font-bold">N° BL Marché</th>
                  <th className="py-1.5 px-3 text-left font-bold">Date Livraison</th>
                  <th className="py-1.5 px-3 text-left font-bold">Article Livré</th>
                  <th className="py-1.5 px-3 text-right font-bold">Quantité</th>
                  <th className="py-1.5 px-3 text-right font-bold">Prix Unitaire HT</th>
                  <th className="py-1.5 px-3 text-right font-bold">Montant Total HT</th>
                  <th className="py-1.5 px-3 text-center font-bold">Attestation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {marcheBLs.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50 transition">
                    <td className="py-2 px-3 font-mono font-bold text-sky-800">{b.numBL}</td>
                    <td className="py-2 px-3">{b.date}</td>
                    <td className="py-2 px-3 font-semibold text-slate-800">{b.article}</td>
                    <td className="py-2 px-3 text-right font-bold">{b.qte} U</td>
                    <td className="py-2 px-3 text-right font-mono">{b.prixUnitHT.toFixed(2)} DH</td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                      {b.totalHT.toFixed(2)} DH
                    </td>
                    <td className="py-2 px-3 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        Service Fait ✓
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal: New Marché */}
      {showNewMarcheModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-2 sm:p-4">
          <div className="w-full max-w-[480px] max-h-[90dvh] bg-white rounded-md shadow-2xl border border-slate-300 overflow-hidden flex flex-col">
            <div className="bg-[#0f3b60] text-white px-4 py-2 font-bold text-xs flex items-center justify-between">
              <span>Créer Nouveau Marché Public / Convention</span>
              <button
                type="button"
                onClick={() => setShowNewMarcheModal(false)}
                className="text-white hover:text-red-300 font-bold"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">N° de Marché :</label>
                <input
                  type="text"
                  placeholder="ex: MP-2026/09-COMMUNE"
                  value={newNum}
                  onChange={(e) => setNewNum(e.target.value)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1 text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Client Institutionnel :</label>
                <input
                  type="text"
                  placeholder="Nom de l'établissement ou collectivité"
                  value={newClient}
                  onChange={(e) => setNewClient(e.target.value)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1 text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Objet du Marché :</label>
                <textarea
                  rows={2}
                  placeholder="Description des prestations et livraisons..."
                  value={newObjet ?? ''}
                  onChange={(e) => setNewObjet(e.target.value)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Montant Global HT (DH) :</label>
                  <input
                    type="number"
                    placeholder="250000"
                    value={newMontant}
                    onChange={(e) => setNewMontant(e.target.value)}
                    className="w-full border border-slate-300 rounded px-2.5 py-1 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Retenue Garantie (%) :</label>
                  <input
                    type="number"
                    value={newRetenue}
                    onChange={(e) => setNewRetenue(e.target.value)}
                    className="w-full border border-slate-300 rounded px-2.5 py-1 text-xs font-bold"
                  />
                </div>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewMarcheModal(false)}
                className="px-4 py-1.5 border border-slate-300 bg-white rounded text-xs font-semibold"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleCreateMarche}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold"
              >
                Enregistrer Marché
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function MarchesPublicsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-slate-500 font-sans">
          Chargement des Marchés Publics...
        </div>
      }
    >
      <MarchesPublicsContent />
    </Suspense>
  )
}

