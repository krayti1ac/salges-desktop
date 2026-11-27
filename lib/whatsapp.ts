/**
 * Normalizes a Moroccan telephone number to international wa.me format
 */
export function formatMoroccanPhoneNumber(phone: string | null | undefined): string | null {
  if (!phone) return null
  const cleaned = phone.replace(/[^\d+]/g, "").trim()
  if (!cleaned) return null

  if (cleaned.startsWith("+212")) {
    return cleaned.slice(1)
  }
  if (cleaned.startsWith("00212")) {
    return cleaned.slice(2)
  }
  if (cleaned.startsWith("212") && cleaned.length >= 12) {
    return cleaned
  }
  if (/^0[567]\d{8}$/.test(cleaned)) {
    return `212${cleaned.slice(1)}`
  }
  if (/^[567]\d{8}$/.test(cleaned)) {
    return `212${cleaned}`
  }

  return cleaned.replace("+", "")
}

export function buildBlWhatsAppMessage(bl: {
  blNo: string
  client: string
  codeClient: string
  date: string
  totalTtc: number
  totalHt?: number
  vendeur?: string
}): string {
  let msg = `🥛 *CENTRALE DANONE — SALGES* 🥛\n`
  msg += `━━━━━━━━━━━━━━━━━━━━\n`
  msg += `📄 *Bon de Livraison N°:* \`${bl.blNo}\`\n`
  msg += `👤 *Client:* ${bl.client} (#${bl.codeClient})\n`
  if (bl.vendeur) {
    msg += `🚚 *Vendeur:* ${bl.vendeur}\n`
  }
  msg += `📅 *Date:* ${bl.date}\n`
  msg += `━━━━━━━━━━━━━━━━━━━━\n`
  msg += `💰 *TOTAL TTC:* *${bl.totalTtc.toFixed(2)} DH*\n`
  if (bl.totalHt) {
    msg += `📊 *Total HT:* ${bl.totalHt.toFixed(2)} DH\n`
  }
  msg += `━━━━━━━━━━━━━━━━━━━━\n`
  msg += `Merci pour votre confiance ! 🌟\n`
  msg += `📞 Contact: 0536 60 00 45 / 0668 80 64 00`
  return msg
}

export function getWhatsAppUrl(phone: string | null | undefined, message: string): string {
  const normalizedPhone = formatMoroccanPhoneNumber(phone)
  const encodedText = encodeURIComponent(message)
  if (normalizedPhone) {
    return `https://wa.me/${normalizedPhone}?text=${encodedText}`
  }
  return `https://wa.me/?text=${encodedText}`
}

