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
    const staff = hasPermission(payload, 'rentals.write')
    if (!rental || (!staff && rental.customer_email.toLowerCase() !== payload.email.toLowerCase())) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    const body = await req.json()
    const returnCondition = String(body.returnCondition || 'good').toLowerCase()
    if (!['good', 'damaged', 'lost'].includes(returnCondition)) return NextResponse.json({ error: 'Invalid return condition' }, { status: 400 })
    if (!staff && (body.damageFee !== undefined || body.lateFeePerDay !== undefined)) return NextResponse.json({ error: 'Only staff can set return charges' }, { status: 403 })
    const configuredLateFee = Number(process.env.RENTAL_LATE_FEE_PER_DAY || 0)
    const lateFeePerDay = !staff || body.lateFeePerDay === undefined ? configuredLateFee : Number(body.lateFeePerDay || 0)
    const result = await db.returnEquipmentRental(Number(params.id), returnCondition, staff ? Number(body.damageFee || 0) : 0, lateFeePerDay)
    if (!result) return NextResponse.json({ error: 'Rental is not active or was not found' }, { status: 409 })
    return NextResponse.json(result)
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to record return' }, { status: 400 }) }
}
