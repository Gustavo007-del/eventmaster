import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

export async function GET(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const result = await db.query('SELECT referral_code, loyalty_points FROM users WHERE id = $1', [Number(payload.userId)])
  return NextResponse.json({ rewards: result.rows[0] || null })
}
