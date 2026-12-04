import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

export async function GET(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!hasPermission(payload, 'audit.read')) return NextResponse.json({ error: 'Audit log permission required' }, { status: 403 })
  const limit = Math.min(200, Math.max(1, Number(new URL(req.url).searchParams.get('limit') || 50)))
  const result = await db.query(`SELECT a.*, u.name AS actor_name, u.email AS actor_email FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id ORDER BY a.created_at DESC LIMIT $1`, [limit])
  return NextResponse.json({ logs: result.rows })
}
