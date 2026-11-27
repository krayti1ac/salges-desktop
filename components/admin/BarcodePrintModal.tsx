'use client'

import React from 'react'
import { Printer, X } from 'lucide-react'

interface BarcodePrintModalProps {
  isOpen: boolean
  onClose: () => void
  articleNom: string
  articleRef: string
  codeBarre: string
  prixVente: string
  copies: number
}

export default function BarcodePrintModal({
  isOpen,
  onClose,
  articleNom,
  articleRef,
  codeBarre,
  prixVente,
  copies,
}: BarcodePrintModalProps) {
  if (!isOpen) return null

  const handlePrint = () => {
    window.print()
  }

  const barcodeValue = codeBarre || '6111000001'
  const displayPrice = prixVente ? `${prixVente} DH` : '0.00 DH'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 select-none">
      <div className="w-[460px] max-w-[96vw] bg-[#edf2f7] border border-[#7ba2c7] shadow-2xl rounded-xs overflow-hidden flex flex-col font-sans text-xs">
        {/* Title Bar */}
        <div className="bg-gradient-to-r from-[#d9e6f3] to-[#c7daf0] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between">
          <span className="font-semibold text-slate-800 text-[12px] flex items-center gap-1.5">
            <Printer className="w-4 h-4 text-sky-700" />
            Impression Étiquettes Code-barres (5x3cm)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="w-5 h-4 flex items-center justify-center bg-transparent hover:bg-red-500 hover:text-white text-slate-700 text-[11px] rounded-xs transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-4 bg-white flex flex-col items-center gap-3">
          <div className="text-slate-600 text-xs">
            Aperçu avant impression ({copies} copie{copies > 1 ? 's' : ''}) :
          </div>

          {/* Thermal Label Preview (5x3 cm representation) */}
          <div className="w-[280px] h-[170px] border-2 border-dashed border-slate-400 p-2.5 rounded-sm flex flex-col justify-between items-center bg-white shadow-xs text-center font-mono print:border-none print:shadow-none">
            <div className="font-bold text-slate-900 text-xs truncate max-w-full">
              {articleNom}
            </div>

            <div className="flex flex-col items-center">
              {/* Barcode visual lines */}
              <div className="h-10 w-48 flex items-end justify-center gap-[2px] overflow-hidden my-1">
                {Array.from({ length: 42 }).map((_, i) => (
                  <div
                    key={i}
                    className={`bg-black h-full ${
                      i % 3 === 0 ? 'w-[3px]' : i % 5 === 0 ? 'w-[1px]' : 'w-[2px]'
                    }`}
                  />
                ))}
              </div>
              <span className="text-[11px] font-bold tracking-widest text-slate-800">
                {barcodeValue}
              </span>
            </div>

            <div className="w-full flex items-center justify-between text-[11px] font-bold border-t border-slate-200 pt-1">
              <span className="text-slate-600">REF: {articleRef}</span>
              <span className="text-emerald-700 font-extrabold">{displayPrice}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-2.5 bg-[#edf2f7] border-t border-[#cbd5e1] flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xs font-semibold text-xs cursor-pointer"
          >
            Fermer
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="px-6 py-1 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-xs font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimer ({copies})
          </button>
        </div>
      </div>
    </div>
  )
}

