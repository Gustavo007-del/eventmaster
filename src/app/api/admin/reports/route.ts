import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

export async function GET(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!hasPermission(payload, 'reports.read')) return NextResponse.json({ error: 'Reports permission required' }, { status: 403 })
  const search = new URL(req.url).searchParams
  const start = search.get('startDate') || '2000-01-01'
  const end = search.get('endDate') || '2999-12-31'
  const [summary, byStatus, byMonth] = await Promise.all([
    db.query(`SELECT COUNT(*)::int AS rentals, COALESCE(SUM(total_cost), 0)::int AS billed, COALESCE(SUM(amount_paid), 0)::int AS collected, COALESCE(SUM(damage_fee + late_fee), 0)::int AS fees FROM equipment_rentals WHERE start_date >= $1::date AND start_date <= $2::date AND (deleted = FALSE OR deleted IS NULL)`, [start, end]),
    db.query(`SELECT status, COUNT(*)::int AS count, COALESCE(SUM(total_cost), 0)::int AS total FROM equipment_rentals WHERE start_date >= $1::date AND start_date <= $2::date AND (deleted = FALSE OR deleted IS NULL) GROUP BY status ORDER BY status`, [start, end]),
    db.query(`SELECT TO_CHAR(DATE_TRUNC('month', start_date), 'YYYY-MM') AS month, COUNT(*)::int AS rentals, COALESCE(SUM(total_cost), 0)::int AS total FROM equipment_rentals WHERE start_date >= $1::date AND start_date <= $2::date AND (deleted = FALSE OR deleted IS NULL) GROUP BY 1 ORDER BY 1`, [start, end])
  ])
  return NextResponse.json({ range: { start, end }, summary: summary.rows[0], byStatus: byStatus.rows, byMonth: byMonth.rows })
}
