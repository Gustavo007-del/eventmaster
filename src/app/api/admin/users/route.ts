import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

export async function GET(req: NextRequest) {
  try {
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
    const payload = token ? verifyTokenFromHeader(token) : null
    if (!payload || payload.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }
    const { searchParams } = new URL(req.url)
    const search = searchParams.get('search')?.trim() || ''
    const role = searchParams.get('role')
    const active = searchParams.get('active')
    const activeFilter = active === 'true' ? true : active === 'false' ? false : null
    const result = await db.query(`
      SELECT id, name, email, role, phone, address, active, permissions, created_at, updated_at
      FROM users
      WHERE ($1 = '' OR name ILIKE '%' || $1 || '%' OR email ILIKE '%' || $1 || '%')
        AND ($2 = '' OR role = $2)
        AND ($3::boolean IS NULL OR active = $3::boolean)
      ORDER BY created_at DESC
    `, [search, role || '', activeFilter])
    const users = result.rows
    return NextResponse.json({ users })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Unable to load users' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!payload || payload.role !== 'admin') return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const body = await req.json()
    const id = Number(body.id)
    if (!Number.isInteger(id) || id <= 0 || typeof body.active !== 'boolean') return NextResponse.json({ error: 'Valid user id and active state are required' }, { status: 400 })
    const result = await db.query("UPDATE users SET active = $1, updated_at = NOW() WHERE id = $2 AND role = 'user' RETURNING id, name, email, role, active, updated_at", [body.active, id])
    if (!result.rows[0]) return NextResponse.json({ error: 'Customer not found' }, { status: 404 })
    await db.writeAuditLog({ actorUserId: Number(payload.userId), action: body.active ? 'customer.activated' : 'customer.deactivated', entityType: 'user', entityId: id })
    return NextResponse.json({ user: result.rows[0] })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to update customer' }, { status: 400 }) }
}
