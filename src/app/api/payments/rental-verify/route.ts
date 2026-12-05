import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { db } from '@/lib/db'
import { getRequestPayload, hasPermission } from '@/lib/permissions'

export async function POST(req: NextRequest) {
  try {
    const payload = getRequestPayload(req)
    if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    const { rentalId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json()
    const rental = await db.getEquipmentRentalById(Number(rentalId))
    if (!rental || (rental.customer_email.toLowerCase() !== payload.email.toLowerCase() && !hasPermission(payload, 'payments.write'))) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    if (!process.env.RAZORPAY_KEY_SECRET) return NextResponse.json({ error: 'Payment verification is not configured' }, { status: 503 })
    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex')
    const expectedBuffer = Buffer.from(expected, 'utf8'); const receivedBuffer = Buffer.from(String(razorpay_signature || ''), 'utf8')
    if (expectedBuffer.length !== receivedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)) return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 })
    const initiated = await db.query("SELECT amount FROM rental_payments WHERE rental_id = $1 AND transaction_reference = $2 AND status = 'initiated' ORDER BY created_at DESC LIMIT 1", [rental.id, razorpay_order_id])
    if (!initiated.rows[0]) return NextResponse.json({ error: 'Payment order not found or already processed' }, { status: 400 })
    const paymentAmount = Number(initiated.rows[0].amount)
    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) return NextResponse.json({ error: 'Invalid payment amount' }, { status: 400 })
    await db.query("UPDATE rental_payments SET status = 'completed', transaction_reference = $1 WHERE rental_id = $2 AND transaction_reference = $3 AND status = 'initiated'", [razorpay_payment_id, rental.id, razorpay_order_id])
    const updated = await db.recordRentalPayment(Number(rentalId), { paymentKind: 'rent', amount: paymentAmount, provider: 'razorpay', transactionReference: razorpay_payment_id, notes: `Order ${razorpay_order_id}` })
    return NextResponse.json({ success: true, rental: updated })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to verify payment' }, { status: 400 }) }
}
