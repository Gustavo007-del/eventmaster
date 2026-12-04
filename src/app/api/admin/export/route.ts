import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

function csvCell(value: unknown) { return `"${String(value ?? '').replace(/"/g, '""')}"` }

export async function GET(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!hasPermission(payload, 'reports.export')) return NextResponse.json({ error: 'Export permission required' }, { status: 403 })
  const type = new URL(req.url).searchParams.get('type') || 'rentals'
  if (type !== 'rentals') return NextResponse.json({ error: 'Supported export type: rentals' }, { status: 400 })
  const result = await db.query(`SELECT er.id, er.invoice_number, er.customer_name, er.customer_email, er.customer_phone, er.start_date, er.end_date, er.status, er.total_cost, er.amount_paid, er.payment_status, er.damage_fee, er.late_fee, er.created_at FROM equipment_rentals er WHERE er.deleted = FALSE OR er.deleted IS NULL ORDER BY er.created_at DESC`)
  const headers = ['id', 'invoice_number', 'customer_name', 'customer_email', 'customer_phone', 'start_date', 'end_date', 'status', 'total_cost', 'amount_paid', 'payment_status', 'damage_fee', 'late_fee', 'created_at']
  const csv = [headers.join(','), ...result.rows.map(row => headers.map(header => csvCell(row[header])).join(','))].join('\n')
  return new NextResponse(csv, { status: 200, headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="eventmaster-rentals.csv"' } })
}
