import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { getRequestPayload, hasPermission } from '@/lib/permissions'
import { buildRentalStatusMessage } from '@/lib/rentalParser'
import { sendWhatsAppText } from '@/lib/whatsapp'
import { sendEmail, sendSms } from '@/lib/notifications'
import { createPaymentCheckout } from '@/lib/payments'

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!hasPermission(getRequestPayload(req), 'notifications.write')) return NextResponse.json({ error: 'Permission required' }, { status: 403 })
  try {
    const body = await req.json()
    if (!['confirmed', 'reminder', 'return', 'payment'].includes(body.event)) return NextResponse.json({ error: 'Invalid notification event' }, { status: 400 })
    if (!['whatsapp', 'email', 'sms', 'all'].includes(body.channel || 'whatsapp')) return NextResponse.json({ error: 'Invalid notification channel' }, { status: 400 })
    const rental = await db.getEquipmentRentalById(Number(params.id))
    if (!rental) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    const summary = await db.getRentalPaymentSummary(Number(params.id))
    const balance = Number(summary?.rentBalance || 0)
    let paymentCheckout: any = null
    if (body.event === 'payment' && body.createPaymentLink === true && balance > 0) {
      paymentCheckout = await createPaymentCheckout({ provider: body.paymentProvider === 'razorpay' ? 'razorpay' : 'stripe', amount: balance, receipt: rental.invoice_number || `EM-${rental.id}`, description: `EventMaster rental ${rental.invoice_number || rental.id}`, customerEmail: rental.customer_email })
      await db.query('INSERT INTO rental_payments (rental_id, payment_kind, amount, provider, transaction_reference, notes, status) VALUES ($1, \'rent\', $2, $3, $4, $5, \'initiated\')', [rental.id, balance, paymentCheckout.provider, paymentCheckout.id || '', 'Payment link sent through notification'])
    }
    const message = buildRentalStatusMessage({ event: body.event, customerName: rental.customer_name, invoiceNumber: rental.invoice_number, startDate: rental.start_date, endDate: rental.end_date, totalCost: rental.total_cost, balance, paymentUrl: paymentCheckout?.url || body.paymentUrl })
    const recipient = String(rental.customer_phone || '').replace(/\D/g, '')
    const whatsappUrl = recipient ? `https://wa.me/${recipient}?text=${encodeURIComponent(message)}` : null
    const channel = body.channel || 'whatsapp'; const channels = channel === 'all' ? ['whatsapp', 'email', 'sms'] : [channel]; const delivery: Record<string, any> = {}
    for (const selected of channels) {
      if (selected === 'whatsapp') delivery.whatsapp = recipient ? await sendWhatsAppText(recipient, message) : { sent: false, reason: 'Phone number missing' }
      if (selected === 'email') delivery.email = rental.customer_email ? await sendEmail(rental.customer_email, `EventMaster rental ${body.event}`, message) : { sent: false, reason: 'Email missing' }
      if (selected === 'sms') delivery.sms = recipient ? await sendSms(recipient, message) : { sent: false, reason: 'Phone number missing' }
    }
    for (const selected of channels) { const result = delivery[selected]; const status = result.sent ? 'sent' : selected === 'whatsapp' && whatsappUrl ? 'ready' : 'failed'; const target = selected === 'email' ? rental.customer_email : recipient; await db.query('INSERT INTO rental_notifications (rental_id, channel, event_type, recipient, message, status, provider_message_id, sent_at) VALUES ($1, $2, $3, $4, $5, $6, $7, CASE WHEN $6 = \'sent\' THEN NOW() ELSE NULL END)', [rental.id, selected, body.event, target, message, status, result.messageId || null]) }
    return NextResponse.json({ message, whatsappUrl, paymentCheckout, delivery })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to prepare notification' }, { status: 500 }) }
}
