import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { buildRentalStatusMessage } from '@/lib/rentalParser'
import { sendWhatsAppText } from '@/lib/whatsapp'

export async function POST(req: NextRequest) {
  const supplied = req.headers.get('x-cron-secret')
  if (!process.env.CRON_SECRET || supplied !== process.env.CRON_SECRET) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const result = await db.query(`
    SELECT er.* FROM equipment_rentals er
    WHERE er.status = 'confirmed' AND er.start_date = CURRENT_DATE + INTERVAL '1 day'
      AND (er.deleted = FALSE OR er.deleted IS NULL)
      AND NOT EXISTS (SELECT 1 FROM rental_notifications rn WHERE rn.rental_id = er.id AND rn.event_type = 'reminder' AND rn.created_at::date = CURRENT_DATE)
  `)
  const sent: number[] = []
  for (const rental of result.rows) {
    const recipient = String(rental.customer_phone || '').replace(/\D/g, '')
    const summary = await db.getRentalPaymentSummary(rental.id)
    const message = buildRentalStatusMessage({ event: 'reminder', customerName: rental.customer_name, invoiceNumber: rental.invoice_number, startDate: rental.start_date, endDate: rental.end_date, totalCost: rental.total_cost, balance: summary?.rentBalance })
    const delivery = recipient ? await sendWhatsAppText(recipient, message) : { sent: false, reason: 'No recipient' }
    await db.query('INSERT INTO rental_notifications (rental_id, event_type, recipient, message, status, provider_message_id, sent_at) VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $5 = \'sent\' THEN NOW() ELSE NULL END)', [rental.id, 'reminder', recipient, message, delivery.sent ? 'sent' : 'failed', delivery.messageId || null])
    sent.push(rental.id)
  }
  return NextResponse.json({ processed: sent.length, rentalIds: sent })
}
