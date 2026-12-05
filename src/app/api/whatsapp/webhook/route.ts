import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { db } from '@/lib/db'
import { parseRentalMessage, extractRentalDateRange, buildRentalStatusMessage } from '@/lib/rentalParser'
import { sendWhatsAppText } from '@/lib/whatsapp'

export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const mode = url.searchParams.get('hub.mode')
  const token = url.searchParams.get('hub.verify_token')
  const challenge = url.searchParams.get('hub.challenge')
  if (mode === 'subscribe' && token && token === process.env.WHATSAPP_VERIFY_TOKEN && challenge) return new NextResponse(challenge, { status: 200 })
  return NextResponse.json({ error: 'Webhook verification failed' }, { status: 403 })
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text()
    const signature = req.headers.get('x-hub-signature-256')
    if (process.env.WHATSAPP_APP_SECRET && !signature) return NextResponse.json({ error: 'Missing signature' }, { status: 401 })
    if (process.env.WHATSAPP_APP_SECRET && signature) {
      const expected = `sha256=${crypto.createHmac('sha256', process.env.WHATSAPP_APP_SECRET).update(rawBody).digest('hex')}`
      const expectedBuffer = Buffer.from(expected, 'utf8'); const receivedBuffer = Buffer.from(signature, 'utf8')
      if (expectedBuffer.length !== receivedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)) return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }
    const body = JSON.parse(rawBody)
    const messages = (body.entry || []).flatMap((entry: any) => (entry.changes || []).flatMap((change: any) => change.value?.messages || []))
    const imported: number[] = []
    for (const incoming of messages) {
      const text = incoming.text?.body
      if (!text || !incoming.from) continue
      const replyWithHelp = async (message: string, eventType: string) => {
        let delivery: { sent: boolean; messageId?: string | null } = { sent: false }
        try { delivery = await sendWhatsAppText(incoming.from, message) } catch (error) { console.error('WhatsApp clarification failed:', error) }
        await db.query('INSERT INTO rental_notifications (rental_id, channel, event_type, recipient, message, status, provider_message_id, external_message_id, sent_at) VALUES (NULL, \'whatsapp\', $1, $2, $3, $4, $5, $6, CASE WHEN $4 = \'sent\' THEN NOW() ELSE NULL END) ON CONFLICT DO NOTHING', [eventType, incoming.from, message, delivery.sent ? 'sent' : 'failed', delivery.messageId || null, incoming.id || null])
      }
      if (incoming.id) {
        const duplicate = await db.query('SELECT 1 FROM rental_notifications WHERE external_message_id = $1 LIMIT 1', [incoming.id])
        if (duplicate.rowCount) continue
      }
      const dates = extractRentalDateRange(text)
      if (!dates) {
        await replyWithHelp('Please send the rental period, for example: 10 April 2026 to 12 April 2026. Include item quantities such as 20 chairs and 2 speakers.', 'booking_help')
        continue
      }
      const equipment = await db.getAllEquipments(dates.startDate, dates.endDate)
      const items = parseRentalMessage(text, equipment)
      if (!items.length) {
        await replyWithHelp('I could not identify the equipment. Try names such as chairs, speakers, lights, tables, generator, or mandap, with quantities.', 'booking_help')
        continue
      }
      const totalDays = Math.ceil((new Date(dates.endDate).getTime() - new Date(dates.startDate).getTime()) / 86400000)
      if (totalDays <= 0) continue
      const subtotal = items.reduce((sum, item) => sum + item.dailyRate * item.quantity * totalDays, 0)
      let rental
      try {
        rental = await db.createEquipmentRentalWithItems({ customer_name: `WhatsApp ${incoming.from}`, customer_email: `${incoming.from}@whatsapp.local`, customer_phone: incoming.from, start_date: dates.startDate, end_date: dates.endDate, total_days: totalDays, total_cost: subtotal, subtotal, special_requests: text }, items.map(item => ({ equipment_id: item.equipmentId, quantity: item.quantity, unit_price: item.dailyRate, total_price: item.dailyRate * item.quantity * totalDays })))
      } catch (error) {
        await replyWithHelp(`Those items are not available for ${dates.startDate} to ${dates.endDate}. ${(error as Error).message || 'Please try different dates or quantities.'}`, 'booking_conflict')
        continue
      }
      imported.push(rental.id)
      const message = buildRentalStatusMessage({ event: 'booking', customerName: `WhatsApp ${incoming.from}`, invoiceNumber: rental.invoice_number, startDate: rental.start_date, endDate: rental.end_date, totalCost: rental.total_cost, balance: rental.total_cost })
      let delivery: { sent: boolean; messageId?: string | null } = { sent: false }
      try { delivery = await sendWhatsAppText(incoming.from, message) } catch (error) { console.error('WhatsApp confirmation failed:', error) }
      await db.query('INSERT INTO rental_notifications (rental_id, channel, event_type, recipient, message, status, provider_message_id, external_message_id, sent_at) VALUES ($1, \'whatsapp\', \'booking\', $2, $3, $4, $5, $6, CASE WHEN $4 = \'sent\' THEN NOW() ELSE NULL END)', [rental.id, incoming.from, message, delivery.sent ? 'sent' : 'failed', delivery.messageId || null, incoming.id || null])
    }
    return NextResponse.json({ received: true, importedRentalIds: imported })
  } catch { return NextResponse.json({ received: false }, { status: 400 }) }
}
