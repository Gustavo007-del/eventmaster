import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { buildRentalStatusMessage } from '@/lib/rentalParser'
import { sendWhatsAppText } from '@/lib/whatsapp'

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!payload || payload.role !== 'admin') return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const body = await req.json()
    if (!['confirmed', 'reminder', 'return', 'payment'].includes(body.event)) return NextResponse.json({ error: 'Invalid notification event' }, { status: 400 })
    const rental = await db.getEquipmentRentalById(Number(params.id))
    if (!rental) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    const summary = await db.getRentalPaymentSummary(Number(params.id))
    const message = buildRentalStatusMessage({ event: body.event, customerName: rental.customer_name, invoiceNumber: rental.invoice_number, startDate: rental.start_date, endDate: rental.end_date, totalCost: rental.total_cost, balance: summary?.rentBalance })
    const recipient = String(rental.customer_phone || '').replace(/\D/g, '')
    const whatsappUrl = recipient ? `https://wa.me/${recipient}?text=${encodeURIComponent(message)}` : null
    let delivery = { sent: false, reason: 'No recipient' } as { sent: boolean; reason?: string; messageId?: string | null }
    if (recipient) delivery = await sendWhatsAppText(recipient, message)
    const status = delivery.sent ? 'sent' : whatsappUrl ? 'ready' : 'missing_recipient'
    const saved = await db.query('INSERT INTO rental_notifications (rental_id, event_type, recipient, message, status, provider_message_id, sent_at) VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $5 = \'sent\' THEN NOW() ELSE NULL END) RETURNING id, created_at', [rental.id, body.event, recipient, message, status, delivery.messageId || null])
    return NextResponse.json({ notification: saved.rows[0], message, whatsappUrl, delivery })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to prepare notification' }, { status: 500 }) }
}
