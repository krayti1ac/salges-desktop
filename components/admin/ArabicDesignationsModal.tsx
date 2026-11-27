'use client'

import React, { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { Search } from 'lucide-react'
import { saveSharedArticle } from '@/lib/actions/shared-articles'

export interface ArticleArabicItem {
  id: string
  ref: string
  num: string
  nom: string
  posName: string
}

interface ArabicDesignationsModalProps {
  isOpen: boolean
  onClose: () => void
  articles: Array<{
    id: string
    ref: string
    num: string
    nom: string
    posName: string
  }>
  onSave: (updated: Array<{ id: string; posName: string }>) => void
}

export default function ArabicDesignationsModal({
  isOpen,
  onClose,
  articles,
  onSave,
}: ArabicDesignationsModalProps) {
  const [items, setItems] = useState<ArticleArabicItem[]>([])
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setItems(
      articles.map((a) => ({
        id: a.id,
        ref: a.ref,
        num: a.num,
        nom: a.nom,
        posName: a.posName || '',
      }))
    )
  }, [isOpen, articles])

  if (!isOpen) return null

  const filtered = items.filter((it) => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      it.ref.toLowerCase().includes(q) ||
      it.num.includes(q) ||
      it.nom.toLowerCase().includes(q) ||
      it.posName.toLowerCase().includes(q)
    )
  })

  const handleUpdate = (id: string, val: string) => {
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, posName: val } : i))
    )
  }

  const handleEnregistrer = () => {
    onSave(items.map((i) => ({ id: i.id, posName: i.posName })))

    // Save to shared article images as well
    for (const it of items) {
      if (it.posName) {
        void saveSharedArticle({
          code: it.num,
          ref: it.ref,
          designation: it.posName,
          pu: 0,
          packaging_qty: 1,
          category: 'LAIT',
          stock: 50,
        })
      }
    }

    toast.success('Désignations en arabe enregistrées avec succès !')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 select-none">
      <div className="w-[780px] max-w-[96vw] bg-[#edf2f7] border border-[#7ba2c7] shadow-2xl rounded-xs overflow-hidden flex flex-col font-sans text-xs">
        {/* Title Bar */}
        <div className="bg-gradient-to-r from-[#d9e6f3] to-[#c7daf0] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between">
          <span className="font-semibold text-slate-800 text-[12px]">
            Désignations en Arabe (POS & Impression)
          </span>
          <div className="flex items-center space-x-1">
            <button
              type="button"
              className="w-5 h-4 flex items-center justify-center bg-transparent hover:bg-slate-300 text-slate-700 text-[10px] rounded-xs cursor-pointer"
            >
              _
            </button>
            <button
              type="button"
              className="w-5 h-4 flex items-center justify-center bg-transparent hover:bg-slate-300 text-slate-700 text-[10px] rounded-xs cursor-pointer"
            >
              □
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-5 h-4 flex items-center justify-center bg-transparent hover:bg-red-500 hover:text-white text-slate-700 text-[11px] rounded-xs transition-colors cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="p-2.5 bg-[#edf2f7] border-b border-[#cbd5e1] flex items-center gap-2">
          <Search className="w-4 h-4 text-slate-500" />
          <input
            type="text"
            placeholder="Rechercher par référence, nom ou arabe..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 h-6 px-2 border border-[#8faec7] bg-white rounded-xs text-slate-900 focus:outline-none"
          />
          <span className="text-[11px] text-slate-600 font-semibold">
            {filtered.length} article(s)
          </span>
        </div>

        {/* DataGrid */}
        <div className="p-2 bg-white flex-1 min-h-[300px] max-h-[460px] overflow-auto">
          <table className="w-full border-collapse border border-[#c7d5e2] text-xs">
            <thead>
              <tr className="bg-[#f2f6fa] text-slate-700 font-semibold text-[11px] border-b border-[#c7d5e2]">
                <th className="w-16 border-r border-[#c7d5e2] py-1 px-2 text-center">N°</th>
                <th className="w-20 border-r border-[#c7d5e2] py-1 px-2 text-center">Ref</th>
                <th className="border-r border-[#c7d5e2] py-1 px-2 text-left">Nom Français</th>
                <th className="border-r border-[#c7d5e2] py-1 px-2 text-right w-72">Désignation Arabe (POS)</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id} className="border-b border-[#e2e8f0] hover:bg-slate-50">
                  <td className="border-r border-[#c7d5e2] p-1 text-center font-mono font-bold text-slate-700">
                    {item.num}
                  </td>
                  <td className="border-r border-[#c7d5e2] p-1 text-center font-bold text-sky-800">
                    {item.ref}
                  </td>
                  <td className="border-r border-[#c7d5e2] p-1 text-slate-900">
                    {item.nom}
                  </td>
                  <td className="p-0.5 text-right">
                    <input
                      type="text"
                      dir="rtl"
                      data-no-translate="true"
                      value={item.posName}
                      onChange={(e) => handleUpdate(item.id, e.target.value)}
                      placeholder="اكتب التسمية بالعربية..."
                      className="w-full h-6 px-2 text-right bg-transparent border border-transparent hover:border-[#8faec7] focus:border-[#0284c7] focus:bg-white rounded-xs font-semibold text-slate-900 focus:outline-none"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="p-2.5 bg-[#edf2f7] border-t border-[#cbd5e1] flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xs font-semibold text-xs cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={handleEnregistrer}
            className="px-6 py-1 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-xs font-bold text-xs shadow-xs cursor-pointer"
          >
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  )
}

