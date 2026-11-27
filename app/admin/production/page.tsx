'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import {
  Factory,
  Plus,
  Save,
  Printer,
  Calendar,
  Building,
  RotateCcw,
  CheckCircle2,
  Trash2,
  FileSpreadsheet,
  Layers,
  ArrowRight,
  TrendingUp,
} from 'lucide-react'
import { ALL_SALGES_AGENCIES } from '@/lib/user-agencies'
import { useLiveAgencies, useLiveArticles, mergeStringOptions } from '@/lib/use-live-master-data'

interface MatiereItem {
  id: string
  code: string
  designation: string
  unite: string
  qteRecommandee: number
  qteReelle: number
  prixUnitaire: number
  total: number
}

interface ProductionOrder {
  id: string
  numOF: string
  date: string
  agence: string
  produitFiniCode: string
  produitFiniNom: string
  qteProduite: number
  coutTotalMP: number
  fraisProduction: number
  coutRevientUnitaire: number
  statut: 'VALIDE' | 'BROUILLON'
}

const PRODUITS_FINIS = [
  { code: '1070', nom: 'DANONE MAX 250G', coutEstime: 1.85 },
  { code: '1080', nom: 'DANONE A BOIRE 170G', coutEstime: 1.6 },
  { code: '1100', nom: 'ACTIMEL PROTECT 100G', coutEstime: 2.75 },
  { code: '1141', nom: 'ASSIRI 440G', coutEstime: 2.4 },
  { code: '1160', nom: 'JAMILA GRENADINE 165G', coutEstime: 1.55 },
  { code: '1300', nom: 'COEUR DE LAIT NATURE 90G', coutEstime: 2.1 },
]

const DEFAULT_MATIERES: MatiereItem[] = [
  { id: '1', code: 'MP-001', designation: 'Lait Cru Collecté (Litres)', unite: 'L', qteRecommandee: 250, qteReelle: 250, prixUnitaire: 4.8, total: 1200 },
  { id: '2', code: 'MP-002', designation: 'Poudre de Lait Écrémé (Kg)', unite: 'KG', qteRecommandee: 15, qteReelle: 15, prixUnitaire: 38.0, total: 570 },
  { id: '3', code: 'MP-003', designation: 'Sucre Cristallisé Raffiné (Kg)', unite: 'KG', qteRecommandee: 20, qteReelle: 20, prixUnitaire: 6.5, total: 130 },
  { id: '4', code: 'MP-004', designation: 'Ferments Lactiques Danone (Doses)', unite: 'DOSE', qteRecommandee: 2, qteReelle: 2, prixUnitaire: 145.0, total: 290 },
  { id: '5', code: 'EMB-001', designation: 'Pots Plastique 250G + Opercule', unite: 'U', qteRecommandee: 1000, qteReelle: 1000, prixUnitaire: 0.35, total: 350 },
]

function ProductionContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get('tab') || 'bom'
  const [selectedAgency, setSelectedAgency] = useState('027:ABDELAILAH BOUKATCHA')
  const liveAgencies = useLiveAgencies()
  const { articles: liveArticles } = useLiveArticles()
  const agenciesOptions = useMemo(
    () => mergeStringOptions(liveAgencies.allAgencies, ALL_SALGES_AGENCIES, selectedAgency),
    [liveAgencies.allAgencies, selectedAgency]
  )
  const finishedProductsOptions = useMemo(() => {
    const byCode = new Map<string, { code: string; nom: string; coutEstime: number }>()
    PRODUITS_FINIS.forEach((p) => byCode.set(p.code, p))
    liveArticles.forEach((a) => {
      if (!byCode.has(a.ref)) {
        byCode.set(a.ref, {
          code: a.ref,
          nom: a.designation,
          coutEstime: a.pu || 0,
        })
      }
    })
    return Array.from(byCode.values())
  }, [liveArticles])
  const [dateProduction, setDateProduction] = useState(new Date().toISOString().split('T')[0])
  const [selectedPF, setSelectedPF] = useState(PRODUITS_FINIS[0].code)
  const [qteProduite, setQteProduite] = useState<number>(1000)
  const [fraisFixes, setFraisFixes] = useState<number>(250)
  const [matieres, setMatieres] = useState<MatiereItem[]>(DEFAULT_MATIERES)
  const [activeTab, setActiveTab] = useState<'saisie' | 'historique'>(
    tabParam === 'history' || tabParam === 'pmp' ? 'historique' : 'saisie'
  )

  useEffect(() => {
    if (tabParam === 'history' || tabParam === 'pmp') {
      setActiveTab('historique')
    } else if (tabParam === 'bom') {
      setActiveTab('saisie')
    }
  }, [tabParam])

  const [historique, setHistorique] = useState<ProductionOrder[]>([
    {
      id: 'of-01',
      numOF: 'OF-2026-089',
      date: '2026-10-25',
      agence: '027:ABDELAILAH BOUKATCHA',
      produitFiniCode: '1070',
      produitFiniNom: 'DANONE MAX 250G',
      qteProduite: 2500,
      coutTotalMP: 6350,
      fraisProduction: 500,
      coutRevientUnitaire: 2.74,
      statut: 'VALIDE',
    },
    {
      id: 'of-02',
      numOF: 'OF-2026-088',
      date: '2026-10-24',
      agence: '027:ABDELAILAH BOUKATCHA',
      produitFiniCode: '1160',
      produitFiniNom: 'JAMILA GRENADINE 165G',
      qteProduite: 1800,
      coutTotalMP: 3820,
      fraisProduction: 350,
      coutRevientUnitaire: 2.31,
      statut: 'VALIDE',
    },
  ])

  // Total cost calculations
  const totalMP = useMemo(() => {
    return matieres.reduce((sum, item) => sum + item.total, 0)
  }, [matieres])

  const coutTotalGlobal = useMemo(() => {
    return totalMP + (Number(fraisFixes) || 0)
  }, [totalMP, fraisFixes])

  const pmpUnitaire = useMemo(() => {
    if (!qteProduite || qteProduite <= 0) return 0
    return coutTotalGlobal / qteProduite
  }, [coutTotalGlobal, qteProduite])

  const handleUpdateQteReelle = (id: string, qte: number) => {
    setMatieres((prev) =>
      prev.map((m) =>
        m.id === id
          ? { ...m, qteReelle: qte, total: Math.round(qte * m.prixUnitaire * 100) / 100 }
          : m
      )
    )
  }

  const handleValiderProduction = () => {
    const pf = finishedProductsOptions.find((p) => p.code === selectedPF)
    const newOF: ProductionOrder = {
      id: 'of-' + Date.now(),
      numOF: 'OF-2026-' + Math.floor(100 + Math.random() * 900),
      date: dateProduction,
      agence: selectedAgency,
      produitFiniCode: selectedPF,
      produitFiniNom: pf ? pf.nom : 'Article',
      qteProduite,
      coutTotalMP: totalMP,
      fraisProduction: fraisFixes,
      coutRevientUnitaire: pmpUnitaire,
      statut: 'VALIDE',
    }

    setHistorique([newOF, ...historique])
    toast.success(
      `Ordre de fabrication ${newOF.numOF} validé ! Stock PF crédité (+${qteProduite} U) et Coût PMP actualisé à ${pmpUnitaire.toFixed(2)} DH.`
    )
    setActiveTab('historique')
  }

  return (
    <div className="flex flex-col h-full bg-[#f1f5f9] font-sans select-none text-slate-800 text-xs">
      {/* Top Banner / Window Frame Header */}
      <div className="bg-[#0f3b60] text-white px-4 py-2 flex items-center justify-between shadow-xs border-b border-[#0c2f4d]">
        <div className="flex items-center gap-3">
          <Factory className="h-4 w-4 text-sky-300" />
          <span className="font-bold text-sm tracking-wide">
            Module Production & Approvisionnement
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('saisie')}
            className={`px-3 py-1 rounded text-xs font-bold transition cursor-pointer ${
              activeTab === 'saisie' ? 'bg-sky-600 text-white shadow-xs' : 'bg-[#1e4d74] text-slate-200 hover:bg-[#255d8a]'
            }`}
          >
            ➕ Saisie Ordre de Fabrication (OF)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('historique')}
            className={`px-3 py-1 rounded text-xs font-bold transition cursor-pointer ${
              activeTab === 'historique' ? 'bg-sky-600 text-white shadow-xs' : 'bg-[#1e4d74] text-slate-200 hover:bg-[#255d8a]'
            }`}
          >
            📜 Historique & Suivi PMP
          </button>
        </div>
      </div>

      {activeTab === 'saisie' ? (
        <div className="flex-1 p-4 flex flex-col gap-3 overflow-y-auto">
          {/* OF Header Panel */}
          <div className="bg-white p-3 rounded border border-slate-300 shadow-2xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700">Agence / Dépôt :</span>
                <select
                  value={selectedAgency}
                  onChange={(e) => setSelectedAgency(e.target.value)}
                  className="bg-white border border-slate-300 rounded px-2.5 py-1 text-xs font-bold"
                >
                  {agenciesOptions.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700">Date Production :</span>
                <input
                  type="date"
                  value={dateProduction}
                  onChange={(e) => setDateProduction(e.target.value)}
                  className="bg-white border border-slate-300 rounded px-2 py-1 text-xs font-bold"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700">Produit Fini (PF) :</span>
                <select
                  value={selectedPF}
                  onChange={(e) => setSelectedPF(e.target.value)}
                  className="bg-white border border-slate-300 rounded px-2.5 py-1 text-xs font-bold text-sky-900"
                >
                  {finishedProductsOptions.map((pf) => (
                    <option key={pf.code} value={pf.code}>
                      {pf.code} - {pf.nom}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700">Quantité Produite :</span>
                <input
                  type="number"
                  min="1"
                  value={qteProduite}
                  onChange={(e) => setQteProduite(Math.max(1, parseInt(e.target.value) || 0))}
                  className="w-24 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-bold text-right"
                />
                <span className="text-slate-500 font-semibold">Unités</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-700">Frais Généraux / MOD (DH) :</span>
              <input
                type="number"
                min="0"
                value={fraisFixes}
                onChange={(e) => setFraisFixes(parseFloat(e.target.value) || 0)}
                className="w-24 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-bold text-right"
              />
            </div>
          </div>

          {/* Table: Nomenclature des Matières Premières & Consommations */}
          <div className="bg-white rounded border border-slate-300 shadow-2xs overflow-hidden flex flex-col flex-1">
            <div className="bg-[#f8fafc] px-3 py-2 border-b border-slate-300 flex items-center justify-between font-bold text-slate-700">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-sky-700" />
                <span>Nomenclature & Matières Premières Consommées (BOM Débit Stock)</span>
              </div>
              <span className="text-xs text-sky-800 font-mono">
                {matieres.length} composant(s) requis
              </span>
            </div>

            <div className="flex-1 overflow-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-[#f1f5f9] text-slate-700 border-b border-slate-300">
                  <tr>
                    <th className="py-1.5 px-3 text-left font-bold w-24">Code MP</th>
                    <th className="py-1.5 px-3 text-left font-bold">Désignation Matière Première / Emballage</th>
                    <th className="py-1.5 px-2 text-center font-bold w-16">Unité</th>
                    <th className="py-1.5 px-3 text-right font-bold w-32">Qté Norme</th>
                    <th className="py-1.5 px-3 text-right font-bold w-36 bg-amber-50">Qté Réelle Consommée</th>
                    <th className="py-1.5 px-3 text-right font-bold w-28">Prix Unitaire</th>
                    <th className="py-1.5 px-3 text-right font-bold w-32">Total Ligne (DH)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matieres.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition">
                      <td className="py-2 px-3 font-mono font-bold text-slate-600">{item.code}</td>
                      <td className="py-2 px-3 font-semibold text-slate-800">{item.designation}</td>
                      <td className="py-2 px-2 text-center text-slate-500 font-bold">{item.unite}</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-500">{item.qteRecommandee}</td>
                      <td className="py-2 px-3 text-right bg-amber-50/50">
                        <input
                          type="number"
                          step="0.1"
                          value={item.qteReelle}
                          onChange={(e) => handleUpdateQteReelle(item.id, parseFloat(e.target.value) || 0)}
                          className="w-24 border border-amber-300 rounded px-1.5 py-0.5 text-right font-bold text-xs"
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-700">
                        {item.prixUnitaire.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-slate-900 font-mono">
                        {item.total.toFixed(2)} DH
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cost Summary Footer */}
            <div className="bg-[#f8fafc] border-t border-slate-300 p-3 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-6">
                <div>
                  <span className="text-slate-500 block text-[10px]">Total Matières Premières :</span>
                  <span className="text-sm font-bold text-slate-800">{totalMP.toFixed(2)} DH</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Frais Généraux / MOD :</span>
                  <span className="text-sm font-bold text-slate-800">{fraisFixes.toFixed(2)} DH</span>
                </div>
                <div className="border-l border-slate-300 pl-4">
                  <span className="text-slate-500 block text-[10px]">Coût Total du Lot :</span>
                  <span className="text-base font-black text-sky-900">{coutTotalGlobal.toFixed(2)} DH</span>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded">
                  <span className="text-emerald-800 block text-[10px] font-bold">
                    Nouveau PMP Unitaire Produit Fini :
                  </span>
                  <span className="text-base font-black text-emerald-700">
                    {pmpUnitaire.toFixed(3)} DH / Unité
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleValiderProduction}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-xs flex items-center gap-2 shadow-xs transition cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  <span>Valider OF & Mettre à jour Stock/PMP</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* History Tab */
        <div className="flex-1 p-4 flex flex-col gap-3 overflow-y-auto">
          <div className="bg-white rounded border border-slate-300 shadow-2xs overflow-hidden flex flex-col flex-1">
            <div className="bg-[#f8fafc] px-3 py-2 border-b border-slate-300 flex items-center justify-between font-bold text-slate-700">
              <span>Journal des Ordres de Fabrication Validés</span>
              <span className="text-xs text-slate-500">{historique.length} ordre(s) au total</span>
            </div>

            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#f1f5f9] text-slate-700 border-b border-slate-300">
                <tr>
                  <th className="py-1.5 px-3 text-left font-bold">N° OF</th>
                  <th className="py-1.5 px-3 text-left font-bold">Date</th>
                  <th className="py-1.5 px-3 text-left font-bold">Agence</th>
                  <th className="py-1.5 px-3 text-left font-bold">Produit Fini</th>
                  <th className="py-1.5 px-3 text-right font-bold">Qté Produite</th>
                  <th className="py-1.5 px-3 text-right font-bold">Coût MP (DH)</th>
                  <th className="py-1.5 px-3 text-right font-bold">Coût PMP Unitaire</th>
                  <th className="py-1.5 px-3 text-center font-bold">Statut</th>
                  <th className="py-1.5 px-3 text-center font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historique.map((of) => (
                  <tr key={of.id} className="hover:bg-slate-50 transition">
                    <td className="py-2 px-3 font-mono font-bold text-sky-800">{of.numOF}</td>
                    <td className="py-2 px-3">{of.date}</td>
                    <td className="py-2 px-3 text-slate-600">{of.agence}</td>
                    <td className="py-2 px-3 font-semibold text-slate-800">{of.produitFiniNom}</td>
                    <td className="py-2 px-3 text-right font-bold">{of.qteProduite} U</td>
                    <td className="py-2 px-3 text-right font-mono">{of.coutTotalMP.toFixed(2)}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                      {of.coutRevientUnitaire.toFixed(3)} DH
                    </td>
                    <td className="py-2 px-3 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        {of.statut}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => toast.info(`Impression du rapport OF ${of.numOF}...`)}
                        className="px-2.5 py-1 border border-slate-300 rounded hover:bg-slate-100 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <Printer className="h-3 w-3 text-slate-600" />
                        <span>Imprimer</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export default function ProductionPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-slate-500 font-sans">
          Chargement du module Production &amp; PMP...
        </div>
      }
    >
      <ProductionContent />
    </Suspense>
  )
}

