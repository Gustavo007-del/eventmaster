import { NextRequest, NextResponse } from 'next/server'
import db, { db as database } from '@/lib/db'
import { getRequestPayload, hasPermission } from '@/lib/permissions'
import { notifyUser } from '@/lib/push'

function allowed(req: NextRequest, permission: string) { return hasPermission(getRequestPayload(req), permission) }

export async function GET(req: NextRequest) {
  if (!allowed(req, 'quotes.read')) return NextResponse.json({ error: 'Quotation permission required' }, { status: 403 })
  const bookingId = new URL(req.url).searchParams.get('bookingId')
  const result = await database.query(`SELECT q.*, b.service_name, b.event_date, b.guests, u.name AS customer_name, u.email AS customer_email,
    COALESCE((SELECT json_agg(qi ORDER BY qi.id) FROM quotation_items qi WHERE qi.quotation_id = q.id), '[]'::json) AS items
    FROM quotations q LEFT JOIN bookings b ON b.id = q.booking_id LEFT JOIN users u ON u.id = q.customer_id
    WHERE ($1::int IS NULL OR q.booking_id = $1::int) ORDER BY q.created_at DESC`, [bookingId ? Number(bookingId) : null])
  return NextResponse.json({ quotations: result.rows })
}

export async function POST(req: NextRequest) {
  const actor = getRequestPayload(req)
  if (!hasPermission(actor, 'quotes.write')) return NextResponse.json({ error: 'Quotation write permission required' }, { status: 403 })
  try {
    const body = await req.json(); const bookingId = body.bookingId ? Number(body.bookingId) : null
    const booking = bookingId ? await database.query('SELECT b.id, b.user_id, b.service_name FROM bookings b WHERE b.id = $1', [bookingId]) : { rows: [null] }
    if (bookingId && !booking.rows[0]) return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    const items = Array.isArray(body.items) ? body.items.map((item: any) => ({ description: String(item.description || '').trim(), quantity: Number(item.quantity), unitPrice: Math.round(Number(item.unitPrice)) })).filter((item: any) => item.description && Number.isFinite(item.quantity) && item.quantity > 0 && Number.isFinite(item.unitPrice) && item.unitPrice >= 0) : []
    if (!items.length) return NextResponse.json({ error: 'At least one valid quotation item is required' }, { status: 400 })
    const subtotal = items.reduce((sum: number, item: any) => sum + Math.round(item.quantity * item.unitPrice), 0)
    const discount = Math.min(subtotal, Math.max(0, Math.round(Number(body.discountAmount || 0))))
    const taxRate = Math.min(100, Math.max(0, Number(body.taxRate || 0)))
    const tax = Math.round((subtotal - discount) * taxRate / 100)
    const total = subtotal - discount + tax
    const client = await db.connect()
    try {
      await client.query('BEGIN')
      const quoteNumber = `QT-${new Date().getFullYear()}-${String((await client.query("SELECT nextval('quotation_number_seq') AS value")).rows[0].value).padStart(5, '0')}`
      const quote = await client.query(`INSERT INTO quotations (booking_id, customer_id, quote_number, subtotal, discount_amount, tax_amount, total_amount, status, valid_until, notes) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`, [bookingId, booking.rows[0]?.user_id || body.customerId || null, quoteNumber, subtotal, discount, tax, total, body.status || 'draft', body.validUntil || null, body.notes || ''])
      for (const item of items) await client.query('INSERT INTO quotation_items (quotation_id, description, quantity, unit_price, line_total) VALUES ($1, $2, $3, $4, $5)', [quote.rows[0].id, item.description, item.quantity, item.unitPrice, Math.round(item.quantity * item.unitPrice)])
      await client.query('COMMIT')
      await database.writeAuditLog({ actorUserId: Number(actor?.userId), action: 'quotation.created', entityType: 'quotation', entityId: quote.rows[0].id, details: { bookingId, total } })
      if (quote.rows[0].customer_id) await notifyUser(Number(quote.rows[0].customer_id), 'quotation.created', { title: 'New quotation available', body: `Quotation ${quote.rows[0].quote_number} is ready for your review.`, data: { quotationId: quote.rows[0].id, bookingId } })
      return NextResponse.json({ quotation: { ...quote.rows[0], items } }, { status: 201 })
    } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to create quotation' }, { status: 400 }) }
}

export async function PATCH(req: NextRequest) {
  const actor = getRequestPayload(req)
  if (!hasPermission(actor, 'quotes.write')) return NextResponse.json({ error: 'Quotation write permission required' }, { status: 403 })
  try {
    const body = await req.json(); const id = Number(body.id)
    if (!id || !['draft', 'sent', 'accepted', 'rejected', 'expired'].includes(body.status)) return NextResponse.json({ error: 'Valid quotation id and status are required' }, { status: 400 })
    const result = await database.query('UPDATE quotations SET status = $1 WHERE id = $2 RETURNING *', [body.status, id])
    if (!result.rows[0]) return NextResponse.json({ error: 'Quotation not found' }, { status: 404 })
    await database.writeAuditLog({ actorUserId: Number(actor?.userId), action: 'quotation.status.updated', entityType: 'quotation', entityId: id, details: { status: body.status } })
    return NextResponse.json({ quotation: result.rows[0] })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to update quotation' }, { status: 400 }) }
}
