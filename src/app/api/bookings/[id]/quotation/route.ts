import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const bookingId = Number(params.id)
  const booking = await db.query('SELECT id, user_id FROM bookings WHERE id = $1', [bookingId])
  if (!booking.rows[0]) return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
  if (Number(payload.userId) !== Number(booking.rows[0].user_id) && !hasPermission(payload, 'quotes.read')) return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
  const result = await db.query(`SELECT q.*, COALESCE((SELECT json_agg(qi ORDER BY qi.id) FROM quotation_items qi WHERE qi.quotation_id = q.id), '[]'::json) AS items FROM quotations q WHERE q.booking_id = $1 ORDER BY q.created_at DESC`, [bookingId])
  return NextResponse.json({ quotations: result.rows })
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const bookingId = Number(params.id); const booking = await db.query('SELECT id, user_id FROM bookings WHERE id = $1', [bookingId])
  if (!booking.rows[0] || Number(payload.userId) !== Number(booking.rows[0].user_id)) return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
  const body = await req.json(); const quoteId = Number(body.quoteId); const status = body.status
  if (!quoteId || !['accepted', 'rejected'].includes(status)) return NextResponse.json({ error: 'quoteId and accepted/rejected status are required' }, { status: 400 })
  const result = await db.query('UPDATE quotations SET status = $1 WHERE id = $2 AND booking_id = $3 AND status IN (\'sent\', \'draft\') RETURNING *', [status, quoteId, bookingId])
  if (!result.rows[0]) return NextResponse.json({ error: 'Quotation is not available for response' }, { status: 404 })
  return NextResponse.json({ quotation: result.rows[0] })
}
