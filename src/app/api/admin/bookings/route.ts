import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { getRequestPayload, hasPermission } from '@/lib/permissions'

export async function GET(req: NextRequest) {
  try {
    if (!hasPermission(getRequestPayload(req), 'rentals.read')) return NextResponse.json({ error: 'Permission required' }, { status: 403 })

    const bookings = await db.getAllBookings()
    return NextResponse.json({ bookings })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}

