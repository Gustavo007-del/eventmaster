import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET() {
  const started = Date.now()
  try {
    await db.query('SELECT 1')
    return NextResponse.json({ status: 'ok', database: 'ok', latencyMs: Date.now() - started, timestamp: new Date().toISOString() }, { status: 200 })
  } catch {
    return NextResponse.json({ status: 'degraded', database: 'unavailable', latencyMs: Date.now() - started, timestamp: new Date().toISOString() }, { status: 503 })
  }
}
