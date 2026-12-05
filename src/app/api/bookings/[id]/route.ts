import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { notifyUser } from '@/lib/push'

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  try {
    const { status } = await req.json()
    if (status !== 'cancelled') return NextResponse.json({ error: 'Users can only cancel bookings' }, { status: 400 })
    const result = await db.query(`UPDATE bookings SET status = 'cancelled', updated_at = NOW() WHERE id = $1 AND user_id = $2 AND status IN ('pending', 'confirmed') AND event_date > CURRENT_DATE RETURNING *`, [Number(params.id), Number(payload.userId)])
    if (!result.rows[0]) return NextResponse.json({ error: 'Booking cannot be cancelled under the current policy' }, { status: 409 })
    await notifyUser(Number(payload.userId), 'booking.cancelled', { title: 'Booking cancelled', body: `Your ${result.rows[0].service_name} booking for ${result.rows[0].event_date} was cancelled.`, data: { bookingId: result.rows[0].id } })
    return NextResponse.json({ booking: result.rows[0] })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to cancel booking' }, { status: 400 }) }
}
