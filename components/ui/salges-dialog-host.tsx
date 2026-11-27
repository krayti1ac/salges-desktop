'use client'

import React, { useEffect, useRef, useState } from 'react'
import { AlertTriangle, HelpCircle, Info, X } from 'lucide-react'
import {
  subscribeSalgesDialogs,
  type SalgesDialogRequest,
} from '@/lib/ui-dialogs'
import { useLanguage } from '@/lib/context/LanguageContext'

export default function SalgesDialogHost() {
  const { language } = useLanguage()
  const isAr = language === 'ar'
  const [queue, setQueue] = useState<SalgesDialogRequest[]>([])
  const [inputValue, setInputValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const confirmBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    return subscribeSalgesDialogs((req) => {
      setQueue((prev) => [...prev, req])
    })
  }, [])

  const active = queue[0] || null

  useEffect(() => {
    if (!active) return
    if (active.kind === 'prompt') {
      setInputValue(active.defaultValue || '')
      setTimeout(() => inputRef.current?.focus(), 20)
    } else {
      setTimeout(() => confirmBtnRef.current?.focus(), 20)
    }
  }, [active])

  const closeCurrent = (result: boolean | string | null | undefined) => {
    if (!active) return
    const current = active
    setQueue((prev) => prev.slice(1))
    current.resolve(result)
  }

  useEffect(() => {
    if (!active) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        if (active.kind === 'confirm') closeCurrent(false)
        else if (active.kind === 'prompt') closeCurrent(null)
        else closeCurrent(undefined)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  if (!active) return null

  const variant = active.options?.variant || (active.kind === 'confirm' ? 'warning' : 'default')
  const defaultTitle =
    active.kind === 'confirm'
      ? isAr
        ? 'تأكيد العملية — SALGES'
        : 'Confirmation — SALGES'
      : active.kind === 'prompt'
      ? isAr
        ? 'إدخال قيمة — SALGES'
        : 'Saisie requise — SALGES'
      : isAr
      ? 'تنبيه النظام — SALGES'
      : 'Information — SALGES'

  const title = active.options?.title || defaultTitle
  const confirmLabel =
    active.options?.confirmText ||
    (active.kind === 'alert'
      ? isAr
        ? 'حسناً'
        : 'OK'
      : isAr
      ? 'تأكيد'
      : 'Confirmer')
  const cancelLabel =
    active.options?.cancelText || (isAr ? 'إلغاء' : 'Annuler')

  const handleConfirm = () => {
    if (active.kind === 'confirm') closeCurrent(true)
    else if (active.kind === 'prompt') closeCurrent(inputValue)
    else closeCurrent(undefined)
  }

  const handleCancel = () => {
    if (active.kind === 'confirm') closeCurrent(false)
    else if (active.kind === 'prompt') closeCurrent(null)
    else closeCurrent(undefined)
  }

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-4 animate-in fade-in duration-150"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md overflow-hidden rounded-xl border border-slate-300 bg-white text-slate-900 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-2.5 text-white">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wide">
            {variant === 'danger' || variant === 'warning' ? (
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
            ) : active.kind === 'prompt' ? (
              <HelpCircle className="h-4 w-4 text-sky-400 shrink-0" />
            ) : (
              <Info className="h-4 w-4 text-sky-400 shrink-0" />
            )}
            <span>{title}</span>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="rounded p-1 text-slate-300 hover:bg-white/15 hover:text-white transition cursor-pointer"
            aria-label={cancelLabel}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-line">
            {active.message}
          </p>

          {active.kind === 'prompt' && (
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleConfirm()
                }
              }}
              placeholder={active.options?.placeholder || ''}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            {active.kind !== 'alert' && (
              <button
                type="button"
                onClick={handleCancel}
                className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                {cancelLabel}
              </button>
            )}
            <button
              ref={confirmBtnRef}
              type="button"
              onClick={handleConfirm}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold text-white shadow-xs transition cursor-pointer ${
                variant === 'danger'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-[#0284c7] hover:bg-[#0369a1]'
              }`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
