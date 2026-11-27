'use client'

import React, { useState, useMemo, useEffect } from 'react'
import {
  Lock,
  Unlock,
  Check,
  X,
  AlertTriangle,
  Info,
  Calendar,
  CheckCircle2,
  Truck,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  loadT80FromStorage,
  executeR80ValidationQuery,
  type T80ObjectifTourneeRecord,
} from '@/lib/msAccessObjectifTourneeEngine'

export interface F80ValidationObjectifTourneeModalProps {
  initialAnnee?: number
  initialMoisNum?: number
  onClose: () => void
  onSuccess?: () => void
}

const MONTHS_LIST = [
  { num: 1, label: '01 - Janvier' },
  { num: 2, label: '02 - Février' },
  { num: 3, label: '03 - Mars' },
  { num: 4, label: '04 - Avril' },
  { num: 5, label: '05 - Mai' },
  { num: 6, label: '06 - Juin' },
  { num: 7, label: '07 - Juillet' },
  { num: 8, label: '08 - Août' },
  { num: 9, label: '09 - Septembre' },
  { num: 10, label: '10 - Octobre' },
  { num: 11, label: '11 - Novembre' },
  { num: 12, label: '12 - Décembre' },
]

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

export function F80ValidationObjectifTourneeModal({
  initialAnnee = 2026,
  initialMoisNum = 1,
  onClose,
  onSuccess,
}: F80ValidationObjectifTourneeModalProps) {
  const [annee, setAnnee] = useState<number>(initialAnnee)
  const [moisNum, setMoisNum] = useState<number>(initialMoisNum)
  const [records, setRecords] = useState<T80ObjectifTourneeRecord[]>([])
  const [showConfirmValidation, setShowConfirmValidation] = useState<boolean>(false)
  const [showConfirmDevalidation, setShowConfirmDevalidation] = useState<boolean>(false)

  useEffect(() => {
    setRecords(loadT80FromStorage())
  }, [])

  const zanneeMois = useMemo(() => {
    return `${annee}${String(moisNum).padStart(2, '0')}`
  }, [annee, moisNum])

  // Filtrer les tournées de ce mois
  const monthTournees = useMemo(() => {
    return records.filter((r) => r.entete.Mois === zanneeMois)
  }, [records, zanneeMois])

  const validatedCount = useMemo(() => {
    return monthTournees.filter((r) => r.entete.Valider).length
  }, [monthTournees])

  const allValidated = monthTournees.length > 0 && validatedCount === monthTournees.length

  // ============================================================================
  // ÉVÉNEMENT : Valid_Click
  // ============================================================================
  const handleValidClick = () => {
    if (!annee || isNaN(annee)) {
      toast.error("Année Invalide......!'")
      return
    }

    if (!moisNum || isNaN(moisNum) || moisNum < 1 || moisNum > 12) {
      toast.error("Mois Invalide......!'")
      return
    }

    if (monthTournees.length === 0) {
      toast.warning(
        `Aucun objectif d'agence n'est enregistré pour le mois ${zanneeMois}. Veuillez d'abord générer les objectifs depuis l'écran Génération.`
      )
    }

    setShowConfirmValidation(true)
  }

  // Confirmation de la validation officielle R80
  const confirmValidation = () => {
    setShowConfirmValidation(false)
    const res = executeR80ValidationQuery(zanneeMois, true)
    setRecords(res.records)
    toast.success(
      `Objectifs des Agences VALIDÉS et VERROUILLÉS pour le mois ${zanneeMois} (${res.totalForMonth} agence(s) verrouillée(s)).`
    )
    if (onSuccess) onSuccess()
  }

  // Confirmation de la dévalidation (déverrouillage)
  const confirmDevalidation = () => {
    setShowConfirmDevalidation(false)
    const res = executeR80ValidationQuery(zanneeMois, false)
    setRecords(res.records)
    toast.info(
      `Objectifs des Agences DÉVERROUILLÉS pour le mois ${zanneeMois} (${res.totalForMonth} agence(s) modifiable(s)).`
    )
    if (onSuccess) onSuccess()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 animate-in fade-in duration-150 select-none font-sans">
      <div className="bg-[#ece9d8] border-2 border-slate-700 rounded-sm shadow-2xl w-full max-w-md flex flex-col overflow-hidden text-black font-sans">
        {/* Barre de titre Windows Classic */}
        <div className="bg-gradient-to-r from-[#000080] to-[#1084d0] text-white px-3 py-1 flex items-center justify-between border-b border-black text-xs font-bold">
          <div className="flex items-center gap-1.5">
            <span>🔒</span>
            <span>Validation Objectif Agence</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="bg-[#d4d0c8] text-black hover:bg-red-600 hover:text-white px-1.5 py-0.5 rounded-2xs border border-t-white border-l-white border-b-black border-r-black font-bold cursor-pointer text-[10px]"
          >
            ✕
          </button>
        </div>

        {/* Bandeau Bleu Royal "Validation Objectif Tournée" (Exacte Capture) */}
        <div className="bg-[#0000ff] text-white py-2 text-center border-b border-black shadow-xs">
          <h2 className="text-base font-bold tracking-wide" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
            Validation Objectif Agence
          </h2>
        </div>

        {/* Corps du Formulaire */}
        <div className="p-4 flex flex-col gap-4">
          <div className="grid grid-cols-12 gap-3 items-center">
            {/* Colonne gauche : Champs Année et Mois */}
            <div className="col-span-7 flex flex-col gap-3">
              {/* Champ Année */}
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-[#800000] w-14 text-right" htmlFor="f80_val_aa">
                  Année:
                </label>
                <input
                  id="f80_val_aa"
                  type="number"
                  value={annee}
                  onChange={(e) => setAnnee(parseInt(e.target.value) || 2026)}
                  style={{ ...sunkenInputStyle, height: '24px', backgroundColor: '#ffffff', width: '90px' }}
                  className="px-2 text-xs font-bold font-mono text-black text-center"
                />
              </div>

              {/* Champ Mois */}
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-[#800000] w-14 text-right" htmlFor="f80_val_zmois">
                  Mois:
                </label>
                <select
                  id="f80_val_zmois"
                  value={moisNum}
                  onChange={(e) => setMoisNum(parseInt(e.target.value) || 1)}
                  style={{ ...sunkenInputStyle, height: '24px', backgroundColor: '#ffffff', width: '130px' }}
                  className="px-1.5 text-xs font-semibold text-black cursor-pointer"
                >
                  {MONTHS_LIST.map((m) => (
                    <option key={m.num} value={m.num}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Colonne droite : Boutons Validation & Fermer (Disposition exacte Capture) */}
            <div className="col-span-5 flex flex-col gap-2 items-center justify-center">
              <button
                type="button"
                onClick={handleValidClick}
                style={{
                  ...accessRaisedBtnStyle,
                  minWidth: '105px',
                  minHeight: '28px',
                }}
                className="px-4 py-1 text-xs font-bold text-black hover:bg-white active:translate-y-px cursor-pointer flex items-center justify-center gap-1.5 border border-[#555] shadow-xs"
              >
                <Lock className="h-3.5 w-3.5 text-emerald-700" />
                <span>Validation</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                style={{
                  ...accessRaisedBtnStyle,
                  minWidth: '105px',
                  minHeight: '28px',
                }}
                className="px-4 py-1 text-xs font-bold text-black hover:bg-white active:translate-y-px cursor-pointer flex items-center justify-center gap-1 border border-[#555] shadow-xs"
              >
                Fermer
              </button>
            </div>
          </div>

          {/* Résumé de l'état pour la période ZanneeMois */}
          <div className="pt-2 border-t border-slate-300 flex flex-col gap-2 bg-[#f4f3ee] p-2.5 rounded border border-slate-300 text-xs">
            <div className="flex items-center justify-between font-bold">
              <span className="text-slate-800">
                Période ciblée : <span className="font-mono text-blue-900">{zanneeMois}</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  allValidated
                    ? 'bg-emerald-200 text-emerald-900 border border-emerald-400'
                    : 'bg-amber-100 text-amber-900 border border-amber-300'
                }`}
              >
                {allValidated ? '🔒 Entièrement Validé' : '⚠️ En Cours / Non Validé'}
              </span>
            </div>

            <div className="text-[11px] text-slate-600 flex items-center justify-between">
              <span>
                Agences trouvées : <strong>{monthTournees.length}</strong> (Validées :{' '}
                <strong className="text-emerald-700">{validatedCount}</strong> / Non validées :{' '}
                <strong className="text-amber-700">{monthTournees.length - validatedCount}</strong>)
              </span>

              {/* Bouton dévalidation optionnel pour administration */}
              {validatedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowConfirmDevalidation(true)}
                  className="text-[10px] text-amber-800 hover:underline font-bold cursor-pointer"
                >
                  Déverrouiller
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* DIALOGUE DE CONFIRMATION DE VALIDATION (Exact Message VBA)               */}
      {/* ========================================================================= */}
      {showConfirmValidation && (
        <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center p-3">
          <div className="bg-[#ece9d8] border-2 border-[#808080] p-4 rounded-sm shadow-2xl max-w-md w-full space-y-3 font-sans">
            <div className="flex items-center gap-2 text-amber-800 font-bold text-sm">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <span>Confirmation</span>
            </div>
            <p className="text-xs text-slate-800 font-medium">
              Attenstion..... ! Etes-vous sûr de vouloir Valider L'Objectif du Mois{' '}
              <strong className="font-mono text-blue-900 font-bold">{zanneeMois}</strong> ?
            </p>
            <p className="text-[11px] text-slate-500 italic">
              Cette opération exécutera la requête [R80 Validation objectif agence] et verrouillera l'ensemble des
              objectifs de ce mois contre toute modification.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-300">
              <button
                type="button"
                onClick={() => setShowConfirmValidation(false)}
                style={accessRaisedBtnStyle}
                className="px-3 py-1 text-xs font-bold cursor-pointer"
              >
                Non
              </button>
              <button
                type="button"
                onClick={confirmValidation}
                className="px-3 py-1 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded cursor-pointer shadow-xs"
              >
                Oui, Valider
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DIALOGUE DE CONFIRMATION DE DÉVALIDATION (DÉVERROUILLAGE)                */}
      {/* ========================================================================= */}
      {showConfirmDevalidation && (
        <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center p-3">
          <div className="bg-[#ece9d8] border-2 border-[#808080] p-4 rounded-sm shadow-2xl max-w-md w-full space-y-3 font-sans">
            <div className="flex items-center gap-2 text-blue-900 font-bold text-sm">
              <Unlock className="h-5 w-5 text-blue-600" />
              <span>Confirmation de Déverrouillage</span>
            </div>
            <p className="text-xs text-slate-800 font-medium">
              Êtes-vous sûr de vouloir <strong>DÉVALIDER</strong> les Objectifs des Agences pour le mois{' '}
              <strong className="font-mono text-blue-900 font-bold">{zanneeMois}</strong> afin de permettre leur modification ?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-300">
              <button
                type="button"
                onClick={() => setShowConfirmDevalidation(false)}
                style={accessRaisedBtnStyle}
                className="px-3 py-1 text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmDevalidation}
                className="px-3 py-1 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded cursor-pointer shadow-xs"
              >
                Oui, Déverrouiller
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

