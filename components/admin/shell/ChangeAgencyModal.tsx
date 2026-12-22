'use client'

import React from 'react'
import { X } from 'lucide-react'

interface ChangeAgencyModalProps {
  isAr: boolean
  tempAgencySelect: string
  setTempAgencySelect: (val: string) => void
  availableAgenciesList: string[]
  onClose: () => void
  onConfirm: () => void
}

export default function ChangeAgencyModal({
  isAr,
  tempAgencySelect,
  setTempAgencySelect,
  availableAgenciesList,
  onClose,
  onConfirm,
}: ChangeAgencyModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-2xs flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-lg border border-slate-300 bg-[#edf3f8] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="bg-[#f0f4f8] border-b border-slate-300 px-3.5 py-2 flex items-center justify-between select-none">
          <span className="text-xs font-bold text-slate-800">
            {isAr ? 'SALGES — تغيير الوكالة' : 'SALGES — Changer d’Agence'}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Fermer'}
            className="w-5 h-5 rounded border border-slate-300 text-slate-500 hover:bg-rose-500 hover:border-rose-500 hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <label htmlFor="salges-change-agency-select" className="text-xs font-semibold text-slate-800 min-w-[60px]">
              {isAr ? 'الوكالة :' : 'Agence :'}
            </label>
            <select
              id="salges-change-agency-select"
              aria-label={isAr ? 'الوكالة' : 'Agence'}
              value={tempAgencySelect}
              onChange={(e) => setTempAgencySelect(e.target.value)}
              className="flex-1 bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-900 shadow-2xs focus:outline-none focus:ring-1 focus:ring-sky-600"
            >
              {availableAgenciesList.map((ag) => (
                <option key={ag} value={ag}>
                  {ag}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
            >
              {isAr ? 'إلغاء' : 'Annuler'}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="px-6 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-md text-xs font-bold shadow-xs transition cursor-pointer"
            >
              {isAr ? 'تأكيد' : 'Valider'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
