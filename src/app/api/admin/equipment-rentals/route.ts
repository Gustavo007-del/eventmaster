import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { getRequestPayload, hasPermission } from '@/lib/permissions'

export async function GET(req: NextRequest) {
  // 1. Check token
  if (!hasPermission(getRequestPayload(req), 'rentals.read')) return NextResponse.json({ error: 'Permission required' }, { status: 403 })
  // 3. Fetch rentals
  try {
    const rentals = await db.getAllEquipmentRentals()
    return NextResponse.json({ rentals })
  } catch (error) {
    console.error('Equipment rentals fetch error:', error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
