'use client'

import AgencyQuickNav from '@/components/admin/AgencyQuickNav'

import React, { useState, useRef, useEffect } from 'react'
import Image from 'next/image'
import { toast } from 'sonner'
import { X, Save, RefreshCw, Upload, Image as ImageIcon } from 'lucide-react'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'

interface AgencyRow {
  nom: string
  addressPhone: string
  footer1: string
  footer2: string
  ticketDetails: string
  appClientInfo: string
}

export default function AgencyDetailsPage() {
  const [agencyData, setAgencyData] = useState<AgencyRow>({
    nom: 's',
    addressPhone: 'QUARTIER OLAD MIMOUN N24 RUE8 TEL: 0536_60_00_45 / 0668_80_64_00',
    footer1: 'pied1',
    footer2: 'pied2',
    ticketDetails: 'QUARTIER OLAD MIMOUN N24 RUE8    TEL: 0668_80_64_00 / 0536_60_00_45',
    appClientInfo: '',
  })

  const [applyToAll, setApplyToAll] = useState(false)
  const [logoImage, setLogoImage] = useState<string | null>('/danone-logo.svg')
  const [bgImage, setBgImage] = useState<string | null>(null)
  const [cachetImage, setCachetImage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Hidden File Input References to trigger the native "Ouvrir" file dialog
  const logoInputRef = useRef<HTMLInputElement>(null)
  const bgInputRef = useRef<HTMLInputElement>(null)
  const cachetInputRef = useRef<HTMLInputElement>(null)

  // Load persisted values from localStorage
  useEffect(() => {
    try {
      const savedLogo = localStorage.getItem('salges_agency_logo')
      if (savedLogo !== null) {
        setLogoImage(savedLogo || null)
      }

      const savedBg = localStorage.getItem('salges_agency_bg')
      if (savedBg) {
        setBgImage(savedBg)
      }

      const savedCachet = localStorage.getItem('salges_agency_cachet')
      if (savedCachet) {
        setCachetImage(savedCachet)
      }

      const savedAgency = localStorage.getItem('salges_agency_data')
      if (savedAgency) {
        const parsed = JSON.parse(savedAgency)
        setAgencyData((prev) => ({ ...prev, ...parsed }))
      }

      const savedApply = localStorage.getItem('salges_agency_apply_all')
      if (savedApply !== null) {
        setApplyToAll(savedApply === 'true')
      }
    } catch {}
  }, [])

  // Handle Image File Selection
  const handleImageSelect = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string | null) => void,
    storageKey: string,
    label: string
  ) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Valid image check
    if (!file.type.startsWith('image/') && !file.name.match(/\.(bmp|jpg|jpeg|png|gif|ico|webp|svg)$/i)) {
      toast.error('Veuillez sélectionner un fichier image valide (*.png, *.jpg, *.bmp, *.gif...)')
      return
    }

    const reader = new FileReader()
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string
      if (dataUrl) {
        setter(dataUrl)
        try {
          safeLocalStorageSetItem(storageKey, dataUrl)
        } catch (err) {
          console.warn('Storage quota exceeded:', err)
        }
        toast.success(`${label} mis à jour avec succès !`)
      }
    }
    reader.readAsDataURL(file)

    // Reset input value so selecting the same file triggers onChange
    e.target.value = ''
  }

  // Clear Handlers
  const handleClearLogo = (e: React.MouseEvent) => {
    e.stopPropagation()
    setLogoImage(null)
    try {
      safeLocalStorageSetItem('salges_agency_logo', '')
    } catch {}
    toast.info('Logo supprimé')
  }

  const handleClearBgImage = (e: React.MouseEvent) => {
    e.stopPropagation()
    setBgImage(null)
    try {
      localStorage.removeItem('salges_agency_bg')
    } catch {}
    toast.info('BackgroundImage réinitialisé par défaut')
  }

  const handleClearCachet = (e: React.MouseEvent) => {
    e.stopPropagation()
    setCachetImage(null)
    try {
      localStorage.removeItem('salges_agency_cachet')
    } catch {}
    toast.info('Cachet réinitialisé par défaut')
  }

  const handleSave = () => {
    setSaving(true)
    try {
      safeLocalStorageSetItem('salges_agency_data', JSON.stringify(agencyData))
      safeLocalStorageSetItem('salges_agency_apply_all', String(applyToAll))
      if (logoImage !== undefined) safeLocalStorageSetItem('salges_agency_logo', logoImage || '')
      if (bgImage) safeLocalStorageSetItem('salges_agency_bg', bgImage)
      if (cachetImage) safeLocalStorageSetItem('salges_agency_cachet', cachetImage)
    } catch {}

    setTimeout(() => {
      setSaving(false)
      toast.success('Détails de l\'agence et images enregistrés avec succès !')
    }, 350)
  }

  return (
    <div className="w-full h-full flex flex-col font-sans select-none">
      {/* Hidden File Inputs — Triggered when clicking on each image box */}
      <input
        type="file"
        ref={logoInputRef}
        onChange={(e) => handleImageSelect(e, setLogoImage, 'salges_agency_logo', 'Logo')}
        accept="image/*,.bmp,.jpg,.jpeg,.png,.gif,.ico,.webp,.svg"
        className="hidden"
      />
      <input
        type="file"
        ref={bgInputRef}
        onChange={(e) => handleImageSelect(e, setBgImage, 'salges_agency_bg', 'BackgroundImage')}
        accept="image/*,.bmp,.jpg,.jpeg,.png,.gif,.ico,.webp"
        className="hidden"
      />
      <input
        type="file"
        ref={cachetInputRef}
        onChange={(e) => handleImageSelect(e, setCachetImage, 'salges_agency_cachet', 'Cachet')}
        accept="image/*,.bmp,.jpg,.jpeg,.png,.gif,.ico,.webp"
        className="hidden"
      />

      {/* Window Card Frame */}
      <div className="rounded-xs border border-slate-300 bg-[#f4f7fa] shadow-sm overflow-hidden flex flex-col">
        {/* Title Bar matching Windows Desktop style */}
        <div data-legacy-window-bar="true" className="bg-gradient-to-r from-[#d2e3f3] to-[#bed7ee] border-b border-[#9bbbd9] px-3 py-1.5 flex items-center justify-between select-none">
          <span className="text-xs font-bold text-slate-800">Agence Details</span>
          <div className="flex items-center space-x-1">
            <button
              type="button"
              className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
            >
              _
            </button>
            <button
              type="button"
              className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
            >
              □
            </button>
            <button
              type="button"
              className="w-5 h-4 bg-[#e2ecf5] hover:bg-red-500 hover:text-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="p-4 bg-white flex flex-col gap-4">
          <AgencyQuickNav active="details" />
          {/* Top Data Grid / Table with Classic Windows Scrollbar */}
          <div className="border border-[#8faec7] rounded-xs overflow-x-scroll win-scrollbar bg-white">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#e2ecf5] text-slate-700 border-b border-[#cbd5e1] font-semibold text-left">
                  <th className="w-8 py-1.5 px-2 border-r border-[#cbd5e1] text-center bg-[#dbe8f4]"></th>
                  <th className="py-1.5 px-3 border-r border-[#cbd5e1] min-w-[70px]">Nom</th>
                  <th className="py-1.5 px-3 border-r border-[#cbd5e1] min-w-[340px]">
                    Header (Adresse / Téléphone)
                  </th>
                  <th className="py-1.5 px-3 border-r border-[#cbd5e1] min-w-[110px]">FOOTER1</th>
                  <th className="py-1.5 px-3 border-r border-[#cbd5e1] min-w-[110px]">FOOTER2</th>
                  <th className="py-1.5 px-3 border-r border-[#cbd5e1] min-w-[360px]">TicketDetails</th>
                  <th className="py-1.5 px-3 min-w-[160px]">APPClientInfo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="hover:bg-sky-50 transition border-b border-slate-200">
                  <td className="py-2 px-2 border-r border-[#cbd5e1] text-center text-slate-700 text-[11px] font-mono bg-[#f1f6fa]">
                    ✎
                  </td>
                  <td className="py-1.5 px-2 border-r border-[#cbd5e1]">
                    <input
                      type="text"
                      value={agencyData.nom}
                      onChange={(e) => setAgencyData({ ...agencyData, nom: e.target.value })}
                      className="w-full bg-transparent border border-transparent focus:border-[#0284c7] focus:bg-white rounded-xs px-1.5 py-0.5 text-xs text-slate-900 outline-none font-medium"
                    />
                  </td>
                  <td className="py-1.5 px-2 border-r border-[#cbd5e1]">
                    <input
                      type="text"
                      value={agencyData.addressPhone}
                      onChange={(e) =>
                        setAgencyData({ ...agencyData, addressPhone: e.target.value })
                      }
                      className="w-full bg-transparent border border-transparent focus:border-[#0284c7] focus:bg-white rounded-xs px-1.5 py-0.5 text-xs text-slate-900 outline-none font-medium"
                    />
                  </td>
                  <td className="py-1.5 px-2 border-r border-[#cbd5e1]">
                    <input
                      type="text"
                      value={agencyData.footer1}
                      onChange={(e) =>
                        setAgencyData({ ...agencyData, footer1: e.target.value })
                      }
                      className="w-full bg-transparent border border-transparent focus:border-[#0284c7] focus:bg-white rounded-xs px-1.5 py-0.5 text-xs text-slate-900 outline-none"
                    />
                  </td>
                  <td className="py-1.5 px-2 border-r border-[#cbd5e1]">
                    <input
                      type="text"
                      value={agencyData.footer2}
                      onChange={(e) =>
                        setAgencyData({ ...agencyData, footer2: e.target.value })
                      }
                      className="w-full bg-transparent border border-transparent focus:border-[#0284c7] focus:bg-white rounded-xs px-1.5 py-0.5 text-xs text-slate-900 outline-none"
                    />
                  </td>
                  <td className="py-1.5 px-2 border-r border-[#cbd5e1]">
                    <input
                      type="text"
                      value={agencyData.ticketDetails}
                      onChange={(e) =>
                        setAgencyData({ ...agencyData, ticketDetails: e.target.value })
                      }
                      className="w-full bg-transparent border border-transparent focus:border-[#0284c7] focus:bg-white rounded-xs px-1.5 py-0.5 text-xs text-slate-900 outline-none"
                    />
                  </td>
                  <td className="py-1.5 px-2">
                    <input
                      type="text"
                      value={agencyData.appClientInfo}
                      onChange={(e) =>
                        setAgencyData({ ...agencyData, appClientInfo: e.target.value })
                      }
                      placeholder="(optionnel)"
                      className="w-full bg-transparent border border-transparent focus:border-[#0284c7] focus:bg-white rounded-xs px-1.5 py-0.5 text-xs text-slate-900 placeholder-slate-400 outline-none"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Checkbox "affecté a tous les agences" */}
          <div className="flex items-center gap-2 text-xs text-slate-700 font-medium">
            <input
              type="checkbox"
              id="applyAll"
              checked={applyToAll}
              onChange={(e) => setApplyToAll(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500 cursor-pointer"
            />
            <label htmlFor="applyAll" className="cursor-pointer select-none">
              affecté a tous les agences
            </label>
          </div>

          {/* Picture Boxes (Logo, BackgroundImage, Cachet) — Click to open "Ouvrir" File Dialog */}
          <div className="flex items-center justify-center gap-10 py-3">
            {/* Box 1: Logo */}
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs font-semibold text-slate-700">Logo</span>
              <div
                onClick={() => logoInputRef.current?.click()}
                title="Cliquer pour choisir un logo (Ouvrir)"
                className="w-56 h-36 border border-slate-300 hover:border-[#0284c7] rounded bg-white shadow-2xs flex items-center justify-center p-3 relative group cursor-pointer transition"
              >
                {logoImage ? (
                  <div className="relative w-full h-full flex items-center justify-center pointer-events-none">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={logoImage}
                      alt="Logo"
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="text-center text-slate-400 pointer-events-none">
                    <Upload className="h-6 w-6 mx-auto mb-1 opacity-60 text-slate-500" />
                    <span className="text-[11px] block text-slate-600 font-medium">Cliquer pour choisir un logo</span>
                  </div>
                )}
                {/* Hover Overlay Hint */}
                <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white text-xs font-medium rounded transition">
                  <Upload className="h-6 w-6 mb-1 text-white" />
                  <span>Parcourir... (Ouvrir)</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClearLogo}
                title="Supprimer / Réinitialiser le logo"
                className="w-6 h-6 rounded-full bg-red-600 hover:bg-red-700 active:bg-red-800 text-white flex items-center justify-center shadow-xs transition cursor-pointer"
              >
                <X className="h-3.5 w-3.5 stroke-[3]" />
              </button>
            </div>

            {/* Box 2: BackgroundImage */}
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs font-semibold text-slate-700">BackgroundImage</span>
              <div
                onClick={() => bgInputRef.current?.click()}
                title="Cliquer pour choisir une image de fond (Ouvrir)"
                className="w-56 h-36 border border-slate-300 hover:border-[#0284c7] rounded bg-[#92abc6] shadow-2xs flex items-center justify-center p-3 relative group cursor-pointer transition overflow-hidden"
              >
                {bgImage ? (
                  <div className="relative w-full h-full flex items-center justify-center pointer-events-none">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={bgImage}
                      alt="Background"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <span className="text-xs text-white/90 text-center font-medium pointer-events-none">
                    Par défaut (bleu clair)
                  </span>
                )}
                {/* Hover Overlay Hint */}
                <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white text-xs font-medium transition">
                  <Upload className="h-6 w-6 mb-1 text-white" />
                  <span>Parcourir... (Ouvrir)</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClearBgImage}
                title="Supprimer / Réinitialiser Background"
                className="w-6 h-6 rounded-full bg-red-600 hover:bg-red-700 active:bg-red-800 text-white flex items-center justify-center shadow-xs transition cursor-pointer"
              >
                <X className="h-3.5 w-3.5 stroke-[3]" />
              </button>
            </div>

            {/* Box 3: Cachet */}
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs font-semibold text-slate-700">Cachet</span>
              <div
                onClick={() => cachetInputRef.current?.click()}
                title="Cliquer pour choisir un cachet (Ouvrir)"
                className="w-56 h-36 border border-slate-300 hover:border-[#0284c7] rounded bg-[#92abc6] shadow-2xs flex items-center justify-center p-3 relative group cursor-pointer transition overflow-hidden"
              >
                {cachetImage ? (
                  <div className="relative w-full h-full flex items-center justify-center pointer-events-none">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={cachetImage}
                      alt="Cachet"
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                ) : (
                  <span className="text-xs text-white/90 text-center font-medium pointer-events-none">
                    Par défaut (bleu clair)
                  </span>
                )}
                {/* Hover Overlay Hint */}
                <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white text-xs font-medium transition">
                  <Upload className="h-6 w-6 mb-1 text-white" />
                  <span>Parcourir... (Ouvrir)</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClearCachet}
                title="Supprimer / Réinitialiser Cachet"
                className="w-6 h-6 rounded-full bg-red-600 hover:bg-red-700 active:bg-red-800 text-white flex items-center justify-center shadow-xs transition cursor-pointer"
              >
                <X className="h-3.5 w-3.5 stroke-[3]" />
              </button>
            </div>
          </div>

          {/* Centered Action Button */}
          <div className="flex justify-center pt-2 pb-3">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="min-w-[160px] px-8 py-1.5 border border-slate-400 bg-white hover:bg-slate-50 text-slate-800 rounded-xs shadow-xs text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {saving ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  <span>Enregistrement...</span>
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5 text-slate-500" />
                  <span>Enregistrer</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
