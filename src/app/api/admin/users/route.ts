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
    const result = await db.query(`
      SELECT id, name, email, role, phone, address, active, permissions, created_at, updated_at
      FROM users
      WHERE ($1 = '' OR name ILIKE '%' || $1 || '%' OR email ILIKE '%' || $1 || '%')
        AND ($2 = '' OR role = $2)
      ORDER BY created_at DESC
    `, [search, role || ''])
    const users = result.rows
    return NextResponse.json({ users })
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Unable to load users' }, { status: 500 })
  }
}
