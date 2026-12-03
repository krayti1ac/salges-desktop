'use client'

import React, { useState, useMemo, useEffect, useRef } from 'react'
import {
  Printer,
  FileSpreadsheet,
  Code,
  Search,
  ChevronLeft,
  Calendar,
  Layers,
  Target,
  ShoppingCart,
  Percent,
  CheckCircle2,
  AlertTriangle,
  ArrowRightLeft,
  Store,
  DollarSign,
  Plus,
  Save,
  Trash2,
  RotateCcw,
  Check,
  X,
  Lock,
  Unlock,
  ChevronFirst,
  ChevronLast,
  ChevronRight,
  Eye,
  Info,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { SEED_T00_FAMILLES, loadT00FamillesFromStorage } from '@/lib/msAccessFamillesEngine'
import { useLiveArticles } from '@/lib/use-live-master-data'
import {
  T70ObjectifAgenceEntete,
  T70ObjectifAgenceDetail,
  T70ObjectifAgenceRecord,
  F70FormState,
  loadObjectifsAgenceFromStorage,
  saveObjectifsAgenceToStorage,
  recalculerTotauxObjectifAgence,
  validateMoisFormat,
  formatMoisLabel,
  buildZanneeMois,
  resolveFamilleName,
  executeR70ValidationQuery,
} from '@/lib/msAccessObjectifAgenceEngine'
import { F70EditionObjectifAgenceDialog } from '@/components/admin/F70EditionObjectifAgenceDialog'

export interface F70ObjectifAgenceAccessFormProps {
  initialMois?: string
  onClose?: () => void
}

const accessRaisedBtnStyle: React.CSSProperties = {
  backgroundColor: '#f4f3ee',
  backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #ece9d8 100%)',
  border: '1px solid #7c7c7c',
  borderRadius: '3px',
  boxShadow:
    'inset 1px 1px 0px rgba(255, 255, 255, 0.95), inset -1px -1px 0px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.12)',
  fontFamily: 'Tahoma, Arial, sans-serif',
  transition: 'all 0.1s ease-in-out',
}

const sunkenInputStyle: React.CSSProperties = {
  borderTop: '2px solid #404040',
  borderLeft: '2px solid #404040',
  borderRight: '1px solid #ffffff',
  borderBottom: '1px solid #ffffff',
  boxShadow: 'inset 1px 1px 0px #808080',
  fontFamily: 'Tahoma, Arial, sans-serif',
}

const MONTH_NAMES = [
  { num: '01', label: '01 - Janvier' },
  { num: '02', label: '02 - Février' },
  { num: '03', label: '03 - Mars' },
  { num: '04', label: '04 - Avril' },
  { num: '05', label: '05 - Mai' },
  { num: '06', label: '06 - Juin' },
  { num: '07', label: '07 - Juillet' },
  { num: '08', label: '08 - Août' },
  { num: '09', label: '09 - Septembre' },
  { num: '10', label: '10 - Octobre' },
  { num: '11', label: '11 - Novembre' },
  { num: '12', label: '12 - Décembre' },
]

export function F70ObjectifAgenceAccessForm({
  initialMois,
  onClose,
}: F70ObjectifAgenceAccessFormProps) {
  // 1. Liste complète des enregistrements [T70-Objectif Agence Entete] x Détails
  const [records, setRecords] = useState<T70ObjectifAgenceRecord[]>([])
  const [currentIndex, setCurrentIndex] = useState<number>(0)

  // 2. Machine d'état VBA (preparation_ecran)
  const [formState, setFormState] = useState<F70FormState>('Load')

  // 3. Brouillon d'édition en cours
  const [draftEntete, setDraftEntete] = useState<T70ObjectifAgenceEntete | null>(null)
  const [draftDetails, setDraftDetails] = useState<T70ObjectifAgenceDetail[]>([])

  // 4. Sélection rapide (ListeParNuméro)
  const [selectedSearchMois, setSelectedSearchMois] = useState<string>('')

  // 5. Index de navigation dans le sous-formulaire
  const [activeDetailRowIndex, setActiveDetailRowIndex] = useState<number>(0)

  // 6. Modals & Vues
  const [viewMode, setViewMode] = useState<'form' | 'preview'>('form')
  const [showValidationModal, setShowValidationModal] = useState<boolean>(false)
  const [showEditionDialog, setShowEditionDialog] = useState<boolean>(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false)

  // 7. Paramètres du Modal Validation Agence (Screen 2: [F70 Validation objectif Agence])
  const [valAnnee, setValAnnee] = useState<number>(new Date().getFullYear())
  const [valMoisNum, setValMoisNum] = useState<string>(
    String(new Date().getMonth() + 1).padStart(2, '0')
  )

  const moisInputRef = useRef<HTMLInputElement>(null)

  // Initialisation au chargement (Form_Load)
  useEffect(() => {
    const loaded = loadObjectifsAgenceFromStorage()
    setRecords(loaded)

    // Déterminer l'enregistrement de départ
    let startIndex = 0
    if (initialMois) {
      const idx = loaded.findIndex((r) => r.entete.Mois === initialMois)
      if (idx >= 0) startIndex = idx
    } else {
      // Par défaut, sélectionner le plus récent ou 202611
      const defaultIdx = loaded.findIndex((r) => r.entete.Mois === '202611')
      if (defaultIdx >= 0) startIndex = defaultIdx
      else if (loaded.length > 0) startIndex = loaded.length - 1
    }

    setCurrentIndex(startIndex)
    if (loaded[startIndex]) {
      setDraftEntete({ ...loaded[startIndex].entete })
      setDraftDetails([...loaded[startIndex].details])
      setSelectedSearchMois(loaded[startIndex].entete.Mois)
    }
    setFormState('Affichage')
  }, [initialMois])

  // Synchronisation lors du chargement de l'enregistrement actif
  const { families: liveFamilies } = useLiveArticles()
  const famillesOptions = useMemo(() => {
    const byCode = new Map<string, { CodeFamille: string; Famille: string }>()
    SEED_T00_FAMILLES.forEach((f) =>
      byCode.set(f.CodeFamille, { CodeFamille: f.CodeFamille, Famille: f.Famille })
    )
    if (typeof window !== 'undefined') {
      loadT00FamillesFromStorage().forEach((f) => {
        if (f.CodeFamille && !byCode.has(f.CodeFamille)) {
          byCode.set(f.CodeFamille, { CodeFamille: f.CodeFamille, Famille: f.Famille })
        }
      })
    }
    liveFamilies.forEach((rawFam) => {
      const fam = String(rawFam || '').trim()
      if (
        fam &&
        !Array.from(byCode.values()).some(
          (f) => f.CodeFamille === fam || f.Famille.toLowerCase() === fam.toLowerCase()
        )
      ) {
        byCode.set(fam, { CodeFamille: fam, Famille: fam })
      }
    })
    return Array.from(byCode.values())
  }, [liveFamilies])

  const currentRecord: T70ObjectifAgenceRecord | undefined = records[currentIndex]

  useEffect(() => {
    if (formState === 'Affichage' && currentRecord) {
      setDraftEntete({ ...currentRecord.entete })
      setDraftDetails([...currentRecord.details])
      setSelectedSearchMois(currentRecord.entete.Mois)
      setActiveDetailRowIndex(0)
    }
  }, [currentIndex, currentRecord, formState])

  // Totaux calculés en direct pour le formulaire (recalcule automatique live)
  const liveTotals = useMemo(() => {
    return recalculerTotauxObjectifAgence(draftDetails)
  }, [draftDetails])

  // Validation Agence : ZanneeMois calculé pour le modal
  const zanneeMoisModal = useMemo(() => {
    return buildZanneeMois(valAnnee, valMoisNum)
  }, [valAnnee, valMoisNum])

  const targetValidationRecord = useMemo(() => {
    return records.find((r) => r.entete.Mois === zanneeMoisModal)
  }, [records, zanneeMoisModal])

  // ============================================================================
  // LOGIQUE DES ÉVÉNEMENTS VBA (preparation_ecran)
  // ============================================================================

  // 1. Bouton [Ajouter]
  const handleAjouter = () => {
    setFormState('Ajouter')
    const currentYear = new Date().getFullYear()
    const nextMonthNum = String(new Date().getMonth() + 1).padStart(2, '0')
    const proposedMois = `${currentYear}${nextMonthNum}`

    setDraftEntete({
      Mois: proposedMois,
      TValeurObjVte: 0,
      TValeurObjAchat: 0,
      Valider: false,
    })
    setDraftDetails([])
    setActiveDetailRowIndex(0)

    toast.info('Mode Création : Saisissez le mois au format AAAAMM et ajoutez les familles.')
    setTimeout(() => {
      moisInputRef.current?.focus()
    }, 100)
  }

  // 2. Bouton [Modifier]
  const handleModifier = () => {
    if (!draftEntete || !draftEntete.Mois) {
      toast.error('Commande [Modifier] indisponible actuellement !')
      return
    }

    // Contrôle VBA strict : If [valid].Value = True Then MsgBox MsgOBJAgence1: Exit Sub
    if (draftEntete.Valider) {
      toast.error(
        'Impossible de modifier un objectif validé ! Vous devez d\'abord le dévalider via le formulaire [Validation Objectif Agence].',
        { duration: 5000 }
      )
      return
    }

    setFormState('Modifier')
    toast.info(`Mode Modification : Vous pouvez ajuster les quantités et valeurs des familles pour le mois ${draftEntete.Mois}.`)
  }

  // 3. Bouton [Supprimer]
  const handleSupprimerClick = () => {
    if (!draftEntete || !draftEntete.Mois) {
      toast.error('Commande [Supprimer] indisponible actuellement !')
      return
    }

    // Contrôle VBA strict : If [valid].Value = True Then MsgBox MsgOBJAgence2: Exit Sub
    if (draftEntete.Valider) {
      toast.error(
        'Impossible de supprimer un objectif validé ! L\'objectif de cette agence est verrouillé.',
        { duration: 5000 }
      )
      return
    }

    setShowDeleteConfirm(true)
  }

  const confirmSupprimer = () => {
    if (!draftEntete) return
    const targetMois = draftEntete.Mois
    const filtered = records.filter((r) => r.entete.Mois !== targetMois)

    setRecords(filtered)
    saveObjectifsAgenceToStorage(filtered)
    setShowDeleteConfirm(false)

    toast.success(`Objectif Agence du mois ${targetMois} supprimé avec succès.`)

    if (filtered.length > 0) {
      const nextIdx = Math.max(0, currentIndex - 1)
      setCurrentIndex(nextIdx)
      setDraftEntete({ ...filtered[nextIdx].entete })
      setDraftDetails([...filtered[nextIdx].details])
    } else {
      setDraftEntete(null)
      setDraftDetails([])
    }
    setFormState('Affichage')
  }

  // 4. Bouton [Valider] (Enregistrer)
  const handleValiderEnregistrer = () => {
    if (!draftEntete || !draftEntete.Mois) {
      toast.error('Mois Invalide ! Format obligatoire : (AAAAMM)')
      return
    }

    const cleanMois = draftEntete.Mois.trim()
    if (!validateMoisFormat(cleanMois)) {
      toast.error('Mois Invalide ! Le format doit être composé de 6 chiffres AAAAMM (ex: 202611).')
      return
    }

    // Vérification de doublon lors de l'ajout
    if (formState === 'Ajouter') {
      const alreadyExists = records.some((r) => r.entete.Mois === cleanMois)
      if (alreadyExists) {
        toast.error(`Un objectif agence existe déjà pour le mois ${cleanMois} ! Choisissez un autre mois ou modifiez l'existant.`)
        return
      }
    }

    // Exécution équivalente des requêtes :
    // - R70 Obj Agence Calcul Mnt0
    // - R70 Obj Agence Calcul Mnt1
    // - R70 Obj Agence Calcul Mnt2
    const totals = recalculerTotauxObjectifAgence(draftDetails)

    const updatedEntete: T70ObjectifAgenceEntete = {
      Mois: cleanMois,
      TValeurObjVte: totals.TValeurObjVte,
      TValeurObjAchat: totals.TValeurObjAchat,
      Valider: draftEntete.Valider ?? false,
    }

    const updatedDetails: T70ObjectifAgenceDetail[] = draftDetails.map((d) => ({
      ...d,
      Mois: cleanMois,
      Famille: d.Famille || resolveFamilleName(d.CodeFamille),
    }))

    const newRecord: T70ObjectifAgenceRecord = {
      entete: updatedEntete,
      details: updatedDetails,
    }

    let updatedList: T70ObjectifAgenceRecord[]
    let newIdx = 0

    if (formState === 'Ajouter') {
      updatedList = [...records, newRecord].sort((a, b) => a.entete.Mois.localeCompare(b.entete.Mois))
      newIdx = updatedList.findIndex((r) => r.entete.Mois === cleanMois)
    } else {
      updatedList = records.map((r) => (r.entete.Mois === cleanMois ? newRecord : r))
      newIdx = updatedList.findIndex((r) => r.entete.Mois === cleanMois)
    }

    setRecords(updatedList)
    saveObjectifsAgenceToStorage(updatedList)

    setCurrentIndex(newIdx >= 0 ? newIdx : 0)
    setDraftEntete(updatedEntete)
    setDraftDetails(updatedDetails)
    setSelectedSearchMois(cleanMois)
    setFormState('Affichage')

    toast.success(
      `Objectif Agence du mois ${cleanMois} calculé et enregistré avec succès (R70 Mnt0/1/2 exécutées).`
    )
  }

  // 5. Bouton [Annuler]
  const handleAnnuler = () => {
    if (currentRecord) {
      setDraftEntete({ ...currentRecord.entete })
      setDraftDetails([...currentRecord.details])
      setSelectedSearchMois(currentRecord.entete.Mois)
    } else {
      setDraftEntete(null)
      setDraftDetails([])
    }
    setFormState('Affichage')
    toast.info('Opération annulée. Retour au mode Affichage.')
  }

  // 6. Navigation Enregistrements Entête (Premier, Précédent, Suivant, Dernier)
  const handlePremier = () => {
    if (records.length === 0) return
    setCurrentIndex(0)
    setFormState('Affichage')
  }

  const handlePrecedent = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1)
      setFormState('Affichage')
    }
  }

  const handleSuivant = () => {
    if (currentIndex < records.length - 1) {
      setCurrentIndex(currentIndex + 1)
      setFormState('Affichage')
    }
  }

  const handleDernier = () => {
    if (records.length === 0) return
    setCurrentIndex(records.length - 1)
    setFormState('Affichage')
  }

  // 7. Recherche rapide par combo [ListeParNuméro] + Bouton [Affichage]
  const handleAffichageBySearch = () => {
    if (!selectedSearchMois) return
    const idx = records.findIndex((r) => r.entete.Mois === selectedSearchMois)
    if (idx >= 0) {
      setCurrentIndex(idx)
      setFormState('Affichage')
      toast.success(`Affichage de l'objectif agence pour le mois ${selectedSearchMois}`)
    } else {
      toast.error(`Aucun enregistrement trouvé pour le mois ${selectedSearchMois}`)
    }
  }

  // 8. Gestion des lignes de détails (Sous-formulaire)
  const handleUpdateDetailRow = (
    index: number,
    field: keyof T70ObjectifAgenceDetail,
    val: any
  ) => {
    if (isFormLocked) return
    setDraftDetails((prev) => {
      const copy = [...prev]
      const row = { ...copy[index], [field]: val }
      if (field === 'CodeFamille') {
        row.Famille = resolveFamilleName(val)
      }
      copy[index] = row
      return copy
    })
  }

  const handleAddDetailRow = () => {
    if (isFormLocked) return
    // Prendre la première famille disponible non encore présente
    const usedCodes = new Set(draftDetails.map((d) => d.CodeFamille))
    const available = famillesOptions.find((f) => !usedCodes.has(f.CodeFamille)) || famillesOptions[0]

    const newRow: T70ObjectifAgenceDetail = {
      Mois: draftEntete?.Mois || '',
      CodeFamille: available.CodeFamille,
      Famille: available.Famille,
      QteObj: 0,
      ValeurObjVte: 0,
      ValeurObjAchat: 0,
    }

    setDraftDetails((prev) => [...prev, newRow])
    setActiveDetailRowIndex(draftDetails.length)
  }

  const handleDeleteDetailRow = (index: number) => {
    if (isFormLocked) return
    setDraftDetails((prev) => prev.filter((_, idx) => idx !== index))
  }

  // 9. Exécution de la validation mensuelle (Screen 2: R70 Validation objectif Agence)
  const handleExecuteValidationModal = (targetVal: boolean) => {
    const res = executeR70ValidationQuery(records, zanneeMoisModal, targetVal)
    if (res.success) {
      setRecords(res.updatedRecords)
      // Si c'est l'enregistrement actuellement affiché, mettre à jour son état
      if (draftEntete && draftEntete.Mois === zanneeMoisModal) {
        setDraftEntete((prev) => prev ? { ...prev, Valider: targetVal } : null)
      }
      toast.success(res.message)
      setShowValidationModal(false)
    } else {
      toast.error(res.message)
    }
  }

  // 10. Export Excel
  const handleExportExcel = () => {
    if (!draftEntete) return
    const rows: Record<string, any>[] = draftDetails.map((r, i) => ({
      'N° Ordre': i + 1,
      'Mois': draftEntete.Mois,
      'Code Famille': r.CodeFamille,
      'Gamme / Famille': r.Famille,
      'Quantité Unité Statistique': r.QteObj,
      'Valeur Prix Vente (DH)': r.ValeurObjVte,
      'Valeur Prix Achat (DH)': r.ValeurObjAchat,
      'Statut Validation': draftEntete.Valider ? 'Validé' : 'Non Validé',
    }))

    rows.push({
      'N° Ordre': 'TOTAL',
      'Mois': draftEntete.Mois,
      'Code Famille': '—',
      'Gamme / Famille': 'TOTAL GÉNÉRAL AGENCE',
      'Quantité Unité Statistique': liveTotals.TQteObj,
      'Valeur Prix Vente (DH)': liveTotals.TValeurObjVte,
      'Valeur Prix Achat (DH)': liveTotals.TValeurObjAchat,
      'Statut Validation': draftEntete.Valider ? 'Validé' : 'Non Validé',
    })

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, `Obj_Agence_${draftEntete.Mois}`)
    XLSX.writeFile(wb, `Objectifs_Agence_${draftEntete.Mois}.xlsx`)
    toast.success('Fichier Excel exporté avec succès.')
  }

  // Verrouillage global des champs
  const isFormLocked =
    formState === 'Affichage' ||
    formState === 'Load' ||
    Boolean(draftEntete?.Valider && formState !== 'Ajouter')

  const isNavigationDisabled = formState === 'Ajouter' || formState === 'Modifier'
  const isValiderAnnulerEnabled = formState === 'Ajouter' || formState === 'Modifier'

  return (
    <div className="flex-1 flex flex-col bg-slate-50 font-sans select-none min-h-[640px]">
      {viewMode === 'form' ? (
        /* ======================================================================================== */
        /* VUE 1 : FORMULAIRE PRINCIPAL "OBJECTIF AGENCE" [F70-Objectif Agence Entete]               */
        /* ======================================================================================== */
        <div className="flex-1 flex flex-col p-3 max-w-6xl mx-auto w-full space-y-3">
          {/* Card Principale Modern Next.js avec en-tête bleu caractéristique Danone */}
          <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden flex flex-col">
            {/* Barre de titre et d'en-tête */}
            <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-md">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white/15 rounded-lg backdrop-blur-xs">
                  <Target className="w-5 h-5 text-yellow-300" />
                      </div>
                <div>
                  <h1 className="text-lg font-bold tracking-tight">Objectif Agence</h1>
                  <p className="text-xs text-blue-100 font-mono">
                    Gestion &amp; Saisie des Objectifs par Gamme
                  </p>
                      </div>
                    </div>

              {/* Bouton Fermer */}
              <button
                type="button"
                onClick={onClose}
                className="text-white/80 hover:text-white hover:bg-white/20 p-1.5 rounded-lg transition-colors cursor-pointer"
                title="Fermer le formulaire"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Barre de recherche rapide indépendante : ListeParNuméro + Affichage */}
            <div className="bg-blue-50 border-b border-blue-200 px-5 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-blue-900">Recherche rapide — Mois :</label>
                <select
                  value={selectedSearchMois}
                  onChange={(e) => setSelectedSearchMois(e.target.value)}
                  disabled={isNavigationDisabled}
                  className="bg-white text-slate-800 text-xs font-mono font-bold px-2.5 py-1 rounded-sm border border-blue-300 shadow-inner focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  {records.map((r) => (
                    <option key={r.entete.Mois} value={r.entete.Mois}>
                      {r.entete.Mois} {r.entete.Valider ? '(Validé 🔒)' : '(En cours)'}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAffichageBySearch}
                  disabled={isNavigationDisabled}
                  className="bg-yellow-400 hover:bg-yellow-300 active:bg-yellow-500 text-blue-950 font-bold text-xs px-3 py-1 rounded shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  Affichage
                </button>
              </div>
              <span className="text-[11px] font-mono text-blue-900/75">
                {records.length} période(s) enregistrée(s)
              </span>
            </div>

            {/* Bannière de statut et mode courant */}
            <div className="bg-slate-100 border-b border-slate-200 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <span className="font-semibold text-slate-700">État du formulaire :</span>
                {formState === 'Affichage' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold bg-blue-100 text-blue-800 border border-blue-200">
                    <Eye className="w-3.5 h-3.5" /> Affichage (Lecture)
                  </span>
                )}
                {formState === 'Ajouter' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
                    <Plus className="w-3.5 h-3.5" /> Création d'un nouvel objectif
                  </span>
                )}
                {formState === 'Modifier' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold bg-purple-100 text-purple-800 border border-purple-300">
                    <Save className="w-3.5 h-3.5" /> Modification en cours
                  </span>
                )}

                {/* Badge de validation */}
                {draftEntete?.Valider ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                    <Lock className="w-3 h-3 text-emerald-700" /> Validé & Verrouillé
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold bg-slate-200 text-slate-700 border border-slate-300">
                    <Unlock className="w-3 h-3 text-slate-600" /> Non validé (Éditable)
                  </span>
                )}
                    </div>

              {/* Raccourcis Outils : Modal Validation Agence + SQL Modal */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowValidationModal(true)}
                  className="inline-flex items-center gap-1 px-3 py-1 font-bold rounded-md bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer text-xs"
                >
                  <Lock className="w-3.5 h-3.5 text-yellow-300" />
                  <span>Validation Mensuelle</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowEditionDialog(true)}
                  className="inline-flex items-center gap-1 px-3 py-1 font-bold rounded-md bg-blue-700 hover:bg-blue-800 text-white shadow-xs transition-colors cursor-pointer text-xs"
                  title="Ouvrir le dialogue d'édition et l'état officiel imprimable"
                >
                  <Printer className="w-3.5 h-3.5 text-blue-200" />
                  <span>Édition & Impression</span>
                </button>


                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="inline-flex items-center gap-1 px-2.5 py-1 font-bold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-colors cursor-pointer text-xs"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>
                    </div>
                  </div>

            {/* Zone En-tête : Champ MOIS (AAAAMM) */}
            <div className="p-4 bg-slate-50/70 border-b border-slate-200">
              <div className="max-w-md bg-white p-3 rounded-lg border border-slate-300 shadow-2xs flex items-center gap-3">
                <label className="text-sm font-bold text-slate-800 tracking-wide uppercase">
                  Mois :
                </label>
                <div className="flex-1 flex items-center gap-2">
                  <input
                    ref={moisInputRef}
                    type="text"
                    maxLength={6}
                    value={draftEntete?.Mois || ''}
                    disabled={formState !== 'Ajouter'}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '')
                      setDraftEntete((prev) => (prev ? { ...prev, Mois: val } : null))
                    }}
                    placeholder="202611"
                    className="w-32 px-3 py-1 text-base font-mono font-bold text-center border-2 border-blue-600 bg-amber-50 text-slate-900 rounded-sm shadow-inner disabled:bg-slate-100 disabled:border-slate-300 disabled:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-xs font-semibold text-slate-500">(AAAAMM)</span>
                      </div>
                {draftEntete?.Mois && (
                  <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    {formatMoisLabel(draftEntete.Mois)}
                  </span>
                )}
                    </div>
                  </div>

            {/* Sous-Formulaire Grille des Détails : [T70-Objectif Agence Détails] */}
            <div className="flex-1 flex flex-col p-4 bg-white">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-blue-600" />
                  Objectifs par Famille de Produits (Sous-formulaire [Détails])
                </h2>
                {!isFormLocked && (
                  <button
                    type="button"
                    onClick={handleAddDetailRow}
                    className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded border border-blue-200 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter une Gamme
                  </button>
                )}
                    </div>

              {/* Table des Détails */}
              <div className="border border-slate-300 rounded-lg overflow-hidden shadow-2xs">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-blue-600 text-white font-bold text-left divide-x divide-blue-500">
                      <th className="py-2 px-3 w-10 text-center">#</th>
                      <th className="py-2 px-3 w-72">Gamme</th>
                      <th className="py-2 px-3 w-40 text-right">
                        Quantité en unité statistiques
                      </th>
                      <th className="py-2 px-3 w-44 text-right">Valeur Prix Vente</th>
                      <th className="py-2 px-3 w-44 text-right">Valeur Prix Achat</th>
                      {!isFormLocked && <th className="py-2 px-2 w-10 text-center">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {draftDetails.length === 0 ? (
                      <tr>
                        <td
                          colSpan={isFormLocked ? 5 : 6}
                          className="py-8 text-center text-slate-400 font-medium"
                        >
                          Aucune ligne d'objectif pour ce mois.
                          {!isFormLocked && (
                            <span className="block text-blue-600 font-bold mt-1">
                              Cliquez sur "+ Ajouter une Gamme" pour démarrer la saisie.
                            </span>
                          )}
                        </td>
                      </tr>
                    ) : (
                      draftDetails.map((row, index) => {
                        const isActive = activeDetailRowIndex === index
                        return (
                          <tr
                            key={index}
                            onClick={() => setActiveDetailRowIndex(index)}
                            className={`transition-colors divide-x divide-slate-100 ${
                              isActive ? 'bg-amber-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            {/* Sélecteur de ligne / Curseur Access */}
                            <td className="py-1 px-2 text-center font-mono text-[11px] text-slate-400">
                              {isActive ? '▶' : index + 1}
                            </td>

                            {/* Colonne 1 : Gamme (CodeFamille + Libellé) */}
                            <td className="py-1 px-2">
                              {isFormLocked ? (
                                <div className="font-semibold text-slate-800 py-1">
                                  <span className="font-mono text-slate-500 mr-1.5">
                                    [{row.CodeFamille}]
                                  </span>
                                  {row.Famille || resolveFamilleName(row.CodeFamille)}
                                      </div>
                              ) : (
                                <select
                                  value={row.CodeFamille}
                                  onChange={(e) =>
                                    handleUpdateDetailRow(index, 'CodeFamille', e.target.value)
                                  }
                                  className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                  {famillesOptions.map((f) => (
                                    <option key={f.CodeFamille} value={f.CodeFamille}>
                                      {f.Famille} ({f.CodeFamille})
                                    </option>
                                  ))}
                                </select>
                              )}
                            </td>

                            {/* Colonne 2 : Quantité en unité statistiques (QteObj) */}
                            <td className="py-1 px-2 text-right">
                              {isFormLocked ? (
                                <div className="font-mono font-bold text-slate-900 py-1">
                                  {formatAmount(row.QteObj)}
                                      </div>
                              ) : (
                                <input
                                  type="number"
                                  step="0.01"
                                  value={row.QteObj === 0 ? '' : row.QteObj}
                                  placeholder="0"
                                  onChange={(e) =>
                                    handleUpdateDetailRow(
                                      index,
                                      'QteObj',
                                      parseFloat(e.target.value) || 0
                                    )
                                  }
                                  className="w-full text-right font-mono font-bold px-2 py-1 bg-white border border-slate-300 rounded focus:bg-yellow-50 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                />
                              )}
                            </td>

                            {/* Colonne 3 : Valeur Prix Vente (ValeurObjVte DH) */}
                            <td className="py-1 px-2 text-right">
                              {isFormLocked ? (
                                <div className="font-mono font-bold text-emerald-900 py-1">
                                  {formatAmount(row.ValeurObjVte)} DH
                                      </div>
                              ) : (
                                <div className="relative flex items-center">
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={row.ValeurObjVte === 0 ? '' : row.ValeurObjVte}
                                    placeholder="0,00"
                                    onChange={(e) =>
                                      handleUpdateDetailRow(
                                        index,
                                        'ValeurObjVte',
                                        parseFloat(e.target.value) || 0
                                      )
                                    }
                                    className="w-full text-right font-mono font-bold px-2 py-1 pr-8 bg-white border border-slate-300 rounded focus:bg-emerald-50 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                  />
                                  <span className="absolute right-2 text-[10px] font-bold text-slate-400 pointer-events-none">
                                    DH
                                  </span>
                                      </div>
                              )}
                            </td>

                            {/* Colonne 4 : Valeur Prix Achat (ValeurObjAchat DH) */}
                            <td className="py-1 px-2 text-right">
                              {isFormLocked ? (
                                <div className="font-mono font-bold text-blue-900 py-1">
                                  {formatAmount(row.ValeurObjAchat)} DH
                                      </div>
                              ) : (
                                <div className="relative flex items-center">
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={row.ValeurObjAchat === 0 ? '' : row.ValeurObjAchat}
                                    placeholder="0,00"
                                    onChange={(e) =>
                                      handleUpdateDetailRow(
                                        index,
                                        'ValeurObjAchat',
                                        parseFloat(e.target.value) || 0
                                      )
                                    }
                                    className="w-full text-right font-mono font-bold px-2 py-1 pr-8 bg-white border border-slate-300 rounded focus:bg-blue-50 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                  />
                                  <span className="absolute right-2 text-[10px] font-bold text-slate-400 pointer-events-none">
                                    DH
                                  </span>
                                      </div>
                              )}
                            </td>

                            {/* Bouton de suppression de ligne */}
                            {!isFormLocked && (
                              <td className="py-1 px-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDetailRow(index)}
                                  className="text-red-500 hover:text-red-700 p-1 hover:bg-red-50 rounded transition-colors cursor-pointer"
                                  title="Supprimer cette gamme"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>

                {/* Barre de navigation Access interne au sous-formulaire */}
                <div className="bg-slate-100 border-t border-slate-200 px-3 py-1 flex items-center justify-between text-xs text-slate-600 font-mono">
                  <div className="flex items-center gap-1">
                    <span className="font-sans font-semibold">Enr :</span>
                    <button
                      type="button"
                      disabled={draftDetails.length === 0}
                      onClick={() => setActiveDetailRowIndex(0)}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                    >
                      |◀
                    </button>
                    <button
                      type="button"
                      disabled={activeDetailRowIndex <= 0}
                      onClick={() => setActiveDetailRowIndex(Math.max(0, activeDetailRowIndex - 1))}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                    >
                      ◀
                    </button>
                    <span className="px-2 font-bold text-blue-900">
                      {draftDetails.length > 0 ? activeDetailRowIndex + 1 : 0}
                    </span>
                    <button
                      type="button"
                      disabled={activeDetailRowIndex >= draftDetails.length - 1}
                      onClick={() =>
                        setActiveDetailRowIndex(
                          Math.min(draftDetails.length - 1, activeDetailRowIndex + 1)
                        )
                      }
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                    >
                      ▶
                    </button>
                    <button
                      type="button"
                      disabled={draftDetails.length === 0}
                      onClick={() => setActiveDetailRowIndex(draftDetails.length - 1)}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                    >
                      ▶|
                    </button>
                    <span className="font-sans ml-2">sur {draftDetails.length}</span>
                        </div>

                  <span className="text-[11px] font-sans font-semibold text-slate-500">
                    Détails des Objectifs par Famille
                  </span>
                      </div>
                    </div>

              {/* Totaux de l'En-tête : TValeurObjVte & TValeurObjAchat */}
              <div className="mt-4 pt-3 border-t-2 border-slate-200 flex flex-wrap items-center justify-end gap-6 text-xs">
                {/* Total Prix Vente */}
                <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-300 px-4 py-2 rounded-lg shadow-2xs">
                  <span className="font-bold text-emerald-950 uppercase tracking-wide">
                    Total Valeur (Prix Vente) :
                  </span>
                  <div className="font-mono font-bold text-base text-emerald-950 bg-white px-3 py-1 rounded border border-emerald-400 shadow-inner">
                    {formatAmount(liveTotals.TValeurObjVte)} DH
                        </div>
                      </div>

                {/* Total Prix Achat */}
                <div className="flex items-center gap-3 bg-blue-50 border border-blue-300 px-4 py-2 rounded-lg shadow-2xs">
                  <span className="font-bold text-blue-950 uppercase tracking-wide">
                    Total Valeur (Prix Achat) :
                  </span>
                  <div className="font-mono font-bold text-base text-blue-950 bg-white px-3 py-1 rounded border border-blue-400 shadow-inner">
                    {formatAmount(liveTotals.TValeurObjAchat)} DH
                        </div>
                      </div>
                    </div>
                  </div>

            {/* Barre de commandes principale (Exacte reproduction des boutons VBA) */}
            {/* Barre de commandes principale (Exacte reproduction des boutons VBA et de la Capture 1) */}
            <div className="bg-[#0000ff] border-t-2 border-[#000080] p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs select-none">
              {/* Groupe d'actions 1 : Gestion des fiches (Ajouter, Modifier, Supprimer, Valider, Annuler, Fermer) */}
              <div className="flex items-center gap-2">
                {/* Bouton Ajouter */}
                <button
                  type="button"
                  onClick={handleAjouter}
                  disabled={isNavigationDisabled}
                  style={accessRaisedBtnStyle}
                  className="px-3.5 py-1.5 font-bold text-xs text-black cursor-pointer hover:border-slate-800 hover:brightness-105 active:translate-y-px active:shadow-inner disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Ajouter
                </button>

                {/* Bouton Modifier */}
                <button
                  type="button"
                  onClick={handleModifier}
                  disabled={isNavigationDisabled || Boolean(draftEntete?.Valider)}
                  style={accessRaisedBtnStyle}
                  className="px-3.5 py-1.5 font-bold text-xs text-black cursor-pointer hover:border-slate-800 hover:brightness-105 active:translate-y-px active:shadow-inner disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Modifier
                </button>

                {/* Bouton Supprimer */}
                <button
                  type="button"
                  onClick={handleSupprimerClick}
                  disabled={isNavigationDisabled || Boolean(draftEntete?.Valider)}
                  style={accessRaisedBtnStyle}
                  className="px-3.5 py-1.5 font-bold text-xs text-black cursor-pointer hover:border-slate-800 hover:brightness-105 active:translate-y-px active:shadow-inner disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Supprimer
                </button>

                {/* Bouton Valider (Sauvegarder) */}
                <button
                  type="button"
                  onClick={handleValiderEnregistrer}
                  disabled={!isValiderAnnulerEnabled}
                  style={accessRaisedBtnStyle}
                  className="px-4 py-1.5 font-bold text-xs text-black cursor-pointer hover:border-slate-800 hover:brightness-105 active:translate-y-px active:shadow-inner disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Valider
                </button>

                {/* Bouton Annuler */}
                <button
                  type="button"
                  onClick={handleAnnuler}
                  disabled={!isValiderAnnulerEnabled}
                  style={accessRaisedBtnStyle}
                  className="px-3.5 py-1.5 font-bold text-xs text-black cursor-pointer hover:border-slate-800 hover:brightness-105 active:translate-y-px active:shadow-inner disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Annuler
                </button>

                {/* Bouton Fermer */}
                <button
                  type="button"
                  onClick={onClose}
                  style={accessRaisedBtnStyle}
                  className="px-3.5 py-1.5 font-bold text-xs text-black cursor-pointer hover:border-slate-800 hover:brightness-105 active:translate-y-px active:shadow-inner"
                >
                  Fermer
                </button>
              </div>

              {/* Groupe d'actions 2 : Navigation entre mois (Premier, Précédent, Suivant, Dernier) */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePremier}
                  disabled={isNavigationDisabled || currentIndex <= 0}
                  style={accessRaisedBtnStyle}
                  className="px-2 py-1 font-bold text-xs text-black cursor-pointer hover:border-slate-800 hover:brightness-105 active:translate-y-px active:shadow-inner disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center min-w-[28px]"
                  title="Premier enregistrement"
                >
                  <ChevronFirst className="w-3.5 h-3.5 text-black" />
                </button>
                <button
                  type="button"
                  onClick={handlePrecedent}
                  disabled={isNavigationDisabled || currentIndex <= 0}
                  style={accessRaisedBtnStyle}
                  className="px-2 py-1 font-bold text-xs text-black cursor-pointer hover:border-slate-800 hover:brightness-105 active:translate-y-px active:shadow-inner disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center min-w-[28px]"
                  title="Enregistrement précédent"
                >
                  <ChevronLeft className="w-3.5 h-3.5 text-black" />
                </button>

                <div
                  className="px-2.5 py-0.5 text-xs font-mono font-bold text-black bg-white select-none flex items-center"
                  style={sunkenInputStyle}
                >
                  {records.length > 0 ? currentIndex + 1 : 0} / {records.length}
                </div>

                <button
                  type="button"
                  onClick={handleSuivant}
                  disabled={isNavigationDisabled || currentIndex >= records.length - 1}
                  style={accessRaisedBtnStyle}
                  className="px-2 py-1 font-bold text-xs text-black cursor-pointer hover:border-slate-800 hover:brightness-105 active:translate-y-px active:shadow-inner disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center min-w-[28px]"
                  title="Enregistrement suivant"
                >
                  <ChevronRight className="w-3.5 h-3.5 text-black" />
                </button>
                <button
                  type="button"
                  onClick={handleDernier}
                  disabled={isNavigationDisabled || currentIndex >= records.length - 1}
                  style={accessRaisedBtnStyle}
                  className="px-2 py-1 font-bold text-xs text-black cursor-pointer hover:border-slate-800 hover:brightness-105 active:translate-y-px active:shadow-inner disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center min-w-[28px]"
                  title="Dernier enregistrement"
                >
                  <ChevronLast className="w-3.5 h-3.5 text-black" />
                </button>
              </div>

              {/* Groupe d'actions 3 : Impression */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setViewMode('preview')}
                  style={accessRaisedBtnStyle}
                  className="px-3.5 py-1.5 font-bold text-xs text-black cursor-pointer hover:border-slate-800 hover:brightness-105 active:translate-y-px active:shadow-inner inline-flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5 text-black" />
                  <span>Imprimer</span>
                </button>
              </div>
            </div>
                </div>
              </div>
      ) : (
        /* ======================================================================================== */
        /* VUE 2 : APERÇU OFFICIEL DE L'ÉTAT A4 POUR IMPRESSION [XXXXOBJECTIF]                       */
        /* ======================================================================================== */
        <div className="flex-1 flex flex-col bg-white overflow-hidden">
          <div className="bg-slate-800 text-white px-4 py-2.5 flex items-center justify-between shadow-md">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setViewMode('form')}
                className="inline-flex items-center gap-1 px-3 py-1 bg-white/10 hover:bg-white/20 text-white font-bold rounded text-xs transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Retour au formulaire</span>
              </button>
              <h2 className="font-bold text-sm tracking-wide">
                État d'impression officiel : [XXXXOBJECTIF] - Mois {draftEntete?.Mois}
              </h2>
                  </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 px-3.5 py-1 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded text-xs transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimer (A4)</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1 px-3.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-xs transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export Excel</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1 px-3 py-1 bg-red-600 hover:bg-red-700 text-white font-bold rounded text-xs transition-colors cursor-pointer"
              >
                <span>Fermer</span>
              </button>
                  </div>
                </div>

          <div className="flex-1 overflow-y-auto p-8 flex justify-center bg-slate-200">
            <div
              className="w-full max-w-4xl bg-white p-8 shadow-2xl min-h-[900px] text-black"
              style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
            >
              <div className="border-b-2 border-black pb-4 mb-6">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-base uppercase text-slate-900">
                      CENTRALE DANONE - DÉPOSITAIRE NADOR
                    </h3>
                    <p className="text-xs text-slate-600">
                      Système de Gestion Commerciale SALGES - Módulo Objectifs
                    </p>
                        </div>
                  <div className="text-right">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 border border-black bg-slate-100">
                      ÉTAT [XXXXOBJECTIF]
                    </span>
                        </div>
                      </div>

                <div className="text-center my-4">
                  <h1 className="text-xl font-bold uppercase tracking-wide text-blue-900">
                    OBJECTIFS AGENCE PAR GAMME DE PRODUITS
                  </h1>
                  <p className="text-sm font-bold text-slate-800 mt-1">
                    Mois : {formatMoisLabel(draftEntete?.Mois || '')}
                  </p>
                      </div>

                <div className="grid grid-cols-3 gap-4 pt-2 text-xs font-bold border-t border-slate-300">
                  <div>
                    Statut :{' '}
                    <span className={draftEntete?.Valider ? 'text-emerald-700' : 'text-amber-700'}>
                      {draftEntete?.Valider ? 'VALIDÉ & HOMOLOGUÉ 🔒' : 'NON VALIDÉ (EN COURS)'}
                    </span>
                        </div>
                  <div className="text-center">
                    Total Valeur Vente : {formatAmount(liveTotals.TValeurObjVte)} DH
                        </div>
                  <div className="text-right">
                    Total Valeur Achat : {formatAmount(liveTotals.TValeurObjAchat)} DH
                        </div>
                      </div>
                    </div>

              {/* Tableau de l'état */}
              <table className="w-full border-collapse text-xs border border-black mb-6">
                <thead>
                  <tr className="bg-slate-100 font-bold border-b border-black text-left">
                    <th className="p-2 border-r border-black w-10 text-center">N°</th>
                    <th className="p-2 border-r border-black w-24">Code Famille</th>
                    <th className="p-2 border-r border-black">Gamme de Produits</th>
                    <th className="p-2 border-r border-black text-right w-28">Quantité (Stat.)</th>
                    <th className="p-2 border-r border-black text-right w-32">Valeur Vente (DH)</th>
                    <th className="p-2 text-right w-32">Valeur Achat (DH)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300">
                  {draftDetails.map((row, idx) => (
                    <tr key={idx} className="divide-x divide-slate-300">
                      <td className="p-1.5 text-center font-mono">{idx + 1}</td>
                      <td className="p-1.5 font-mono font-bold">{row.CodeFamille}</td>
                      <td className="p-1.5 font-semibold">
                        {row.Famille || resolveFamilleName(row.CodeFamille)}
                      </td>
                      <td className="p-1.5 text-right font-mono">{formatAmount(row.QteObj)}</td>
                      <td className="p-1.5 text-right font-mono font-bold text-emerald-900">
                        {formatAmount(row.ValeurObjVte)}
                      </td>
                      <td className="p-1.5 text-right font-mono font-bold text-blue-900">
                        {formatAmount(row.ValeurObjAchat)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-200 font-bold border-t-2 border-black divide-x divide-black text-xs">
                    <td colSpan={3} className="p-2 text-right uppercase">
                      TOTAL GÉNÉRAL DE L'AGENCE :
                    </td>
                    <td className="p-2 text-right font-mono">{formatAmount(liveTotals.TQteObj)}</td>
                    <td className="p-2 text-right font-mono text-emerald-950">
                      {formatAmount(liveTotals.TValeurObjVte)} DH
                    </td>
                    <td className="p-2 text-right font-mono text-blue-950">
                      {formatAmount(liveTotals.TValeurObjAchat)} DH
                    </td>
                  </tr>
                </tfoot>
              </table>

              {/* Signatures */}
              <div className="grid grid-cols-2 gap-8 pt-8 text-xs font-bold text-center">
                <div className="border-t border-black pt-2">Le Responsable Commercial Agence</div>
                <div className="border-t border-black pt-2">Le Dépositaire Danone</div>
                    </div>
                  </div>
                </div>
              </div>
      )}

      {/* ======================================================================================== */}
      {/* MODAL 1 : [F70 Validation objectif Agence] (SCREEN 2 - EXACT REPRODUCTION ACCESS)          */}
      {showValidationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div
            className="bg-[#ece9d8] border-2 border-t-white border-l-white border-r-[#707070] border-b-[#707070] shadow-2xl w-full max-w-[500px] overflow-hidden select-none"
            style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}
          >
            {/* Bandeau bleu supérieur exact de la Capture 2 : "Validation Objectif Agence" */}
            <div className="bg-[#0000ff] text-white py-2 px-4 flex items-center justify-between border-b border-[#000080] shadow-xs">
              <h3 className="font-bold text-base md:text-lg tracking-wide text-white drop-shadow-xs">
                Validation Objectif Agence
              </h3>
              <button
                type="button"
                onClick={() => setShowValidationModal(false)}
                className="w-5 h-4 bg-[#ece9d8] hover:bg-red-500 hover:text-white border border-[#707070] rounded-[2px] text-black font-bold text-[10px] flex items-center justify-center cursor-pointer transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Corps du formulaire avec champs et boutons latéraux (Exact Capture 2) */}
            <div className="p-6 flex items-start justify-between gap-6">
              {/* Zone gauche : Année et Mois */}
              <div className="space-y-4 flex-1">
                {/* Champ Année : 2026 */}
                <div className="flex items-center gap-4">
                  <label className="w-16 text-right font-bold text-sm text-[#800000]">
                    Année:
                  </label>
                  <input
                    type="number"
                    value={valAnnee}
                    onChange={(e) => setValAnnee(parseInt(e.target.value, 10) || 2026)}
                    className="w-28 px-2 py-0.5 text-sm font-bold text-black bg-white focus:outline-none"
                    style={sunkenInputStyle}
                  />
                </div>

                {/* Champ Mois (Liste déroulante) */}
                <div className="flex items-center gap-4">
                  <label className="w-16 text-right font-bold text-sm text-[#800000]">
                    Mois:
                  </label>
                  <select
                    value={valMoisNum}
                    onChange={(e) => setValMoisNum(e.target.value)}
                    className="w-44 px-2 py-0.5 text-xs font-bold text-black bg-white focus:outline-none cursor-pointer"
                    style={sunkenInputStyle}
                  >
                    {MONTH_NAMES.map((m) => (
                      <option key={m.num} value={m.num}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Statut succinct du mois */}
                <div className="pt-2 text-[11px] text-slate-700">
                  {targetValidationRecord ? (
                    <span className={targetValidationRecord.entete.Valider ? 'font-bold text-emerald-800' : 'font-bold text-slate-700'}>
                      Statut: {targetValidationRecord.entete.Valider ? 'Validé 🔒' : 'Non validé (Modifiable)'}
                    </span>
                  ) : (
                    <span className="text-slate-500 italic">Aucun objectif enregistré pour ce mois</span>
                  )}
                </div>
              </div>

              {/* Zone droite : Boutons verticaux 3D exacts de la Capture 2 */}
              <div className="flex flex-col gap-3 min-w-[120px]">
                {/* Bouton Validation */}
                <button
                  type="button"
                  onClick={() => handleExecuteValidationModal(true)}
                  disabled={!targetValidationRecord || Boolean(targetValidationRecord.entete.Valider)}
                  className="w-full py-1.5 px-4 font-bold text-sm text-black cursor-pointer hover:border-slate-800 hover:brightness-105 active:translate-y-px active:shadow-inner disabled:opacity-40 disabled:cursor-not-allowed text-center"
                  style={accessRaisedBtnStyle}
                >
                  Validation
                </button>

                {/* Bouton Dévalider si déjà validé */}
                {targetValidationRecord && Boolean(targetValidationRecord.entete.Valider) && (
                  <button
                    type="button"
                    onClick={() => handleExecuteValidationModal(false)}
                    className="w-full py-1.5 px-3 font-bold text-xs text-amber-950 cursor-pointer hover:border-slate-800 hover:brightness-105 active:translate-y-px active:shadow-inner text-center"
                    style={accessRaisedBtnStyle}
                  >
                    Dévalider
                  </button>
                )}

                {/* Bouton Fermer */}
                <button
                  type="button"
                  onClick={() => setShowValidationModal(false)}
                  className="w-full py-1.5 px-4 font-bold text-sm text-black cursor-pointer hover:border-slate-800 hover:brightness-105 active:translate-y-px active:shadow-inner text-center"
                  style={accessRaisedBtnStyle}
                >
                  Fermer
                </button>
              </div>
            </div>

            {/* Bande inférieure décorative MS Access */}
            <div className="bg-[#0000ff] h-3 w-full border-t border-[#000080]" />
          </div>
        </div>
      )}

      {/* ======================================================================================== */}
      {/* MODAL 2 : CONFIRMATION DE SUPPRESSION                                                     */}
      {/* ======================================================================================== */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-xl shadow-2xl border border-slate-300 p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <div className="p-2 bg-red-100 rounded-full">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Confirmation de suppression</h3>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Êtes-vous sûr de vouloir <strong>SUPPRIMER</strong> définitivement l'objectif agence
              du mois <strong>{draftEntete?.Mois}</strong> ainsi que toutes ses lignes de détails ?
            </p>

            <div className="flex justify-end gap-2 pt-2 text-xs">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-1.5 font-bold rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer shadow-xs transition-colors"
              >
                Non / Annuler
              </button>
              <button
                type="button"
                onClick={confirmSupprimer}
                className="px-4 py-1.5 font-bold rounded-md bg-red-600 hover:bg-red-700 text-white cursor-pointer shadow-xs transition-colors"
              >
                Oui, Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================================== */}
      {/* MODAL 3 : DIALOGUE OFFICIEL D'EDITION ET RAPPORT [E70 Edition Objectif Agence]             */}
      {/* ======================================================================================== */}
      {showEditionDialog && (
        <F70EditionObjectifAgenceDialog
          initialAnnee={
            (draftEntete?.Mois || currentRecord?.entete.Mois || '202608').length >= 4
              ? parseInt((draftEntete?.Mois || currentRecord?.entete.Mois || '202608').substring(0, 4), 10)
              : 2026
          }
          initialMoisNum={
            (draftEntete?.Mois || currentRecord?.entete.Mois || '202608').length >= 6
              ? parseInt((draftEntete?.Mois || currentRecord?.entete.Mois || '202608').substring(4, 6), 10)
              : 8
          }
          onClose={() => setShowEditionDialog(false)}
        />
      )}
    </div>
  )
}

export default F70ObjectifAgenceAccessForm
