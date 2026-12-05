import { NextRequest, NextResponse } from 'next/server'
import { getRequestPayload, hasPermission } from '@/lib/permissions'
import { db } from '@/lib/db'

const statuses = ['pending', 'confirmed', 'overdue', 'cancelled'] as const

export async function PATCH(req: NextRequest) {
  const payload = getRequestPayload(req)
  if (!hasPermission(payload, 'rentals.write')) return NextResponse.json({ error: 'Rental write permission required' }, { status: 403 })
  try {
    const body = await req.json()
    const rawIds: unknown[] = Array.isArray(body.ids) ? body.ids : []
    const ids = Array.from(new Set(rawIds.map(value => Number(value)).filter(id => Number.isInteger(id) && id > 0))).slice(0, 200)
    const status = String(body.status || '')
    if (!ids.length || !statuses.includes(status as typeof statuses[number])) return NextResponse.json({ error: 'Provide rental ids and a valid status' }, { status: 400 })
    const result = await db.query("UPDATE equipment_rentals SET status = $1, updated_at = NOW() WHERE id = ANY($2::int[]) AND status IN ('pending', 'confirmed', 'overdue') AND (deleted = FALSE OR deleted IS NULL) RETURNING id, status", [status, ids])
    await db.writeAuditLog({ actorUserId: Number(payload?.userId), action: 'rental.status.bulk_updated', entityType: 'equipment_rental', details: { ids, status, updated: result.rowCount || 0 } })
    return NextResponse.json({ updated: result.rowCount || 0, rentals: result.rows })
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message || 'Unable to update rentals' }, { status: 400 })
  }
}
