import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getRequestPayload } from '@/lib/permissions'

export async function GET(req: NextRequest) {
  const payload = getRequestPayload(req)
  if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const limit = Math.min(100, Math.max(1, Number(new URL(req.url).searchParams.get('limit') || 30)))
  const result = await db.query('SELECT id, notification_type, title, body, data, read_at, created_at FROM user_notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2', [Number(payload.userId), limit])
  return NextResponse.json({ notifications: result.rows, unreadCount: result.rows.filter(row => !row.read_at).length })
}

export async function PATCH(req: NextRequest) {
  const payload = getRequestPayload(req)
  if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const body = await req.json(); const userId = Number(payload.userId)
  if (body.all) { await db.query('UPDATE user_notifications SET read_at = COALESCE(read_at, NOW()) WHERE user_id = $1', [userId]); return NextResponse.json({ success: true }) }
  const id = Number(body.id); if (!id) return NextResponse.json({ error: 'Notification id is required' }, { status: 400 })
  const result = await db.query('UPDATE user_notifications SET read_at = COALESCE(read_at, NOW()) WHERE id = $1 AND user_id = $2 RETURNING id, read_at', [id, userId])
  if (!result.rows[0]) return NextResponse.json({ error: 'Notification not found' }, { status: 404 })
  return NextResponse.json({ notification: result.rows[0] })
}
