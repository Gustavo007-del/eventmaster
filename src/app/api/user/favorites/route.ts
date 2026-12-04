import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

function userId(req: NextRequest) { const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, ''); const p = token ? verifyTokenFromHeader(token) : null; return p ? Number(p.userId) : null }

export async function GET(req: NextRequest) {
  const id = userId(req); if (!id) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const result = await db.query('SELECT * FROM user_favorites WHERE user_id = $1 ORDER BY created_at DESC', [id]); return NextResponse.json({ favorites: result.rows })
}

export async function POST(req: NextRequest) {
  const id = userId(req); if (!id) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const body = await req.json(); if (!['service', 'equipment'].includes(body.itemType) || !body.itemId) return NextResponse.json({ error: 'itemType and itemId are required' }, { status: 400 })
  const result = await db.query('INSERT INTO user_favorites (user_id, item_type, item_id) VALUES ($1, $2, $3) ON CONFLICT (user_id, item_type, item_id) DO NOTHING RETURNING *', [id, body.itemType, Number(body.itemId)]); return NextResponse.json({ favorite: result.rows[0] || null }, { status: 201 })
}

export async function DELETE(req: NextRequest) {
  const id = userId(req); if (!id) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const search = new URL(req.url).searchParams; await db.query('DELETE FROM user_favorites WHERE user_id = $1 AND item_type = $2 AND item_id = $3', [id, search.get('itemType'), Number(search.get('itemId'))]); return NextResponse.json({ success: true })
}
