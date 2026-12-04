import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function POST(req: NextRequest) {
  try {
    const { rentalId, amount, email } = await req.json()
    const rental = await db.getEquipmentRentalById(Number(rentalId))
    if (!rental || (email && rental.customer_email.toLowerCase() !== String(email).toLowerCase())) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return NextResponse.json({ error: 'Online payments are not configured. Ask the administrator for a payment link.' }, { status: 503 })
    const basic = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')
    const response = await fetch('https://api.razorpay.com/v1/orders', { method: 'POST', headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ amount: Math.round(Number(amount) * 100), currency: 'INR', receipt: rental.invoice_number || `rental-${rental.id}`, notes: { rentalId: String(rental.id) } }) })
    const order = await response.json()
    if (!response.ok) return NextResponse.json({ error: order.error?.description || 'Unable to create payment order' }, { status: 502 })
    return NextResponse.json({ orderId: order.id, amount: order.amount, currency: order.currency, keyId: process.env.RAZORPAY_KEY_ID })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to create payment order' }, { status: 400 }) }
}
