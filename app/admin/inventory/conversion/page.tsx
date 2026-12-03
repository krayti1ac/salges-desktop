'use client'

import React, { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'

interface DanoneArticle {
  id: string
  ref: string
  code: string
  designation: string
  colisage: number
  stock: number
}

const DANONE_ARTICLES: DanoneArticle[] = [
  { id: '1', ref: 'C1035', code: '1010', designation: 'LP SALIM ELO 47CL', colisage: 12, stock: 287 },
  { id: '2', ref: 'C2001', code: '1160', designation: 'JAMILA GRENADINE 165G', colisage: 24, stock: 1364 },
  { id: '3', ref: 'C1230', code: '1230', designation: 'ACTIVIA 110G', colisage: 16, stock: 240 },
  { id: '4', ref: 'C1290', code: '1290', designation: 'DANETTE CREME CHOC 80 G', colisage: 16, stock: 300 },
  { id: '5', ref: 'C1340', code: '1340', designation: 'DANINO FRAISE 45G', colisage: 24, stock: 320 },
  { id: '6', ref: 'C1410', code: '1410', designation: 'ASSIRI FRAISE 180G', colisage: 24, stock: 540 },
  { id: '7', ref: 'C1520', code: '1520', designation: 'MOUFID VANILLE 110G', colisage: 16, stock: 410 },
]

const FRENCH_DATES = [
  'samedi 10 octobre 2026',
  'vendredi 9 octobre 2026',
  'jeudi 8 octobre 2026',
  'mercredi 7 octobre 2026',
]

function ConverterStockContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const modeParam = searchParams.get('mode') || 'reference'

  const [mode, setMode] = useState<'reference' | 'designation'>(
    modeParam === 'designation' ? 'designation' : 'reference'
  )
  const [selectedDate, setSelectedDate] = useState(FRENCH_DATES[0])
  const [article1Text, setArticle1Text] = useState('s')
  const [article2Text, setArticle2Text] = useState('')
  const [qt1, setQt1] = useState('')
  const [qt2, setQt2] = useState('')

  const handleSave = () => {
    if (!article1Text.trim() || !article2Text.trim()) {
      toast.error('Veuillez sélectionner Articles 1 et Article 2')
      return
    }
    toast.success(
      `Conversion enregistrée (${selectedDate}) : ${article1Text} (QT: ${qt1 || '1'}) >>>> ${article2Text} (QT: ${qt2 || '1'})`
    )
  }

  return (
    <div className="flex flex-col h-full bg-[#cddbe8] p-3 text-slate-800 text-xs font-sans select-none overflow-auto">
      {/* Classic WinForms Window: ConverterStock */}
      <div className="w-full max-w-5xl mx-auto bg-[#edf3f8] border border-[#7fa2c4] rounded-xs shadow-md overflow-hidden">
        {/* Title Bar */}
        <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span data-legacy-window-bar="true" className="text-[12px] font-normal text-slate-800">ConverterStock</span>
            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-300 text-[10px]">
              <button
                type="button"
                onClick={() => setMode('reference')}
                className={`px-2 py-0.5 rounded cursor-pointer ${
                  mode === 'reference'
                    ? 'bg-[#0078d7] text-white font-semibold'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Par reference
              </button>
              <button
                type="button"
                onClick={() => setMode('designation')}
                className={`px-2 py-0.5 rounded cursor-pointer ${
                  mode === 'designation'
                    ? 'bg-[#0078d7] text-white font-semibold'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Par designiation
              </button>
            </div>
          </div>

          <div data-legacy-window-bar="true" className="flex items-center gap-1">
            <button
              type="button"
              className="w-6 h-5 rounded-xs border border-slate-300 text-slate-600 hover:bg-slate-100 flex items-center justify-center text-[10px]"
            >
              _
            </button>
            <button
              type="button"
              className="w-6 h-5 rounded-xs border border-slate-300 text-slate-600 hover:bg-slate-100 flex items-center justify-center text-[10px]"
            >
              □
            </button>
            <button
              type="button"
              onClick={() => router.push('/admin')}
              className="w-6 h-5 rounded-xs border border-slate-300 text-slate-600 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Window Body */}
        <div className="p-6 flex flex-col items-center space-y-7 bg-[#edf3f8]">
          {/* Top Centered Date Picker */}
          <div className="w-[290px]">
            <select
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full h-7 px-2.5 bg-white border border-[#b5c7d9] rounded-xs text-[12px] text-slate-800 outline-none focus:border-[#0078d7] shadow-2xs"
            >
              {FRENCH_DATES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {/* Row 1: Articles 1 >>>> Article 2 */}
          <div className="w-full grid grid-cols-[1fr_60px_1fr] items-end gap-2 px-1">
            {/* Left: Articles 1 */}
            <div className="flex flex-col items-center">
              <label className="text-[12px] text-slate-800 mb-2">Articles 1</label>
              <div className="relative w-full">
                <input
                  type="text"
                  list="converter-articles-list"
                  value={article1Text}
                  onChange={(e) => setArticle1Text(e.target.value)}
                  className="w-full h-7 pl-2.5 pr-7 bg-white border border-[#0078d7] rounded-xs text-[12px] text-slate-900 outline-none shadow-2xs"
                />
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-[#0078d7]">
                  ▼
                </span>
              </div>
            </div>

            {/* Center Arrow */}
            <div className="flex items-center justify-center pb-1.5 text-[12px] font-mono tracking-tighter text-slate-700">
              &gt;&gt;&gt;&gt;
            </div>

            {/* Right: Article 2 */}
            <div className="flex flex-col items-center">
              <label className="text-[12px] text-slate-800 mb-2">Article 2</label>
              <div className="relative w-full">
                <input
                  type="text"
                  list="converter-articles-list"
                  value={article2Text}
                  onChange={(e) => setArticle2Text(e.target.value)}
                  className="w-full h-7 pl-2.5 pr-7 bg-white border border-[#b5c7d9] rounded-xs text-[12px] text-slate-900 outline-none focus:border-[#0078d7] shadow-2xs"
                />
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-slate-600">
                  ▼
                </span>
              </div>
            </div>
          </div>

          <datalist id="converter-articles-list">
            {DANONE_ARTICLES.map((art) => (
              <option
                key={art.id}
                value={
                  mode === 'reference'
                    ? `${art.ref} - ${art.designation}`
                    : `${art.designation} (${art.ref})`
                }
              />
            ))}
          </datalist>

          {/* Row 2: QT >>>> QT */}
          <div className="w-full grid grid-cols-[1fr_60px_1fr] items-end gap-2 px-1">
            {/* Left QT */}
            <div className="flex flex-col items-center">
              <label className="text-[12px] text-slate-800 mb-2">QT</label>
              <input
                type="number"
                value={qt1}
                onChange={(e) => setQt1(e.target.value)}
                className="w-[155px] h-7 px-2.5 bg-white border border-[#b5c7d9] rounded-xs text-[12px] text-center text-slate-900 outline-none focus:border-[#0078d7] shadow-2xs"
              />
            </div>

            {/* Center Arrow */}
            <div className="flex items-center justify-center pb-1.5 text-[12px] font-mono tracking-tighter text-slate-700">
              &gt;&gt;&gt;&gt;
            </div>

            {/* Right QT */}
            <div className="flex flex-col items-center">
              <label className="text-[12px] text-slate-800 mb-2">QT</label>
              <input
                type="number"
                value={qt2}
                onChange={(e) => setQt2(e.target.value)}
                className="w-[155px] h-7 px-2.5 bg-white border border-[#b5c7d9] rounded-xs text-[12px] text-center text-slate-900 outline-none focus:border-[#0078d7] shadow-2xs"
              />
            </div>
          </div>

          {/* Bottom Centered Enregistrer Button */}
          <div className="pt-1">
            <button
              type="button"
              onClick={handleSave}
              className="w-[145px] h-10 bg-white hover:bg-slate-50 active:bg-slate-100 border border-[#cbd5e1] rounded-xs text-[12px] text-slate-900 shadow-2xs cursor-pointer transition"
            >
              Enregistrer
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function StockConversionPage() {
  return (
    <Suspense fallback={<div className="p-4 text-xs text-slate-500">Chargement ConverterStock...</div>}>
      <ConverterStockContent />
    </Suspense>
  )
}
