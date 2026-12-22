'use client'

import React from 'react'
import { Printer, Share2, FileText, RotateCcw, Check } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { buildBlWhatsAppMessage, getWhatsAppUrl } from '@/lib/whatsapp'
import type { ConsultBL } from '@/lib/sales/admin-sales-utils'

interface SaleDetailsAndPrintModalProps {
  activeConsultBl: ConsultBL | null
  consultDetailModalOpen: boolean
  setConsultDetailModalOpen: (open: boolean) => void
  consultOptionsModalOpen: boolean
  setConsultOptionsModalOpen: (open: boolean) => void
}

export const SaleDetailsAndPrintModal = React.memo(function SaleDetailsAndPrintModal({
  activeConsultBl,
  consultDetailModalOpen,
  setConsultDetailModalOpen,
  consultOptionsModalOpen,
  setConsultOptionsModalOpen,
}: SaleDetailsAndPrintModalProps) {
  return (
    <>
      {/* Modal: Détail du BL (Afficher) */}
      <Dialog open={consultDetailModalOpen} onOpenChange={setConsultDetailModalOpen}>
        <DialogContent className="max-w-2xl bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center justify-between">
              <span>Bon de Livraison N° {activeConsultBl?.blNo}</span>
              <span className="text-xs font-mono font-normal text-slate-500">
                {activeConsultBl?.date} {activeConsultBl?.heure}
              </span>
            </DialogTitle>
          </DialogHeader>

          <div className="p-3 bg-white border border-slate-300 rounded space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2.5 rounded border">
              <div>
                <span className="text-slate-500 text-[11px] block">Client :</span>
                <span className="font-bold text-slate-900">{activeConsultBl?.client} (#{activeConsultBl?.codeClient})</span>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] block">Vendeur / Agence :</span>
                <span className="font-semibold text-slate-800">{activeConsultBl?.vendeur || '256:AGHDOUM MOHAMED AMINE'}</span>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] block">Total TTC :</span>
                <span className="font-bold text-sky-900 font-mono text-sm">{activeConsultBl?.totalTtc?.toFixed(2)} DH</span>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] block">Total HT :</span>
                <span className="font-mono text-slate-700">{activeConsultBl?.totalHt?.toFixed(2)} DH</span>
              </div>
            </div>

            <div className="border rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="bg-slate-100 border-b">
                  <tr>
                    <th className="p-1.5 font-sans">Désignation Produit</th>
                    <th className="p-1.5 text-center">QT</th>
                    <th className="p-1.5 text-right">P.U HT</th>
                    <th className="p-1.5 text-right">Total TTC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="p-1.5 font-sans font-medium">1061 GERVAIS UHT DEMI-ECREME 1L</td>
                    <td className="p-1.5 text-center font-bold">20</td>
                    <td className="p-1.5 text-right">3.80</td>
                    <td className="p-1.5 text-right font-bold text-sky-900">83.60</td>
                  </tr>
                  <tr>
                    <td className="p-1.5 font-sans font-medium">1002 RAIBI JAMILA FRAISE 170G</td>
                    <td className="p-1.5 text-center font-bold">40</td>
                    <td className="p-1.5 text-right">2.50</td>
                    <td className="p-1.5 text-right font-bold text-sky-900">110.00</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {activeConsultBl?.signature && (
              <div className="p-2 border rounded bg-slate-50 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-700 block">
                    Émargement / Signature Client (Digital) :
                  </span>
                  <span className="text-[10px] text-emerald-700">
                    ✓ Signé électroniquement sur Mobile vendeur
                  </span>
                </div>
                <img
                  src={activeConsultBl.signature}
                  alt="Signature Client"
                  className="h-12 max-w-[140px] border border-slate-300 rounded bg-white p-1 object-contain"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button
                onClick={() => {
                  if (!activeConsultBl) return
                  const msg = buildBlWhatsAppMessage(activeConsultBl)
                  const url = getWhatsAppUrl(null, msg)
                  window.open(url, '_blank')
                  toast.success('Lien WhatsApp généré !')
                }}
                className="bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs flex items-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </Button>
              <Button
                onClick={() => {
                  window.print()
                  toast.success(`Impression du BL ${activeConsultBl?.blNo} lancée !`)
                }}
                className="bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-xs flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimer le BL</span>
              </Button>
              <Button variant="outline" onClick={() => setConsultDetailModalOpen(false)} className="text-xs">
                Fermer
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal: Options du BL */}
      <Dialog open={consultOptionsModalOpen} onOpenChange={setConsultOptionsModalOpen}>
        <DialogContent className="max-w-md bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <FileText className="w-4 h-4 text-sky-600" />
              <span>Options du Bon de Livraison #{activeConsultBl?.blNo}</span>
            </DialogTitle>
          </DialogHeader>

          <div className="p-3 bg-white border border-slate-300 rounded space-y-2 text-xs">
            <button
              onClick={() => {
                window.print()
                toast.success(`Impression du BL ${activeConsultBl?.blNo}...`)
                setConsultOptionsModalOpen(false)
              }}
              className="w-full py-2 px-3 bg-slate-50 hover:bg-sky-50 border border-slate-300 rounded text-left font-semibold text-slate-800 flex items-center gap-2 cursor-pointer transition"
            >
              <Printer className="w-4 h-4 text-sky-700" />
              <span>Imprimer le Bon de Livraison</span>
            </button>

            <button
              onClick={() => {
                toast.success(`Facture officielle générée à partir du BL ${activeConsultBl?.blNo} !`)
                setConsultOptionsModalOpen(false)
              }}
              className="w-full py-2 px-3 bg-slate-50 hover:bg-sky-50 border border-slate-300 rounded text-left font-semibold text-slate-800 flex items-center gap-2 cursor-pointer transition"
            >
              <FileText className="w-4 h-4 text-emerald-700" />
              <span>Convertir en Facture Officielle</span>
            </button>

            <button
              onClick={() => {
                toast.success(`Avoir / Retour créé pour le BL ${activeConsultBl?.blNo} !`)
                setConsultOptionsModalOpen(false)
              }}
              className="w-full py-2 px-3 bg-slate-50 hover:bg-sky-50 border border-slate-300 rounded text-left font-semibold text-slate-800 flex items-center gap-2 cursor-pointer transition"
            >
              <RotateCcw className="w-4 h-4 text-amber-700" />
              <span>Créer un Bon de Retour / Avoir</span>
            </button>

            <button
              onClick={() => {
                const text = encodeURIComponent(
                  `Bonjour ${activeConsultBl?.client},\nVoici votre Bon de Livraison N° ${activeConsultBl?.blNo} d'un montant de ${(activeConsultBl?.totalTtc || 0).toFixed(2)} DH.\nMerci pour votre confiance - SALGES.`
                )
                window.open(`https://wa.me/?text=${text}`, '_blank')
                setConsultOptionsModalOpen(false)
              }}
              className="w-full py-2 px-3 bg-slate-50 hover:bg-sky-50 border border-slate-300 rounded text-left font-semibold text-slate-800 flex items-center gap-2 cursor-pointer transition"
            >
              <Check className="w-4 h-4 text-emerald-600" />
              <span>Partager par WhatsApp au Client</span>
            </button>

            <div className="pt-2 flex justify-end">
              <Button variant="outline" onClick={() => setConsultOptionsModalOpen(false)} className="text-xs">
                Fermer
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
})
