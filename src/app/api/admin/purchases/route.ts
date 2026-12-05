import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

export async function POST(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!payload || !hasPermission(payload, 'inventory.write')) return NextResponse.json({ error: 'Inventory write permission required' }, { status: 403 })
  try {
    const body = await req.json()
    const quantity = Number(body.quantity)
    if (!body.equipmentId || !Number.isInteger(quantity) || quantity <= 0) return NextResponse.json({ error: 'equipmentId and positive quantity are required' }, { status: 400 })
    const result = await db.query('INSERT INTO equipment_purchases (supplier_id, equipment_id, quantity, unit_cost, purchased_at, notes) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *', [body.supplierId || null, Number(body.equipmentId), quantity, Math.max(0, Number(body.unitCost || 0)), body.purchasedAt || new Date().toISOString().slice(0, 10), body.notes || ''])
    await db.query('UPDATE equipment SET stock_quantity = stock_quantity + $1, available = TRUE, maintenance_status = CASE WHEN maintenance_status = \'retired\' THEN \'available\' ELSE maintenance_status END, updated_at = NOW() WHERE id = $2', [quantity, Number(body.equipmentId)])
    await db.writeAuditLog({ actorUserId: Number(payload.userId), action: 'equipment.purchase_created', entityType: 'equipment', entityId: body.equipmentId, details: body })
    return NextResponse.json({ purchase: result.rows[0] }, { status: 201 })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to record purchase' }, { status: 400 }) }
}
