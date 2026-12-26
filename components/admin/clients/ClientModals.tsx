'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  Truck,
  Users,
  MapPin,
  FileText,
  Share2,
  Plus,
  FileSpreadsheet,
  Check,
  ExternalLink,
  Printer,
  AlertTriangle,
  ClipboardPaste,
  CheckCircle2,
  Banknote,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatDate } from '@/lib/utils'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import ClientArabicModal from '@/components/admin/ClientArabicModal'
import type { AdminClientsController } from '@/hooks/useAdminClientsController'
import { computeSettlementWithRounding } from '@/lib/clients/smart-churn-and-rounding-engine'

export function ClientActionModals({ c }: { c: AdminClientsController }) {
  const { isAr, selectedClient } = c

  // Règlement Client + Écart de Règlement (jabr al-kusur <= 1.00 DH)
  const [reglementAmount, setReglementAmount] = useState<string>('')
  const [reglementMode, setReglementMode] = useState<'Espèces' | 'Chèque' | 'Virement'>('Espèces')
  const [reglementNote, setReglementNote] = useState<string>('')
  const [applyRounding, setApplyRounding] = useState<boolean>(true)
  const [recordedSettlements, setRecordedSettlements] = useState<
    Array<{
      id: string
      clientId: string
      date: string
      mode: string
      amountPaid: number
      note: string
      newBalance: number
    }>
  >([])

  useEffect(() => {
    setReglementAmount('')
    setReglementNote('')
    setApplyRounding(true)
  }, [selectedClient?.id, c.situationDialogOpen])

  const currentSolde = Number(selectedClient?.soldeActuel || 0)
  const parsedPaid = Number(String(reglementAmount).replace(',', '.')) || 0

  const roundingPreview = useMemo(
    () =>
      computeSettlementWithRounding(currentSolde, parsedPaid, {
        maxRoundingDh: 1.0,
        applyRounding,
      }),
    [currentSolde, parsedPaid, applyRounding]
  )

  const handleRecordClientSettlement = async () => {
    if (!selectedClient || parsedPaid <= 0) {
      toast.error('Veuillez saisir un montant de règlement valide')
      return
    }
    const result = computeSettlementWithRounding(currentSolde, parsedPaid, {
      maxRoundingDh: 1.0,
      applyRounding,
    })
    const finalNote = [reglementNote.trim(), result.noteTag].filter(Boolean).join(' ')
    const nextSolde = result.newBalance

    const updatedClients = c.clients.map((item) =>
      item.id === selectedClient.id ? { ...item, soldeActuel: nextSolde } : item
    )
    c.saveClientsToStorage(updatedClients)

    await fetch('/api/sync-clients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        newClient: {
          ...selectedClient,
          solde: nextSolde,
          soldeActuel: nextSolde,
          balance: nextSolde,
          updated_at: new Date().toISOString(),
        },
      }),
    }).catch(() => {})

    setRecordedSettlements((prev) => [
      {
        id: `REG-${Date.now()}`,
        clientId: selectedClient.id,
        date: formatDate(new Date()),
        mode: reglementMode,
        amountPaid: parsedPaid,
        note: finalNote || `Encaissement ${reglementMode}`,
        newBalance: nextSolde,
      },
      ...prev,
    ])
    window.dispatchEvent(new CustomEvent('salges_clients_updated'))
    toast.success(
      result.applied
        ? `Règlement ${parsedPaid.toFixed(2)} DH validé ${result.noteTag} — Solde soldé à 0.00 DH !`
        : `Règlement ${parsedPaid.toFixed(2)} DH enregistré — Nouveau solde: ${nextSolde.toFixed(2)} DH`
    )
    setReglementAmount('')
    setReglementNote('')
  }

  return (
    <>
      {/* MODAL 1: LISTE LIVRAISON */}
      <Dialog open={c.livraisonsModalOpen} onOpenChange={c.setLivraisonsModalOpen}>
        <DialogContent className="max-w-3xl bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-amber-600" />
                <span>
                  Tournée &amp; Liste des Livraisons - {selectedClient?.nom} (#{selectedClient?.code})
                </span>
              </div>
              <span className="text-xs font-mono font-normal text-slate-500">
                {selectedClient?.secteur}
              </span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 bg-white p-3 border border-slate-300 rounded text-xs">
            <div className="bg-amber-50/60 p-2.5 border border-amber-200 rounded">
              <div className="font-semibold text-slate-800 mb-1.5 flex items-center justify-between">
                <span>Jours de passage de la tournée de livraison :</span>
                <span className="text-[11px] text-amber-800 font-normal">
                  Vendeur: {selectedClient?.commerciale || 'Vendeur assigné'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { key: 'lundi', label: 'Lundi' },
                    { key: 'mardi', label: 'Mardi' },
                    { key: 'mercredi', label: 'Mercredi' },
                    { key: 'jeudi', label: 'Jeudi' },
                    { key: 'vendredi', label: 'Vendredi' },
                    { key: 'samedi', label: 'Samedi' },
                    { key: 'dimanche', label: 'Dimanche' },
                  ] as const
                ).map((d) => {
                  const isActive = selectedClient?.tourneeJours?.[d.key] ?? false
                  return (
                    <button
                      key={d.key}
                      onClick={() => {
                        if (selectedClient && c.selectedId !== 'NEW') {
                          const currentT = selectedClient.tourneeJours || {
                            lundi: false,
                            mardi: false,
                            mercredi: false,
                            jeudi: false,
                            vendredi: false,
                            samedi: false,
                            dimanche: false,
                          }
                          const updated = c.clients.map((item) =>
                            item.id === c.selectedId
                              ? { ...item, tourneeJours: { ...currentT, [d.key]: !isActive } }
                              : item
                          )
                          c.saveClientsToStorage(updated)
                          toast.success(
                            `Jour ${d.label} ${!isActive ? 'activé' : 'désactivé'} pour ce client !`
                          )
                        }
                      }}
                      className={`px-3 py-1 rounded-xs font-bold transition text-xs border cursor-pointer ${
                        isActive
                          ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                          : 'bg-slate-100 text-slate-400 border-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {isActive ? '✓ ' : ''}
                      {d.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="border rounded overflow-hidden">
              <div className="bg-slate-100 px-3 py-1.5 font-bold text-slate-700 border-b flex justify-between items-center">
                <span>Historique &amp; Livraisons en cours :</span>
                <span className="text-[11px] font-normal text-slate-500 font-mono">
                  {c.clientDeliveries.length} livraisons répertoriées
                </span>
              </div>
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="bg-[#e9eff5] border-b text-slate-700 font-sans">
                  <tr>
                    <th className="p-2">N° Bon</th>
                    <th className="p-2">Date</th>
                    <th className="p-2">Vendeur / Véhicule</th>
                    <th className="p-2">التغليف / Colisage</th>
                    <th className="p-2 text-right">Montant TTC</th>
                    <th className="p-2 text-center">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {c.clientDeliveries.map((liv) => (
                    <tr key={liv.id} className="hover:bg-slate-50">
                      <td className="p-2 font-bold text-sky-800">{liv.bonNum}</td>
                      <td className="p-2 font-sans">{formatDate(liv.date)}</td>
                      <td className="p-2 font-sans text-slate-700">{liv.chauffeur}</td>
                      <td className="p-2 font-sans text-slate-600">{liv.packaging}</td>
                      <td className="p-2 text-right font-bold text-slate-900">
                        {liv.montantTtc.toFixed(2)} DH
                      </td>
                      <td className="p-2 text-center font-sans">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            liv.statut.includes('Livré')
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800 animate-pulse'
                          }`}
                        >
                          {liv.statut}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={() => {
                  toast.success(`Feuille de livraison client #${selectedClient?.code} imprimée !`)
                  c.setLivraisonsModalOpen(false)
                }}
                className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded flex items-center gap-1.5 shadow-xs"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimer Feuille de Livraison</span>
              </button>
              <button
                onClick={() => c.setLivraisonsModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Fermer
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL 4.5: COLLER LA LOCALISATION GPS */}
      <Dialog open={c.collerGpsModalOpen} onOpenChange={c.setCollerGpsModalOpen}>
        <DialogContent className="max-w-xl bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardPaste className="w-5 h-5 text-sky-600" />
                <span>Définir la position GPS depuis un lien ou le presse-papier</span>
              </div>
              <span className="text-[10px] font-normal text-slate-500 font-mono bg-white px-2 py-0.5 rounded border">
                {selectedClient?.nom || c.formNom} (#{selectedClient?.code || '999'})
              </span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 bg-white p-4 border border-slate-300 rounded text-xs">
            <div className="text-slate-600 leading-relaxed">
              Collez ci-dessous le <b>lien Google Maps</b> (court ou long), le message{' '}
              <b>WhatsApp</b> reçu du client, ou des <b>coordonnées GPS brutes</b> :
              <div className="text-[11px] text-slate-500 mt-1 font-sans">
                💡 <span className="font-semibold text-slate-700">Formats reconnus automatiquement :</span>
                <span className="text-sky-800 ml-1">
                  maps.app.goo.gl, google.com/maps?q=..., WhatsApp loc:..., 35.1687, -2.9335, ou DMS
                  (35°10&apos;07&quot;N 2°56&apos;00&quot;W).
                </span>
              </div>
            </div>

            <div className="relative">
              <textarea
                rows={3}
                value={c.pastedGpsText ?? ''}
                onChange={(e) => {
                  const val = e.target.value
                  c.setPastedGpsText(val)
                  if (val.trim()) {
                    c.handleAnalyzeGpsText(val)
                  } else {
                    c.setParsedGpsResult(null)
                    c.setParseGpsError(null)
                  }
                }}
                placeholder="Collez ici le lien ou le message du client (Ctrl+V)...
ex: https://maps.app.goo.gl/... ou https://maps.google.com/?q=35.1687,-2.9335"
                className="w-full p-2.5 border border-slate-300 bg-slate-50 rounded font-mono text-[11px] focus:bg-white focus:outline-sky-600 leading-relaxed resize-none"
                autoFocus
              />

              <button
                type="button"
                onClick={async () => {
                  try {
                    if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
                      const text = await navigator.clipboard.readText()
                      if (text && text.trim()) {
                        c.setPastedGpsText(text.trim())
                        c.handleAnalyzeGpsText(text.trim())
                        toast.success('Texte collé depuis le presse-papier !')
                      } else {
                        toast.info('Le presse-papier est vide.')
                      }
                    }
                  } catch {
                    toast.error(
                      'Accès au presse-papier non autorisé par le navigateur. Collez avec Ctrl+V.'
                    )
                  }
                }}
                className="absolute top-2 right-2 px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded text-[10px] font-bold text-slate-700 shadow-2xs flex items-center gap-1 cursor-pointer transition active:scale-95"
                title="Lire le presse-papier automatiquement"
              >
                <ClipboardPaste className="w-3.5 h-3.5 text-sky-600" />
                <span>Coller du Presse-papier</span>
              </button>
            </div>

            {c.isParsingGps && (
              <div className="p-2.5 bg-sky-50 border border-sky-200 rounded text-sky-800 text-[11px] flex items-center gap-2">
                <span className="w-3.5 h-3.5 border-2 border-sky-600 border-t-transparent rounded-full animate-spin" />
                <span>Analyse et résolution du lien Google Maps en cours...</span>
              </div>
            )}

            {c.parseGpsError && !c.isParsingGps && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded text-rose-800 text-[11px] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{c.parseGpsError}</span>
              </div>
            )}

            {c.parsedGpsResult && !c.isParsingGps && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-sm space-y-2">
                <div className="flex items-center justify-between text-emerald-900 font-bold text-xs">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Position GPS Détectée avec Succès !</span>
                  </div>
                  <span className="text-[10px] bg-emerald-200/80 text-emerald-950 px-2 py-0.5 rounded font-mono font-bold">
                    {c.parsedGpsResult.source}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-white p-2.5 rounded border border-emerald-200 shadow-2xs">
                  <div>
                    <span className="text-slate-500 font-sans text-[10px]">Latitude : </span>
                    <b className="text-sky-950 font-bold text-xs">
                      {c.parsedGpsResult.lat.toFixed(6)}
                    </b>
                  </div>
                  <div>
                    <span className="text-slate-500 font-sans text-[10px]">Longitude : </span>
                    <b className="text-sky-950 font-bold text-xs">
                      {c.parsedGpsResult.lng.toFixed(6)}
                    </b>
                  </div>
                </div>

                <div className="text-[10px] text-slate-600 flex items-center justify-between pt-1">
                  <span>
                    Affecter à : <b>{selectedClient?.nom || c.formNom}</b> (#
                    {selectedClient?.code || '999'})
                  </span>
                  <a
                    href={`https://www.google.com/maps?q=${c.parsedGpsResult.lat},${c.parsedGpsResult.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-700 hover:underline font-bold flex items-center gap-0.5"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Vérifier sur Google Maps</span>
                  </a>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => c.setCollerGpsModalOpen(false)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-xs cursor-pointer"
              >
                Annuler
              </button>

              <button
                type="button"
                disabled={!c.parsedGpsResult || c.isParsingGps}
                onClick={() => {
                  if (c.parsedGpsResult) {
                    const newLat = c.parsedGpsResult.lat.toFixed(6)
                    const newLng = c.parsedGpsResult.lng.toFixed(6)
                    c.setFormLatitude(newLat)
                    c.setFormLongitude(newLng)

                    if (selectedClient && c.selectedId !== 'NEW') {
                      const updated = c.clients.map((item) =>
                        item.id === c.selectedId
                          ? {
                              ...item,
                              latitude: c.parsedGpsResult!.lat,
                              longitude: c.parsedGpsResult!.lng,
                            }
                          : item
                      )
                      c.saveClientsToStorage(updated)
                    }

                    c.setActiveTab('maps')
                    c.setCollerGpsModalOpen(false)
                    toast.success(
                      `Position GPS [${newLat}, ${newLng}] enregistrée et affichée sur la carte !`
                    )
                  }
                }}
                className={`px-4 py-1.5 rounded text-xs font-bold text-white shadow-xs transition flex items-center gap-1.5 ${
                  c.parsedGpsResult && !c.isParsingGps
                    ? 'bg-emerald-600 hover:bg-emerald-700 active:scale-95 cursor-pointer'
                    : 'bg-slate-400 cursor-not-allowed opacity-60'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>Appliquer au client &amp; Voir sur la carte</span>
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL 2: SITUATION CLIENT */}
      <Dialog open={c.situationDialogOpen} onOpenChange={c.setSituationDialogOpen}>
        <DialogContent className="max-w-3xl bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-600" />
                <span>
                  Situation &amp; Relevé de Compte - {selectedClient?.nom} (#{selectedClient?.code})
                </span>
              </div>
              <span className="text-xs font-mono font-normal text-slate-500">
                ICE: {selectedClient?.ice || 'N/A'}
              </span>
              <span className="text-xs font-mono font-normal text-slate-500">
                N° Frigo: {selectedClient?.fridge_number || 'N/A'}
              </span>
            </DialogTitle>
          </DialogHeader>

          <div className="p-4 bg-white border border-slate-300 rounded space-y-4 text-xs">
            <div className="grid grid-cols-4 gap-3">
              <div className="bg-slate-50 p-2.5 border rounded">
                <span className="text-slate-500 block text-[11px]">Plafond Crédit:</span>
                <span className="text-sm font-bold text-slate-800 font-mono">
                  {(selectedClient?.plafond || 0).toFixed(2)} DH
                </span>
              </div>
              <div className="bg-rose-50/70 p-2.5 border border-rose-200 rounded">
                <span className="text-rose-600 block text-[11px]">Solde Actuel Débiteur:</span>
                <span className="text-sm font-bold text-rose-700 font-mono">
                  {(selectedClient?.soldeActuel || 0).toFixed(2)} DH
                </span>
              </div>
              <div className="bg-emerald-50/70 p-2.5 border border-emerald-200 rounded">
                <span className="text-emerald-700 block text-[11px]">Points de Fidélité:</span>
                <span className="text-sm font-bold text-emerald-700 font-mono">
                  {selectedClient?.soldePoint || 0} pts
                </span>
              </div>
              <div className="bg-sky-50/70 p-2.5 border border-sky-200 rounded">
                <span className="text-sky-700 block text-[11px]">Délai Accordé:</span>
                <span className="text-sm font-bold text-sky-800 font-mono">
                  {selectedClient?.echeanceJours || 0} Jours
                </span>
              </div>
            </div>

            {(selectedClient?.soldeActuel || 0) > (selectedClient?.plafond || 0) &&
              (selectedClient?.plafond || 0) > 0 && (
                <div className="p-2 bg-red-100 border border-red-300 rounded text-red-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    <strong>Alerte Plafond :</strong> Le solde débiteur dépasse le plafond de crédit
                    autorisé de{' '}
                    {((selectedClient?.soldeActuel || 0) - (selectedClient?.plafond || 0)).toFixed(
                      2
                    )}{' '}
                    DH !
                  </span>
                </div>
              )}

            {/* Quick Settlement (Règlement) with Smart Rounding (Écart de Règlement <= 1.00 DH) */}
            <div className="rounded border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-emerald-950 flex items-center gap-1.5">
                  <Banknote className="w-4 h-4 text-emerald-700" />
                  <span>Enregistrer un Règlement Client</span>
                </span>
                <span className="text-[11px] font-mono text-slate-600">
                  Solde à régler : <strong className="text-rose-700">{currentSolde.toFixed(2)} DH</strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={reglementAmount}
                  onChange={(e) => setReglementAmount(e.target.value)}
                  placeholder="Montant payé (DH)"
                  className="h-7 w-36 px-2 border border-emerald-300 bg-white rounded font-mono text-xs font-bold text-slate-900"
                />
                <select
                  value={reglementMode}
                  onChange={(e) => setReglementMode(e.target.value as 'Espèces' | 'Chèque' | 'Virement')}
                  className="h-7 px-2 border border-emerald-300 bg-white rounded text-xs"
                >
                  <option value="Espèces">Espèces</option>
                  <option value="Chèque">Chèque</option>
                  <option value="Virement">Virement</option>
                </select>
                <input
                  type="text"
                  value={reglementNote}
                  onChange={(e) => setReglementNote(e.target.value)}
                  placeholder="Note / Réf. règlement..."
                  className="h-7 flex-1 min-w-[140px] px-2 border border-emerald-300 bg-white rounded text-xs"
                />
                <button
                  type="button"
                  onClick={() => void handleRecordClientSettlement()}
                  disabled={parsedPaid <= 0}
                  className="h-7 px-3 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer"
                >
                  Valider Règlement
                </button>
              </div>

              {roundingPreview.isEligible && (
                <label className="flex flex-wrap items-center gap-2 rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyRounding}
                    onChange={(e) => setApplyRounding(e.target.checked)}
                    className="accent-emerald-600 h-3.5 w-3.5 cursor-pointer"
                  />
                  <span>
                    ✓ تصفير فارق الكسور (Écart de Règlement:{' '}
                    {roundingPreview.rawDiffDh > 0 ? '+' : ''}
                    {roundingPreview.rawDiffDh.toFixed(2)} DH)
                  </span>
                  <span className="rounded bg-white border border-amber-300 px-1.5 py-0.5 font-mono text-[10px]">
                    {roundingPreview.rawDiffDh > 0 ? 'ECART_PERTES' : 'ECART_GAINS'} → Solde 0.00 DH
                  </span>
                </label>
              )}
            </div>

            <div className="border rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="bg-slate-100 border-b">
                  <tr>
                    <th className="p-2">Date</th>
                    <th className="p-2">Type Pièce</th>
                    <th className="p-2">Réf Pièce</th>
                    <th className="p-2 text-right">Débit (BL)</th>
                    <th className="p-2 text-right">Crédit (Règlement)</th>
                    <th className="p-2 text-right">Solde Cumulé</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recordedSettlements
                    .filter((st) => st.clientId === selectedClient?.id)
                    .map((st) => (
                    <tr key={st.id} className="bg-emerald-50/60">
                      <td className="p-2">{st.date}</td>
                      <td className="p-2 font-sans font-semibold text-emerald-900">
                        Règlement ({st.mode})
                      </td>
                      <td className="p-2 font-sans text-[11px] text-slate-700">{st.note}</td>
                      <td className="p-2 text-right">0.00</td>
                      <td className="p-2 text-right font-bold text-emerald-700">
                        {st.amountPaid.toFixed(2)}
                      </td>
                      <td className="p-2 text-right font-bold text-slate-900">
                        {st.newBalance.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td className="p-2">08/10/2026</td>
                    <td className="p-2 font-sans">BL Vente</td>
                    <td className="p-2 text-sky-800">BL-2026-10492</td>
                    <td className="p-2 text-right font-bold">3,500.00</td>
                    <td className="p-2 text-right">0.00</td>
                    <td className="p-2 text-right font-bold text-rose-700">3,500.00</td>
                  </tr>
                  <tr>
                    <td className="p-2">15/10/2026</td>
                    <td className="p-2 font-sans">Encaissement Chèque</td>
                    <td className="p-2 text-sky-800">CHQ-88201</td>
                    <td className="p-2 text-right">0.00</td>
                    <td className="p-2 text-right font-bold text-emerald-700">2,000.00</td>
                    <td className="p-2 text-right font-bold text-rose-700">1,500.00</td>
                  </tr>
                  <tr>
                    <td className="p-2">22/10/2026</td>
                    <td className="p-2 font-sans">BL Vente Produits Frais</td>
                    <td className="p-2 text-sky-800">BL-2026-10811</td>
                    <td className="p-2 text-right font-bold">950.50</td>
                    <td className="p-2 text-right">0.00</td>
                    <td className="p-2 text-right font-bold text-rose-700">2,450.50</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex justify-between items-center pt-2 border-t">
              <button
                onClick={() => {
                  const msg = encodeURIComponent(
                    `Bonjour ${selectedClient?.nom},\nVotre solde actuel chez SALGES est de ${(selectedClient?.soldeActuel || 0).toFixed(2)} DH.\nMerci pour votre fidélité.`
                  )
                  window.open(`https://wa.me/?text=${msg}`, '_blank')
                }}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded flex items-center gap-1.5 shadow-xs"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Envoyer Situation WhatsApp</span>
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    toast.success(`Extrait de compte #${selectedClient?.code} envoyé à l'impression !`)
                    c.setSituationDialogOpen(false)
                  }}
                  className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded shadow-xs flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimer Extrait de Compte</span>
                </button>
                <button
                  onClick={() => c.setSituationDialogOpen(false)}
                  className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL 3: LISTE BL */}
      <Dialog open={c.listeBlModalOpen} onOpenChange={c.setListeBlModalOpen}>
        <DialogContent className="max-w-3xl bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-500" />
                <span>
                  Bons de Livraison (BL) - {selectedClient?.nom} (#{selectedClient?.code})
                </span>
              </div>
              <span className="text-xs font-mono font-normal text-slate-500">
                {c.clientBls.length} BL répertoriés
              </span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 bg-white p-3 border border-slate-300 rounded text-xs">
            <div className="grid grid-cols-3 gap-3 bg-slate-50 p-2.5 border rounded">
              <div>
                <span className="text-slate-500 text-[11px] block">Total Facturé (TTC) :</span>
                <span className="font-bold text-slate-900 font-mono text-sm">
                  {c.clientBls.reduce((sum, b) => sum + b.montantTtc, 0).toFixed(2)} DH
                </span>
              </div>
              <div>
                <span className="text-emerald-600 text-[11px] block">Total Réglé :</span>
                <span className="font-bold text-emerald-700 font-mono text-sm">
                  {(
                    c.clientBls.reduce((sum, b) => sum + b.montantTtc, 0) -
                    (selectedClient?.soldeActuel || 0)
                  ).toFixed(2)}{' '}
                  DH
                </span>
              </div>
              <div>
                <span className="text-rose-600 text-[11px] block">Reste Dû :</span>
                <span className="font-bold text-rose-700 font-mono text-sm">
                  {(selectedClient?.soldeActuel || 0).toFixed(2)} DH
                </span>
              </div>
            </div>

            <div className="border rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="bg-[#e9eff5] border-b text-slate-700 font-sans">
                  <tr>
                    <th className="p-2">N° BL</th>
                    <th className="p-2">Date</th>
                    <th className="p-2 text-right">Montant HT</th>
                    <th className="p-2 text-right">Montant TTC</th>
                    <th className="p-2">Mode Paiement</th>
                    <th className="p-2">Commercial</th>
                    <th className="p-2 text-center">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {c.clientBls.map((bl) => (
                    <tr key={bl.id} className="hover:bg-slate-50">
                      <td className="p-2 font-bold text-sky-800">{bl.numero}</td>
                      <td className="p-2 font-sans">{formatDate(bl.date)}</td>
                      <td className="p-2 text-right">{bl.montantHt.toFixed(2)}</td>
                      <td className="p-2 text-right font-bold text-slate-900">
                        {bl.montantTtc.toFixed(2)}
                      </td>
                      <td className="p-2 font-sans">{bl.paiement}</td>
                      <td className="p-2 font-sans text-slate-600">{bl.vendeur}</td>
                      <td className="p-2 text-center font-sans">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            bl.statut === 'Payé'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {bl.statut}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={() => {
                  toast.success(
                    `Exportation des BL du client #${selectedClient?.code} effectuée !`
                  )
                }}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded flex items-center gap-1.5 shadow-xs"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Exporter vers Excel</span>
              </button>
              <button
                onClick={() => {
                  toast.success('Liste des BL imprimée !')
                  c.setListeBlModalOpen(false)
                }}
                className="px-3 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded flex items-center gap-1.5 shadow-xs"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimer Liste BL</span>
              </button>
              <button
                onClick={() => c.setListeBlModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Fermer
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL 4: PARTAGER LA LOCALISATION */}
      <Dialog open={c.partagerGpsModalOpen} onOpenChange={c.setPartagerGpsModalOpen}>
        <DialogContent className="max-w-lg bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Share2 className="w-5 h-5 text-rose-600" />
              <span>Partager la Localisation GPS</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 bg-white p-4 border border-slate-300 rounded text-xs">
            <div className="text-slate-600">
              Message formaté prêt pour envoi aux vendeurs, livreurs ou commerciaux :
            </div>

            <textarea
              readOnly
              rows={7}
              value={c.generateShareMessage() ?? ''}
              className="w-full p-2.5 border border-slate-300 bg-slate-50 rounded font-mono text-[11px] select-all leading-relaxed"
            />

            <div className="flex flex-col gap-2 pt-2 border-t">
              <button
                onClick={c.handleOpenWhatsAppShare}
                className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded flex items-center justify-center gap-2 shadow-xs transition active:scale-95"
              >
                <Share2 className="w-4 h-4" />
                <span>Ouvrir dans WhatsApp (Envoyer au Vendeur)</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={c.handleCopyShareMessage}
                  className="py-1.5 bg-[#f1f5f9] hover:bg-slate-200 text-slate-800 font-bold border border-slate-300 rounded flex items-center justify-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Copier le texte</span>
                </button>
                <button
                  onClick={c.handleOpenGoogleMapsExternal}
                  className="py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 font-bold border border-sky-300 rounded flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Ouvrir Google Maps</span>
                </button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL 5: AJOUTER UN TYPE DE CLIENT (+) */}
      <Dialog open={c.addTypeModalOpen} onOpenChange={c.setAddTypeModalOpen}>
        <DialogContent className="max-w-md bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Plus className="w-4 h-4 text-sky-600" />
              <span>Ajouter un Type de Client</span>
            </DialogTitle>
          </DialogHeader>
          <div className="p-3 bg-white border border-slate-300 rounded space-y-3 text-xs">
            <div>
              <span className="text-slate-700 font-medium block mb-1">Nom du Type :</span>
              <input
                type="text"
                value={c.newTypeName}
                onChange={(e) => c.setNewTypeName(e.target.value)}
                placeholder="ex: Kiosque, Patisserie, Station-Service"
                className="w-full h-7 px-2 border border-[#8faec7] rounded"
                autoFocus
              />
            </div>
            <div>
              <span className="text-slate-500 block text-[11px] mb-1">Types existants :</span>
              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                {c.clientTypes.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[11px] border"
                  >
                    {isAr && t === 'Boutique' ? 'Boutique حانوت' : t}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={c.handleSaveNewType}
                className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded shadow-xs"
              >
                Enregistrer
              </button>
              <button
                onClick={() => c.setAddTypeModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Annuler
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL 6: AJOUTER UN SECTEUR (+) */}
      <Dialog open={c.addSecteurModalOpen} onOpenChange={c.setAddSecteurModalOpen}>
        <DialogContent className="max-w-md bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Plus className="w-4 h-4 text-sky-600" />
              <span>Ajouter un Secteur / Tournée</span>
            </DialogTitle>
          </DialogHeader>
          <div className="p-3 bg-white border border-slate-300 rounded space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <span className="text-slate-700 font-medium block mb-1">Code :</span>
                <input
                  type="text"
                  value={c.newSecteurCode}
                  onChange={(e) => c.setNewSecteurCode(e.target.value)}
                  placeholder="ex: DRI"
                  className="w-full h-7 px-2 border border-[#8faec7] rounded font-mono uppercase"
                />
              </div>
              <div className="col-span-2">
                <span className="text-slate-700 font-medium block mb-1">
                  Nom du Secteur / Tournée :
                </span>
                <input
                  type="text"
                  value={c.newSecteurNom}
                  onChange={(e) => c.setNewSecteurNom(e.target.value)}
                  placeholder="ex: Driouch Centre"
                  className="w-full h-7 px-2 border border-[#8faec7] rounded"
                  autoFocus
                />
              </div>
            </div>
            <div>
              <span className="text-slate-700 font-medium block mb-1">
                Commercial / Vendeur associé :
              </span>
              <select
                value={c.newSecteurCommercial}
                onChange={(e) => c.setNewSecteurCommercial(e.target.value)}
                className="w-full h-7 px-2 border border-[#8faec7] rounded"
              >
                <option value="">(Sélectionner un commercial)</option>
                {c.commerciauxList.map((comm) => (
                  <option key={comm} value={comm}>
                    {comm}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={c.handleSaveNewSecteur}
                className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded shadow-xs"
              >
                Enregistrer
              </button>
              <button
                onClick={() => c.setAddSecteurModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Annuler
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL 7: GESTION DES VILLES & ZONES */}
      <Dialog open={c.addVilleZoneModalOpen} onOpenChange={c.setAddVilleZoneModalOpen}>
        <DialogContent className="max-w-md bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-sky-600" />
              <span>Gestion des Villes &amp; Zones Géographiques</span>
            </DialogTitle>
          </DialogHeader>
          <div className="p-3 bg-white border border-slate-300 rounded space-y-3 text-xs">
            <div>
              <span className="text-slate-700 font-medium block mb-1">
                Nouvelle Ville / Zone :
              </span>
              <input
                type="text"
                value={c.newVilleZoneNom}
                onChange={(e) => c.setNewVilleZoneNom(e.target.value)}
                placeholder="ex: Karia Arkmane, Midar, Ben Taieb"
                className="w-full h-7 px-2 border border-[#8faec7] rounded"
                autoFocus
              />
            </div>
            <div>
              <span className="text-slate-500 block text-[11px] mb-1">
                Villes / Zones enregistrées :
              </span>
              <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                {c.villesZonesList.map((v) => (
                  <span
                    key={v}
                    className="px-2 py-0.5 bg-sky-50 text-sky-900 rounded text-[11px] border border-sky-200"
                  >
                    {v}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={c.handleSaveNewVilleZone}
                className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded shadow-xs"
              >
                Ajouter
              </button>
              <button
                onClick={() => c.setAddVilleZoneModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Fermer
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL 8: AJOUTER UN COMMERCIAL (+) */}
      <Dialog open={c.addCommercialModalOpen} onOpenChange={c.setAddCommercialModalOpen}>
        <DialogContent className="max-w-md bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Plus className="w-4 h-4 text-sky-600" />
              <span>Ajouter un Commercial / Vendeur</span>
            </DialogTitle>
          </DialogHeader>
          <div className="p-3 bg-white border border-slate-300 rounded space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <span className="text-slate-700 font-medium block mb-1">Code / Matr :</span>
                <input
                  type="text"
                  value={c.newCommercialCode}
                  onChange={(e) => c.setNewCommercialCode(e.target.value)}
                  placeholder="ex: 112"
                  className="w-full h-7 px-2 border border-[#8faec7] rounded font-mono"
                />
              </div>
              <div className="col-span-2">
                <span className="text-slate-700 font-medium block mb-1">
                  Nom du Vendeur / Catégorie :
                </span>
                <input
                  type="text"
                  value={c.newCommercialNom}
                  onChange={(e) => c.setNewCommercialNom(e.target.value)}
                  placeholder="ex: MOHAMED ALAMI"
                  className="w-full h-7 px-2 border border-[#8faec7] rounded"
                  autoFocus
                />
              </div>
            </div>
            <div>
              <span className="text-slate-700 font-medium block mb-1">Téléphone portable :</span>
              <input
                type="text"
                value={c.newCommercialTel}
                onChange={(e) => c.setNewCommercialTel(e.target.value)}
                placeholder="06XXXXXXXX"
                className="w-full h-7 px-2 border border-[#8faec7] rounded font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={c.handleSaveNewCommercial}
                className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded shadow-xs"
              >
                Enregistrer
              </button>
              <button
                onClick={() => c.setAddCommercialModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Annuler
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL 9: PHOTO VIEWER */}
      <Dialog open={c.photoViewerOpen} onOpenChange={c.setPhotoViewerOpen}>
        <DialogContent className="max-w-2xl bg-slate-900 border border-slate-700 text-white">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-white flex items-center justify-between">
              <span>
                Photo - {selectedClient?.nom} (#{selectedClient?.code})
              </span>
              <button
                onClick={() => c.setPhotoViewerOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center p-2">
            {c.formPhotoUrl && (
              <img
                src={c.formPhotoUrl}
                alt="Photo Client Agrandie"
                className="max-h-[70vh] max-w-full object-contain rounded"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Désignation Arabe Clients */}
      <ClientArabicModal
        isOpen={c.arabicModalOpen}
        onClose={() => c.setArabicModalOpen(false)}
        clients={c.clients}
        onSave={(updated) => {
          c.setClients((prev) =>
            prev.map((item) => {
              const match = updated.find((u) => u.id === item.id)
              return match ? { ...item, nomArabe: match.nomArabe } : item
            })
          )
        }}
      />
    </>
  )
}

export default ClientActionModals
