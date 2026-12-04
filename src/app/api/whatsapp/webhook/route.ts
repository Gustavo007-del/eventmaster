import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { db } from '@/lib/db'
import { parseRentalMessage, extractRentalDateRange } from '@/lib/rentalParser'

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
      if (signature !== expected) return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }
    const body = JSON.parse(rawBody)
    const messages = (body.entry || []).flatMap((entry: any) => (entry.changes || []).flatMap((change: any) => change.value?.messages || []))
    const imported: number[] = []
    for (const incoming of messages) {
      const text = incoming.text?.body
      if (!text || !incoming.from) continue
      const dates = extractRentalDateRange(text)
      if (!dates) continue
      const equipment = await db.getAllEquipments(dates.startDate, dates.endDate)
      const items = parseRentalMessage(text, equipment)
      if (!items.length) continue
      const totalDays = Math.ceil((new Date(dates.endDate).getTime() - new Date(dates.startDate).getTime()) / 86400000)
      if (totalDays <= 0) continue
      const subtotal = items.reduce((sum, item) => sum + item.dailyRate * item.quantity * totalDays, 0)
      const rental = await db.createEquipmentRentalWithItems({ customer_name: `WhatsApp ${incoming.from}`, customer_email: `${incoming.from}@whatsapp.local`, customer_phone: incoming.from, start_date: dates.startDate, end_date: dates.endDate, total_days: totalDays, total_cost: subtotal, subtotal, special_requests: text }, items.map(item => ({ equipment_id: item.equipmentId, quantity: item.quantity, unit_price: item.dailyRate, total_price: item.dailyRate * item.quantity * totalDays })))
      imported.push(rental.id)
    }
    return NextResponse.json({ received: true, importedRentalIds: imported })
  } catch { return NextResponse.json({ received: false }, { status: 400 }) }
}
