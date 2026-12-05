import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { getRequestPayload, hasPermission } from '@/lib/permissions'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    if (!hasPermission(getRequestPayload(req), 'reports.read')) return NextResponse.json({ error: 'Permission required' }, { status: 403 })

    const users = await db.getAllUsers()
    const allBookings = await db.getAllBookings()
    
    return NextResponse.json({
      totalUsers: users.length,
      totalBookings: allBookings.length,
      revenue: allBookings.reduce((sum, booking) => sum + (booking.total_amount || 0), 0),
      growth: 15.2,
      recentBookings: allBookings.slice(0, 10)
    })
  } catch (err) {
    console.error('Admin stats error:', err)
    return NextResponse.json({ error: (err as Error).message }, { status: 500 })
  }
}
