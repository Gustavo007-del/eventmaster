import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { db } from '@/lib/db'

function validSignature(rawBody: string, signature: string, secret: string) {
  const parts = Object.fromEntries(signature.split(',').map(part => part.split('=')))
  const timestamp = Number(parts.t)
  if (!timestamp || Math.abs(Date.now() / 1000 - timestamp) > 300 || !parts.v1) return false
  const expected = crypto.createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex')
  const expectedBuffer = Buffer.from(expected, 'utf8'); const receivedBuffer = Buffer.from(parts.v1, 'utf8')
  return expectedBuffer.length === receivedBuffer.length && crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
}

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret) return NextResponse.json({ error: 'Stripe webhook is not configured' }, { status: 503 })
  const rawBody = await req.text(); const signature = req.headers.get('stripe-signature')
  if (!signature || !validSignature(rawBody, signature, secret)) return NextResponse.json({ error: 'Invalid Stripe signature' }, { status: 401 })
  try {
    const event = JSON.parse(rawBody)
    if (event.type !== 'checkout.session.completed') return NextResponse.json({ received: true, ignored: true })
    const session = event.data?.object
    if (session?.payment_status !== 'paid' || !session.id) return NextResponse.json({ received: true, pending: true })
    const amount = Number(session.amount_total) / 100
    const rental = await db.completeInitiatedRentalPayment('stripe', session.id, amount)
    return NextResponse.json({ received: true, completed: Boolean(rental), rentalId: rental?.id || null })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to process Stripe webhook' }, { status: 400 }) }
}
