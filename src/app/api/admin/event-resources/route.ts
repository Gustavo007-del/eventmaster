import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

function isAdmin(req: NextRequest) { const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, ''); const p = token ? verifyTokenFromHeader(token) : null; return hasPermission(p, 'events.write') }
const tableFor = (type: string) => ({ venues: 'venues', vendors: 'vendors', packages: 'event_packages' } as Record<string, string>)[type]

export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  const type = new URL(req.url).searchParams.get('type') || 'venues'; const table = tableFor(type)
  if (!table) return NextResponse.json({ error: 'type must be venues, vendors, or packages' }, { status: 400 })
  const result = await db.query(`SELECT * FROM ${table} ORDER BY created_at DESC`); return NextResponse.json({ items: result.rows })
}

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const body = await req.json(); const type = body.type
    if (type === 'venues') {
      const result = await db.query('INSERT INTO venues (name, address, capacity, price_from, amenities) VALUES ($1, $2, $3, $4, $5) RETURNING *', [body.name, body.address || '', body.capacity ? Number(body.capacity) : null, Number(body.priceFrom || 0), JSON.stringify(body.amenities || [])]); return NextResponse.json({ item: result.rows[0] }, { status: 201 })
    }
    if (type === 'vendors') {
      const result = await db.query('INSERT INTO vendors (name, category, phone, email, notes) VALUES ($1, $2, $3, $4, $5) RETURNING *', [body.name, body.category || '', body.phone || '', body.email || '', body.notes || '']); return NextResponse.json({ item: result.rows[0] }, { status: 201 })
    }
    if (type === 'packages' && ['catering', 'decoration'].includes(body.packageType)) {
      const result = await db.query('INSERT INTO event_packages (name, package_type, description, price_from, features) VALUES ($1, $2, $3, $4, $5) RETURNING *', [body.name, body.packageType, body.description || '', Number(body.priceFrom || 0), JSON.stringify(body.features || [])]); return NextResponse.json({ item: result.rows[0] }, { status: 201 })
    }
    return NextResponse.json({ error: 'Invalid resource type or packageType' }, { status: 400 })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to create resource' }, { status: 400 }) }
}

export async function PATCH(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const body = await req.json(); const table = tableFor(body.type); const id = Number(body.id)
    if (!table || !id || !body.name) return NextResponse.json({ error: 'type, id, and name are required' }, { status: 400 })
    if (body.type === 'venues') {
      const result = await db.query('UPDATE venues SET name = $1, address = $2, capacity = $3, price_from = $4, amenities = $5, active = $6 WHERE id = $7 RETURNING *', [body.name, body.address || '', body.capacity ? Number(body.capacity) : null, Number(body.priceFrom || 0), JSON.stringify(body.amenities || []), body.active !== false, id]); return result.rows[0] ? NextResponse.json({ item: result.rows[0] }) : NextResponse.json({ error: 'Resource not found' }, { status: 404 })
    }
    if (body.type === 'vendors') {
      const result = await db.query('UPDATE vendors SET name = $1, category = $2, phone = $3, email = $4, notes = $5, active = $6 WHERE id = $7 RETURNING *', [body.name, body.category || '', body.phone || '', body.email || '', body.notes || '', body.active !== false, id]); return result.rows[0] ? NextResponse.json({ item: result.rows[0] }) : NextResponse.json({ error: 'Resource not found' }, { status: 404 })
    }
    if (body.type === 'packages' && ['catering', 'decoration'].includes(body.packageType)) {
      const result = await db.query('UPDATE event_packages SET name = $1, package_type = $2, description = $3, price_from = $4, features = $5, active = $6 WHERE id = $7 RETURNING *', [body.name, body.packageType, body.description || '', Number(body.priceFrom || 0), JSON.stringify(body.features || []), body.active !== false, id]); return result.rows[0] ? NextResponse.json({ item: result.rows[0] }) : NextResponse.json({ error: 'Resource not found' }, { status: 404 })
    }
    return NextResponse.json({ error: 'Invalid resource type or packageType' }, { status: 400 })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to update resource' }, { status: 400 }) }
}

export async function DELETE(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  const type = new URL(req.url).searchParams.get('type'); const table = tableFor(type || ''); const id = Number(new URL(req.url).searchParams.get('id'))
  if (!table || !id) return NextResponse.json({ error: 'type and id are required' }, { status: 400 })
  const result = await db.query(`UPDATE ${table} SET active = FALSE WHERE id = $1 RETURNING id`, [id])
  return result.rows[0] ? NextResponse.json({ success: true }) : NextResponse.json({ error: 'Resource not found' }, { status: 404 })
}
