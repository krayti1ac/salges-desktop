'use client'

import React, { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { Search } from 'lucide-react'
import { useLanguage } from '@/lib/context/LanguageContext'

export interface ClientArabicItem {
  id: string
  code: string
  nom: string
  nomArabe: string
}

interface ClientArabicModalProps {
  isOpen: boolean
  onClose: () => void
  clients: Array<{
    id: string
    code: string
    nom: string
    nomArabe?: string
  }>
  onSave: (updated: Array<{ id: string; nomArabe: string }>) => void
}

export default function ClientArabicModal({
  isOpen,
  onClose,
  clients,
  onSave,
}: ClientArabicModalProps) {
  const { isAr } = useLanguage()
  const [items, setItems] = useState<ClientArabicItem[]>([])
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setItems(
      clients.map((c) => ({
        id: c.id,
        code: c.code,
        nom: c.nom,
        nomArabe: c.nomArabe || '',
      }))
    )
  }, [isOpen, clients])

  if (!isOpen) return null

  const filtered = items.filter((it) => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      it.code.toLowerCase().includes(q) ||
      it.nom.toLowerCase().includes(q) ||
      it.nomArabe.toLowerCase().includes(q)
    )
  })

  const handleUpdate = (id: string, val: string) => {
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, nomArabe: val } : i))
    )
  }

  const handleEnregistrer = () => {
    onSave(items.map((i) => ({ id: i.id, nomArabe: i.nomArabe })))
    toast.success('Désignations en arabe des clients enregistrées avec succès !')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 select-none">
      <div className="w-[780px] max-w-[96vw] bg-[#edf2f7] border border-[#7ba2c7] shadow-2xl rounded-xs overflow-hidden flex flex-col font-sans text-xs">
        {/* Title Bar */}
        <div className="bg-gradient-to-r from-[#d9e6f3] to-[#c7daf0] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between">
          <span className="font-semibold text-slate-800 text-[12px]">
            {isAr ? 'تسمية الزبائن بالعربية' : 'Désignations en Arabe des Clients'}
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
            placeholder="Rechercher un client (Code, Nom ou Arabe)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 h-7 px-2 border border-[#8faec7] bg-white rounded-xs text-xs outline-none focus:border-sky-500"
          />
          <span className="text-[11px] text-slate-500 font-mono">
            {filtered.length} client(s)
          </span>
        </div>

        {/* Table */}
        <div className="max-h-[50vh] overflow-y-auto bg-white border-b border-[#cbd5e1]">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#e4ebf3] sticky top-0 border-b border-[#cbd5e1] text-[11px] text-slate-700">
              <tr>
                <th className="p-1.5 border-r border-[#cbd5e1] w-24">Code</th>
                <th className="p-1.5 border-r border-[#cbd5e1] w-64">Nom Client (FR)</th>
                <th className="p-1.5 border-r border-[#cbd5e1]">{isAr ? 'الإسم بالعربية' : 'Nom en Arabe'}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id} className="border-b border-slate-200 hover:bg-sky-50/50">
                  <td className="p-1.5 border-r border-slate-200 font-mono text-[11px] text-slate-700">
                    {item.code}
                  </td>
                  <td className="p-1.5 border-r border-slate-200 font-medium text-slate-800">
                    {item.nom}
                  </td>
                  <td className="p-1">
                    <input
                      type="text"
                      dir="rtl"
                      data-no-translate="true"
                      value={item.nomArabe}
                      onChange={(e) => handleUpdate(item.id, e.target.value)}
                      placeholder="اكتب اسم الزبون بالعربية..."
                      className="w-full h-6 px-2 text-right border border-slate-300 rounded-xs bg-white text-xs text-slate-900 focus:border-sky-500 font-sans"
                    />
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={3} className="p-4 text-center text-slate-400">
                    Aucun client trouvé
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Buttons */}
        <div className="p-2.5 bg-[#edf2f7] flex items-center justify-between">
          <span className="text-[11px] text-slate-500 italic">
            Les noms arabes seront synchronisés avec le POS mobile et les tickets.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded text-slate-700 font-medium"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleEnregistrer}
              className="px-5 py-1 bg-gradient-to-b from-[#94c34a] to-[#7fa83d] hover:brightness-105 border border-[#6b8e33] text-white font-bold rounded shadow-xs"
            >
              Enregistrer
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

