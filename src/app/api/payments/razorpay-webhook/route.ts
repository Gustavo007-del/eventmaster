import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { db } from '@/lib/db'

export async function POST(req: NextRequest) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET
  if (!secret) return NextResponse.json({ error: 'Razorpay webhook is not configured' }, { status: 503 })
  const rawBody = await req.text(); const signature = req.headers.get('x-razorpay-signature') || ''
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  const expectedBuffer = Buffer.from(expected, 'utf8'); const receivedBuffer = Buffer.from(signature, 'utf8')
  if (!signature || expectedBuffer.length !== receivedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)) return NextResponse.json({ error: 'Invalid Razorpay signature' }, { status: 401 })
  try {
    const event = JSON.parse(rawBody)
    if (event.event !== 'payment.captured') return NextResponse.json({ received: true, ignored: true })
    const payment = event.payload?.payment?.entity
    if (!payment?.order_id || payment.status !== 'captured') return NextResponse.json({ received: true, pending: true })
    const rental = await db.completeInitiatedRentalPayment('razorpay', payment.order_id, Number(payment.amount) / 100)
    return NextResponse.json({ received: true, completed: Boolean(rental), rentalId: rental?.id || null })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to process Razorpay webhook' }, { status: 400 }) }
}
