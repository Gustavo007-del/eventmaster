import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

function userId(req: NextRequest) { const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, ''); const p = token ? verifyTokenFromHeader(token) : null; return p ? Number(p.userId) : null }

export async function GET(req: NextRequest) {
  const id = userId(req); if (!id) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const result = await db.query('SELECT * FROM event_templates WHERE user_id = $1 ORDER BY updated_at DESC', [id]); return NextResponse.json({ templates: result.rows })
}

export async function POST(req: NextRequest) {
  const id = userId(req); if (!id) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const body = await req.json(); if (!body.name) return NextResponse.json({ error: 'Template name is required' }, { status: 400 })
  const result = await db.query('INSERT INTO event_templates (user_id, name, event_type, guest_count, service_name, notes) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *', [id, body.name.trim(), body.eventType || '', body.guestCount ? Number(body.guestCount) : null, body.serviceName || '', body.notes || ''])
  return NextResponse.json({ template: result.rows[0] }, { status: 201 })
}

export async function DELETE(req: NextRequest) {
  const id = userId(req); if (!id) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const templateId = new URL(req.url).searchParams.get('id'); if (!templateId) return NextResponse.json({ error: 'id is required' }, { status: 400 })
  await db.query('DELETE FROM event_templates WHERE id = $1 AND user_id = $2', [Number(templateId), id]); return NextResponse.json({ success: true })
}
