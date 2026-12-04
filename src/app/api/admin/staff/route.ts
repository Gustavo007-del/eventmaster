import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

function actor(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  return hasPermission(payload, 'staff.manage') ? payload : null
}

export async function GET(req: NextRequest) {
  if (!actor(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  const result = await db.query("SELECT id, name, email, role, active, permissions, created_at FROM users WHERE role IN ('staff', 'admin') ORDER BY created_at DESC")
  return NextResponse.json({ staff: result.rows })
}

export async function POST(req: NextRequest) {
  const payload = actor(req)
  if (!payload) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const body = await req.json()
    if (!body.name || !body.email || !body.password) return NextResponse.json({ error: 'Name, email, and password are required' }, { status: 400 })
    const result = await db.query('INSERT INTO users (name, email, password, role, permissions) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, role, active, permissions, created_at', [body.name.trim(), body.email.trim().toLowerCase(), await hashPassword(body.password), 'staff', JSON.stringify(body.permissions || {})])
    await db.writeAuditLog({ actorUserId: Number(payload.userId), action: 'staff.created', entityType: 'user', entityId: result.rows[0].id, details: { permissions: body.permissions || {} } })
    return NextResponse.json({ staff: result.rows[0] }, { status: 201 })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to create staff account' }, { status: 400 }) }
}

export async function PATCH(req: NextRequest) {
  const payload = actor(req)
  if (!payload) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const body = await req.json()
    const result = await db.query('UPDATE users SET active = COALESCE($1, active), permissions = COALESCE($2, permissions), updated_at = NOW() WHERE id = $3 AND role = \'staff\' RETURNING id, name, email, role, active, permissions', [body.active === undefined ? null : Boolean(body.active), body.permissions === undefined ? null : JSON.stringify(body.permissions), Number(body.id)])
    if (!result.rows[0]) return NextResponse.json({ error: 'Staff account not found' }, { status: 404 })
    await db.writeAuditLog({ actorUserId: Number(payload.userId), action: 'staff.updated', entityType: 'user', entityId: body.id, details: body })
    return NextResponse.json({ staff: result.rows[0] })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to update staff account' }, { status: 400 }) }
}
