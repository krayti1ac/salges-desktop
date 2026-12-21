'use client'

import React from 'react'
import { Check, FileSpreadsheet } from 'lucide-react'
import { toast } from 'sonner'
import type { AdminClientsController } from '@/hooks/useAdminClientsController'

export function ClientsAvanceTab({ c }: { c: AdminClientsController }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-12 gap-3">
        {/* Box 1: Activer le Plafonne Tous Les Clients */}
        <fieldset className="col-span-3 border border-slate-300 bg-white p-3 rounded-xs shadow-xs">
          <legend className="px-1 text-xs font-semibold text-slate-700">
            Activer le Plafonne Tous Les Clients
          </legend>
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="radio"
                  name="plfTous"
                  checked={c.plafondTousRadio === 'oui'}
                  onChange={() => c.setPlafondTousRadio('oui')}
                  className="accent-sky-600"
                />
                <span>oui</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="radio"
                  name="plfTous"
                  checked={c.plafondTousRadio === 'non'}
                  onChange={() => c.setPlafondTousRadio('non')}
                  className="accent-sky-600"
                />
                <span>non</span>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-600">Plafond :</span>
              <input
                type="text"
                value={c.plafondTousVal}
                onChange={(e) => c.setPlafondTousVal(e.target.value)}
                placeholder="ex: 5000"
                className="flex-1 h-6 px-1.5 border border-slate-300 rounded font-mono"
              />
            </div>
            <button
              onClick={() => {
                const val = parseFloat(c.plafondTousVal) || 0
                const isPlafonne = c.plafondTousRadio === 'oui'
                const updated = c.clients.map((item) => ({
                  ...item,
                  clientPlafonner: isPlafonne,
                  plafond: isPlafonne && val > 0 ? val : item.plafond,
                }))
                c.saveClientsToStorage(updated)
                toast.success(
                  `Plafond (${isPlafonne ? val + ' DH' : 'Désactivé'}) appliqué à tous les clients !`
                )
              }}
              className="w-20 h-7 bg-white hover:bg-slate-50 border border-slate-300 rounded text-slate-700 font-bold block mx-auto shadow-xs active:scale-95"
            >
              ok
            </button>
          </div>
        </fieldset>

        {/* Box 2: jours echeance Tous Les Clients */}
        <fieldset className="col-span-3 border border-slate-300 bg-white p-3 rounded-xs shadow-xs">
          <legend className="px-1 text-xs font-semibold text-slate-700">
            jours echeance Tous Les Clients
          </legend>
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-slate-600">Échéance :</span>
              <input
                type="number"
                value={c.echeanceTousVal}
                onChange={(e) => c.setEcheanceTousVal(e.target.value)}
                className="w-20 h-6 px-1.5 border border-slate-300 rounded text-center font-mono"
              />
              <span className="text-slate-600">Jour</span>
            </div>
            <button
              onClick={() => {
                const days = parseInt(c.echeanceTousVal) || 0
                const updated = c.clients.map((item) => ({ ...item, echeanceJours: days }))
                c.saveClientsToStorage(updated)
                toast.success(`Échéance de ${days} jours appliquée à tous les clients !`)
              }}
              className="w-20 h-7 bg-white hover:bg-slate-50 border border-slate-300 rounded text-slate-700 font-bold block mx-auto shadow-xs active:scale-95"
            >
              ok
            </button>
          </div>
        </fieldset>

        {/* Box 3: Désignation Arabic */}
        <div className="col-span-2 flex items-center justify-center">
          <button
            onClick={() => c.setArabicModalOpen(true)}
            className="p-3 bg-white hover:bg-sky-50 border border-slate-300 rounded shadow-xs text-xs font-semibold text-slate-800 transition active:scale-95"
            title="Ouvrir la gestion des noms en arabe des clients"
          >
            désignation Arabic
          </button>
        </div>

        {/* Box 4: Plafond Credit Globale */}
        <fieldset className="col-span-4 border border-slate-300 bg-white p-3 rounded-xs shadow-xs">
          <legend className="px-1 text-xs font-semibold text-slate-700">
            Plafond Credit Globale
          </legend>
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-slate-600">Plafond Globale:</span>
              <input
                type="text"
                value={c.plafondGlobalVal}
                onChange={(e) => c.setPlafondGlobalVal(e.target.value)}
                placeholder="ex: 500000"
                className="flex-1 h-6 px-1.5 border border-slate-300 rounded font-mono"
              />
            </div>
            <button
              onClick={() => {
                toast.success(
                  `Plafond crédit global (${c.plafondGlobalVal || '0'} DH) enregistré !`
                )
              }}
              className="w-24 h-7 bg-[#dbeafe] hover:bg-[#bfdbfe] border border-sky-300 rounded text-sky-900 font-bold flex items-center justify-center gap-1 shadow-xs active:scale-95"
            >
              <Check className="w-3.5 h-3.5 text-sky-700" />
              <span>ok</span>
            </button>
          </div>
        </fieldset>

        {/* Box 5: Importation */}
        <fieldset className="col-span-6 border border-slate-300 bg-white p-3 rounded-xs shadow-xs">
          <legend className="px-1 text-xs font-semibold text-slate-700">Importation</legend>
          <div className="flex items-center gap-8">
            <button
              onClick={c.handleDownloadModeleClients}
              className="flex flex-col items-center gap-1 hover:opacity-80 active:scale-95 cursor-pointer"
              title="Télécharger Modèle Excel Clients"
            >
              <span className="text-[11px] text-slate-600">Modele</span>
              <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
            </button>

            <button
              onClick={() => c.excelClientsInputRef.current?.click()}
              className="flex flex-col items-center gap-1 hover:opacity-80 active:scale-95 cursor-pointer"
              title="Importer fichier Excel de clients"
            >
              <span className="text-[11px] text-slate-600">Importé</span>
              <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
            </button>
            <input
              type="file"
              ref={c.excelClientsInputRef}
              onChange={c.handleImportExcelClients}
              accept=".xlsx,.xls,.csv"
              className="hidden"
            />

            <div className="flex-1 h-7 bg-slate-200 border border-slate-300 rounded flex items-center px-2 text-slate-500 text-[11px]">
              Prêt pour importation Excel...
            </div>
          </div>
        </fieldset>
      </div>
    </div>
  )
}

export default ClientsAvanceTab
