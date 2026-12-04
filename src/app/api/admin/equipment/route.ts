import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

function isAdmin(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  return Boolean(payload?.role === 'admin')
}

export async function PATCH(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const body = await req.json()
    const { id, maintenanceStatus, maintenanceNotes } = body
    if (!['available', 'maintenance', 'retired'].includes(maintenanceStatus)) return NextResponse.json({ error: 'Invalid maintenance status' }, { status: 400 })
    const equipment = await db.updateEquipmentMaintenance(Number(id), maintenanceStatus, maintenanceNotes)
    if (!equipment) return NextResponse.json({ error: 'Equipment not found' }, { status: 404 })
    return NextResponse.json({ equipment })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to update equipment' }, { status: 500 }) }
}

export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  const { searchParams } = new URL(req.url)
  const threshold = Math.max(0, Number(searchParams.get('lowStock') || 0))
  const result = await db.query(`SELECT id, name, description, price_per_day, category, stock_quantity, maintenance_status, maintenance_notes, image_url FROM equipment WHERE ($1 = 0 OR stock_quantity <= $1) ORDER BY category, name`, [threshold])
  return NextResponse.json({ equipment: result.rows })
}

export async function POST(req: NextRequest) {
  const payload = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const actor = payload ? verifyTokenFromHeader(payload) : null
  if (!actor || actor.role !== 'admin') return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const body = await req.json()
    if (!body.name || !Number.isFinite(Number(body.pricePerDay))) return NextResponse.json({ error: 'Name and pricePerDay are required' }, { status: 400 })
    const result = await db.query(`INSERT INTO equipment (name, description, price_per_day, category, image_url, stock_quantity) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`, [body.name.trim(), body.description || '', Math.max(0, Number(body.pricePerDay)), body.category || 'general', body.imageUrl || '', Math.max(0, Number(body.stockQuantity || 0))])
    await db.writeAuditLog({ actorUserId: Number(actor.userId), action: 'equipment.created', entityType: 'equipment', entityId: result.rows[0].id, details: body })
    return NextResponse.json({ equipment: result.rows[0] }, { status: 201 })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to create equipment' }, { status: 400 }) }
}

export async function DELETE(req: NextRequest) {
  const payload = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const actor = payload ? verifyTokenFromHeader(payload) : null
  if (!actor || actor.role !== 'admin') return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  const id = new URL(req.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 })
  const result = await db.query("UPDATE equipment SET available = FALSE, maintenance_status = 'retired', updated_at = NOW() WHERE id = $1 RETURNING id, name, maintenance_status", [Number(id)])
  if (!result.rows[0]) return NextResponse.json({ error: 'Equipment not found' }, { status: 404 })
  await db.writeAuditLog({ actorUserId: Number(actor.userId), action: 'equipment.retired', entityType: 'equipment', entityId: id })
  return NextResponse.json({ equipment: result.rows[0] })
}
