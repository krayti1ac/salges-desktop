'use client'

import React from 'react'
import { Edit3, Filter } from 'lucide-react'

export interface ModeSaisieListeToggleProps {
  isListMode: boolean
  onToggle: () => void
  saisieLabel?: string
  listLabel?: string
  count?: number
  className?: string
  title?: string
}

/**
 * Bouton unifié de bascule Mode Saisie / Mode Liste (calqué sur l'écran Commandes Fournisseurs).
 * S'adapte automatiquement aux thèmes Classique MS Access et Moderne SALGES Desktop.
 */
export default function ModeSaisieListeToggle({
  isListMode,
  onToggle,
  saisieLabel = 'Mode Saisie',
  listLabel = 'Mode Liste',
  count,
  className = '',
  title,
}: ModeSaisieListeToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      title={
        title ||
        (isListMode
          ? 'Basculer vers le formulaire de saisie'
          : 'Basculer vers le tableau de recherche / liste')
      }
      className={`border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] active:border-t-[#404040] active:border-l-[#404040] active:border-r-white active:border-b-white px-2.5 py-1 font-bold text-xs text-center leading-tight shadow inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
        isListMode
          ? 'bg-amber-200 text-amber-950 hover:bg-amber-300'
          : 'bg-[#d4d0c8] text-black hover:bg-[#e4e4e4]'
      } ${className}`}
    >
      {isListMode ? (
        <Edit3 className="w-3.5 h-3.5 text-amber-900 shrink-0" />
      ) : (
        <Filter className="w-3.5 h-3.5 text-blue-900 shrink-0" />
      )}
      <span>
        {isListMode
          ? saisieLabel
          : typeof count === 'number'
            ? `${listLabel} (${count})`
            : listLabel}
      </span>
    </button>
  )
}
