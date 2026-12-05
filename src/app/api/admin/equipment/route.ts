import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { getRequestPayload, hasPermission } from '@/lib/permissions'

function isAdmin(req: NextRequest) {
  return hasPermission(getRequestPayload(req), 'inventory.read')
}

export async function PATCH(req: NextRequest) {
  if (!hasPermission(getRequestPayload(req), 'inventory.write')) return NextResponse.json({ error: 'Permission required' }, { status: 403 })
  try {
    const body = await req.json()
    const id = Number(body.id)
    if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: 'Valid equipment id is required' }, { status: 400 })
    if (body.name !== undefined || body.pricePerDay !== undefined || body.stockQuantity !== undefined || body.category !== undefined || body.description !== undefined || body.imageUrl !== undefined) {
      if (!String(body.name || '').trim() || !Number.isFinite(Number(body.pricePerDay)) || !Number.isFinite(Number(body.stockQuantity))) return NextResponse.json({ error: 'Name, pricePerDay, and stockQuantity are required' }, { status: 400 })
      const result = await db.query(`UPDATE equipment SET name = $1, description = $2, price_per_day = $3, category = $4, image_url = $5, stock_quantity = $6, updated_at = NOW() WHERE id = $7 RETURNING *`, [String(body.name).trim(), body.description || '', Math.max(0, Number(body.pricePerDay)), body.category || 'general', body.imageUrl || '', Math.max(0, Number(body.stockQuantity)), id])
      if (!result.rows[0]) return NextResponse.json({ error: 'Equipment not found' }, { status: 404 })
      await db.writeAuditLog({ actorUserId: Number(getRequestPayload(req)?.userId), action: 'equipment.updated', entityType: 'equipment', entityId: id, details: body })
      return NextResponse.json({ equipment: result.rows[0] })
    }
    const { maintenanceStatus, maintenanceNotes } = body
    if (!['available', 'maintenance', 'retired'].includes(maintenanceStatus)) return NextResponse.json({ error: 'Invalid maintenance status' }, { status: 400 })
    const equipment = await db.updateEquipmentMaintenance(id, maintenanceStatus, maintenanceNotes)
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
  const actor = getRequestPayload(req)
  if (!actor || !hasPermission(actor, 'inventory.write')) return NextResponse.json({ error: 'Permission required' }, { status: 403 })
  try {
    const body = await req.json()
    if (!body.name || !Number.isFinite(Number(body.pricePerDay))) return NextResponse.json({ error: 'Name and pricePerDay are required' }, { status: 400 })
    const result = await db.query(`INSERT INTO equipment (name, description, price_per_day, category, image_url, stock_quantity) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`, [body.name.trim(), body.description || '', Math.max(0, Number(body.pricePerDay)), body.category || 'general', body.imageUrl || '', Math.max(0, Number(body.stockQuantity || 0))])
    await db.writeAuditLog({ actorUserId: Number(actor.userId), action: 'equipment.created', entityType: 'equipment', entityId: result.rows[0].id, details: body })
    return NextResponse.json({ equipment: result.rows[0] }, { status: 201 })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to create equipment' }, { status: 400 }) }
}

export async function DELETE(req: NextRequest) {
  const actor = getRequestPayload(req)
  if (!actor || !hasPermission(actor, 'inventory.write')) return NextResponse.json({ error: 'Permission required' }, { status: 403 })
  const id = new URL(req.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 })
  const result = await db.query("UPDATE equipment SET available = FALSE, maintenance_status = 'retired', updated_at = NOW() WHERE id = $1 RETURNING id, name, maintenance_status", [Number(id)])
  if (!result.rows[0]) return NextResponse.json({ error: 'Equipment not found' }, { status: 404 })
  await db.writeAuditLog({ actorUserId: Number(actor.userId), action: 'equipment.retired', entityType: 'equipment', entityId: id })
  return NextResponse.json({ equipment: result.rows[0] })
}
