'use client'

import React from 'react'
import {
  Truck,
  Users,
  MapPin,
  FileText,
  Share2,
  RotateCcw,
  ClipboardPaste,
} from 'lucide-react'
import { toast } from 'sonner'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'
import { useAdminClientsController } from '@/hooks/useAdminClientsController'
import {
  ClientFormAndDetailsModal,
  ClientActionModals,
} from '@/components/admin/clients/ClientFormAndDetailsModal'
import { ClientsAvanceTab } from '@/components/admin/clients/ClientsAvanceTab'
import { ClientsMapTab } from '@/components/admin/clients/ClientsMapTab'
import { ClientsMobileAppTab } from '@/components/admin/clients/ClientsMobileAppTab'
import { ClientsDirectoryTab } from '@/components/admin/clients/ClientsDirectoryTab'
import type { AdminClientsTab } from '@/lib/clients/admin-clients-utils'

export type { ClientRow, ClientVisitStats } from '@/lib/clients/admin-clients-utils'

const TAB_ITEMS: Array<{ id: AdminClientsTab; label: string }> = [
  { id: 'clients', label: 'Clients' },
  { id: 'avance', label: 'Avance' },
  { id: 'maps', label: 'Maps' },
  { id: 'mobile', label: 'Application Mobile' },
  { id: 'analyses', label: 'Analyses Commerciales & MDF' },
]

export default function AdminClientsPage() {
  const c = useAdminClientsController()

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[#c9dbe9] p-1 select-none font-sans text-xs">
      {/* Hidden File Input for Client Photo */}
      <input
        type="file"
        ref={c.photoInputRef}
        onChange={c.handlePhotoUpload}
        accept="image/*"
        className="hidden"
      />

      {/* Main Window Frame */}
      <div className="bg-[#f0f4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
        {/* Title Bar */}
        <div
          data-legacy-window-bar="true"
          className="bg-white border-b border-[#a8c6df] px-3 py-1.5 flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-800 text-sm">Clients</span>
            <span className="text-[11px] text-slate-500 font-mono">
              ({c.clients.length} clients enregistrés)
            </span>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-slate-500">
            <button
              onClick={c.handleNouveau}
              className="px-2 py-0.5 bg-[#e0f2fe] hover:bg-[#bae6fd] text-sky-900 border border-sky-300 rounded-xs font-semibold mr-2 flex items-center gap-1"
              title="Réinitialiser le formulaire pour un nouveau client"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Nouveau</span>
            </button>
            <button className="px-2 hover:bg-slate-100 border border-transparent hover:border-slate-300">
              🗕
            </button>
            <button className="px-2 hover:bg-slate-100 border border-transparent hover:border-slate-300">
              🗖
            </button>
            <button className="px-2 hover:bg-red-500 hover:text-white border border-transparent">
              ✕
            </button>
          </div>
        </div>

        {/* Top Utility Button Bar */}
        <div className="bg-[#f8fafc] p-1.5 border-b border-[#c2d7ea] flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={c.handleNouveau}
              className="h-8 px-3 bg-[#e0f2fe] hover:bg-[#bae6fd] text-sky-900 border border-sky-300 rounded-xs font-semibold flex items-center gap-1.5 shadow-2xs cursor-pointer transition"
              title="Réinitialiser le formulaire pour un nouveau client"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Nouveau</span>
            </button>
            <ModeSaisieListeToggle
              isListMode={c.showListView}
              onToggle={() => c.setShowListView((v) => !v)}
              saisieLabel="Mode Saisie"
              listLabel="Mode Liste"
              count={c.filteredClients.length}
              className="h-8"
            />
            <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] text-slate-600 font-mono font-semibold">
              {c.selectedClient
                ? `${c.selectedClient.code} — ${c.selectedClient.nom}`
                : `${c.clients.length} clients`}
            </span>
          </div>

          <div className="flex items-center justify-center gap-2.5 flex-wrap">
            <button
              onClick={() => c.setLivraisonsModalOpen(true)}
              className="h-8 px-4 bg-white hover:bg-amber-50 active:scale-95 border border-slate-300 rounded-xs flex items-center gap-2 font-semibold text-slate-800 shadow-xs cursor-pointer transition"
              title="Consulter les tournées et bons de livraison du client"
            >
              <Truck className="w-4 h-4 text-amber-600" />
              <span>Liste Livraison</span>
            </button>

            <button
              onClick={() => c.setSituationDialogOpen(true)}
              className="h-8 px-4 bg-white hover:bg-emerald-50 active:scale-95 border border-slate-300 rounded-xs flex items-center gap-2 font-semibold text-slate-800 shadow-xs cursor-pointer transition"
              title="Consulter l'extrait de compte, solde débiteur et historique de règlement"
            >
              <Users className="w-4 h-4 text-emerald-600" />
              <span>Situation Client</span>
            </button>

            <button
              onClick={() => {
                c.setShowListView(false)
                c.setActiveTab('maps')
                const lat = c.selectedClient?.latitude || parseFloat(c.formLatitude) || 35.1687
                const lng = c.selectedClient?.longitude || parseFloat(c.formLongitude) || -2.9335
                toast.info(`Localisation GPS: [${lat.toFixed(5)}, ${lng.toFixed(5)}]`)
              }}
              className={`h-8 px-5 border rounded-xs flex items-center gap-2 font-bold shadow-xs cursor-pointer transition active:scale-95 ${
                c.activeTab === 'maps'
                  ? 'bg-[#0284c7] text-white border-[#0284c7]'
                  : 'bg-[#e0f2fe] hover:bg-[#bae6fd] text-sky-900 border-sky-300'
              }`}
              title="Afficher la position GPS sur la carte"
            >
              <MapPin className="w-4 h-4 text-sky-700" />
              <span>GPS</span>
            </button>

            <button
              onClick={() => c.setListeBlModalOpen(true)}
              className="h-8 px-4 bg-white hover:bg-amber-50 active:scale-95 border border-slate-300 rounded-xs flex items-center gap-2 font-semibold text-slate-800 shadow-xs cursor-pointer transition"
              title="Afficher tous les bons de livraison (BL) de ce client"
            >
              <FileText className="w-4 h-4 text-amber-500" />
              <span>Liste BL</span>
            </button>

            <button
              onClick={() => c.setPartagerGpsModalOpen(true)}
              className="h-8 px-4 bg-white hover:bg-rose-50 active:scale-95 border border-slate-300 rounded-xs flex items-center gap-2 font-semibold text-slate-800 shadow-xs cursor-pointer transition"
              title="Partager la localisation GPS du magasin via WhatsApp"
            >
              <Share2 className="w-4 h-4 text-rose-600" />
              <span>Partager la localisation</span>
            </button>

            <button
              onClick={c.handleQuickPasteFromClipboard}
              className="h-8 px-4 bg-white hover:bg-sky-50 active:scale-95 border border-sky-300 rounded-xs flex items-center gap-2 font-semibold text-sky-900 shadow-xs cursor-pointer transition"
              title="Définir la position GPS depuis un lien Google Maps ou message WhatsApp copié"
            >
              <ClipboardPaste className="w-4 h-4 text-sky-600" />
              <span>Coller Lien GPS</span>
            </button>
          </div>
        </div>

        {/* Tab Strip (Mode Saisie uniquement) */}
        {!c.showListView && (
          <div className="bg-[#e2edf7] border-b border-[#a8c6df] px-4 flex items-center gap-1 text-xs">
            {TAB_ITEMS.map((t) => (
              <button
                key={t.id}
                onClick={() => c.setActiveTab(t.id)}
                className={`px-8 py-1.5 font-semibold transition border-t border-l border-r ${
                  c.activeTab === t.id
                    ? 'bg-white text-[#0369a1] border-[#88a9c7] border-b-2 border-b-white z-10'
                    : 'bg-[#d8e4f0] text-slate-700 hover:bg-slate-100 border-transparent'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* Main Content Area */}
        <div className="p-2 space-y-2 flex-1 overflow-y-auto">
          {!c.showListView && (
            <>
              {(c.activeTab === 'clients' || c.activeTab === 'analyses') && (
                <ClientFormAndDetailsModal c={c} />
              )}
              {c.activeTab === 'avance' && <ClientsAvanceTab c={c} />}
              {c.activeTab === 'maps' && <ClientsMapTab c={c} />}
              {c.activeTab === 'mobile' && <ClientsMobileAppTab c={c} />}
            </>
          )}

          {c.showListView && <ClientsDirectoryTab c={c} />}
        </div>
      </div>

      {/* Action & Inline Master-Data Modals */}
      <ClientActionModals c={c} />
    </div>
  )
}
