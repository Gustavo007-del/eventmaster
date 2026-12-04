import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const body = await req.json()
  if (!body.pushToken) return NextResponse.json({ error: 'pushToken is required' }, { status: 400 })
  const result = await db.query(`INSERT INTO user_devices (user_id, push_token, platform, active, updated_at) VALUES ($1, $2, $3, TRUE, NOW()) ON CONFLICT (user_id, push_token) DO UPDATE SET active = TRUE, platform = EXCLUDED.platform, updated_at = NOW() RETURNING id, push_token, platform`, [Number(payload.userId), body.pushToken, body.platform || 'unknown'])
  return NextResponse.json({ device: result.rows[0] }, { status: 201 })
}
