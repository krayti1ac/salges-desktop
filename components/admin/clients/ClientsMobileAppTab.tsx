'use client'

import React from 'react'
import { Edit2 } from 'lucide-react'
import { toast } from 'sonner'
import type { AdminClientsController } from '@/hooks/useAdminClientsController'

export function ClientsMobileAppTab({ c }: { c: AdminClientsController }) {
  return (
    <div className="bg-white border border-[#a0bcd4] rounded-xs p-4">
      <div className="grid grid-cols-12 gap-6 text-xs">
        {/* Left Column: Client Mobile Credentials */}
        <div className="col-span-5 space-y-3 pt-2">
          <div className="flex items-center gap-3">
            <span className="w-24 text-right text-slate-700">Client :</span>
            <input
              type="text"
              readOnly
              value={`${c.selectedClient?.nom || c.formNom} /${c.selectedClient?.ifCode || c.formIf || 'EVR1200'}`}
              className="w-56 h-7 px-2 border border-slate-300 bg-[#eaedf1] rounded-xs text-slate-600 font-medium"
            />
          </div>

          <div className="flex items-center gap-3">
            <span className="w-24 text-right text-slate-700">identifiant :</span>
            <input
              type="text"
              readOnly
              value={`[CodeSTE].${c.selectedClient?.code || '999'}`}
              className="w-56 h-7 px-2 border border-slate-300 bg-[#eaedf1] rounded-xs text-slate-500 font-mono"
            />
          </div>

          <div className="flex items-center gap-3">
            <span className="w-24 text-right text-slate-700">Mot de passe :</span>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                placeholder="••••••"
                className="w-56 h-7 px-2 border border-slate-300 bg-[#f1f5f9] rounded-xs font-mono"
              />
              <button
                onClick={() =>
                  toast.success(
                    'Nouveau mot de passe généré : ' +
                      Math.floor(100000 + Math.random() * 900000)
                  )
                }
                className="text-red-600 hover:text-red-700 font-bold text-base px-1 cursor-pointer"
                title="Générer un mot de passe aléatoire"
              >
                🔀
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="w-24 text-right text-slate-700">Agence :</span>
            <select
              value={c.selectedAgence}
              onChange={(e) => c.setSelectedAgence(e.target.value)}
              className="w-56 h-7 px-2 border border-slate-300 bg-white rounded-xs text-slate-700 font-semibold cursor-pointer"
            >
              {c.availableAgencies.map((ag) => (
                <option key={ag} value={ag}>
                  {ag}
                </option>
              ))}
            </select>
          </div>

          <div className="pl-28 pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" defaultChecked className="accent-sky-600" />
              <span className="text-slate-700">autorisez accès mobile</span>
            </label>
          </div>

          <div className="pl-12 pt-2">
            <button
              onClick={() =>
                toast.success(`Accès mobile mis à jour pour ${c.selectedClient?.nom}`)
              }
              className="w-64 h-9 bg-[#f1f5f9] hover:bg-slate-200 border border-slate-300 rounded-xs flex items-center justify-center gap-3 text-slate-600 font-semibold shadow-xs cursor-pointer active:scale-95"
            >
              <Edit2 className="w-4 h-4 text-sky-600" />
              <span>Modifier</span>
            </button>
          </div>
        </div>

        {/* Right Column: Push Notifications */}
        <div className="col-span-7 space-y-2">
          <span className="text-slate-700 font-medium block">Notifications :</span>
          <textarea
            rows={7}
            placeholder="Saisissez le message de notification à envoyer sur l'application mobile du client..."
            className="w-96 h-40 p-2 border border-slate-300 bg-[#e9eff5] rounded-xs resize-none focus:bg-white focus:outline-none"
          />
          <div className="pl-16 pt-1">
            <button
              onClick={() =>
                toast.success(
                  "Notification envoyée avec succès à l'application mobile client !"
                )
              }
              className="w-64 h-9 bg-[#f1f5f9] hover:bg-slate-200 border border-slate-300 rounded-xs flex items-center justify-center gap-2 text-slate-600 font-semibold shadow-xs cursor-pointer active:scale-95"
            >
              <span className="w-4 h-4 rounded-full bg-slate-400 text-white flex items-center justify-center text-[10px] font-bold">
                !
              </span>
              <span>Envoyer les notifications</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ClientsMobileAppTab
