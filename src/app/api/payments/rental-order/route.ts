import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getRequestPayload, hasPermission } from '@/lib/permissions'

export async function POST(req: NextRequest) {
  try {
    const payload = getRequestPayload(req)
    if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    const { rentalId } = await req.json()
    const rental = await db.getEquipmentRentalById(Number(rentalId))
    if (!rental || (rental.customer_email.toLowerCase() !== payload.email.toLowerCase() && !hasPermission(payload, 'payments.write'))) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    const summary = await db.getRentalPaymentSummary(rental.id)
    if (!summary) return NextResponse.json({ error: 'Payment summary unavailable' }, { status: 404 })
    const amount = summary.rentBalance
    if (amount <= 0) return NextResponse.json({ error: 'This rental has no outstanding balance' }, { status: 409 })
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return NextResponse.json({ error: 'Online payments are not configured. Ask the administrator for a payment link.' }, { status: 503 })
    const basic = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')
    const response = await fetch('https://api.razorpay.com/v1/orders', { method: 'POST', headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ amount: Math.round(Number(amount) * 100), currency: 'INR', receipt: rental.invoice_number || `rental-${rental.id}`, notes: { rentalId: String(rental.id) } }) })
    const order = await response.json()
    if (!response.ok) return NextResponse.json({ error: order.error?.description || 'Unable to create payment order' }, { status: 502 })
    await db.query("INSERT INTO rental_payments (rental_id, payment_kind, amount, provider, transaction_reference, notes, status) VALUES ($1, 'rent', $2, 'razorpay', $3, 'Online order initiated', 'initiated')", [rental.id, amount, order.id])
    return NextResponse.json({ orderId: order.id, amount: order.amount, currency: order.currency, keyId: process.env.RAZORPAY_KEY_ID, balance: amount })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to create payment order' }, { status: 400 }) }
}
