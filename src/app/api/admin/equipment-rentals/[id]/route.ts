import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { getRequestPayload, hasPermission } from '@/lib/permissions'

function isAdmin(req: NextRequest) {
  return hasPermission(getRequestPayload(req), 'rentals.write')
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const body = await req.json()
    if (body.action === 'return') {
      const configuredLateFee = Number(process.env.RENTAL_LATE_FEE_PER_DAY || 0)
      const lateFeePerDay = body.lateFeePerDay === undefined ? configuredLateFee : Number(body.lateFeePerDay || 0)
      const result = await db.returnEquipmentRental(Number(params.id), body.returnCondition || 'good', Number(body.damageFee || 0), lateFeePerDay)
      if (!result) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
      return NextResponse.json(result)
    }
    if (body.action === 'extend') {
      if (!body.newEndDate) return NextResponse.json({ error: 'newEndDate is required' }, { status: 400 })
      const rental = await db.extendEquipmentRental(Number(params.id), body.newEndDate)
      if (!rental) return NextResponse.json({ error: 'Rental not found or not extendable' }, { status: 404 })
      return NextResponse.json({ rental })
    }
    const { status } = body
    if (!['pending', 'confirmed', 'overdue', 'cancelled'].includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
    }
    const rental = await db.updateEquipmentRentalStatus(Number(params.id), status)
    if (!rental) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    return NextResponse.json({ rental })
  } catch (error) {
    const message = (error as Error).message || 'Unable to update rental'
    return NextResponse.json({ error: message }, { status: message.includes('available') ? 409 : 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const rental = await db.deleteEquipmentRental(Number(params.id))
    if (!rental) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Unable to delete rental' }, { status: 500 })
  }
}
