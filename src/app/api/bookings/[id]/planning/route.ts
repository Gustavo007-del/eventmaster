import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

function auth(req: NextRequest) { const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, ''); return token ? verifyTokenFromHeader(token) : null }
const config = {
  guests: { table: 'event_guests', columns: ['name', 'phone', 'email', 'rsvp_status', 'table_number', 'notes'] },
  checklist: { table: 'event_checklist_items', columns: ['title', 'due_date', 'completed', 'assigned_to'] },
  timeline: { table: 'event_timeline_items', columns: ['title', 'starts_at', 'ends_at', 'notes'] }
} as const

async function canAccess(req: NextRequest, bookingId: number) {
  const p = auth(req); if (!p) return null
  if (hasPermission(p, 'events.read')) return p
  const result = await db.query('SELECT id FROM bookings WHERE id = $1 AND user_id = $2', [bookingId, Number(p.userId)])
  return result.rows[0] ? p : null
}

function isOwner(actor: any) { return actor && actor.role === 'user' }

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  if (!await canAccess(req, Number(params.id))) return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
  const resource = new URL(req.url).searchParams.get('resource') as keyof typeof config; const selected = config[resource]
  if (!selected) return NextResponse.json({ error: 'resource must be guests, checklist, or timeline' }, { status: 400 })
  const result = await db.query(`SELECT * FROM ${selected.table} WHERE booking_id = $1 ORDER BY created_at`, [Number(params.id)]); return NextResponse.json({ items: result.rows })
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const actor = await canAccess(req, Number(params.id)); if (!actor) return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
  const resource = new URL(req.url).searchParams.get('resource') as keyof typeof config; const selected = config[resource]
  if (!selected) return NextResponse.json({ error: 'resource must be guests, checklist, or timeline' }, { status: 400 })
  const body = await req.json(); const values = selected.columns.map(column => body[column] ?? null)
  const placeholders = selected.columns.map((_, index) => `$${index + 2}`).join(', ')
  const columns = selected.columns.join(', ')
  const result = await db.query(`INSERT INTO ${selected.table} (booking_id, ${columns}) VALUES ($1, ${placeholders}) RETURNING *`, [Number(params.id), ...values]); return NextResponse.json({ item: result.rows[0] }, { status: 201 })
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const actor = await canAccess(req, Number(params.id)); if (!actor || (!isOwner(actor) && !hasPermission(actor, 'events.write'))) return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
  const resource = new URL(req.url).searchParams.get('resource') as keyof typeof config; const selected = config[resource]; if (!selected) return NextResponse.json({ error: 'Invalid resource' }, { status: 400 })
  const body = await req.json(); const id = Number(body.id); const updates = selected.columns.filter(column => body[column] !== undefined)
  if (!id || !updates.length) return NextResponse.json({ error: 'id and at least one field are required' }, { status: 400 })
  const values = updates.map(column => body[column]); const set = updates.map((column, index) => `${column} = $${index + 1}`).join(', ')
  const result = await db.query(`UPDATE ${selected.table} SET ${set} WHERE id = $${values.length + 1} AND booking_id = $${values.length + 2} RETURNING *`, [...values, id, Number(params.id)])
  if (!result.rows[0]) return NextResponse.json({ error: 'Planning item not found' }, { status: 404 }); return NextResponse.json({ item: result.rows[0] })
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const actor = await canAccess(req, Number(params.id)); if (!actor || (!isOwner(actor) && !hasPermission(actor, 'events.write'))) return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
  const resource = new URL(req.url).searchParams.get('resource') as keyof typeof config; const selected = config[resource]; if (!selected) return NextResponse.json({ error: 'Invalid resource' }, { status: 400 })
  const id = Number(new URL(req.url).searchParams.get('itemId')); if (!id) return NextResponse.json({ error: 'itemId is required' }, { status: 400 })
  const result = await db.query(`DELETE FROM ${selected.table} WHERE id = $1 AND booking_id = $2 RETURNING id`, [id, Number(params.id)])
  if (!result.rows[0]) return NextResponse.json({ error: 'Planning item not found' }, { status: 404 }); return NextResponse.json({ deleted: true })
}
