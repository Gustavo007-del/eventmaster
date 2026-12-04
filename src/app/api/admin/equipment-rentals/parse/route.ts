import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { parseRentalMessage } from '@/lib/rentalParser'

export async function POST(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!payload || payload.role !== 'admin') return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const { message } = await req.json()
    if (typeof message !== 'string' || !message.trim()) return NextResponse.json({ error: 'Message is required' }, { status: 400 })
    const equipment = await db.getAllEquipments()
    return NextResponse.json({ items: parseRentalMessage(message, equipment), message: 'Parsed successfully' })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to parse message' }, { status: 500 }) }
}
