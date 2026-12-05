// src/app/api/bookings/route.ts

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { notifyUser } from '@/lib/push'

export async function GET(req: NextRequest) {
  try {
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
    const payload = token ? verifyTokenFromHeader(token) : null
    if (!payload) return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    const bookings = await db.getBookingsByUser(parseInt(payload.userId, 10))
    return NextResponse.json({ bookings })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Unable to load bookings' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get('Authorization')?.replace('Bearer ', '')
    if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

    const payload = verifyTokenFromHeader(token)
    if (!payload) return NextResponse.json({ error: 'Invalid token' }, { status: 401 })

    const data = await req.json()
    const { serviceName, eventDate, guests, message, budget } = data
    if (!serviceName || !eventDate || !guests) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const booking = await db.createBooking({
      user_id: parseInt(payload.userId, 10),
      service_name: serviceName,
      event_date: eventDate,
      total_amount: budget,
      status: 'pending',
      event_type: '',
      guests: parseInt(guests, 10),
      message: message || ''
    })
    await notifyUser(Number(payload.userId), 'booking.created', { title: 'Booking request received', body: `Your ${serviceName} booking request has been submitted for ${eventDate}.`, data: { bookingId: booking.id } })

    return NextResponse.json({ booking })
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || 'Unexpected error' },
      { status: 500 }
    )
  }
}
