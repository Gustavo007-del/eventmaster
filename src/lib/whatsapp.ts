export async function sendWhatsAppText(to: string, body: string): Promise<{ sent: boolean; reason?: string; messageId?: string | null }> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID
  if (!accessToken || !phoneNumberId) return { sent: false, reason: 'WhatsApp Cloud API is not configured' }
  const version = process.env.WHATSAPP_GRAPH_VERSION || 'v20.0'
  const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { preview_url: true, body } })
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error?.message || 'WhatsApp message failed')
  return { sent: true, messageId: data.messages?.[0]?.id || null }
}
