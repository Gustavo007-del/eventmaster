import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

function payloadFor(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  return token ? verifyTokenFromHeader(token) : null
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const payload = payloadFor(req)
  if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const rental = await db.getEquipmentRentalById(Number(params.id))
  const canRead = rental && (rental.customer_email.toLowerCase() === payload.email.toLowerCase() || hasPermission(payload, 'rentals.read'))
  if (!canRead) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
  const result = await db.query('SELECT id, rental_id, latitude, longitude, accuracy, status, note, created_at FROM rental_delivery_locations WHERE rental_id = $1 ORDER BY created_at DESC LIMIT 100', [rental.id])
  return NextResponse.json({ locations: result.rows })
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const payload = payloadFor(req)
  if (!payload || !hasPermission(payload, 'rentals.write')) return NextResponse.json({ error: 'Rental write permission required' }, { status: 403 })
  try {
    const rental = await db.getEquipmentRentalById(Number(params.id))
    if (!rental) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    const body = await req.json()
    const latitude = Number(body.latitude); const longitude = Number(body.longitude); const accuracy = body.accuracy == null ? null : Number(body.accuracy)
    const allowedStatuses = ['assigned', 'in_transit', 'delivered', 'picked_up']
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) return NextResponse.json({ error: 'Valid latitude and longitude are required' }, { status: 400 })
    if (accuracy !== null && (!Number.isFinite(accuracy) || accuracy < 0)) return NextResponse.json({ error: 'Invalid accuracy' }, { status: 400 })
    const status = allowedStatuses.includes(body.status) ? body.status : 'in_transit'
    const result = await db.query('INSERT INTO rental_delivery_locations (rental_id, recorded_by, latitude, longitude, accuracy, status, note) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, rental_id, latitude, longitude, accuracy, status, note, created_at', [rental.id, Number(payload.userId), latitude, longitude, accuracy, status, String(body.note || '').slice(0, 500)])
    await db.writeAuditLog({ actorUserId: Number(payload.userId), action: 'rental.location.recorded', entityType: 'equipment_rental', entityId: rental.id, details: { status, latitude, longitude } })
    return NextResponse.json({ location: result.rows[0] }, { status: 201 })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to save delivery location' }, { status: 400 }) }
}
