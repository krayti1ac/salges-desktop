const LINE_WIDTH_58 = 32

function padToWidth(text: string, width: number, align: "left" | "right" | "center" = "left"): string {
  const clean = text.replace(/[\u0000-\u001F\u007F]/g, "").trim()
  const visibleLength = [...clean].reduce((count, char) => {
    const code = char.codePointAt(0) ?? 0
    if (code > 0x7f) return count + 2
    return count + 1
  }, 0)

  if (visibleLength >= width) {
    return clean.slice(0, width)
  }

  const spaces = width - visibleLength

  switch (align) {
    case "right":
      return " ".repeat(spaces) + clean
    case "center":
      const left = Math.floor(spaces / 2)
      const right = spaces - left
      return " ".repeat(left) + clean + " ".repeat(right)
    case "left":
    default:
      return clean + " ".repeat(spaces)
  }
}

function buildLine(
  left: string,
  right: string,
  width: number = LINE_WIDTH_58
): string {
  const separator = " "
  const maxLeft = Math.floor((width - separator.length) / 2)
  const maxRight = width - maxLeft - separator.length

  const truncatedLeft = left.length > maxLeft ? left.slice(0, maxLeft - 1) + "." : left
  const truncatedRight = right.length > maxRight ? right.slice(0, maxRight - 1) + "." : right

  return padToWidth(truncatedLeft, maxLeft) + separator + padToWidth(truncatedRight, maxRight)
}

function buildDivider(char: string = "-", width: number = LINE_WIDTH_58): string {
  return char.repeat(width)
}

function buildDottedDivider(width: number = LINE_WIDTH_58): string {
  return ".".repeat(width)
}

export interface ThermalReceiptItem {
  code: string
  designation: string
  quantity: number
  unitPrice: number
  total: number
}

export interface ThermalReceiptData {
  invoiceNumber: string
  header: string
  clientCode: string
  clientName: string
  items: ThermalReceiptItem[]
  totalArticles: number
  total: number
  discount: number
  paymentMethod: string
  paymentAmount: number
  balanceDue: number
  sellerCode: string
  sellerName: string
  date: string
  time: string
  footer: string
}

export function normalizeTextForThermal(text: string): string {
  if (!text) return ""
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip diacritics / accents (é -> e, à -> a, etc.)
    .replace(/[^\x00-\x7F]/g, " ") // replace any non-ascii characters with spaces
}

export function generateEscPosCommands(data: ThermalReceiptData): Uint8Array {
  const encoder = new TextEncoder()
  const enc = (text: string) => encoder.encode(normalizeTextForThermal(text))
  const commands: number[] = []

  commands.push(0x1b, 0x40)

  commands.push(0x1b, 0x61, 0x01)
  commands.push(...enc(padToWidth(data.header, LINE_WIDTH_58, "center")), 0x0a)

  commands.push(0x1b, 0x61, 0x00)
  commands.push(...enc(`N : ${data.invoiceNumber}`), 0x0a)
  commands.push(
    ...enc(`Client : ${data.clientName}  Code:${data.clientCode}`),
    0x0a
  )
  commands.push(...enc(buildDivider("-")), 0x0a)

  commands.push(
    ...enc(
      buildLine("Designation", "QT *PU =Total", LINE_WIDTH_58)
    ),
    0x0a
  )
  commands.push(...enc(buildDivider(".")), 0x0a)

  for (const item of data.items) {
    const line1 = padToWidth(`${item.code} ${item.designation}`, LINE_WIDTH_58, "left")
    commands.push(...enc(line1), 0x0a)
    const line2 = `${item.quantity} * ${item.unitPrice.toLocaleString("fr-FR")} = ${item.total.toLocaleString("fr-FR")}`
    commands.push(...enc(padToWidth(line2, LINE_WIDTH_58, "left")), 0x0a)
  }

  commands.push(...enc(buildDivider(".")), 0x0a)
  commands.push(
    ...enc(`Total articles : ${data.totalArticles}`),
    0x0a
  )
  commands.push(
    ...enc(padToWidth(`Total : ${data.total.toLocaleString("fr-FR")}`, LINE_WIDTH_58, "left")),
    0x0a
  )
  if (data.discount > 0) {
    commands.push(
      ...enc(`Total Remise : ${data.discount.toLocaleString("fr-FR")}`),
      0x0a
    )
  }
  commands.push(
    ...enc(`${data.paymentMethod} (${data.paymentAmount.toLocaleString("fr-FR")})`),
    0x0a
  )
  if (data.balanceDue > 0) {
    commands.push(
      ...enc(`Reste a payer : ${data.balanceDue.toLocaleString("fr-FR")}`),
      0x0a
    )
  }
  commands.push(...enc(buildDivider("-")), 0x0a)
  commands.push(
    ...enc(`Vendeur : ${data.sellerCode}`),
    0x0a
  )
  commands.push(
    ...enc(`${data.date} ${data.time}`),
    0x0a
  )
  commands.push(...enc(buildDivider("-")), 0x0a)
  commands.push(0x1b, 0x61, 0x01)
  commands.push(...enc(data.footer), 0x0a)
  commands.push(0x1b, 0x61, 0x00)

  commands.push(0x1b, 0x69, 0x00)

  return new Uint8Array(commands)
}

export function generateReceiptText(data: ThermalReceiptData, lineWidth: number = LINE_WIDTH_58): string {
  const lines: string[] = []

  lines.push(padToWidth(data.header, lineWidth, "center"))
  lines.push("")
  lines.push(`N : ${data.invoiceNumber}`)
  lines.push(`Client : ${data.clientName}  Code:${data.clientCode}`)
  lines.push(buildDivider("-", lineWidth))
  lines.push(buildLine("Designation", "QT *PU =Total", lineWidth))
  lines.push(buildDottedDivider(lineWidth))

  for (const item of data.items) {
    lines.push(padToWidth(`${item.code} ${item.designation}`, lineWidth, "left"))
    lines.push(
      padToWidth(`${item.quantity} * ${item.unitPrice.toLocaleString("fr-FR")} = ${item.total.toLocaleString("fr-FR")}`, lineWidth, "left")
    )
  }

  lines.push(buildDottedDivider(lineWidth))
  lines.push(`Total articles : ${data.totalArticles}`)
  lines.push(padToWidth(`Total : ${data.total.toLocaleString("fr-FR")}`, lineWidth, "left"))
  if (data.discount > 0) {
    lines.push(`Total Remise : ${data.discount.toLocaleString("fr-FR")}`)
  }
  lines.push(`${data.paymentMethod} (${data.paymentAmount.toLocaleString("fr-FR")})`)
  if (data.balanceDue > 0) {
    lines.push(`Reste a payer : ${data.balanceDue.toLocaleString("fr-FR")}`)
  }
  lines.push(buildDivider("-", lineWidth))
  lines.push(`Vendeur : ${data.sellerCode}`)
  lines.push(`${data.date} ${data.time}`)
  lines.push(buildDivider("-", lineWidth))
  lines.push(padToWidth(data.footer, lineWidth, "center"))

  return lines.join("\n")
}

export function printViaWebBluetooth(
  data: ThermalReceiptData
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("bluetooth" in navigator)) {
      reject(new Error("Web Bluetooth API non supportee"))
      return
    }

    const bluetooth = (navigator as Navigator & {
      bluetooth: {
        requestDevice(options: {
          filters: Array<{ services: string[] }>
          optionalServices?: string[]
        }): Promise<{
          gatt: {
            connect(): Promise<{
              getPrimaryService(uuid: string): Promise<{
                getCharacteristic(uuid: string): Promise<{
                  writeValue(data: ArrayBuffer | ArrayBufferView): Promise<void>
                }>
              }>
            }>
          }
        }>
      }
    }).bluetooth

    bluetooth
      .requestDevice({
        filters: [{ services: ["000018f0-0000-1000-8000-00805f9b34fb"] }],
        optionalServices: ["000018f0-0000-1000-8000-00805f9b34fb"],
      })
      .then((device) => {
        device.gatt?.connect().then((server) => {
          return server.getPrimaryService("000018f0-0000-1000-8000-00805f9b34fb")
        })
          .then((service) => {
            return service.getCharacteristic("00002af1-0000-1000-8000-00805f9b34fb")
          })
          .then((characteristic) => {
            const commands = generateEscPosCommands(data)
            return characteristic.writeValue(commands)
          })
          .then(() => {
            resolve()
          })
          .catch((error) => {
            reject(new Error(`Erreur Bluetooth: ${(error as Error).message}`))
          })
      })
      .catch((error) => {
        if ((error as Error).name === "NotFoundError") {
          reject(new Error("Peripherique Bluetooth non selectionne"))
        } else {
          reject(error)
        }
      })
  })
}

export function openPrintWindow(data: ThermalReceiptData): void {
  const receiptText = generateReceiptText(data, LINE_WIDTH_58)
  const receiptHtml = receiptText
    .split("\n")
    .map((line) => `<div>${escapeHtml(line)}</div>`)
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
        <title>Ticket ${data.invoiceNumber}</title>
        <style>
          @page {
            size: 58mm auto;
            margin: 0;
          }
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          body {
            font-family: "Courier New", Courier, "JetBrains Mono", monospace;
            font-size: 11px;
            line-height: 1.3;
            color: #000;
            background: #fff;
            padding: 3mm;
            width: 58mm;
          }
          div {
            white-space: pre;
            overflow: hidden;
          }
          @media print {
            body {
              padding: 0;
            }
          }
        </style>
      </head>
      <body>
        ${receiptHtml}
      </body>
    </html>
  `)
  printWindow.document.close()
  printWindow.focus()
  printWindow.print()
}

function escapeHtml(text: string): string {
  const div = document.createElement("div")
  div.textContent = text
  return div.innerHTML
}
