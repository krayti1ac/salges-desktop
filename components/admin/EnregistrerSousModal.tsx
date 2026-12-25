'use client'

import React, { useState } from 'react'
import {
  Folder,
  FileSpreadsheet,
  ArrowLeft,
  ArrowRight,
  Search,
  Star,
  Monitor,
  Download,
  BookOpen,
  Music,
  Video,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { exportArticlesExcelToServer } from '@/lib/actions/import-products'

interface EnregistrerSousModalProps {
  isOpen: boolean
  onClose: () => void
  data: any[]
  defaultFileName?: string
}

const MOCK_FILES = [
  { name: 'PLUS', date: '05/01/2026 07:00', type: 'Dossier de fichiers', size: '', isFolder: true },
  { name: 'SCREEN', date: '30/08/2026 17:56', type: 'Dossier de fichiers', size: '', isFolder: true },
  { name: 'articles.xlsx', date: '26/10/2026 14:38', type: 'Feuille de calcul...', size: '16 Ko', isFolder: false },
  { name: 'client.xlsx', date: '28/10/2026 08:35', type: 'Feuille de calcul...', size: '359 Ko', isFolder: false },
  { name: 'ClientesFromAccess.xlsx', date: '07/05/2025 09:06', type: 'Feuille de calcul...', size: '306 Ko', isFolder: false },
  { name: 'eee.xlsx', date: '05/10/2026 10:37', type: 'Feuille de calcul...', size: '897 Ko', isFolder: false },
  { name: 'liste des appareil.xlsx', date: '13/06/2026 11:07', type: 'Feuille de calcul...', size: '14 Ko', isFolder: false },
  { name: 'Nouveau Feuille de calcul Microsoft Excel...', date: '02/09/2026 17:41', type: 'Feuille de calcul...', size: '10 Ko', isFolder: false },
  { name: 'ventres.xlsx', date: '02/07/2026 16:08', type: 'Feuille de calcul...', size: '63 124 Ko', isFolder: false },
]

export const YOCOM_ARTICLE_COLUMNS = [
  'sous_colisage',
  'Ref',
  'Nom',
  'UN',
  'PrixVente',
  'Marge2',
  'TVA',
  'PMP',
  'Marque',
  'POSName',
  'Numero',
  'Info',
  'IsMobile',
  'PrixMin',
  'Activer',
  'Service',
] as const

export default function EnregistrerSousModal({
  isOpen,
  onClose,
  data,
  defaultFileName = 'articles.xlsx',
}: EnregistrerSousModalProps) {
  const [fileName, setFileName] = useState(defaultFileName)
  const [selectedFileType, setSelectedFileType] = useState('Excel Workbook (*.xlsx)')
  const [selectedFileRow, setSelectedFileRow] = useState<string>('articles.xlsx')
  const [searchFilter, setSearchFilter] = useState('')

  if (!isOpen) return null

  const handleSave = async () => {
    try {
      const cleanName = fileName.trim() || 'articles.xlsx'
      const isCsv = selectedFileType.includes('.csv') || cleanName.toLowerCase().endsWith('.csv')
      const ext = isCsv ? '.csv' : '.xlsx'
      const finalFileName = cleanName.toLowerCase().endsWith(ext)
        ? cleanName
        : `${cleanName.replace(/\.[^/.]+$/, '')}${ext}`

      // 1. Prepare Data with EXACT YOCOM Columns in Exact Order
      const rows = data.map((art) => ({
        sous_colisage: Number(art.sousColisage ?? art.sous_colisage ?? 1),
        Ref: String(art.ref ?? art.Ref ?? ''),
        Nom: String(art.nom ?? art.Nom ?? ''),
        UN: String(art.un ?? art.UN ?? ''),
        PrixVente: Number(art.prixVente ?? art.PrixVente ?? 0),
        Marge2: Number(art.marge2 ?? art.Marge2 ?? 0),
        TVA: Number(art.tva ?? art.TVA ?? 0),
        PMP: Number(art.pmp ?? art.PMP ?? 0),
        Marque: String(art.marque ?? art.Marque ?? ''),
        POSName: String(art.posName ?? art.POSName ?? ''),
        Numero: String(art.num ?? art.Numero ?? ''),
        Info: String(art.info ?? art.Info ?? ''),
        IsMobile: (art.disponibleMobile ?? art.isMobile ?? art.IsMobile ?? true) ? 'True' : 'False',
        PrixMin: Number(art.prixMin ?? art.PrixMin ?? 0),
        Activer: (art.activer ?? art.Activer ?? true) ? 'True' : 'False',
        Service: (art.isService ?? art.service ?? art.Service ?? false) ? 'True' : 'False',
      }))

      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.json_to_sheet(rows, {
        header: [...YOCOM_ARTICLE_COLUMNS],
      })
      XLSX.utils.book_append_sheet(wb, ws, 'Articles')

      const excelBuffer = XLSX.write(wb, {
        bookType: isCsv ? 'csv' : 'xlsx',
        type: 'array',
      })
      const blob = new Blob([excelBuffer], {
        type: isCsv
          ? 'text/csv;charset=utf-8;'
          : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })

      // Also persist to server file E:\SALGES\articles.xlsx in background
      try {
        const u8 = new Uint8Array(excelBuffer)
        let binary = ''
        const len = u8.byteLength
        for (let i = 0; i < len; i++) {
          binary += String.fromCharCode(u8[i])
        }
        const b64 = btoa(binary)
        exportArticlesExcelToServer(b64).catch(() => {})
      } catch {}

      // Try native File System Access API if supported
      if ('showSaveFilePicker' in window) {
        try {
          const fileHandle = await (window as any).showSaveFilePicker({
            suggestedName: finalFileName,
            types: isCsv
              ? [
                  {
                    description: 'Fichier CSV (*.csv)',
                    accept: { 'text/csv': ['.csv'] },
                  },
                ]
              : [
                  {
                    description: 'Excel Workbook (*.xlsx)',
                    accept: {
                      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
                    },
                  },
                ],
          })
          const writable = await fileHandle.createWritable()
          await writable.write(blob)
          await writable.close()
          toast.success(`Fichier "${finalFileName}" enregistré avec succès !`)
          onClose()
          return
        } catch (err: any) {
          if (err.name === 'AbortError') {
            return
          }
        }
      }

      // Fallback: Standard browser download
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = finalFileName
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      toast.success(`Fichier "${finalFileName}" exporté avec succès (${rows.length} articles) !`)
      onClose()
    } catch (err) {
      console.error('Erreur export Excel:', err)
      toast.error("Erreur lors de l'enregistrement du fichier Excel")
    }
  }

  const displayedFiles = MOCK_FILES.filter((f) =>
    f.name.toLowerCase().includes(searchFilter.toLowerCase())
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-2 sm:p-3 select-none">
      {/* Windows 7 / WinForms "Enregistrer sous" Dialog */}
      <div className="w-full max-w-[840px] max-h-[92dvh] bg-[#f0f0f0] border border-[#7ba2c7] shadow-2xl rounded-xs overflow-hidden flex flex-col font-sans text-xs">
        {/* Title Bar (Aero Glass Style gradient) */}
        <div className="bg-gradient-to-r from-[#eef4f9] via-[#dce8f4] to-[#cfe0f0] px-2.5 py-1.5 border-b border-[#a8c5df] flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-slate-800 text-[12px] font-normal">
            <span className="w-3.5 h-3.5 rounded-full border border-slate-500 inline-block text-center leading-none text-[9px] text-slate-600">
              ⊘
            </span>
            <span>Enregistrer sous</span>
          </div>
          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={onClose}
              className="w-5 h-4 bg-[#e81123] hover:bg-red-700 text-white text-[10px] flex items-center justify-center font-bold rounded-2xs cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Top Navigation & Breadcrumbs Bar */}
        <div className="bg-[#fcfdfd] border-b border-[#d9d9d9] px-2 py-1.5 flex items-center gap-2">
          <div className="flex items-center gap-0.5 text-slate-400">
            <button
              type="button"
              className="w-6 h-5 rounded-xs border border-slate-300 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              className="w-6 h-5 rounded-xs border border-slate-300 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Breadcrumb address bar */}
          <div className="flex-1 h-6 bg-white border border-[#a0b3c6] rounded-xs px-2 flex items-center gap-1 text-[11px] text-slate-800 shadow-2xs">
            <Folder className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
            <span className="text-slate-600">Ordinateur</span>
            <span className="text-slate-400">▸</span>
            <span className="text-slate-600">z (\\serveur) (Z:)</span>
            <span className="text-slate-400">▸</span>
            <span className="font-medium text-slate-900">controle ventes</span>
            <span className="text-slate-400">▸</span>
            <div className="ml-auto text-slate-400">▾</div>
          </div>

          {/* Search box in folder */}
          <div className="w-56 h-6 bg-white border border-[#a0b3c6] rounded-xs px-2 flex items-center gap-1 shadow-2xs">
            <input
              type="text"
              placeholder="Rechercher dans : controle ven..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="w-full text-[11px] outline-none text-slate-800 placeholder:text-slate-400 placeholder:italic"
            />
            <Search className="w-3 h-3 text-slate-400 shrink-0" />
          </div>
        </div>

        {/* Toolbar: Organiser / Nouveau dossier */}
        <div className="bg-[#f7f9fa] border-b border-[#e1e4e8] px-2 py-1 flex items-center gap-3 text-[11px] text-slate-700">
          <button type="button" className="hover:text-slate-900 flex items-center gap-0.5">
            Organiser <ChevronDown className="w-3 h-3 text-slate-500" />
          </button>
          <span className="text-slate-300">|</span>
          <button type="button" className="hover:text-slate-900">
            Nouveau dossier
          </button>
        </div>

        {/* Middle Explorer Area: Left Nav + Right File Grid */}
        <div className="flex h-[260px] bg-white border-b border-[#d9d9d9]">
          {/* Left Navigation Tree */}
          <div className="w-44 border-r border-[#e1e4e8] bg-[#fbfcfd] p-2 space-y-1 overflow-auto text-[11px] text-slate-700">
            <div className="flex items-center gap-1.5 font-medium text-slate-800 py-0.5">
              <Star className="w-3.5 h-3.5 text-amber-500" />
              <span>Favoris</span>
            </div>
            <div className="pl-4 space-y-0.5 text-slate-600">
              <div className="flex items-center gap-1.5 py-0.5 hover:bg-sky-50 cursor-pointer">
                <Monitor className="w-3 h-3 text-sky-600" />
                <span>Desktop</span>
              </div>
              <div className="flex items-center gap-1.5 py-0.5 hover:bg-sky-50 cursor-pointer">
                <span>Emplacements récents</span>
              </div>
              <div className="flex items-center gap-1.5 py-0.5 hover:bg-sky-50 cursor-pointer">
                <Download className="w-3 h-3 text-sky-600" />
                <span>Téléchargements</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 font-medium text-slate-800 pt-2 py-0.5">
              <Folder className="w-3.5 h-3.5 text-amber-500" />
              <span>Bibliothèques</span>
            </div>
            <div className="pl-4 space-y-0.5 text-slate-600">
              <div className="flex items-center gap-1.5 py-0.5 hover:bg-sky-50 cursor-pointer">
                <BookOpen className="w-3 h-3 text-amber-600" />
                <span>Documents</span>
              </div>
              <div className="flex items-center gap-1.5 py-0.5 hover:bg-sky-50 cursor-pointer">
                <ImageIcon className="w-3 h-3 text-emerald-600" />
                <span>Images</span>
              </div>
              <div className="flex items-center gap-1.5 py-0.5 hover:bg-sky-50 cursor-pointer">
                <Music className="w-3 h-3 text-purple-600" />
                <span>Musique</span>
              </div>
              <div className="flex items-center gap-1.5 py-0.5 hover:bg-sky-50 cursor-pointer">
                <Video className="w-3 h-3 text-blue-600" />
                <span>Vidéos</span>
              </div>
            </div>
          </div>

          {/* Right File Table */}
          <div className="flex-1 overflow-auto">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-[#f7f9fa] border-b border-[#e1e4e8] sticky top-0 text-slate-600">
                <tr>
                  <th className="py-1 px-2 font-normal border-r border-[#e1e4e8] w-1/2">Nom</th>
                  <th className="py-1 px-2 font-normal border-r border-[#e1e4e8] w-1/4">Modifié le</th>
                  <th className="py-1 px-2 font-normal border-r border-[#e1e4e8] w-1/6">Type</th>
                  <th className="py-1 px-2 font-normal text-right w-16">Taille</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedFiles.map((file) => {
                  const isSelected = selectedFileRow === file.name
                  return (
                    <tr
                      key={file.name}
                      onClick={() => {
                        setSelectedFileRow(file.name)
                        if (!file.isFolder) {
                          setFileName(file.name)
                        }
                      }}
                      onDoubleClick={() => {
                        if (!file.isFolder) {
                          setFileName(file.name)
                          handleSave()
                        }
                      }}
                      className={`cursor-pointer ${
                        isSelected
                          ? 'bg-[#cce8ff] border border-[#99d1ff] text-slate-900'
                          : 'hover:bg-[#e5f3ff] text-slate-800'
                      }`}
                    >
                      <td className="py-1 px-2 flex items-center gap-1.5 truncate">
                        {file.isFolder ? (
                          <Folder className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0" />
                        ) : (
                          <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        <span className="truncate">{file.name}</span>
                      </td>
                      <td className="py-1 px-2 text-slate-500 whitespace-nowrap">{file.date}</td>
                      <td className="py-1 px-2 text-slate-500 truncate">{file.type}</td>
                      <td className="py-1 px-2 text-slate-500 text-right whitespace-nowrap">
                        {file.size}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bottom Save Form Area matching Image 1 */}
        <div className="bg-[#f0f0f0] p-3 space-y-2.5">
          <div className="grid grid-cols-12 gap-2 items-center">
            <label className="col-span-2 text-right text-slate-700 text-[11px]">
              Nom du fichier :
            </label>
            <div className="col-span-10 flex">
              <input
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSave()
                }}
                className="flex-1 h-6 px-2 bg-white border border-[#7ba2c7] rounded-l-xs text-[11px] text-slate-900 outline-none focus:border-[#0078d7]"
              />
              <button
                type="button"
                className="w-5 h-6 bg-white border-y border-r border-[#7ba2c7] rounded-r-xs flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <ChevronDown className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-2 items-center">
            <label className="col-span-2 text-right text-slate-700 text-[11px]">Type :</label>
            <div className="col-span-10">
              <select
                value={selectedFileType}
                onChange={(e) => setSelectedFileType(e.target.value)}
                className="w-full h-6 px-2 bg-white border border-[#7ba2c7] rounded-xs text-[11px] text-slate-900 outline-none cursor-pointer"
              >
                <option value="Excel Workbook (*.xlsx)">Excel Workbook (*.xlsx)</option>
                <option value="Excel 97-2003 Workbook (*.xls)">Excel 97-2003 Workbook (*.xls)</option>
                <option value="CSV (séparateur virgule) (*.csv)">CSV (*.csv)</option>
              </select>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              className="text-[11px] text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
            >
              <ChevronUp className="w-3 h-3" />
              <span>Cacher les dossiers</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSave}
                className="w-20 h-6 bg-[#e1e1e1] hover:bg-[#d5e1f2] hover:border-[#3c7fb1] border border-[#707070] rounded-xs text-[11px] text-slate-900 shadow-2xs font-normal cursor-pointer active:translate-y-px"
              >
                Enregistrer
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-20 h-6 bg-[#e1e1e1] hover:bg-slate-200 border border-[#707070] rounded-xs text-[11px] text-slate-900 shadow-2xs font-normal cursor-pointer active:translate-y-px"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
