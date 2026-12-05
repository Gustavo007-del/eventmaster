import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { createPaymentCheckout } from '@/lib/payments'
import { getRequestPayload, hasPermission } from '@/lib/permissions'

export async function POST(req: NextRequest) {
  try {
    const payload = getRequestPayload(req); if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    const body = await req.json(); const rental = await db.getEquipmentRentalById(Number(body.rentalId))
    if (!rental || (rental.customer_email.toLowerCase() !== payload.email.toLowerCase() && !hasPermission(payload, 'payments.write'))) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    const summary = await db.getRentalPaymentSummary(rental.id); const amount = Number(summary?.rentBalance || 0)
    if (!amount) return NextResponse.json({ error: 'This rental has no outstanding balance' }, { status: 409 })
    const provider = body.provider === 'razorpay' ? 'razorpay' : 'stripe'
    const checkout = await createPaymentCheckout({ provider, amount, receipt: rental.invoice_number || `EM-${rental.id}`, description: `EventMaster rental ${rental.invoice_number || rental.id}`, customerEmail: rental.customer_email })
    await db.query('INSERT INTO rental_payments (rental_id, payment_kind, amount, provider, transaction_reference, notes, status) VALUES ($1, \'rent\', $2, $3, $4, $5, \'initiated\')', [rental.id, amount, provider, checkout.id || '', 'Customer checkout initiated'])
    return NextResponse.json({ checkout, balance: amount })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to create checkout' }, { status: 400 }) }
}
