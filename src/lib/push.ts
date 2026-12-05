import { db } from '@/lib/db'
import { sendEmail, sendSms } from '@/lib/notifications'

type PushMessage = { title: string; body: string; data?: Record<string, unknown> }

export async function notifyUser(userId: number, type: string, message: PushMessage) {
  await db.query(
    'INSERT INTO user_notifications (user_id, notification_type, title, body, data) VALUES ($1, $2, $3, $4, $5)',
    [userId, type, message.title, message.body, JSON.stringify(message.data || {})]
  )
  const devices = await db.query('SELECT id, push_token FROM user_devices WHERE user_id = $1 AND active = TRUE', [userId])
  const userResult = await db.query('SELECT email, phone FROM users WHERE id = $1', [userId])
  const contact = userResult.rows[0] || {}
  const expoMessages = devices.rows
    .filter(device => /^Expo\[|^ExponentPushToken\[/.test(String(device.push_token)))
    .map(device => ({ to: device.push_token, title: message.title, body: message.body, data: message.data || {} }))
  let pushed = 0
  let emailSent = false
  let smsSent = false
  if (contact.email) {
    try { emailSent = (await sendEmail(contact.email, `EventMaster: ${message.title}`, message.body)).sent } catch (error) { console.error('Customer email notification failed:', error) }
  }
  if (contact.phone) {
    try { smsSent = (await sendSms(String(contact.phone).replace(/\D/g, ''), `${message.title}: ${message.body}`)).sent } catch (error) { console.error('Customer SMS notification failed:', error) }
  }
  if (!expoMessages.length) return { inApp: true, pushed, emailSent, smsSent }
  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Accept-encoding': 'gzip, deflate', 'Content-Type': 'application/json' },
      body: JSON.stringify(expoMessages)
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(result.errors?.[0]?.message || 'Push provider rejected the request')
    pushed = expoMessages.length
    return { inApp: true, pushed, emailSent, smsSent }
  } catch (error) {
    console.error('Push notification delivery failed:', error)
    return { inApp: true, pushed, emailSent, smsSent, reason: (error as Error).message }
  }
}
