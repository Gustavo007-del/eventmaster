import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

export async function POST(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!hasPermission(payload, 'rentals.write')) return NextResponse.json({ error: 'Rental write permission required' }, { status: 403 })
  const updated = await db.markOverdueEquipmentRentals()
  return NextResponse.json({ updated })
}
