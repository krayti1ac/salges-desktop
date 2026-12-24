
export interface ServerAlertPayload {
  title: string
  message: string
  agency: string
  user: string
  severity: 'critical' | 'warning' | 'info'
  type: string
}

export async function triggerServerTelegramAlert(payload: ServerAlertPayload) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID

  if (!botToken || !chatId) {
    console.warn('Telegram Bot Token or Chat ID not configured on server')
    return { ok: false, error: 'Not configured' }
  }

  try {
    const textPayload = [
      `<b>[SALGES ERP — ALERTE AUTO ${payload.severity.toUpperCase()}]</b>`,
      `<b>Type :</b> ${payload.type}`,
      `<b>Titre :</b> ${payload.title}`,
      `<b>Détail :</b> ${payload.message}`,
      `<b>Agence / Vendeur :</b> ${payload.agency}`,
      `<b>Opérateur :</b> ${payload.user}`,
    ].join('\n')

    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: textPayload,
          parse_mode: 'HTML',
        }),
      }
    )

    return { ok: response.ok, status: response.status }
  } catch (error) {
    console.error('Failed to send server-side telegram alert:', error)
    return { ok: false, error: String(error) }
  }
}
