import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const rental = await db.getEquipmentRentalById(Number(params.id))
  if (!rental || (payload.role !== 'admin' && rental.customer_email.toLowerCase() !== payload.email.toLowerCase())) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
  return NextResponse.json({ bill: { billNumber: rental.invoice_number || `EM-${rental.id}`, issuedAt: rental.created_at, paymentSummary: await db.getRentalPaymentSummary(Number(params.id)), ...rental } })
}
