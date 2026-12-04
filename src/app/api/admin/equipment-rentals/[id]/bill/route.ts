import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!payload || payload.role !== 'admin') return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  const rental = await db.getEquipmentRentalById(Number(params.id))
  if (!rental) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
  return NextResponse.json({ bill: { billNumber: `EM-${rental.id}`, issuedAt: new Date().toISOString(), paymentSummary: await db.getRentalPaymentSummary(Number(params.id)), ...rental } })
}
