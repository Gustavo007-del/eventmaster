import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

const tables: Record<string, string> = { venues: 'venues', vendors: 'vendors', packages: 'event_packages' }

export async function GET(req: NextRequest) {
  const type = new URL(req.url).searchParams.get('type') || 'venues'
  const table = tables[type]
  if (!table) return NextResponse.json({ error: 'type must be venues, vendors, or packages' }, { status: 400 })
  const result = await db.query(`SELECT * FROM ${table} WHERE active = TRUE ORDER BY created_at DESC`)
  return NextResponse.json({ items: result.rows })
}
