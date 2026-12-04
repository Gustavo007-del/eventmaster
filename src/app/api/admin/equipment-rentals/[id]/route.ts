import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

function isAdmin(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  return Boolean(payload?.role === 'admin')
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const body = await req.json()
    if (body.action === 'return') {
      const result = await db.returnEquipmentRental(Number(params.id), body.returnCondition || 'good', Number(body.damageFee || 0), Number(body.lateFeePerDay || 0))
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
    if (!['pending', 'confirmed', 'overdue', 'completed', 'cancelled'].includes(status)) {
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
