import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { createPaymentCheckout } from '@/lib/payments'

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!payload || payload.role !== 'admin') return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const rental = await db.getEquipmentRentalById(Number(params.id))
    const summary = await db.getRentalPaymentSummary(Number(params.id))
    if (!rental || !summary) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    const body = await req.json()
    const provider = body.provider === 'stripe' ? 'stripe' : 'razorpay'
    const amount = Number(body.amount || summary.rentBalance)
    const checkout = await createPaymentCheckout({ provider, amount, receipt: rental.invoice_number || `EM-${rental.id}`, description: `EventMaster rental ${rental.invoice_number || rental.id}`, customerEmail: rental.customer_email })
    await db.query('INSERT INTO rental_payments (rental_id, payment_kind, amount, provider, transaction_reference, notes, status) VALUES ($1, $2, $3, $4, $5, $6, $7)', [rental.id, 'rent', amount, provider, checkout.id || '', 'Checkout initiated', 'initiated'])
    return NextResponse.json({ checkout })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to create checkout' }, { status: 400 }) }
}
