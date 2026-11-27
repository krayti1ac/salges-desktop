'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import {
  Barcode,
  Printer,
  Search,
  Plus,
  Trash2,
  Copy,
  Settings,
  Layers,
  Sparkles,
  CheckCircle,
} from 'lucide-react'

interface BarcodeArticle {
  code: string
  ref?: string
  ean13: string
  designation: string
  famille: string
  prixTTC: number
  nbCopies: number
}

const DEFAULT_ARTICLES: BarcodeArticle[] = [
  { code: '1010', ref: 'C1035', ean13: '6111242101015', designation: 'LP SALIM ELO 47CL', famille: 'LAIT', prixTTC: 4.0, nbCopies: 24 },
  { code: '1070', ref: 'C1267', ean13: '6111242107017', designation: 'DANONE MAX 250G', famille: 'YAOURT', prixTTC: 3.0, nbCopies: 24 },
  { code: '1080', ref: 'C1223', ean13: '6111242108014', designation: 'DANONE A BOIRE 170G', famille: 'YAOURT', prixTTC: 2.5, nbCopies: 12 },
  { code: '1100', ref: 'C1100', ean13: '6111242110017', designation: 'ACTIMEL PROTECT 100G', famille: 'YAOURT', prixTTC: 4.5, nbCopies: 12 },
  { code: '1141', ref: 'C1141', ean13: '6111242114114', designation: 'ASSIRI 440G', famille: 'YAOURT', prixTTC: 4.2, nbCopies: 12 },
  { code: '1160', ref: 'C2001', ean13: '6111242116019', designation: 'JAMILA GRENADINE 165G', famille: 'YAOURT', prixTTC: 2.5, nbCopies: 12 },
]

function BarcodeLabelsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const formatParam = searchParams.get('format')
  const modeParam = searchParams.get('mode')
  const [articles, setArticles] = useState<BarcodeArticle[]>(DEFAULT_ARTICLES)
  const [selectedFormat, setSelectedFormat] = useState<'A4_24' | 'A4_40' | 'THERMAL_50x30' | 'THERMAL_40x25'>(
    formatParam === 'thermal' ? 'THERMAL_50x30' : 'A4_24'
  )

  useEffect(() => {
    if (formatParam === 'thermal') {
      setSelectedFormat('THERMAL_50x30')
    }
  }, [formatParam])
  const [showPrice, setShowPrice] = useState(true)
  const [showLot, setShowLot] = useState(true)
  const [lotText, setLotText] = useState('L' + new Date().toISOString().slice(2, 10).replace(/-/g, ''))
  const [selectedArticleIdx, setSelectedArticleIdx] = useState(0)

  const activeArticle = articles[selectedArticleIdx] || articles[0]

  const totalEtiquettes = useMemo(() => {
    return articles.reduce((sum, a) => sum + (a.nbCopies || 0), 0)
  }, [articles])

  const handleUpdateCopies = (code: string, copies: number) => {
    setArticles((prev) =>
      prev.map((a) => (a.code === code ? { ...a, nbCopies: Math.max(1, copies) } : a))
    )
  }

  const handleRemoveArticle = (code: string) => {
    setArticles((prev) => prev.filter((a) => a.code !== code))
  }

  const handlePrintLabels = () => {
    if (articles.length === 0) {
      toast.error('Aucun article sélectionné pour impression')
      return
    }
    toast.success(
      `Impression lancée : ${totalEtiquettes} étiquettes au format [${selectedFormat}] vers l'imprimante thermique.`
    )
  }

  return (
    <div className="flex flex-col h-full bg-[#f1f5f9] font-sans select-none text-slate-800 text-xs">
      {/* Top Banner Header */}
      <div className="bg-[#0f3b60] text-white px-4 py-2 flex items-center justify-between shadow-xs border-b border-[#0c2f4d]">
        <div className="flex items-center gap-3">
          <Barcode className="h-4 w-4 text-sky-300" />
          <span className="font-bold text-sm tracking-wide">
            Générateur & Impression d&apos;Étiquettes Codes-barres
          </span>
          {modeParam === 'generator' && (
            <span className="px-2 py-0.5 rounded bg-sky-600 text-white text-[10px] font-bold">
              Mode Générateur EAN13
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handlePrintLabels}
            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-xs flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Imprimer {totalEtiquettes} Étiquettes</span>
          </button>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="flex-1 p-3 flex gap-3 overflow-hidden">
        {/* Left: Article Selection Table & Copies */}
        <div className="flex-1 bg-white rounded border border-slate-300 shadow-2xs flex flex-col overflow-hidden">
          <div className="bg-[#f8fafc] px-3 py-2 border-b border-slate-200 flex items-center justify-between font-bold text-slate-700">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-sky-700" />
              <span>Articles Sélectionnés pour l'Étiquetage</span>
            </div>
            <span className="text-xs text-sky-800 font-mono">
              Total à imprimer : {totalEtiquettes} étiquettes
            </span>
          </div>

          <div className="flex-1 overflow-y-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#f1f5f9] text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="py-1.5 px-3 text-left font-bold w-20">Ref</th>
                  <th className="py-1.5 px-3 text-left font-bold w-36">Code-barres EAN13</th>
                  <th className="py-1.5 px-3 text-left font-bold">Désignation Produit</th>
                  <th className="py-1.5 px-3 text-right font-bold w-24">Prix TTC</th>
                  <th className="py-1.5 px-3 text-right font-bold w-28 bg-amber-50">Nb Copies</th>
                  <th className="py-1.5 px-2 text-center font-bold w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {articles.map((art, idx) => {
                  const isSel = idx === selectedArticleIdx
                  return (
                    <tr
                      key={art.code}
                      onClick={() => setSelectedArticleIdx(idx)}
                      className={`cursor-pointer transition ${
                        isSel ? 'bg-sky-50 font-semibold' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2 px-3 font-mono font-bold text-sky-800">{art.ref || art.code}</td>
                      <td className="py-2 px-3 font-mono text-slate-600">{art.ean13}</td>
                      <td className="py-2 px-3 font-bold text-slate-800">{art.designation}</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-900">
                        {art.prixTTC.toFixed(2)} DH
                      </td>
                      <td className="py-2 px-3 text-right bg-amber-50/50">
                        <input
                          type="number"
                          min="1"
                          value={art.nbCopies}
                          onChange={(e) => handleUpdateCopies(art.code, parseInt(e.target.value) || 1)}
                          onClick={(e) => e.stopPropagation()}
                          className="w-16 border border-amber-300 rounded px-1.5 py-0.5 text-right font-bold text-xs"
                        />
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleRemoveArticle(art.code)
                          }}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Label Settings & Live Preview */}
        <div className="w-80 flex flex-col gap-3 overflow-y-auto">
          {/* Format Settings */}
          <div className="bg-white p-3 rounded border border-slate-300 shadow-2xs space-y-3">
            <div className="font-bold text-slate-700 text-xs border-b border-slate-200 pb-1.5 flex items-center gap-1.5">
              <Settings className="h-3.5 w-3.5 text-slate-500" />
              <span>Paramètres du Format d'Étiquette</span>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-semibold text-slate-600 block">
                Format Papier / Imprimante :
              </label>
              <select
                value={selectedFormat}
                onChange={(e) => setSelectedFormat(e.target.value as any)}
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1 text-xs font-bold"
              >
                <option value="A4_24">Planche A4 (24 étiquettes - 3 x 8)</option>
                <option value="A4_40">Planche A4 (40 étiquettes - 4 x 10)</option>
                <option value="THERMAL_50x30">Rouleau Thermique 50 x 30 mm</option>
                <option value="THERMAL_40x25">Rouleau Thermique 40 x 25 mm</option>
              </select>

              <div className="space-y-1.5 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-semibold">
                  <input
                    type="checkbox"
                    checked={showPrice}
                    onChange={(e) => setShowPrice(e.target.checked)}
                    className="h-3.5 w-3.5 rounded text-sky-600"
                  />
                  <span>Afficher le Prix TTC</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-semibold">
                  <input
                    type="checkbox"
                    checked={showLot}
                    onChange={(e) => setShowLot(e.target.checked)}
                    className="h-3.5 w-3.5 rounded text-sky-600"
                  />
                  <span>Afficher N° Lot & Date</span>
                </label>
              </div>

              {showLot && (
                <div className="pt-1">
                  <label className="text-[10px] text-slate-500 block">N° Lot Par Défaut :</label>
                  <input
                    type="text"
                    value={lotText}
                    onChange={(e) => setLotText(e.target.value)}
                    className="w-full border border-slate-300 rounded px-2 py-0.5 text-xs font-mono font-bold"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Live Preview Card */}
          <div className="bg-white p-3 rounded border border-slate-300 shadow-2xs space-y-2 flex flex-col items-center">
            <span className="font-bold text-slate-700 text-xs self-start">Aperçu Réel de l'Étiquette</span>

            {activeArticle && (
              <div className="w-56 p-3 bg-white border-2 border-slate-800 rounded shadow-md flex flex-col items-center justify-between text-center select-none">
                <div className="text-[10px] font-bold text-sky-900 tracking-wider uppercase mb-1">
                  CENTRALE DANONE
                </div>

                <div className="font-bold text-xs text-slate-900 leading-tight line-clamp-2 mb-1.5">
                  {activeArticle.designation}
                </div>

                {/* Simulated EAN-13 Barcode */}
                <div className="w-full flex flex-col items-center my-1">
                  <div className="h-10 w-44 bg-repeating-linear-stripes flex items-center justify-center border-x border-slate-900">
                    <div className="w-full h-full flex justify-between px-1">
                      {Array.from({ length: 32 }).map((_, i) => (
                        <div
                          key={i}
                          className="bg-black h-full"
                          style={{ width: i % 3 === 0 ? '3px' : i % 2 === 0 ? '1px' : '2px' }}
                        />
                      ))}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] tracking-widest text-slate-700 mt-0.5 font-bold">
                    {activeArticle.ean13}
                  </span>
                </div>

                <div className="w-full flex items-center justify-between border-t border-slate-200 pt-1.5 mt-1 text-[11px]">
                  {showLot && <span className="font-mono text-slate-500 text-[9px]">{lotText}</span>}
                  {showPrice && (
                    <span className="font-black text-sm text-slate-900 ml-auto">
                      {activeArticle.prixTTC.toFixed(2)} DH
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function BarcodeLabelsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-slate-500 font-sans">
          Chargement du générateur codes-barres...
        </div>
      }
    >
      <BarcodeLabelsContent />
    </Suspense>
  )
}

