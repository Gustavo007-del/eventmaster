import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

function payload(req: NextRequest) { const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, ''); return token ? verifyTokenFromHeader(token) : null }

export async function GET() {
  const result = await db.query(`SELECT r.id, r.rating, r.comment, r.created_at, u.name AS user_name, b.event_type FROM reviews r JOIN users u ON u.id = r.user_id JOIN bookings b ON b.id = r.booking_id WHERE r.approved = TRUE ORDER BY r.created_at DESC`)
  return NextResponse.json({ reviews: result.rows })
}

export async function POST(req: NextRequest) {
  const user = payload(req)
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  try {
    const body = await req.json(); const rating = Number(body.rating)
    if (!body.bookingId || rating < 1 || rating > 5 || !body.comment) return NextResponse.json({ error: 'bookingId, rating, and comment are required' }, { status: 400 })
    const booking = await db.query("SELECT id FROM bookings WHERE id = $1 AND user_id = $2 AND status = 'completed' AND (deleted = FALSE OR deleted IS NULL)", [Number(body.bookingId), Number(user.userId)])
    if (!booking.rows[0]) return NextResponse.json({ error: 'Only your completed bookings can be reviewed' }, { status: 403 })
    const result = await db.query('INSERT INTO reviews (user_id, booking_id, rating, comment) VALUES ($1, $2, $3, $4) RETURNING id, rating, comment, approved, created_at', [Number(user.userId), Number(body.bookingId), rating, String(body.comment).trim()])
    return NextResponse.json({ review: result.rows[0] }, { status: 201 })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to submit review' }, { status: 400 }) }
}
