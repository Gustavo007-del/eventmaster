import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

function isAdmin(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  return hasPermission(payload, 'coupons.write')
}

export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  const result = await db.query('SELECT id, code, discount_type, discount_value, active, valid_from, valid_until, usage_limit, used_count FROM rental_coupons ORDER BY created_at DESC')
  return NextResponse.json({ coupons: result.rows })
}

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const body = await req.json()
    const code = String(body.code || '').trim().toUpperCase()
    const discountType = body.discountType
    const discountValue = Number(body.discountValue)
    if (!code || !['percentage', 'fixed'].includes(discountType) || !Number.isFinite(discountValue) || discountValue < 0) return NextResponse.json({ error: 'Invalid coupon details' }, { status: 400 })
    const result = await db.query(`INSERT INTO rental_coupons (code, discount_type, discount_value, valid_from, valid_until, usage_limit) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`, [code, discountType, Math.round(discountValue), body.validFrom || null, body.validUntil || null, body.usageLimit ? Number(body.usageLimit) : null])
    return NextResponse.json({ coupon: result.rows[0] }, { status: 201 })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to create coupon' }, { status: 400 }) }
}
