'use client'

import React, { useState, useEffect } from 'react'
import { useSalgesWorkspaceMode } from '@/lib/salges-ui-template'

export interface AccessRecordNavigatorProps {
  currentIndex: number // 0-based
  totalRecords: number
  onNavigate: (newIndex: number) => void
  onAddNew?: () => void
  isFiltered?: boolean
  labelPrefix?: string
  className?: string
  style?: React.CSSProperties
}

const accessRaisedBtnStyle: React.CSSProperties = {
  backgroundColor: '#f4f3ee',
  backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #ece9d8 100%)',
  border: '1px solid #7c7c7c',
  borderRadius: '3px',
  boxShadow:
    'inset 1px 1px 0px rgba(255, 255, 255, 0.95), inset -1px -1px 0px rgba(0, 0, 0, 0.08), 0 1px 1px rgba(0, 0, 0, 0.1)',
  fontFamily: 'Tahoma, Arial, sans-serif',
  transition: 'all 0.1s ease-in-out',
}

const accessSunkenInputStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderTop: '1px solid #7f9db9',
  borderLeft: '1px solid #7f9db9',
  borderRight: '1px solid #dcdcdc',
  borderBottom: '1px solid #dcdcdc',
  fontFamily: 'Tahoma, Arial, sans-serif',
}

export function AccessRecordNavigator({
  currentIndex,
  totalRecords,
  onNavigate,
  onAddNew,
  isFiltered = false,
  labelPrefix = 'Enregistrement :',
  className = '',
  style,
}: AccessRecordNavigatorProps) {
  // Valeur saisie dans la boîte de saisie numérique (1-based pour l'utilisateur)
  const [inputValue, setInputValue] = useState<string>(String(totalRecords > 0 ? currentIndex + 1 : 0))

  useEffect(() => {
    setInputValue(String(totalRecords > 0 ? currentIndex + 1 : 0))
  }, [currentIndex, totalRecords])

  const handleApplyInput = () => {
    const num = parseInt(inputValue, 10)
    if (isNaN(num)) {
      setInputValue(String(currentIndex + 1))
      return
    }
    const clamped = Math.max(1, Math.min(totalRecords, num))
    onNavigate(clamped - 1)
    setInputValue(String(clamped))
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleApplyInput()
    } else if (e.key === 'Escape') {
      setInputValue(String(currentIndex + 1))
    }
  }

  const canGoPrev = currentIndex > 0
  const canGoNext = totalRecords > 0 && currentIndex < totalRecords - 1
  const workspaceMode = useSalgesWorkspaceMode()
  const isModern = workspaceMode === 'smart'

  const navBtnClass = isModern
    ? 'px-2 py-0.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer shadow-2xs transition'
    : 'px-1.5 py-0.5 font-black text-black disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white active:translate-y-0.2 cursor-pointer shadow-2xs'
  const navBtnStyle = isModern ? undefined : accessRaisedBtnStyle
  const navInputClass = isModern
    ? 'w-12 h-6 rounded-md border border-slate-300 bg-white text-center font-bold text-xs text-slate-900 focus:outline-none focus:border-sky-500'
    : 'w-12 h-5 text-center font-bold text-xs text-black focus:outline-none focus:bg-yellow-50'
  const navInputStyle = isModern ? undefined : accessSunkenInputStyle

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1 select-none font-sans text-xs max-w-full ${className}`}
      style={style}
    >
      <span className={`text-[11px] font-bold mr-0.5 ${isModern ? 'text-slate-600' : 'text-slate-800'}`}>
        {labelPrefix}
      </span>

      {/* Bouton Premier enregistrement (|◀) */}
      <button
        type="button"
        title="Premier enregistrement (|◀)"
        disabled={!canGoPrev}
        onClick={() => onNavigate(0)}
        className={navBtnClass}
        style={navBtnStyle}
      >
        |◀
      </button>

      {/* Bouton Précédent (◀) */}
      <button
        type="button"
        title="Enregistrement précédent (◀)"
        disabled={!canGoPrev}
        onClick={() => onNavigate(currentIndex - 1)}
        className={navBtnClass}
        style={navBtnStyle}
      >
        ◀
      </button>

      {/* Boîte de saisie directe du numéro de fiche [ X ] */}
      <input
        type="text"
        title="Taper le numéro d'enregistrement et appuyer sur Entrée"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onBlur={handleApplyInput}
        onKeyDown={handleKeyDown}
        className={navInputClass}
        style={navInputStyle}
      />

      {/* Libellé sur Total */}
      <span className={`text-[11px] font-bold mx-1 ${isModern ? 'text-slate-600' : 'text-slate-800'}`}>
        sur {totalRecords}
        {isFiltered && <span className="text-[10px] text-sky-700 ml-1 font-semibold">(filtré)</span>}
      </span>

      {/* Bouton Suivant (▶) */}
      <button
        type="button"
        title="Enregistrement suivant (▶)"
        disabled={!canGoNext}
        onClick={() => onNavigate(currentIndex + 1)}
        className={navBtnClass}
        style={navBtnStyle}
      >
        ▶
      </button>

      {/* Bouton Dernier enregistrement (▶|) */}
      <button
        type="button"
        title="Dernier enregistrement (▶|)"
        disabled={!canGoNext}
        onClick={() => onNavigate(totalRecords - 1)}
        className={navBtnClass}
        style={navBtnStyle}
      >
        ▶|
      </button>

      {/* Bouton Nouvel enregistrement (✳) */}
      {onAddNew && (
        <button
          type="button"
          title="Nouvel enregistrement (✳)"
          onClick={onAddNew}
          className={
            isModern
              ? 'px-2 py-0.5 rounded-md border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 font-bold text-emerald-700 cursor-pointer shadow-2xs ml-0.5 transition'
              : 'px-1.5 py-0.5 font-black text-blue-900 hover:bg-white active:translate-y-0.2 cursor-pointer shadow-2xs ml-0.5'
          }
          style={navBtnStyle}
        >
          ✳
        </button>
      )}
    </div>
  )
}

