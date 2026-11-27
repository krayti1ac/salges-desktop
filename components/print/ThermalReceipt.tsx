"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Printer, Bluetooth, X } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { formatAmount } from "@/lib/utils"
import type { ThermalReceiptData } from "@/lib/print/thermalPrinter"
import { generateReceiptText, printViaWebBluetooth } from "@/lib/print/thermalPrinter"

interface ThermalReceiptProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  data: ThermalReceiptData
}

const FALLBACK_FOOTER = "Quartier olad mimoun rue 8 n24 nador / Tel : 0536 60 00 45 / 0668 80 64 00"

export default function ThermalReceipt({ open, onOpenChange, data }: ThermalReceiptProps) {
  const [bluetoothPrinting, setBluetoothPrinting] = useState(false)

  const receiptText = generateReceiptText(
    {
      ...data,
      footer: data.footer || FALLBACK_FOOTER,
    },
    32
  )

  const handleBrowserPrint = () => {
    const receiptData: ThermalReceiptData = {
      ...data,
      footer: data.footer || FALLBACK_FOOTER,
    }

    const lines = receiptText.split("\n")
    const receiptHtml = lines
      .map((line) => `<div style="font-family:'Courier New',Courier,monospace;font-size:11px;line-height:1.3;white-space:pre;">${escapeHtml(line)}</div>`)
      .join("")

    const printWindow = window.open("", "_blank", "width=320,height=600")
    if (!printWindow) {
      window.print()
      return
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
        <head>
          <meta charset="UTF-8" />
          <title>Ticket ${receiptData.invoiceNumber}</title>
          <style>
            @page { size: 58mm auto; margin: 0; }
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body {
              font-family: "Courier New", Courier, "JetBrains Mono", monospace;
              font-size: 11px; line-height: 1.3; color: #000; background: #fff;
              padding: 3mm; width: 58mm;
            }
            div { white-space: pre; overflow: hidden; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>${receiptHtml}</body>
      </html>
    `)
    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
  }

  const handleBluetoothPrint = async () => {
    setBluetoothPrinting(true)
    try {
      const receiptData: ThermalReceiptData = {
        ...data,
        footer: data.footer || FALLBACK_FOOTER,
      }
      await printViaWebBluetooth(receiptData)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erreur d'impression"
      if (message.includes("non selectionne") || message.includes("NotFoundError")) {
        // user cancelled
      } else {
        toast.error(message)
      }
    } finally {
      setBluetoothPrinting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm" dir="ltr">
        <DialogHeader>
          <DialogTitle className="text-center text-base font-bold">
            Bon de Livraison - {data.invoiceNumber}
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[60vh] overflow-auto rounded border border-zinc-300 bg-white p-3 font-mono text-[11px] leading-snug">
          <div className="text-center font-bold">{data.header || "Central Danone *Depositaire Rif *"}</div>
          <div className="mt-2">
            <div>N : {data.invoiceNumber}</div>
          </div>
          <div className="mt-1">
            <div>
              Client : {data.clientName} Code:{data.clientCode}
            </div>
          </div>
          <div className="my-2 border-t border-zinc-300" />

          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-zinc-300">
                <th className="pb-1 pr-1 text-left font-bold">Designation</th>
                <th className="pb-1 pr-1 text-center font-bold">QT</th>
                <th className="pb-1 text-right font-bold">*PU</th>
                <th className="pb-1 text-right font-bold">=Total</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item, index) => (
                <tr key={index}>
                  <td className="py-0.5 pr-1 text-left">
                    {item.code} {item.designation}
                  </td>
                  <td className="py-0.5 pr-1 text-center">{item.quantity}</td>
                  <td className="py-0.5 text-right">{formatAmount(item.unitPrice)}</td>
                  <td className="py-0.5 text-right">{formatAmount(item.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="my-2 border-t border-dotted border-zinc-400" />
          <div className="text-center font-bold text-sm">
            ****************************************
          </div>
          <div className="text-center font-bold text-sm">
            Total : {formatAmount(data.total)}
          </div>
          <div className="text-center font-bold text-xs">
            Total articles : {data.totalArticles}
          </div>
          {data.discount > 0 && (
            <div className="text-center font-bold text-xs">
              Total Remise : {formatAmount(data.discount)}
            </div>
          )}
          <div className="text-center font-bold text-xs">
            {data.paymentMethod} ({formatAmount(data.paymentAmount)})
          </div>
          {data.balanceDue > 0 && (
            <div className="text-center font-bold text-xs">
              Reste a payer : {formatAmount(data.balanceDue)}
            </div>
          )}
          <div className="text-center font-bold text-sm">
            ****************************************
          </div>
          <div className="mt-1">
            Vendeur : {data.sellerCode}
          </div>
          <div>{data.date} {data.time}</div>
          <div className="my-2 border-t border-zinc-300" />
          <div className="text-center text-[10px]">
            {data.footer || FALLBACK_FOOTER}
          </div>
        </div>

        <DialogFooter className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="flex-1"
          >
            <X className="h-4 w-4" />
            Fermer
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleBluetoothPrint}
            disabled={bluetoothPrinting}
            className="flex-1"
          >
            <Bluetooth className="h-4 w-4" />
            {bluetoothPrinting ? "Impression..." : "Bluetooth"}
          </Button>
          <Button
            type="button"
            onClick={handleBrowserPrint}
            className="flex-1 bg-zinc-800 text-white hover:bg-zinc-900"
          >
            <Printer className="h-4 w-4" />
            Imprimer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function escapeHtml(text: string): string {
  const div = document.createElement("div")
  div.textContent = text
  return div.innerHTML
}
