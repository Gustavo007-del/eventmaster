import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

export async function GET(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const result = await db.query(`
    SELECT er.id, er.invoice_number, er.customer_name, er.start_date, er.end_date, er.status, er.total_days, er.total_cost, er.security_deposit, er.return_condition, er.damage_fee, er.late_fee, er.created_at,
      er.amount_paid AS paid_amount,
      COALESCE((SELECT json_agg(json_build_object('equipmentId', eri.equipment_id, 'name', e.name, 'quantity', eri.quantity, 'unitPrice', eri.unit_price) ORDER BY e.name) FROM equipment_rental_items eri JOIN equipment e ON e.id = eri.equipment_id WHERE eri.rental_id = er.id), '[]'::json) AS items
    FROM equipment_rentals er
    WHERE LOWER(er.customer_email) = LOWER($1) AND (er.deleted = FALSE OR er.deleted IS NULL)
    ORDER BY er.created_at DESC
  `, [payload.email])
  return NextResponse.json({ rentals: result.rows })
}
