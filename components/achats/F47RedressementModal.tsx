'use client'

import React, { useState, useMemo, useEffect } from 'react'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  Scale,
  Calendar,
  X,
  Printer,
  FileSpreadsheet,
  Plus,
  Trash2,
  Edit3,
  Save,
  RotateCcw,
  Search,
  ArrowLeft,
  ChevronFirst,
  ChevronLeft,
  ChevronRight,
  ChevronLast,
  FileText,
  Boxes,
  Layers,
  UserCheck,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount, formatDate } from '@/lib/utils'
import {
  executeRedressementRecapQuery,
  CONTROLEURS_DANONE_NADOR,
  SEED_REDRESSEMENTS_ENTETES,
  type T47RedressementEntete,
  type T47RedressementDetail,
  type RedressementSummaryResult,
} from '@/lib/msAccessRedressementEngine'
import { useLiveSystemUsers, useLiveEmballages } from '@/lib/use-live-master-data'
import { resolveEmballageDisplayAbbreviation, findEmballageRecord } from '@/lib/user-emballages'

interface F47RedressementModalProps {
  isOpen: boolean
  onClose: () => void
  initialMode?: 'saisie' | 'recap'
}

export default function F47RedressementModal({
  isOpen,
  onClose,
  initialMode = 'recap',
}: F47RedressementModalProps) {
  // Mode actif : 'saisie' (Formulaire F47) ou 'recap' (État de Redressement F471)
  const [activeScreen, setActiveScreen] = useState<'saisie' | 'recap'>(initialMode)

  // Liste des bons de redressement enregistrés
  const [records, setRecords] = useState<T47RedressementEntete[]>(SEED_REDRESSEMENTS_ENTETES)
  const [currentIndex, setCurrentIndex] = useState<number>(0)
  const [isEditing, setIsEditing] = useState<boolean>(false)

  useEffect(() => {
    let active = true
    fetch('/api/sync-warehouse-modals?kind=redressements', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && Array.isArray(json?.data) && json.data.length > 0) {
          setRecords(json.data)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const persistRedressements = (nextRecords: T47RedressementEntete[]) => {
    void fetch('/api/sync-warehouse-modals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'redressements', data: nextRecords }),
    })
      .then(() => {
        window.dispatchEvent(new CustomEvent('salges_stock_daily_updated'))
      })
      .catch(() => {})
  }

  // Filtres pour l'état récapitulatif (Image 2)
  const [dateDebut, setDateDebut] = useState('01/11/2026')
  const [dateFin, setDateFin] = useState('04/11/2026')
  const [selectedControleur, setSelectedControleur] = useState<string>('')
  const liveEmballages = useLiveEmballages(false)

  const redressEmballageFields = useMemo(
    () =>
      (
        [
          { field: 'corbielle', code: '250', fallbackNom: 'C.PLF' },
          { field: 'caisier', code: '200', fallbackNom: 'D40 HAUT' },
          { field: 'casier32', code: '100', fallbackNom: 'CASIER 24' },
          { field: 'casierTetra', code: '251', fallbackNom: 'Casier Tetra' },
          { field: 'casierSquarer', code: '252', fallbackNom: 'PALETTE EN BOIS' },
          { field: 'autreCasier', code: '335', fallbackNom: 'C. A LAIT' },
        ] as const
      ).map((item) => {
        const rec = findEmballageRecord(item.code, liveEmballages)
        return {
          field: item.field,
          abreviation: resolveEmballageDisplayAbbreviation(item.code, liveEmballages),
          nom: rec?.nom || item.fallbackNom,
        }
      }),
    [liveEmballages]
  )
  const liveUsers = useLiveSystemUsers()
  const controleursOptions = useMemo(() => {
    const byCode = new Map<string, { code: string; nom: string }>()
    CONTROLEURS_DANONE_NADOR.forEach((c) => byCode.set(c.code, c))
    liveUsers.forEach((u) => {
      const code = u.sellerCode || u.username
      if (code && !byCode.has(code)) {
        byCode.set(code, { code, nom: u.fullName || u.username })
      }
    })
    return Array.from(byCode.values())
  }, [liveUsers])

  // Bon actuellement sélectionné pour la saisie (Image 1)
  const currentRecord: T47RedressementEntete = useMemo(() => {
    if (records.length === 0) {
      return {
        nBon: 'RED-2026-001',
        dateRed: '04/11/2026',
        codePersonnel: 'CTRL-01',
        nomControleur: 'MOHAMED EL AMRAOUI',
        corbielle: 0,
        caisier: 0,
        casier32: 0,
        casierTetra: 0,
        casierSquarer: 0,
        autreCasier: 0,
        valider: false,
        lignes: [],
      }
    }
    return records[Math.min(currentIndex, records.length - 1)]
  }, [records, currentIndex])

  // État du formulaire en cours d'édition
  const [formData, setFormData] = useState<T47RedressementEntete>(currentRecord)

  // Synchronisation lors de la navigation
  React.useEffect(() => {
    setFormData(currentRecord)
    setIsEditing(false)
  }, [currentRecord])

  // Résultat du rapport d'état de redressement selon la requête SQL MS Access
  const recapResult: RedressementSummaryResult = useMemo(() => {
    return executeRedressementRecapQuery(records, {
      dateDebut,
      dateFin,
      controleur: selectedControleur || undefined,
    })
  }, [records, dateDebut, dateFin, selectedControleur])

  // Gestion de la navigation entre les bons
  const handleFirst = () => setCurrentIndex(0)
  const handlePrev = () => setCurrentIndex((prev) => Math.max(0, prev - 1))
  const handleNext = () => setCurrentIndex((prev) => Math.min(records.length - 1, prev + 1))
  const handleLast = () => setCurrentIndex(records.length - 1)

  // Actions CRUD de saisie (F47)
  const handleNouveau = () => {
    const nextNum = records.length + 1
    const newBon: T47RedressementEntete = {
      nBon: `RED-2026-${String(nextNum).padStart(3, '0')}`,
      dateRed: '04/11/2026',
      codePersonnel: CONTROLEURS_DANONE_NADOR[0].code,
      nomControleur: CONTROLEURS_DANONE_NADOR[0].nom,
      corbielle: 0,
      caisier: 0,
      casier32: 0,
      casierTetra: 0,
      casierSquarer: 0,
      autreCasier: 0,
      valider: false,
      lignes: [
        {
          nBon: `RED-2026-${String(nextNum).padStart(3, '0')}`,
          codeArticle: 'C1035',
          designation: 'LP SALIM ELO 47CL',
          codeFamille: 'C1035',
          famille: 'LAIT PASTEURISE',
          prixUnitaire: 3.40,
          prixUnitaireVente: 3.70,
          qteRed: 10,
        },
      ],
    }
    setFormData(newBon)
    setIsEditing(true)
  }

  const handleAjouterLigne = () => {
    setFormData((prev) => ({
      ...prev,
      lignes: [
        ...prev.lignes,
        {
          nBon: prev.nBon,
          codeArticle: 'C2001',
          designation: 'JAMILA GRENADINE',
          codeFamille: 'C2001',
          famille: 'JAMILA',
          prixUnitaire: 2.20,
          prixUnitaireVente: 2.50,
          qteRed: 1,
        },
      ],
    }))
  }

  const handleSupprimerLigne = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      lignes: prev.lignes.filter((_, i) => i !== index),
    }))
  }

  const handleValider = () => {
    const existingIndex = records.findIndex((r) => r.nBon === formData.nBon)
    let nextRecords: T47RedressementEntete[]
    if (existingIndex >= 0) {
      nextRecords = [...records]
      nextRecords[existingIndex] = { ...formData, valider: true }
      setRecords(nextRecords)
    } else {
      nextRecords = [...records, { ...formData, valider: true }]
      setRecords(nextRecords)
      setCurrentIndex(records.length)
    }
    persistRedressements(nextRecords)
    setIsEditing(false)
    toast.success(`Bon de redressement ${formData.nBon} enregistré avec succès !`)
  }

  const handleSupprimerBon = async () => {
    if (await salgesConfirm(`Confirmez-vous la suppression du bon ${formData.nBon} ?`, { variant: 'danger' })) {
      const filtered = records.filter((r) => r.nBon !== formData.nBon)
      setRecords(filtered)
      persistRedressements(filtered)
      setCurrentIndex(0)
      toast.info(`Bon ${formData.nBon} supprimé`)
    }
  }

  // Export Excel du rapport récapitulatif
  const handleExportExcel = () => {
    try {
      const data = [
        ['DÉPOSITAIRE DANONE NADOR - ÉTAT DE REDRESSEMENT DE STOCK'],
        [`Période : Du ${recapResult.dateDebut} Au ${recapResult.dateFin}`],
        [`Contrôleur : ${recapResult.controleur || 'Tous les contrôleurs'}`],
        [],
        ['Code Famille', 'Famille', 'Quantité', 'Valeur (Prix Achat DH)', 'Valeur (Prix Vente DH)', 'Écart / Marge (DH)'],
        ...recapResult.lignes.map((l) => [
          l.codeFamille,
          l.famille,
          l.qte,
          l.val,
          l.valv,
          l.ecartValeur,
        ]),
        [],
        ['TOTAL', '', recapResult.totalQte, recapResult.totalVal, recapResult.totalValv, recapResult.totalEcart],
      ]

      const ws = XLSX.utils.aoa_to_sheet(data)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Redressement_Stock')

      const fileName = `Etat_Redressement_Stock_${recapResult.dateDebut.replace(/\//g, '-')}_au_${recapResult.dateFin.replace(/\//g, '-')}.xlsx`
      XLSX.writeFile(wb, fileName)
      toast.success(`Fichier exporté avec succès : ${fileName}`)
    } catch (err: any) {
      toast.error("Erreur lors de l'export Excel", { description: err?.message })
    }
  }

  const handlePrint = () => {
    window.print()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* ======================= EN-TÊTE SUPÉRIEUR ======================= */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 text-white px-5 py-3 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/10 rounded-lg backdrop-blur-xs">
              <Scale className="w-5 h-5 text-blue-200" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight flex items-center gap-2">
                {activeScreen === 'saisie'
                  ? 'Gestion des Bons de Redressement de Stock'
                  : 'État Récapitulatif de Redressement de Stock'}
                <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-blue-500/30 text-blue-100 border border-blue-400/20">
                  Dépositaire Danone Nador
                </span>
              </h2>
              <p className="text-xs text-blue-100/90 font-medium">
                {activeScreen === 'saisie'
                  ? 'Saisie des écarts d’inventaire matière et mouvements de régularisation des emballages'
                  : 'Rapport périodique officiel de valorisation aux prix d’achat et de vente groupé par famille'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Basculeur d'écrans Saisie vs Rapport */}
            <div className="flex items-center bg-white/10 rounded-lg p-0.5 border border-white/20">
              <button
                type="button"
                onClick={() => setActiveScreen('recap')}
                className={`px-3 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                  activeScreen === 'recap'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-blue-100 hover:text-white'
                }`}
              >
                📊 État Récapitulatif
              </button>
              <button
                type="button"
                onClick={() => setActiveScreen('saisie')}
                className={`px-3 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                  activeScreen === 'saisie'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-blue-100 hover:text-white'
                }`}
              >
                📝 Saisie des Bons
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-blue-100 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
              title="Fermer la fenêtre"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* =================== ÉCRAN 1 : ÉTAT RÉCAPITULATIF (IMAGES 2 & 3) ========= */}
        {/* ========================================================================= */}
        {activeScreen === 'recap' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-50">
            {/* Barre de filtres (Image 2 : ETAT DE REDRESSEMENT DE STOCK) */}
            <div className="bg-slate-100/90 border-b border-slate-200 px-6 py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-6">
                  {/* Date Début */}
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-700 whitespace-nowrap">
                      Date Début :
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={dateDebut}
                        onChange={(e) => setDateDebut(e.target.value)}
                        placeholder="jj/mm/aaaa"
                        className="w-32 px-2.5 py-1.5 text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none shadow-2xs text-center"
                      />
                      <Calendar className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-2.5 pointer-events-none" />
                    </div>
                  </div>

                  {/* Date Fin */}
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-700 whitespace-nowrap">
                      Date Fin :
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={dateFin}
                        onChange={(e) => setDateFin(e.target.value)}
                        placeholder="jj/mm/aaaa"
                        className="w-32 px-2.5 py-1.5 text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none shadow-2xs text-center"
                      />
                      <Calendar className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-2.5 pointer-events-none" />
                    </div>
                  </div>

                  {/* Contrôleur */}
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-700 whitespace-nowrap">
                      Contrôleur :
                    </label>
                    <select
                      value={selectedControleur}
                      onChange={(e) => setSelectedControleur(e.target.value)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-blue-500 min-w-[200px]"
                    >
                      <option value="">-- Tous les Contrôleurs --</option>
                      {controleursOptions.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} : {c.nom}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Boutons d'action (Imprimer, Export Excel, Fermer) */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-bold shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Printer className="w-4 h-4 text-slate-600" />
                    <span>Imprimer</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-bold shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    <span>Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-bold shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span>Fermer</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Corps du rapport (Image 3 : R47 ETAT DE REDRESSEMENT DE STOCK) */}
            <div className="flex-1 min-h-0 overflow-y-auto p-6">
              <div className="bg-white border border-slate-300 shadow-md rounded-lg p-6 max-w-4xl mx-auto printable-report print:p-0 print:border-none print:shadow-none">
                {/* En-tête officiel du rapport */}
                <div className="border-b-2 border-black pb-3 mb-4 flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-black uppercase text-slate-900 tracking-wider">
                      =NomSoc() : Dépositaire Danone Nador
                    </h3>
                    <p className="text-xs text-slate-600">
                      Gestion des Inventaires &amp; Ajustements Matière
                    </p>
                  </div>
                  <div className="text-right">
                    <h2 className="text-base font-black text-blue-900 uppercase">
                      ETAT DE REDRESSEMENT DE STOCK
                    </h2>
                    <p className="text-xs font-bold text-slate-800">
                      Du : <u>{recapResult.dateDebut}</u> &nbsp;&nbsp; Au : <u>{recapResult.dateFin}</u>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Contrôleur : <strong>{recapResult.controleur || 'Tous les contrôleurs'}</strong>
                    </p>
                  </div>
                </div>

                {/* Tableau groupé par CodeFamille (Requête SQL MS Access) */}
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse border border-black">
                    <thead>
                      <tr className="bg-slate-100 text-black uppercase font-bold border-b border-black text-center text-[11px]">
                        <th className="border border-black p-2 text-left min-w-[200px]">
                          Article / Famille (CodeFamille)
                        </th>
                        <th className="border border-black p-2 text-right w-24">
                          Qte
                        </th>
                        <th className="border border-black p-2 text-right w-36 bg-blue-50/50">
                          Valeur (Prix Achat)
                        </th>
                        <th className="border border-black p-2 text-right w-36 bg-emerald-50/50">
                          Valeur (Prix Vente)
                        </th>
                        <th className="border border-black p-2 text-right w-32 bg-slate-50">
                          Écart / Marge
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black font-medium">
                      {recapResult.lignes.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-8 text-center text-slate-500 italic">
                            Aucun mouvement de redressement pour cette sélection
                          </td>
                        </tr>
                      ) : (
                        recapResult.lignes.map((ligne) => (
                          <tr key={ligne.codeFamille} className="hover:bg-slate-50">
                            <td className="border border-black p-2 font-bold text-slate-900">
                              <span className="font-mono text-blue-900 mr-2">[{ligne.codeFamille}]</span>
                              <span>{ligne.famille}</span>
                            </td>
                            <td className="border border-black p-2 text-right font-mono font-bold text-slate-800">
                              {ligne.qte}
                            </td>
                            <td className="border border-black p-2 text-right font-mono font-bold text-blue-900 bg-blue-50/20">
                              {formatAmount(ligne.val)}
                            </td>
                            <td className="border border-black p-2 text-right font-mono font-bold text-emerald-900 bg-emerald-50/20">
                              {formatAmount(ligne.valv)}
                            </td>
                            <td className="border border-black p-2 text-right font-mono text-slate-700 bg-slate-50/30">
                              {formatAmount(ligne.ecartValeur)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {/* Pied d'état : =Somme([val]) & =Somme([valv]) */}
                    <tfoot>
                      <tr className="bg-slate-200 font-black text-black border-t-2 border-black">
                        <td className="border border-black p-2 text-right uppercase">
                          TOTAL GÉNÉRAL :
                        </td>
                        <td className="border border-black p-2 text-right font-mono">
                          {recapResult.totalQte}
                        </td>
                        <td className="border border-black p-2 text-right font-mono bg-blue-100 text-blue-950 text-xs">
                          {formatAmount(recapResult.totalVal)}
                        </td>
                        <td className="border border-black p-2 text-right font-mono bg-emerald-100 text-emerald-950 text-xs">
                          {formatAmount(recapResult.totalValv)}
                        </td>
                        <td className="border border-black p-2 text-right font-mono bg-slate-300 text-slate-950 text-xs">
                          {formatAmount(recapResult.totalEcart)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Cadre des Visas & Signatures */}
                <div className="grid grid-cols-3 gap-4 pt-8 mt-6 border-t-2 border-black text-center text-xs">
                  <div className="border border-black p-2.5 h-20 flex flex-col justify-between">
                    <span className="font-bold underline uppercase text-[10px]">Visa Contrôleur</span>
                  </div>
                  <div className="border border-black p-2.5 h-20 flex flex-col justify-between">
                    <span className="font-bold underline uppercase text-[10px]">Visa Gestionnaire Stock</span>
                  </div>
                  <div className="border border-black p-2.5 h-20 flex flex-col justify-between">
                    <span className="font-bold underline uppercase text-[10px]">Visa Direction Dépositaire</span>
                  </div>
                </div>

                <div className="mt-4 text-center text-[10px] text-slate-500 italic">
                  Édition générée automatiquement par SALGES DESKTOP • Récapitulatif des Redressements
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* =================== ÉCRAN 2 : SAISIE DES BONS (IMAGE 1 : REDRESSEMENT) == */}
        {/* ========================================================================= */}
        {activeScreen === 'saisie' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-100">
            {/* Barre de sélection et champs d'en-tête du bon */}
            <div className="bg-white border-b border-slate-200 px-6 py-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* N° Bon */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    N° Bon :
                  </label>
                  <input
                    type="text"
                    value={formData.nBon}
                    disabled={!isEditing}
                    onChange={(e) => setFormData({ ...formData, nBon: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs font-mono font-bold bg-amber-50 border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Date */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Date :
                  </label>
                  <input
                    type="text"
                    value={formData.dateRed}
                    disabled={!isEditing}
                    onChange={(e) => setFormData({ ...formData, dateRed: e.target.value })}
                    placeholder="jj/mm/aaaa"
                    className="w-full px-3 py-1.5 text-xs font-bold bg-amber-50 border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-blue-500 text-center"
                  />
                </div>

                {/* Contrôleur */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Contrôleur :
                  </label>
                  <select
                    value={formData.codePersonnel}
                    disabled={!isEditing}
                    onChange={(e) => {
                      const c = controleursOptions.find((x) => x.code === e.target.value)
                      setFormData({
                        ...formData,
                        codePersonnel: e.target.value,
                        nomControleur: c?.nom || e.target.value,
                      })
                    }}
                    className="w-full px-3 py-1.5 text-xs font-bold bg-cyan-50 border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {controleursOptions.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} : {c.nom}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Tableau des lignes d'articles du Bon (Image 1 Subform) */}
            <div className="flex-1 min-h-0 overflow-y-auto p-6">
              <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden flex flex-col mb-4">
                <div className="bg-blue-600 text-white px-4 py-2 flex items-center justify-between text-xs font-bold">
                  <div className="flex items-center gap-2">
                    <Boxes className="w-4 h-4" />
                    <span>Lignes du Bon de Redressement</span>
                  </div>
                  {isEditing && (
                    <button
                      type="button"
                      onClick={handleAjouterLigne}
                      className="px-2.5 py-1 bg-white/20 hover:bg-white/30 text-white rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Ajouter Ligne</span>
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 uppercase font-black tracking-wider border-b border-slate-300 text-[11px]">
                        <th className="p-2 border-r border-slate-200 min-w-[240px]">Article</th>
                        <th className="p-2 border-r border-slate-200 text-right w-32 bg-amber-50 text-amber-900">
                          Prix Unitaire (Achat)
                        </th>
                        <th className="p-2 border-r border-slate-200 text-right w-32 bg-emerald-50 text-emerald-900">
                          Prix Vente
                        </th>
                        <th className="p-2 border-r border-slate-200 text-right w-36 bg-blue-50 text-blue-900">
                          Quantité (en Unité)
                        </th>
                        <th className="p-2 border-r border-slate-200 text-right w-32 font-black text-slate-800">
                          Total Val (DH)
                        </th>
                        {isEditing && <th className="p-2 w-12 text-center">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-medium">
                      {formData.lignes.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-6 text-center text-slate-500 italic">
                            Aucun article dans ce bon. Cliquez sur &quot;Ajouter Ligne&quot; pour commencer.
                          </td>
                        </tr>
                      ) : (
                        formData.lignes.map((ligne, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="p-2 border-r border-slate-200 font-bold text-slate-800">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={ligne.designation}
                                  onChange={(e) => {
                                    const val = e.target.value
                                    const updated = [...formData.lignes]
                                    updated[idx].designation = val
                                    setFormData({ ...formData, lignes: updated })
                                  }}
                                  className="w-full px-2 py-1 text-xs bg-amber-50/50 border border-slate-300 rounded font-medium"
                                />
                              ) : (
                                <span>{ligne.designation}</span>
                              )}
                            </td>
                            <td className="p-2 border-r border-slate-200 text-right font-mono">
                              {formatAmount(ligne.prixUnitaire)}
                            </td>
                            <td className="p-2 border-r border-slate-200 text-right font-mono text-emerald-700">
                              {formatAmount(ligne.prixUnitaireVente)}
                            </td>
                            <td className="p-2 border-r border-slate-200 text-right font-mono font-bold text-blue-900">
                              {isEditing ? (
                                <input
                                  type="number"
                                  value={ligne.qteRed}
                                  onChange={(e) => {
                                    const val = Number(e.target.value)
                                    const updated = [...formData.lignes]
                                    updated[idx].qteRed = val
                                    setFormData({ ...formData, lignes: updated })
                                  }}
                                  className="w-24 px-2 py-1 text-xs text-right bg-blue-50 border border-slate-300 rounded font-bold"
                                />
                              ) : (
                                <span>{ligne.qteRed}</span>
                              )}
                            </td>
                            <td className="p-2 border-r border-slate-200 text-right font-mono font-bold text-slate-900">
                              {formatAmount(ligne.qteRed * ligne.prixUnitaire)}
                            </td>
                            {isEditing && (
                              <td className="p-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleSupprimerLigne(idx)}
                                  className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                                  title="Supprimer la ligne"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Cadre des Emballages associés (Image 1 en bas) */}
              <div className="bg-white border border-slate-300 rounded-lg p-4 shadow-2xs">
                <h4 className="text-xs font-bold text-slate-800 uppercase mb-3 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-indigo-600" />
                  <span>Régularisation des Emballages Consignés</span>
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-xs">
                  {redressEmballageFields.map((embField) => (
                    <div key={embField.field}>
                      <label
                        title={embField.nom}
                        className="block text-[11px] font-bold text-slate-600 mb-1 truncate"
                      >
                        {embField.abreviation} :
                      </label>
                      <input
                        type="number"
                        value={formData[embField.field]}
                        disabled={!isEditing}
                        title={`${embField.nom} (${embField.abreviation})`}
                        onChange={(e) =>
                          setFormData({ ...formData, [embField.field]: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-1 text-xs font-mono font-bold bg-slate-50 border border-slate-300 rounded text-center"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Barre de navigation et boutons d'actions (Image 1 en bas) */}
            <div className="bg-slate-200 border-t border-slate-300 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
              {/* Navigation des enregistrements */}
              <div className="flex items-center gap-1.5 text-xs text-slate-700 font-bold">
                <span>Enr :</span>
                <button
                  type="button"
                  onClick={handleFirst}
                  disabled={currentIndex === 0 || isEditing}
                  className="p-1 bg-white hover:bg-slate-100 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
                  title="Premier"
                >
                  <ChevronFirst className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={currentIndex === 0 || isEditing}
                  className="p-1 bg-white hover:bg-slate-100 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
                  title="Précédent"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 py-0.5 bg-white border border-slate-300 rounded font-mono">
                  {records.length > 0 ? currentIndex + 1 : 0}
                </span>
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={currentIndex >= records.length - 1 || isEditing}
                  className="p-1 bg-white hover:bg-slate-100 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
                  title="Suivant"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleLast}
                  disabled={currentIndex >= records.length - 1 || isEditing}
                  className="p-1 bg-white hover:bg-slate-100 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
                  title="Dernier"
                >
                  <ChevronLast className="w-3.5 h-3.5" />
                </button>
                <span className="text-slate-500 font-medium">sur {records.length}</span>
              </div>

              {/* Boutons d'action (Ajouter, Modifier, Supprimer, Valider, Annuler, Fermer) */}
              <div className="flex items-center gap-2">
                {!isEditing ? (
                  <>
                    <button
                      type="button"
                      onClick={handleNouveau}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-bold shadow-2xs flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Ajouter</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-md text-xs font-bold shadow-2xs flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Modifier</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSupprimerBon}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-md text-xs font-bold shadow-2xs flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Supprimer</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleValider}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold shadow-2xs flex items-center gap-1 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Valider</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFormData(currentRecord)
                        setIsEditing(false)
                      }}
                      className="px-3 py-1.5 bg-slate-400 hover:bg-slate-500 text-white rounded-md text-xs font-bold shadow-2xs flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Annuler</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-md text-xs font-bold cursor-pointer"
                >
                  <span>Fermer</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pied de page informatif */}
        <div className="bg-slate-100 border-t border-slate-200 px-5 py-2 flex items-center justify-between text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
            <span>
              Module Redressements de Stock • Connecté au traitement journalier Situation Matière
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-500">
            Entêtes &amp; Détails Redressements
          </span>
        </div>
      </div>
    </div>
  )
}

