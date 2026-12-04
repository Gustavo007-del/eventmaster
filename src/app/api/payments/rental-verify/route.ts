import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { db } from '@/lib/db'

export async function POST(req: NextRequest) {
  try {
    const { rentalId, email, amount, razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json()
    const rental = await db.getEquipmentRentalById(Number(rentalId))
    if (!rental || (email && rental.customer_email.toLowerCase() !== String(email).toLowerCase())) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    if (!process.env.RAZORPAY_KEY_SECRET) return NextResponse.json({ error: 'Payment verification is not configured' }, { status: 503 })
    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex')
    if (expected !== razorpay_signature) return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 })
    const paymentAmount = Number(amount || rental.total_cost)
    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) return NextResponse.json({ error: 'Invalid payment amount' }, { status: 400 })
    const updated = await db.recordRentalPayment(Number(rentalId), { paymentKind: 'rent', amount: paymentAmount, provider: 'razorpay', transactionReference: razorpay_payment_id, notes: `Order ${razorpay_order_id}` })
    return NextResponse.json({ success: true, rental: updated })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to verify payment' }, { status: 400 }) }
}
