'use client'

import React, { useState, useMemo, useEffect, useRef } from 'react'
import {
  Printer,
  FileSpreadsheet,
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
  ChevronLeft,
  Eye,
  Info,
  Calendar,
  Layers,
  Target,
  Truck,
  Search,
  AlertTriangle,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import {
  T80ObjectifTourneeRecord,
  T80ObjectifTourneeEntete,
  T80ObjectifTourneeDetail,
  F80FormState,
  loadT80FromStorage,
  saveT80ToStorage,
  saveSingleT80Record,
  deleteSingleT80Record,
  toggleT80Validation,
  recalculerTotauxObjectifTournee,
  validateMoisFormat,
  formatMoisLabel,
  resolveFamilleLabel,
  resolveTourneeLabel,
  FAMILLE_NAMES_MAP,
} from '@/lib/msAccessObjectifTourneeEngine'
import { T05_TOURNEES_CATALOG } from '@/lib/msAccessCommandesTourneesEngine'
import { getTourneesFromAgencies } from '@/lib/user-agencies'
import { useLiveAgencies } from '@/lib/use-live-master-data'
import { SEED_T00_FAMILLES } from '@/lib/msAccessFamillesEngine'
import { F80EditionObjectifTourneeDialog } from '@/components/admin/F80EditionObjectifTourneeDialog'
import { F80ValidationObjectifTourneeModal } from '@/components/admin/F80ValidationObjectifTourneeModal'

export interface F80ObjectifTourneeAccessFormProps {
  initialCodeTournee?: string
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

export function F80ObjectifTourneeAccessForm({
  initialCodeTournee,
  initialMois,
  onClose,
}: F80ObjectifTourneeAccessFormProps) {
  // 1. Liste des enregistrements [T80-Objectif Tournée Entete]
  const [records, setRecords] = useState<T80ObjectifTourneeRecord[]>([])
  const [currentIndex, setCurrentIndex] = useState<number>(0)

  // 2. Machine d'état VBA (preparation_ecran)
  const [formState, setFormState] = useState<F80FormState>('Load')

  // 3. Brouillon d'édition en cours
  const [draftEntete, setDraftEntete] = useState<T80ObjectifTourneeEntete | null>(null)
  const [draftDetails, setDraftDetails] = useState<T80ObjectifTourneeDetail[]>([])

  // 4. Sélection rapide (ListeParNuméro)
  const [selectedQuickSearch, setSelectedQuickSearch] = useState<string>('')

  // 5. Index de navigation dans le sous-formulaire
  const [activeDetailRowIndex, setActiveDetailRowIndex] = useState<number>(0)

  // 6. Modals & Dialogs
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false)
  const [showAddFamilyModal, setShowAddFamilyModal] = useState<boolean>(false)
  const [showEditionDialog, setShowEditionDialog] = useState<boolean>(false)
  const [showValidationModal, setShowValidationModal] = useState<boolean>(false)
  const [selectedNewFamilyCode, setSelectedNewFamilyCode] = useState<string>('C1000')

  // 7. Vue (Classic MS Access vs Modern)
  const [viewStyle, setViewStyle] = useState<'classic' | 'modern'>('classic')
  const liveAgencies = useLiveAgencies()
  const tourneesOptions = useMemo(() => {
    const byCode = new Map<string, { codeTournee: string; tournee: string }>()
    const live = getTourneesFromAgencies()
    const source = live.length > 0 ? live : T05_TOURNEES_CATALOG
    source.forEach((t) => {
      if (!byCode.has(t.codeTournee)) {
        byCode.set(t.codeTournee, { codeTournee: t.codeTournee, tournee: t.tournee })
      }
    })
    return Array.from(byCode.values())
  }, [liveAgencies])

  const moisInputRef = useRef<HTMLInputElement>(null)

  // Initialisation au chargement (Form_Load)
  useEffect(() => {
    const loaded = loadT80FromStorage()
    setRecords(loaded)

    let startIndex = 0
    if (initialCodeTournee && initialMois) {
      const foundIdx = loaded.findIndex(
        (r) => r.entete.CodeTournee === initialCodeTournee && r.entete.Mois === initialMois
      )
      if (foundIdx >= 0) startIndex = foundIdx
    } else if (initialCodeTournee) {
      const foundIdx = loaded.findIndex((r) => r.entete.CodeTournee === initialCodeTournee)
      if (foundIdx >= 0) startIndex = foundIdx
    } else if (initialMois) {
      const foundIdx = loaded.findIndex((r) => r.entete.Mois === initialMois)
      if (foundIdx >= 0) startIndex = foundIdx
    }

    setCurrentIndex(startIndex)
    if (loaded[startIndex]) {
      setDraftEntete({ ...loaded[startIndex].entete })
      setDraftDetails([...loaded[startIndex].details])
      setSelectedQuickSearch(`${loaded[startIndex].entete.CodeTournee}-${loaded[startIndex].entete.Mois}`)
    }
    setFormState('Affichage')
  }, [initialCodeTournee, initialMois])

  // Synchronisation lors du changement d'enregistrement actif
  const currentRecord: T80ObjectifTourneeRecord | undefined = records[currentIndex]

  useEffect(() => {
    if (formState === 'Affichage' && currentRecord) {
      setDraftEntete({ ...currentRecord.entete })
      setDraftDetails([...currentRecord.details])
      setSelectedQuickSearch(`${currentRecord.entete.CodeTournee}-${currentRecord.entete.Mois}`)
      setActiveDetailRowIndex(0)
    }
  }, [currentIndex, currentRecord, formState])

  // Totaux calculés en direct pour le formulaire (live recalculation)
  const liveTotals = useMemo(() => {
    return recalculerTotauxObjectifTournee(draftDetails)
  }, [draftDetails])

  // Mode MàJ pour affichage dans la barre d'état
  const modeMajLabel = useMemo(() => {
    switch (formState) {
      case 'Ajouter':
        return 'Création'
      case 'Modifier':
        return 'Modification'
      case 'Supprimer':
        return 'Suppression'
      default:
        return 'Affichage'
    }
  }, [formState])

  const isEditing = formState === 'Ajouter' || formState === 'Modifier'

  // ============================================================================
  // ÉVÉNEMENTS VBA : preparation_ecran & Boutons
  // ============================================================================

  // 1. Bouton [Ajouter]
  const handleAjouter = () => {
    setFormState('Ajouter')
    const currentYear = new Date().getFullYear()
    const nextMonthNum = String(new Date().getMonth() + 1).padStart(2, '0')
    const proposedMois = `${currentYear}${nextMonthNum}`
    const defaultTournee = tourneesOptions[0] || T05_TOURNEES_CATALOG[0]

    setDraftEntete({
      CodeTournee: defaultTournee.codeTournee,
      TourneeNom: defaultTournee.tournee,
      Mois: proposedMois,
      Valider: false,
      TValeurObjVte: 0,
      TValeurObjAchat: 0,
      TQteObj: 0,
    })
    setDraftDetails([])
    setActiveDetailRowIndex(0)

    toast.info('Mode Création : Saisissez l\'agence, le mois et les familles.')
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
        'Impossible de modifier un objectif validé ! Vous devez d\'abord déverrouiller la validation.',
        { duration: 5000 }
      )
      return
    }

    setFormState('Modifier')
    toast.info(
      `Mode Modification : Vous pouvez ajuster les quantités et valeurs pour l'agence ${draftEntete.CodeTournee} (${draftEntete.Mois}).`
    )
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
    const updated = deleteSingleT80Record(draftEntete.CodeTournee, draftEntete.Mois)
    setRecords(updated)
    const newIdx = Math.max(0, currentIndex - 1)
    setCurrentIndex(newIdx)
    setShowDeleteConfirm(false)
    setFormState('Affichage')
    toast.success('Objectif Agence supprimé avec succès.')
  }

  // 4. Bouton [Valider] (Enregistrement & Recalcul Mnt0, Mnt1, Mnt2)
  const handleValider = () => {
    if (!draftEntete) return

    if (!draftEntete.Mois || !validateMoisFormat(draftEntete.Mois)) {
      toast.error('Mois Invalide Format (AAAAMM) ! Ex: 202601')
      moisInputRef.current?.focus()
      return
    }

    if (!draftEntete.CodeTournee) {
      toast.error('Veuillez sélectionner une agence valide !')
      return
    }

    // Exécution du calcul des montants et sauvegarde
    const recordToSave: T80ObjectifTourneeRecord = {
      entete: {
        ...draftEntete,
        TValeurObjVte: liveTotals.TValeurObjVte,
        TValeurObjAchat: liveTotals.TValeurObjAchat,
        TQteObj: liveTotals.TQteObj,
      },
      details: draftDetails,
    }

    const updated = saveSingleT80Record(recordToSave)
    setRecords(updated)

    // Recherche de l'index du nouvel enregistrement
    const savedIdx = updated.findIndex(
      (r) =>
        r.entete.CodeTournee === draftEntete.CodeTournee && r.entete.Mois === draftEntete.Mois
    )
    if (savedIdx >= 0) setCurrentIndex(savedIdx)

    setFormState('Affichage')
    toast.success(
      `Objectif Agence enregistré avec succès : ${draftEntete.CodeTournee} - ${draftEntete.Mois} (${formatAmount(liveTotals.TValeurObjVte)} DH)`
    )
  }

  // 5. Bouton [Annuler]
  const handleAnnuler = () => {
    if (currentRecord) {
      setDraftEntete({ ...currentRecord.entete })
      setDraftDetails([...currentRecord.details])
    }
    setFormState('Affichage')
    toast.info('Opération annulée.')
  }

  // 6. Navigation : Premier, Précédent, Suivant, Dernier
  const handlePremier = () => {
    if (records.length === 0) return
    setCurrentIndex(0)
  }

  const handlePrecedent = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1)
    }
  }

  const handleSuivant = () => {
    if (currentIndex < records.length - 1) {
      setCurrentIndex((prev) => prev + 1)
    }
  }

  const handleDernier = () => {
    if (records.length === 0) return
    setCurrentIndex(records.length - 1)
  }

  // 7. Bascule de l'état de validation (Verrouillage / Déverrouillage)
  const handleToggleValidation = () => {
    if (!draftEntete || isEditing) return
    const newStatus = !draftEntete.Valider
    const updated = toggleT80Validation(draftEntete.CodeTournee, draftEntete.Mois, newStatus)
    setRecords(updated)
    setDraftEntete((prev) => (prev ? { ...prev, Valider: newStatus } : null))

    if (newStatus) {
      toast.success(`Objectif Agence ${draftEntete.CodeTournee} pour ${draftEntete.Mois} VALIDÉ et VERROUILLÉ.`)
    } else {
      toast.info(`Objectif Agence ${draftEntete.CodeTournee} DÉVERROUILLÉ (modifiable).`)
    }
  }

  // 8. Modification des lignes du sous-formulaire en direct
  const handleDetailChange = (
    index: number,
    field: 'QteObj' | 'ValeurObjVte' | 'ValeurObjAchat',
    value: number
  ) => {
    if (!isEditing) return
    const updated = [...draftDetails]
    updated[index] = {
      ...updated[index],
      [field]: value,
    }
    setDraftDetails(updated)
  }

  const handleDeleteDetailLine = (index: number) => {
    if (!isEditing) return
    const updated = draftDetails.filter((_, i) => i !== index)
    setDraftDetails(updated)
    setActiveDetailRowIndex(Math.max(0, index - 1))
  }

  const handleAddFamilyLine = () => {
    if (!selectedNewFamilyCode || !draftEntete) return
    const famName = FAMILLE_NAMES_MAP[selectedNewFamilyCode] || selectedNewFamilyCode
    const existing = draftDetails.find((d) => d.CodeFamille === selectedNewFamilyCode)
    if (existing) {
      toast.warning(`La famille [${selectedNewFamilyCode}] est déjà présente dans la liste.`)
      return
    }

    const newLine: T80ObjectifTourneeDetail = {
      id: `${draftEntete.CodeTournee}-${selectedNewFamilyCode}-${draftEntete.Mois}`,
      CodeTournee: draftEntete.CodeTournee,
      CodeFamille: selectedNewFamilyCode,
      Famille: famName,
      Mois: draftEntete.Mois,
      QteObj: 10,
      ValeurObjVte: 100,
      ValeurObjAchat: 90,
    }

    setDraftDetails([...draftDetails, newLine])
    setShowAddFamilyModal(false)
    setActiveDetailRowIndex(draftDetails.length)
    toast.success(`Famille [${selectedNewFamilyCode}] ajoutée avec succès.`)
  }

  // 9. Export Excel
  const handleExportExcel = () => {
    if (!draftEntete || draftDetails.length === 0) {
      toast.info('Aucun détail d\'objectif à exporter.')
      return
    }

    const rows = draftDetails.map((d) => ({
      Mois: d.Mois,
      'Code Agence': d.CodeTournee,
      'Agence': draftEntete.TourneeNom,
      'Code Famille': d.CodeFamille,
      'Famille': d.Famille,
      'Qté Objectif': d.QteObj,
      'Valeur Vente (DH)': d.ValeurObjVte,
      'Valeur Achat (DH)': d.ValeurObjAchat,
    }))

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, `Obj_${draftEntete.CodeTournee}`)
    XLSX.writeFile(wb, `T80_Objectif_${draftEntete.CodeTournee}_${draftEntete.Mois}.xlsx`)
    toast.success('Objectif exporté vers Excel avec succès.')
  }

  // 10. Impression du rapport (Ouvre le dialogue officiel E80)
  const handlePrint = () => {
    if (!draftEntete) return
    setShowEditionDialog(true)
  }

  return (
    <div className="w-full h-full flex flex-col font-sans select-none bg-[#c0c0c0] text-black">
      {/* ========================================================================= */}
      {/* 1. BANDEAU SUPÉRIEUR BLEU ROYAL MS ACCESS OFFICIEL                       */}
      {/* ========================================================================= */}
      <div className="bg-[#0000ff] text-white px-4 py-2 flex items-center justify-between shadow-xs border-b-2 border-black">
        <div className="flex items-center gap-3">
          <Truck className="h-5 w-5 text-white" />
          <h1 className="text-base md:text-lg font-bold tracking-wide" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
            Mise à jour Objectif Agence
          </h1>
          <span className="text-[11px] bg-blue-800/80 px-2 py-0.5 rounded border border-blue-400 font-mono">
            Entête Objectif Agence
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Badge statut ModeMàJ */}
          <span className="text-[11px] bg-slate-800 text-amber-300 font-bold px-2 py-0.5 rounded border border-slate-600">
            Mode : {modeMajLabel}
          </span>

          {/* Switch de vue */}
          <button
            type="button"
            onClick={() => setViewStyle(viewStyle === 'classic' ? 'modern' : 'classic')}
            className="text-[11px] bg-white text-blue-900 font-bold px-2 py-1 rounded cursor-pointer hover:bg-blue-50 transition"
          >
            {viewStyle === 'classic' ? '✨ Style Moderne' : '🏛️ Mode Desktop Classique'}
          </button>

          {/* Bouton Validation Mensuelle */}
          <button
            type="button"
            onClick={() => setShowValidationModal(true)}
            className="text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-2.5 py-1 rounded cursor-pointer flex items-center gap-1 shadow-xs transition"
          >
            <Lock className="h-3 w-3" />
            <span>Validation Mensuelle</span>
          </button>

          {/* Bouton Fermer */}
          <button
            type="button"
            onClick={onClose}
            className="text-xs bg-red-600 hover:bg-red-700 text-white font-bold px-2.5 py-1 rounded cursor-pointer transition shadow-xs"
          >
            Fermer ✕
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. BARRE D'ACTIONS MS ACCESS (Ajouter, Modifier, Supprimer, etc.)         */}
      {/* ========================================================================= */}
      <div className="bg-[#ece9d8] p-2 border-b border-[#808080] flex flex-wrap items-center justify-between gap-2 shadow-2xs">
        {/* Groupe 1 : Actions d'édition */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleAjouter}
            disabled={isEditing}
            style={accessRaisedBtnStyle}
            className="px-3 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5 text-blue-700" />
            <span>Ajouter</span>
          </button>

          <button
            type="button"
            onClick={handleModifier}
            disabled={isEditing || records.length === 0}
            style={accessRaisedBtnStyle}
            className="px-3 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <span>Modifier</span>
          </button>

          <button
            type="button"
            onClick={handleSupprimerClick}
            disabled={isEditing || records.length === 0}
            style={accessRaisedBtnStyle}
            className="px-3 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5 text-red-700" />
            <span>Supprimer</span>
          </button>

          <div className="h-5 w-px bg-slate-400 mx-1" />

          {/* Groupe 2 : Valider & Annuler */}
          <button
            type="button"
            onClick={handleValider}
            disabled={!isEditing}
            style={{
              ...accessRaisedBtnStyle,
              backgroundColor: isEditing ? '#e8f5e9' : '#f4f3ee',
            }}
            className="px-3 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40 text-emerald-900 border-emerald-600"
          >
            <Check className="h-3.5 w-3.5 text-emerald-700" />
            <span>Valider</span>
          </button>

          <button
            type="button"
            onClick={handleAnnuler}
            disabled={!isEditing}
            style={accessRaisedBtnStyle}
            className="px-3 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40 text-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-600" />
            <span>Annuler</span>
          </button>
        </div>

        {/* Groupe 3 : Impression & Export */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            style={accessRaisedBtnStyle}
            className="px-2.5 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer"
            title="Exporter vers Excel"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            <span>Excel</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            style={accessRaisedBtnStyle}
            className="px-2.5 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer"
            title="Imprimer le rapport officiel"
          >
            <Printer className="h-3.5 w-3.5 text-blue-700" />
            <span>Imprimer</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2.5 BARRE DE RECHERCHE RAPIDE INDÉPENDANTE [ListeParNuméro]               */}
      {/* ========================================================================= */}
      <div className="bg-[#f4f3ee] border-b border-[#808080] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-slate-800" htmlFor="f80_liste_par_numero">
            Recherche rapide — Agence &amp; Mois :
          </label>
          <select
            id="f80_liste_par_numero"
            disabled={isEditing}
            value={selectedQuickSearch}
            onChange={(e) => {
              const val = e.target.value
              setSelectedQuickSearch(val)
              const idx = records.findIndex(
                (r) => `${r.entete.CodeTournee}-${r.entete.Mois}` === val
              )
              if (idx >= 0) setCurrentIndex(idx)
            }}
            style={{ ...sunkenInputStyle, height: '26px', backgroundColor: '#ffffff', minWidth: '260px' }}
            className="px-1.5 text-xs font-bold text-black cursor-pointer disabled:opacity-50"
          >
            {records.map((r) => (
              <option
                key={`${r.entete.CodeTournee}-${r.entete.Mois}`}
                value={`${r.entete.CodeTournee}-${r.entete.Mois}`}
              >
                {r.entete.CodeTournee} - {r.entete.TourneeNom} ({r.entete.Mois})
              </option>
            ))}
          </select>
        </div>
        <span className="text-[11px] font-mono text-slate-600">
          {records.length} fiche(s)
        </span>
      </div>

      {/* ========================================================================= */}
      {/* 3. CORPS : CHAMPS ENTÊTE [T80-Objectif Tournée Entete]                    */}
      {/* ========================================================================= */}
      <div className="p-3 flex-1 flex flex-col gap-3 overflow-auto">
        <div className="bg-[#ece9d8] p-3 border-2 border-[#808080] rounded-xs shadow-2xs flex flex-col gap-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            {/* Champ 1 : Mois (Format AAAAMM) */}
            <div className="md:col-span-3 flex items-center gap-2">
              <label className="text-xs font-bold text-black min-w-[70px]" htmlFor="f80_mois">
                Mois (AAAAMM):
              </label>
              <input
                id="f80_mois"
                ref={moisInputRef}
                type="text"
                disabled={!isEditing || formState === 'Modifier'}
                value={draftEntete?.Mois || ''}
                onChange={(e) =>
                  setDraftEntete((prev) => (prev ? { ...prev, Mois: e.target.value.trim() } : null))
                }
                placeholder="202601"
                maxLength={6}
                style={{
                  ...sunkenInputStyle,
                  height: '24px',
                  backgroundColor: !isEditing || formState === 'Modifier' ? '#e0dfe3' : '#ffffff',
                }}
                className="px-2 text-xs font-bold font-mono text-black w-28 text-center disabled:opacity-80"
              />
              <span className="text-[11px] font-semibold text-blue-900">
                {draftEntete?.Mois ? formatMoisLabel(draftEntete.Mois) : ''}
              </span>
            </div>

            {/* Champ 2 : CodeTournee */}
            <div className="md:col-span-4 flex items-center gap-2">
              <label className="text-xs font-bold text-black min-w-[85px]" htmlFor="f80_tournee">
                Agence :
              </label>
              <select
                id="f80_tournee"
                disabled={!isEditing || formState === 'Modifier'}
                value={draftEntete?.CodeTournee || ''}
                onChange={(e) => {
                  const val = e.target.value
                  const tourneeObj = tourneesOptions.find((t) => t.codeTournee === val)
                  setDraftEntete((prev) =>
                    prev
                      ? {
                          ...prev,
                          CodeTournee: val,
                          TourneeNom: tourneeObj ? tourneeObj.tournee : val,
                        }
                      : null
                  )
                }}
                style={{
                  ...sunkenInputStyle,
                  height: '24px',
                  backgroundColor: !isEditing || formState === 'Modifier' ? '#e0dfe3' : '#ffffff',
                }}
                className="px-1.5 text-xs font-bold text-black flex-1 disabled:opacity-80 cursor-pointer"
              >
                {tourneesOptions.map((t) => (
                  <option key={t.codeTournee} value={t.codeTournee}>
                    {t.codeTournee} - {t.tournee}
                  </option>
                ))}
              </select>
            </div>

            {/* Champ 3 : Statut Validation (Valider / Verrouillé) */}
            <div className="md:col-span-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleToggleValidation}
                disabled={isEditing}
                className={`px-3 py-1 rounded text-xs font-bold flex items-center gap-1.5 transition shadow-xs cursor-pointer ${
                  draftEntete?.Valider
                    ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                    : 'bg-amber-600 hover:bg-amber-500 text-white'
                }`}
              >
                {draftEntete?.Valider ? (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    <span>✓ Objectif Agence Validé (Verrouillé)</span>
                  </>
                ) : (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    <span>⚠️ Non Validé (Éditable)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Totaux Entête : TValeurObjVte, TValeurObjAchat & Volume */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-slate-300">
            {/* Total Vente */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700">Total Valeur Vente :</span>
              <div
                style={sunkenInputStyle}
                className="bg-white px-2 py-0.5 text-xs font-bold font-mono text-emerald-800 text-right min-w-[130px]"
              >
                {formatAmount(liveTotals.TValeurObjVte)} DH
              </div>
            </div>

            {/* Total Achat */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700">Total Valeur Achat :</span>
              <div
                style={sunkenInputStyle}
                className="bg-white px-2 py-0.5 text-xs font-bold font-mono text-slate-800 text-right min-w-[130px]"
              >
                {formatAmount(liveTotals.TValeurObjAchat)} DH
              </div>
            </div>

            {/* Total Qté / Volume */}
            <div className="flex items-center gap-2 justify-end">
              <span className="text-xs font-bold text-slate-700">Volume Total :</span>
              <div
                style={sunkenInputStyle}
                className="bg-white px-2 py-0.5 text-xs font-bold font-mono text-blue-900 text-right min-w-[100px]"
              >
                {liveTotals.TQteObj} unités
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 4. SOUS-FORMULAIRE : [F80-Objectif Tournée Détails]                       */}
        {/* ========================================================================= */}
        <div className="bg-white border-2 border-[#808080] rounded-xs shadow-inner flex flex-col flex-1 min-h-[360px]">
          {/* Header bleu royal du sous-formulaire */}
          <div className="bg-[#0000ff] text-white grid grid-cols-12 px-2 py-1.5 text-xs font-bold border-b border-black">
            <div className="col-span-2">Code Famille</div>
            <div className="col-span-4">Famille de Produits</div>
            <div className="col-span-2 text-right">Qté Objectif</div>
            <div className="col-span-2 text-right">Valeur Vente (DH)</div>
            <div className="col-span-2 text-right">Valeur Achat (DH)</div>
          </div>

          {/* Barre d'outils du sous-formulaire */}
          <div className="bg-[#f0f0f0] px-2 py-1 border-b border-slate-300 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">
              Détails des Objectifs par Famille ({draftDetails.length} familles renseignées)
            </span>

            {isEditing && (
              <button
                type="button"
                onClick={() => setShowAddFamilyModal(true)}
                style={accessRaisedBtnStyle}
                className="px-2 py-0.5 text-[11px] font-bold text-blue-900 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>Ajouter Famille</span>
              </button>
            )}
          </div>

          {/* Lignes du sous-formulaire */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
            {draftDetails.length === 0 ? (
              <div className="h-40 flex flex-col items-center justify-center text-slate-500 gap-1.5">
                <Info className="h-6 w-6 text-slate-400" />
                <p className="text-xs font-semibold">Aucun détail pour cette agence.</p>
                <p className="text-[11px] text-slate-400">
                  Cliquez sur "Modifier" puis "Ajouter Famille" ou utilisez l'écran de Génération des Objectifs.
                </p>
              </div>
            ) : (
              draftDetails.map((detail, idx) => {
                const isSelected = activeDetailRowIndex === idx
                return (
                  <div
                    key={detail.id || `${detail.CodeFamille}-${idx}`}
                    onClick={() => setActiveDetailRowIndex(idx)}
                    className={`grid grid-cols-12 px-2 py-1 text-xs items-center transition-colors ${
                      isSelected
                        ? 'bg-blue-100 font-bold'
                        : idx % 2 === 0
                        ? 'bg-white hover:bg-slate-50'
                        : 'bg-[#fbfbfb] hover:bg-slate-50'
                    }`}
                  >
                    <div className="col-span-2 font-mono font-bold text-slate-900">
                      {detail.CodeFamille}
                    </div>

                    <div className="col-span-4 truncate font-medium text-slate-800">
                      {detail.Famille}
                    </div>

                    {/* Champ QteObj */}
                    <div className="col-span-2 text-right px-1">
                      {isEditing ? (
                        <input
                          type="number"
                          value={detail.QteObj}
                          onChange={(e) =>
                            handleDetailChange(idx, 'QteObj', parseFloat(e.target.value) || 0)
                          }
                          style={sunkenInputStyle}
                          className="w-full text-right px-1 py-0.5 text-xs font-mono font-bold bg-white text-blue-800"
                        />
                      ) : (
                        <span className="font-mono font-bold text-blue-900">{detail.QteObj}</span>
                      )}
                    </div>

                    {/* Champ ValeurObjVte */}
                    <div className="col-span-2 text-right px-1">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          value={detail.ValeurObjVte}
                          onChange={(e) =>
                            handleDetailChange(idx, 'ValeurObjVte', parseFloat(e.target.value) || 0)
                          }
                          style={sunkenInputStyle}
                          className="w-full text-right px-1 py-0.5 text-xs font-mono font-bold bg-white text-emerald-800"
                        />
                      ) : (
                        <span className="font-mono font-bold text-emerald-800">
                          {formatAmount(detail.ValeurObjVte)}
                        </span>
                      )}
                    </div>

                    {/* Champ ValeurObjAchat & Suppression */}
                    <div className="col-span-2 text-right px-1 flex items-center justify-end gap-1">
                      {isEditing ? (
                        <>
                          <input
                            type="number"
                            step="0.01"
                            value={detail.ValeurObjAchat}
                            onChange={(e) =>
                              handleDetailChange(idx, 'ValeurObjAchat', parseFloat(e.target.value) || 0)
                            }
                            style={sunkenInputStyle}
                            className="w-full text-right px-1 py-0.5 text-xs font-mono font-bold bg-white text-slate-800"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDeleteDetailLine(idx)
                            }}
                            className="text-red-600 hover:text-red-800 p-0.5 cursor-pointer"
                            title="Supprimer la ligne"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </>
                      ) : (
                        <span className="font-mono text-slate-700">
                          {formatAmount(detail.ValeurObjAchat)}
                        </span>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* Barre de navigation Access : Enr : |< < [ ] > >| * */}
          <div className="bg-[#ece9d8] border-t-2 border-[#808080] px-2 py-1 flex items-center justify-between text-xs text-black">
            <div className="flex items-center gap-1 font-sans">
              <span className="text-xs font-bold mr-1">Enr :</span>
              <button
                type="button"
                disabled={records.length === 0 || currentIndex === 0}
                onClick={handlePremier}
                className="px-1.5 py-0.5 bg-[#e0dfe3] border border-[#555] text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                |◀
              </button>
              <button
                type="button"
                disabled={records.length === 0 || currentIndex === 0}
                onClick={handlePrecedent}
                className="px-1.5 py-0.5 bg-[#e0dfe3] border border-[#555] text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                ◀
              </button>

              <div
                style={sunkenInputStyle}
                className="px-2 py-0.5 bg-white text-xs font-bold min-w-[50px] text-center"
              >
                {records.length > 0 ? currentIndex + 1 : 0}
              </div>

              <span className="text-xs font-bold px-1">sur {records.length}</span>

              <button
                type="button"
                disabled={records.length === 0 || currentIndex >= records.length - 1}
                onClick={handleSuivant}
                className="px-1.5 py-0.5 bg-[#e0dfe3] border border-[#555] text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                ▶
              </button>
              <button
                type="button"
                disabled={records.length === 0 || currentIndex >= records.length - 1}
                onClick={handleDernier}
                className="px-1.5 py-0.5 bg-[#e0dfe3] border border-[#555] text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                ▶|
              </button>
              <button
                type="button"
                onClick={handleAjouter}
                disabled={isEditing}
                className="px-1.5 py-0.5 bg-[#e0dfe3] border border-[#555] text-xs font-bold text-amber-700 cursor-pointer disabled:opacity-40"
                title="Nouvel enregistrement"
              >
                ✳
              </button>
            </div>

            <div className="text-[11px] font-semibold text-slate-700">
              Saisie Objectif Agence (Entête &amp; Détails)
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 5. MODAL DE CONFIRMATION DE SUPPRESSION                                  */}
      {/* ========================================================================= */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3">
          <div className="bg-[#ece9d8] border-2 border-[#808080] p-4 rounded-sm shadow-xl max-w-md w-full space-y-3 font-sans">
            <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
              <AlertTriangle className="h-5 w-5" />
              <span>Confirmation de Suppression</span>
            </div>
            <p className="text-xs text-slate-800">
              Êtes-vous sûr de vouloir <strong>SUPPRIMER</strong> l'Objectif de l'agence{' '}
              <strong className="text-blue-900 font-mono">{draftEntete?.CodeTournee}</strong> pour le mois{' '}
              <strong className="font-mono">{draftEntete?.Mois}</strong> ?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-300">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                style={accessRaisedBtnStyle}
                className="px-3 py-1 text-xs font-bold cursor-pointer"
              >
                Non / Annuler
              </button>
              <button
                type="button"
                onClick={confirmSupprimer}
                className="px-3 py-1 text-xs font-bold bg-red-700 hover:bg-red-800 text-white rounded cursor-pointer shadow-xs"
              >
                Oui, Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. MODAL D'AJOUT D'UNE FAMILLE DANS LE SOUS-FORMULAIRE                   */}
      {/* ========================================================================= */}
      {showAddFamilyModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3">
          <div className="bg-[#ece9d8] border-2 border-[#808080] p-4 rounded-sm shadow-xl max-w-md w-full space-y-3 font-sans">
            <div className="bg-[#0000ff] text-white px-2 py-1 text-xs font-bold flex items-center justify-between">
              <span>Ajouter une Famille à l'Objectif Agence</span>
              <button
                type="button"
                onClick={() => setShowAddFamilyModal(false)}
                className="text-white hover:bg-red-600 px-1 text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 pt-1">
              <label className="text-xs font-bold text-black" htmlFor="f80_famille_select">
                Choisir la famille :
              </label>
              <select
                id="f80_famille_select"
                value={selectedNewFamilyCode}
                onChange={(e) => setSelectedNewFamilyCode(e.target.value)}
                style={{ ...sunkenInputStyle, height: '26px', backgroundColor: '#ffffff' }}
                className="w-full px-2 text-xs font-bold cursor-pointer"
              >
                {Object.keys(FAMILLE_NAMES_MAP).map((code) => (
                  <option key={code} value={code}>
                    {code} - {FAMILLE_NAMES_MAP[code]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-300">
              <button
                type="button"
                onClick={() => setShowAddFamilyModal(false)}
                style={accessRaisedBtnStyle}
                className="px-3 py-1 text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleAddFamilyLine}
                className="px-3 py-1 text-xs font-bold bg-blue-700 hover:bg-blue-800 text-white rounded cursor-pointer shadow-xs"
              >
                Ajouter
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. DIALOGUE OFFICIEL D'ÉDITION DU RAPPORT [E80 Edition Objectif Tournée] */}
      {/* ========================================================================= */}
      {showEditionDialog && draftEntete && (
        <F80EditionObjectifTourneeDialog
          initialAnnee={parseInt(draftEntete.Mois.substring(0, 4)) || 2026}
          initialMoisNum={parseInt(draftEntete.Mois.substring(4, 6)) || 1}
          initialCodeTournee={draftEntete.CodeTournee}
          onClose={() => setShowEditionDialog(false)}
        />
      )}

      {/* ========================================================================= */}
      {/* 8. DIALOGUE OFFICIEL DE VALIDATION DU MOIS [F80 Validation objectif]     */}
      {/* ========================================================================= */}
      {showValidationModal && (
        <F80ValidationObjectifTourneeModal
          initialAnnee={draftEntete ? parseInt(draftEntete.Mois.substring(0, 4)) || 2026 : 2026}
          initialMoisNum={draftEntete ? parseInt(draftEntete.Mois.substring(4, 6)) || 1 : 1}
          onClose={() => setShowValidationModal(false)}
          onSuccess={() => {
            const reloaded = loadT80FromStorage()
            setRecords(reloaded)
            if (draftEntete) {
              const updatedSelf = reloaded.find(
                (r) =>
                  r.entete.CodeTournee === draftEntete.CodeTournee &&
                  r.entete.Mois === draftEntete.Mois
              )
              if (updatedSelf) {
                setDraftEntete({ ...updatedSelf.entete })
              }
            }
          }}
        />
      )}
    </div>
  )
}

