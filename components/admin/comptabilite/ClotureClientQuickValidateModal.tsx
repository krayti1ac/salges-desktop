'use client'

import React, { useState } from 'react'
import { X, Check, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'

export interface ClientQuickValidatePayload {
  clientId: string
  plafond: number
  sector: string
  phone: string
}

interface Props {
  open: boolean
  client: { id: string; name: string; plafond?: number | null; sector?: string | null; phone?: string | null } | null
  onClose: () => void
  onValidate: (payload: ClientQuickValidatePayload) => void
}

export default function ClotureClientQuickValidateModal({ open, client, onClose, onValidate }: Props) {
  const [plafond, setPlafond] = useState<string>(client?.plafond != null ? String(client.plafond) : '')
  const [sector, setSector] = useState<string>(client?.sector || '')
  const [phone, setPhone] = useState<string>(client?.phone || '')

  React.useEffect(() => {
    if (client) {
      setPlafond(client.plafond != null ? String(client.plafond) : '')
      setSector(client.sector || '')
      setPhone(client.phone || '')
    }
  }, [client])

  if (!open || !client) return null

  const handleSave = () => {
    if (!plafond.trim() || !sector.trim() || !phone.trim()) {
      toast.error('Plafond, secteur et téléphone sont obligatoires')
      return
    }
    onValidate({
      clientId: client.id,
      plafond: Number(plafond) || 0,
      sector: sector.trim(),
      phone: phone.trim(),
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-white border border-slate-300 shadow-2xl overflow-hidden">
        <div className="bg-slate-900 text-white px-5 py-3 flex items-center justify-between">
          <span className="text-sm font-bold">Valider Client — {client.name}</span>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5 space-y-3 text-xs">
          <div>
            <label className="block text-slate-600 font-bold mb-1">Plafond Crédit (DH)</label>
            <input
              type="number"
              value={plafond}
              onChange={(e) => setPlafond(e.target.value)}
              className="w-full h-9 rounded border border-slate-300 px-3 font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-600 font-bold mb-1">Secteur</label>
            <input
              type="text"
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              className="w-full h-9 rounded border border-slate-300 px-3"
            />
          </div>
          <div>
            <label className="block text-slate-600 font-bold mb-1">Téléphone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-9 rounded border border-slate-300 px-3"
            />
          </div>
          <div className="flex items-center gap-2 text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span className="text-[10px]">La validation transforme la ligne en VERT (VALIDE).</span>
          </div>
        </div>
        <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded border border-slate-300 bg-white text-xs font-bold text-slate-700 cursor-pointer">
            Annuler
          </button>
          <button type="button" onClick={handleSave} className="px-5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <Check className="h-3.5 w-3.5" />
            Valider Client
          </button>
        </div>
      </div>
    </div>
  )
}
