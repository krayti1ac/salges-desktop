'use client'

import React, { useEffect, useRef } from 'react'
import { LogOut, Loader2 } from 'lucide-react'

interface LogoutConfirmModalProps {
  isAr: boolean
  isLoggingOut: boolean
  onClose: () => void
  onConfirm: () => void
}

export default function LogoutConfirmModal({
  isAr,
  isLoggingOut,
  onClose,
  onConfirm,
}: LogoutConfirmModalProps) {
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoggingOut) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isLoggingOut, onClose])

  useEffect(() => {
    cardRef.current?.focus()
  }, [])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[1px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoggingOut) onClose()
      }}
    >
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="logout-confirm-title"
        tabIndex={-1}
        className="w-full max-w-sm rounded-2xl bg-white shadow-2xl border border-slate-200 p-6 text-center animate-in fade-in zoom-in-95 duration-150 outline-none"
      >
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border-4 border-slate-300 text-slate-400">
          <span className="text-3xl font-bold">?</span>
        </div>
        <h2 id="logout-confirm-title" className="text-base font-bold text-slate-800">
          {isAr ? 'تسجيل خروج' : 'Déconnexion'}
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          {isAr ? 'هل أنت متأكد من تسجيل الخروج؟' : 'Voulez-vous vraiment vous déconnecter ?'}
        </p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoggingOut}
            className="inline-flex items-center gap-2 rounded-md bg-[#5c6bc0] hover:bg-[#4b5ab0] disabled:opacity-60 text-white px-5 py-2 text-sm font-semibold transition cursor-pointer"
          >
            {isLoggingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
            {isAr ? 'تأكيد' : 'Confirmer'}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoggingOut}
            className="inline-flex items-center gap-2 rounded-md bg-slate-500 hover:bg-slate-600 disabled:opacity-60 text-white px-5 py-2 text-sm font-semibold transition cursor-pointer"
          >
            {isAr ? 'إلغاء' : 'Annuler'}
          </button>
        </div>
      </div>
    </div>
  )
}
