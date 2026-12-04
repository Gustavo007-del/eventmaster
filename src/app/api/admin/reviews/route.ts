import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

function isAdmin(req: NextRequest) { const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, ''); const p = token ? verifyTokenFromHeader(token) : null; return Boolean(p?.role === 'admin') }

export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  const result = await db.query(`SELECT r.*, u.name AS user_name, u.email AS user_email FROM reviews r JOIN users u ON u.id = r.user_id ORDER BY r.created_at DESC`); return NextResponse.json({ reviews: result.rows })
}

export async function PATCH(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  const body = await req.json(); const result = await db.query('UPDATE reviews SET approved = $1 WHERE id = $2 RETURNING *', [Boolean(body.approved), Number(body.id)])
  if (!result.rows[0]) return NextResponse.json({ error: 'Review not found' }, { status: 404 }); return NextResponse.json({ review: result.rows[0] })
}
