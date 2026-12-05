import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

function isAdmin(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  return hasPermission(payload, 'suppliers.read') || hasPermission(payload, 'suppliers.write')
}

export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  const result = await db.query('SELECT * FROM suppliers ORDER BY name')
  return NextResponse.json({ suppliers: result.rows })
}

export async function POST(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, ''); const payload = token ? verifyTokenFromHeader(token) : null
  if (!hasPermission(payload, 'suppliers.write')) return NextResponse.json({ error: 'Supplier write permission required' }, { status: 403 })
  try {
    const body = await req.json()
    if (!body.name) return NextResponse.json({ error: 'Supplier name is required' }, { status: 400 })
    const result = await db.query('INSERT INTO suppliers (name, email, phone, notes) VALUES ($1, $2, $3, $4) RETURNING *', [body.name.trim(), body.email || '', body.phone || '', body.notes || ''])
    await db.writeAuditLog({ actorUserId: Number(payload?.userId), action: 'supplier.created', entityType: 'supplier', entityId: result.rows[0].id, details: { name: body.name } })
    return NextResponse.json({ supplier: result.rows[0] }, { status: 201 })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to create supplier' }, { status: 400 }) }
}
