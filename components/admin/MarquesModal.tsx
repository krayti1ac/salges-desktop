'use client'

import React, { useState, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { Upload, X, Trash2 } from 'lucide-react'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'

export interface MarqueItem {
  id: string
  nom: string
  image?: string | null
}

export const DEFAULT_MARQUES: MarqueItem[] = [
  { id: 'mq-0', nom: '#', image: null },
  { id: 'mq-1', nom: 'Beurre', image: null },
  { id: 'mq-2', nom: 'CARTON', image: null },
  { id: 'mq-3', nom: 'Dérive', image: null },
  { id: 'mq-4', nom: 'Emballages', image: null },
  { id: 'mq-5', nom: 'Fromage FDD', image: null },
  { id: 'mq-6', nom: 'LP', image: null },
  { id: 'mq-7', nom: 'Lait', image: null },
  { id: 'mq-8', nom: 'UHT', image: null },
  { id: 'mq-9', nom: 'CENTRALE DANONE', image: null },
  { id: 'mq-10', nom: 'JAOUDA', image: null },
  { id: 'mq-11', nom: 'JIBAL', image: null },
  { id: 'mq-12', nom: 'CHERGUI', image: null },
  { id: 'mq-13', nom: 'DANONE', image: null },
]

interface MarquesModalProps {
  isOpen: boolean
  onClose: () => void
  onSelectMarque?: (nom: string) => void
  onMarquesUpdated?: (list: string[]) => void
}

export default function MarquesModal({
  isOpen,
  onClose,
  onSelectMarque,
  onMarquesUpdated,
}: MarquesModalProps) {
  const [marques, setMarques] = useState<MarqueItem[]>(DEFAULT_MARQUES)
  const [selectedId, setSelectedId] = useState<string | null>('mq-6')
  const [newNom, setNewNom] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!isOpen) return
    try {
      const stored = localStorage.getItem('salges_marques')
      if (stored) {
        const parsed = JSON.parse(stored) as MarqueItem[]
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMarques(parsed)
          if (!selectedId || !parsed.some((m) => m.id === selectedId)) {
            setSelectedId(parsed[0].id)
          }
          return
        }
      }
    } catch {}
    setMarques(DEFAULT_MARQUES)
    setSelectedId(DEFAULT_MARQUES[6]?.id || DEFAULT_MARQUES[0]?.id)
  }, [isOpen])

  if (!isOpen) return null

  const selectedMarque = marques.find((m) => m.id === selectedId) || null

  const handleAddMarque = () => {
    if (!newNom.trim()) return
    const newItem: MarqueItem = {
      id: crypto.randomUUID(),
      nom: newNom.trim(),
      image: null,
    }
    const updated = [...marques, newItem]
    setMarques(updated)
    setSelectedId(newItem.id)
    setNewNom('')
    saveList(updated)
    if (onSelectMarque) onSelectMarque(newItem.nom)
    toast.success(`Marque "${newItem.nom}" ajoutée !`)
  }

  const handleUpdateNom = (id: string, val: string) => {
    setMarques((prev) =>
      prev.map((m) => (m.id === id ? { ...m, nom: val } : m))
    )
  }

  const handleDeleteMarque = (id: string) => {
    const target = marques.find((m) => m.id === id)
    const updated = marques.filter((m) => m.id !== id)
    setMarques(updated)
    if (selectedId === id) {
      setSelectedId(updated[0]?.id || null)
    }
    saveList(updated)
    toast.info(`Marque "${target?.nom || ''}" supprimée`)
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 1024 * 1024) {
      toast.error("L'image dépasse la taille maximale de 1 Mo (1MB)")
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const base64 = reader.result as string
      if (selectedId) {
        setMarques((prev) => {
          const updated = prev.map((m) =>
            m.id === selectedId ? { ...m, image: base64 } : m
          )
          saveList(updated)
          return updated
        })
        toast.success('Image enregistrée pour la marque sélectionnée')
      }
    }
    reader.readAsDataURL(file)
  }

  const handleRemoveImage = () => {
    if (!selectedId) return
    setMarques((prev) => {
      const updated = prev.map((m) =>
        m.id === selectedId ? { ...m, image: null } : m
      )
      saveList(updated)
      return updated
    })
    toast.info('Image supprimée')
  }

  const saveList = (list: MarqueItem[]) => {
    try {
      safeLocalStorageSetItem('salges_marques', JSON.stringify(list))
      window.dispatchEvent(new CustomEvent('salges_marques_updated', { detail: list }))
      window.dispatchEvent(new CustomEvent('salges_familles_updated', { detail: list }))
      window.dispatchEvent(new Event('storage'))
    } catch {}
    if (onMarquesUpdated) {
      onMarquesUpdated(list.map((m) => m.nom.trim()).filter(Boolean))
    }
  }

  const handleEnregistrer = () => {
    const current = [...marques]
    if (newNom.trim()) {
      const newItem: MarqueItem = {
id: crypto.randomUUID(),
        nom: newNom.trim(),
        image: null,
      }
      current.push(newItem)
      setMarques(current)
      setSelectedId(newItem.id)
      setNewNom('')
    }
    saveList(current)
    if (selectedMarque && onSelectMarque) {
      onSelectMarque(selectedMarque.nom)
    }
    toast.success('Marques enregistrées avec succès !')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-2 sm:p-4 select-none">
      {/* WinForms Window Box */}
      <div className="w-full max-w-[660px] max-h-[92dvh] bg-[#edf2f7] border border-[#7ba2c7] shadow-2xl rounded-xs overflow-hidden flex flex-col font-sans text-xs">
        {/* Title Bar */}
        <div className="bg-gradient-to-r from-[#d9e6f3] to-[#c7daf0] px-3 py-1 border-b border-[#9bbbd9] flex items-center justify-between">
          <span className="font-semibold text-slate-800 text-[12px]">Marques</span>
          <div className="flex items-center space-x-1">
            <button
              type="button"
              className="w-5 h-4 bg-[#e6eff7] hover:bg-slate-200 border border-[#9bbbd9] text-[9px] flex items-center justify-center font-bold text-slate-700"
            >
              _
            </button>
            <button
              type="button"
              className="w-5 h-4 bg-[#e6eff7] hover:bg-slate-200 border border-[#9bbbd9] text-[9px] flex items-center justify-center font-bold text-slate-700"
            >
              □
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-5 h-4 bg-[#e6eff7] hover:bg-red-500 hover:text-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Content Body: Left DataGridView, Right Image Upload Area */}
        <div className="p-4 flex gap-4 bg-[#edf2f7]">
          {/* Left: DataGridView + Enregistrer button */}
          <div className="flex-1 flex flex-col space-y-3">
            <div className="w-full h-[400px] bg-white border border-slate-300 overflow-auto shadow-inner">
              <table className="w-full border-collapse text-[11px]">
                <thead className="bg-[#f4f6f8] border-b border-slate-300 text-slate-800 sticky top-0 z-10">
                  <tr>
                    <th className="w-8 border-r border-slate-300 py-1"></th>
                    <th className="text-left px-2 py-1 border-r border-slate-300 font-normal">
                      Nom
                    </th>
                    <th className="w-7 text-center py-1 font-normal"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {marques.map((mq) => {
                    const isSelected = mq.id === selectedId
                    return (
                      <tr
                        key={mq.id}
                        onClick={() => setSelectedId(mq.id)}
                        onDoubleClick={() => {
                          if (onSelectMarque) {
                            onSelectMarque(mq.nom)
                            onClose()
                          }
                        }}
                        className={`group transition-colors ${
                          isSelected ? 'bg-sky-100/70' : 'hover:bg-sky-50/40'
                        }`}
                      >
                        {/* Row Header */}
                        <td className="w-8 bg-[#f4f6f8] border-r border-slate-300 text-center py-0.5 text-[11px] font-bold text-slate-600 select-none cursor-pointer">
                          {isSelected ? '✎' : ''}
                        </td>

                        {/* Editable Nom */}
                        <td className="px-1 py-0.5 border-r border-slate-200">
                          <input
                            type="text"
                            value={mq.nom}
                            onFocus={() => setSelectedId(mq.id)}
                            onChange={(e) => handleUpdateNom(mq.id, e.target.value)}
                            className="w-full h-5 px-1 bg-transparent border-0 outline-none focus:bg-white focus:ring-1 focus:ring-[#0078d7] text-slate-900 rounded-xs"
                          />
                        </td>

                        {/* Delete action */}
                        <td className="text-center py-0.5">
                          <button
                            type="button"
                            title="Supprimer cette marque"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDeleteMarque(mq.id)
                            }}
                            className="w-4 h-4 rounded-xs text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center text-[10px] font-bold"
                          >
                            ✕
                          </button>
                        </td>
                      </tr>
                    )
                  })}

                  {/* New Row (*) */}
                  <tr className="bg-white/90">
                    <td className="w-8 bg-[#f4f6f8] border-r border-slate-300 text-center py-0.5 font-bold text-slate-600 select-none">
                      *
                    </td>
                    <td className="px-1 py-0.5 border-r border-slate-200">
                      <input
                        type="text"
                        placeholder="Nouvelle marque..."
                        value={newNom}
                        onChange={(e) => setNewNom(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddMarque()
                        }}
                        className="w-full h-5 px-1 bg-transparent border-0 outline-none focus:bg-white focus:ring-1 focus:ring-[#0078d7] text-slate-900 rounded-xs placeholder:text-slate-400"
                      />
                    </td>
                    <td className="text-center py-0.5">
                      <button
                        type="button"
                        onClick={handleAddMarque}
                        title="Ajouter la marque"
                        className="w-4 h-4 rounded-xs text-[#0078d7] hover:bg-sky-50 flex items-center justify-center text-xs font-bold"
                      >
                        +
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Enregistrer Button */}
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={handleEnregistrer}
                className="w-32 h-9 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-medium text-slate-800 shadow-xs cursor-pointer active:translate-y-px"
              >
                Enregistrer
              </button>
            </div>
          </div>

          {/* Right: Image (1:1) max 1MB */}
          <div className="w-[230px] flex flex-col space-y-1.5">
            <span className="text-[11px] text-slate-700 font-normal">
              Image (1:1) max 1MB :
            </span>

            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              className="hidden"
              onChange={handleImageUpload}
            />

            <div
              onClick={() => fileInputRef.current?.click()}
              className="w-full h-[230px] bg-white border border-slate-300 rounded-xs shadow-2xs flex flex-col items-center justify-center cursor-pointer hover:border-[#0078d7] transition-colors relative overflow-hidden group"
            >
              {selectedMarque?.image ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selectedMarque.image}
                    alt={selectedMarque.nom}
                    className="w-full h-full object-contain p-1"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-opacity">
                    <span className="text-white text-[10px] bg-black/60 px-2 py-1 rounded">Changer</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleRemoveImage()
                      }}
                      className="p-1 bg-red-600 hover:bg-red-700 text-white rounded text-[10px]"
                      title="Supprimer l'image"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center text-slate-400 p-4 text-center">
                  <Upload className="w-6 h-6 mb-1 text-slate-300" />
                  <span className="text-[10px]">Cliquer pour importer une image (1:1)</span>
                </div>
              )}
            </div>

            {selectedMarque && (
              <span className="text-[10px] text-slate-500 truncate text-center pt-1">
                Marque active: <b className="text-slate-700">{selectedMarque.nom}</b>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

