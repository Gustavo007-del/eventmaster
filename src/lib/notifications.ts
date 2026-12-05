export type DeliveryResult = { sent: boolean; reason?: string; messageId?: string | null }

export async function sendEmail(to: string, subject: string, text: string): Promise<DeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY; const from = process.env.NOTIFICATION_FROM_EMAIL
  if (!apiKey || !from) return { sent: false, reason: 'Email provider is not configured' }
  const response = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to: [to], subject, text }) })
  const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.message || 'Email delivery failed')
  return { sent: true, messageId: data.id || null }
}

export async function sendSms(to: string, body: string): Promise<DeliveryResult> {
  const sid = process.env.TWILIO_ACCOUNT_SID; const authToken = process.env.TWILIO_AUTH_TOKEN; const from = process.env.TWILIO_FROM_NUMBER
  if (!sid || !authToken || !from) return { sent: false, reason: 'SMS provider is not configured' }
  const params = new URLSearchParams({ To: to.startsWith('+') ? to : `+${to}`, From: from, Body: body })
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, { method: 'POST', headers: { Authorization: `Basic ${Buffer.from(`${sid}:${authToken}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: params })
  const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.message || 'SMS delivery failed')
  return { sent: true, messageId: data.sid || null }
}
