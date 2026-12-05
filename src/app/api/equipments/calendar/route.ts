import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  const search = new URL(req.url).searchParams
  const id = Number(search.get('id'))
  const start = search.get('startDate') || ''
  const end = search.get('endDate') || ''
  const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  const days = (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000
  if (!Number.isInteger(id) || id <= 0 || !validDate(start) || !validDate(end) || !Number.isInteger(days) || days < 1 || days > 62) {
    return NextResponse.json({ error: 'Choose equipment and a date range of 1 to 62 days' }, { status: 400 })
  }
  try {
    const result = await db.query(`
      SELECT day::date::text AS date,
        CASE WHEN e.available = FALSE OR e.maintenance_status <> 'available' THEN 0
          ELSE GREATEST(e.stock_quantity - COALESCE(SUM(eri.quantity), 0), 0) END AS available
      FROM equipment e
      CROSS JOIN generate_series($2::date, $3::date - 1, INTERVAL '1 day') AS day
      LEFT JOIN equipment_rentals er ON er.start_date <= day AND er.end_date > day
        AND (er.deleted = FALSE OR er.deleted IS NULL) AND er.status IN ('pending', 'confirmed', 'overdue')
      LEFT JOIN equipment_rental_items eri ON eri.rental_id = er.id AND eri.equipment_id = e.id
      WHERE e.id = $1
      GROUP BY day, e.id
      ORDER BY day
    `, [id, start, end])
    if (!result.rows.length) return NextResponse.json({ error: 'Equipment not found' }, { status: 404 })
    return NextResponse.json({ days: result.rows })
  } catch { return NextResponse.json({ error: 'Unable to load availability calendar' }, { status: 500 }) }
}
