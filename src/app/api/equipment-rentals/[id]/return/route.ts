import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  try {
    const rental = await db.getEquipmentRentalById(Number(params.id))
    if (!rental || (!hasPermission(payload, 'rentals.write') && rental.customer_email.toLowerCase() !== payload.email.toLowerCase())) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    const body = await req.json()
    const result = await db.returnEquipmentRental(Number(params.id), body.returnCondition || 'good', Number(body.damageFee || 0), Number(body.lateFeePerDay || 0))
    return NextResponse.json(result)
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to record return' }, { status: 400 }) }
}
