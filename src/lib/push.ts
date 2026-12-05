import { db } from '@/lib/db'

type PushMessage = { title: string; body: string; data?: Record<string, unknown> }

export async function notifyUser(userId: number, type: string, message: PushMessage) {
  await db.query(
    'INSERT INTO user_notifications (user_id, notification_type, title, body, data) VALUES ($1, $2, $3, $4, $5)',
    [userId, type, message.title, message.body, JSON.stringify(message.data || {})]
  )
  const devices = await db.query('SELECT id, push_token FROM user_devices WHERE user_id = $1 AND active = TRUE', [userId])
  const expoMessages = devices.rows
    .filter(device => /^Expo\[|^ExponentPushToken\[/.test(String(device.push_token)))
    .map(device => ({ to: device.push_token, title: message.title, body: message.body, data: message.data || {} }))
  if (!expoMessages.length) return { inApp: true, pushed: 0 }
  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Accept-encoding': 'gzip, deflate', 'Content-Type': 'application/json' },
      body: JSON.stringify(expoMessages)
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(result.errors?.[0]?.message || 'Push provider rejected the request')
    return { inApp: true, pushed: expoMessages.length }
  } catch (error) {
    console.error('Push notification delivery failed:', error)
    return { inApp: true, pushed: 0, reason: (error as Error).message }
  }
}
