import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { buildRentalStatusMessage } from '@/lib/rentalParser'
import { sendWhatsAppText } from '@/lib/whatsapp'
import { sendEmail, sendSms, DeliveryResult } from '@/lib/notifications'

async function run(req: NextRequest) {
  const supplied = req.headers.get('x-cron-secret') || req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!process.env.CRON_SECRET || supplied !== process.env.CRON_SECRET) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  await db.query(`UPDATE equipment_rentals SET status = 'overdue', updated_at = NOW() WHERE status = 'confirmed' AND end_date < CURRENT_DATE AND (deleted = FALSE OR deleted IS NULL)`)
  const result = await db.query(`
    SELECT er.*, 'reminder' AS notification_event FROM equipment_rentals er
    WHERE er.status = 'confirmed' AND er.start_date = CURRENT_DATE + INTERVAL '1 day'
      AND (er.deleted = FALSE OR er.deleted IS NULL)
      AND NOT EXISTS (SELECT 1 FROM rental_notifications rn WHERE rn.rental_id = er.id AND rn.event_type = 'reminder' AND rn.created_at::date = CURRENT_DATE)
    UNION ALL
    SELECT er.*, 'return' AS notification_event FROM equipment_rentals er
    WHERE er.status IN ('confirmed', 'overdue') AND er.end_date = CURRENT_DATE
      AND (er.deleted = FALSE OR er.deleted IS NULL)
      AND NOT EXISTS (SELECT 1 FROM rental_notifications rn WHERE rn.rental_id = er.id AND rn.event_type = 'return' AND rn.created_at::date = CURRENT_DATE)
    UNION ALL
    SELECT er.*, 'overdue' AS notification_event FROM equipment_rentals er
    WHERE er.status = 'overdue' AND er.end_date < CURRENT_DATE
      AND (er.deleted = FALSE OR er.deleted IS NULL)
      AND NOT EXISTS (SELECT 1 FROM rental_notifications rn WHERE rn.rental_id = er.id AND rn.event_type = 'overdue' AND rn.created_at::date = CURRENT_DATE)
  `)
  const processed: number[] = []
  for (const rental of result.rows) {
    const recipient = String(rental.customer_phone || '').replace(/\D/g, '')
    const summary = await db.getRentalPaymentSummary(rental.id)
    const message = buildRentalStatusMessage({ event: rental.notification_event, customerName: rental.customer_name, invoiceNumber: rental.invoice_number, startDate: rental.start_date, endDate: rental.end_date, totalCost: rental.total_cost, balance: summary?.rentBalance })
    const channels: Array<{ name: string; target: string; deliver: () => Promise<DeliveryResult> }> = [
      { name: 'whatsapp', target: recipient, deliver: () => recipient ? sendWhatsAppText(recipient, message) : Promise.resolve({ sent: false, reason: 'No recipient' }) },
      { name: 'email', target: rental.customer_email, deliver: () => rental.customer_email ? sendEmail(rental.customer_email, `EventMaster rental ${rental.notification_event}`, message) : Promise.resolve({ sent: false, reason: 'No email' }) },
      { name: 'sms', target: recipient, deliver: () => recipient ? sendSms(recipient, message) : Promise.resolve({ sent: false, reason: 'No recipient' }) }
    ]
    for (const channel of channels) {
      try {
        const delivery = await channel.deliver()
        await db.query('INSERT INTO rental_notifications (rental_id, channel, event_type, recipient, message, status, provider_message_id, sent_at) VALUES ($1, $2, $3, $4, $5, $6, $7, CASE WHEN $6 = \'sent\' THEN NOW() ELSE NULL END)', [rental.id, channel.name, rental.notification_event, channel.target || '', message, delivery.sent ? 'sent' : 'failed', delivery.messageId || null])
      } catch (error) {
        await db.query('INSERT INTO rental_notifications (rental_id, channel, event_type, recipient, message, status) VALUES ($1, $2, $3, $4, $5, \'failed\')', [rental.id, channel.name, rental.notification_event, channel.target || '', message])
        console.error(`${channel.name} rental notification failed:`, error)
      }
    }
    processed.push(rental.id)
  }
  return NextResponse.json({ processed: processed.length, rentalIds: processed })
}

export async function POST(req: NextRequest) { return run(req) }
export async function GET(req: NextRequest) { return run(req) }
