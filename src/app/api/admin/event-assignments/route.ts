import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getRequestPayload, hasPermission } from '@/lib/permissions'

async function access(req: NextRequest, bookingId: number, write = false) {
  const payload = getRequestPayload(req)
  if (!payload || !hasPermission(payload, write ? 'events.write' : 'events.read')) return null
  const booking = await db.query('SELECT id FROM bookings WHERE id = $1 AND (deleted = FALSE OR deleted IS NULL)', [bookingId])
  return booking.rows[0] ? payload : null
}

export async function GET(req: NextRequest) {
  const bookingId = Number(new URL(req.url).searchParams.get('bookingId'))
  if (!bookingId || !await access(req, bookingId)) return NextResponse.json({ error: 'Booking access required' }, { status: 403 })
  const [vendors, staff, vendorAssignments, staffAssignments] = await Promise.all([
    db.query('SELECT id, name, category, phone, email FROM vendors WHERE active = TRUE ORDER BY name'),
    db.query("SELECT id, name, email FROM users WHERE role IN ('admin', 'staff') AND active = TRUE ORDER BY name"),
    db.query(`SELECT eva.*, v.name AS vendor_name, v.category FROM event_vendor_assignments eva JOIN vendors v ON v.id = eva.vendor_id WHERE eva.booking_id = $1 ORDER BY eva.created_at`, [bookingId]),
    db.query(`SELECT esa.*, u.name AS staff_name, u.email AS staff_email FROM event_staff_assignments esa JOIN users u ON u.id = esa.user_id WHERE esa.booking_id = $1 ORDER BY esa.created_at`, [bookingId])
  ])
  return NextResponse.json({ vendors: vendors.rows, staff: staff.rows, vendorAssignments: vendorAssignments.rows, staffAssignments: staffAssignments.rows })
}

export async function POST(req: NextRequest) {
  const body = await req.json(); const bookingId = Number(body.bookingId); const actor = await access(req, bookingId, true)
  if (!actor) return NextResponse.json({ error: 'Event write permission required' }, { status: 403 })
  try {
    const type = body.assignmentType; const role = String(body.role || '').trim(); const notes = String(body.notes || '').trim()
    if (type === 'vendor') {
      const vendorId = Number(body.vendorId); if (!vendorId) return NextResponse.json({ error: 'vendorId is required' }, { status: 400 })
      const result = await db.query('INSERT INTO event_vendor_assignments (booking_id, vendor_id, assigned_by, role, notes) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (booking_id, vendor_id) DO UPDATE SET role = EXCLUDED.role, notes = EXCLUDED.notes, status = \'assigned\' RETURNING *', [bookingId, vendorId, Number(actor.userId), role, notes])
      return NextResponse.json({ assignment: result.rows[0] }, { status: 201 })
    }
    if (type === 'staff') {
      const userId = Number(body.userId); if (!userId) return NextResponse.json({ error: 'userId is required' }, { status: 400 })
      const result = await db.query("INSERT INTO event_staff_assignments (booking_id, user_id, assigned_by, role, notes) SELECT $1, id, $3, $4, $5 FROM users WHERE id = $2 AND role IN ('admin', 'staff') AND active = TRUE ON CONFLICT (booking_id, user_id) DO UPDATE SET role = EXCLUDED.role, notes = EXCLUDED.notes, status = 'assigned' RETURNING *", [bookingId, userId, Number(actor.userId), role, notes])
      if (!result.rows[0]) return NextResponse.json({ error: 'Active staff member not found' }, { status: 404 })
      return NextResponse.json({ assignment: result.rows[0] }, { status: 201 })
    }
    return NextResponse.json({ error: 'assignmentType must be vendor or staff' }, { status: 400 })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to assign resource' }, { status: 400 }) }
}

export async function DELETE(req: NextRequest) {
  const search = new URL(req.url).searchParams; const bookingId = Number(search.get('bookingId')); const id = Number(search.get('id')); const type = search.get('assignmentType'); const actor = await access(req, bookingId, true)
  if (!actor) return NextResponse.json({ error: 'Event write permission required' }, { status: 403 })
  if (!id || !['vendor', 'staff'].includes(type || '')) return NextResponse.json({ error: 'Valid assignmentType and id are required' }, { status: 400 })
  const table = type === 'vendor' ? 'event_vendor_assignments' : 'event_staff_assignments'; const result = await db.query(`DELETE FROM ${table} WHERE id = $1 AND booking_id = $2 RETURNING id`, [id, bookingId])
  if (!result.rows[0]) return NextResponse.json({ error: 'Assignment not found' }, { status: 404 }); return NextResponse.json({ deleted: true })
}
