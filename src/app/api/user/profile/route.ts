import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

async function currentUser(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  return payload ? db.getUserById(payload.userId) : null
}

export async function GET(req: NextRequest) {
  const user = await currentUser(req)
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  return NextResponse.json({ user })
}

export async function PATCH(req: NextRequest) {
  try {
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
    const payload = token ? verifyTokenFromHeader(token) : null
    if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    const data = await req.json()
    const name = typeof data.name === 'string' ? data.name.trim() : ''
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : ''
    if (name.length < 2 || !email) return NextResponse.json({ error: 'Name and email are required' }, { status: 400 })
    const user = await db.updateUser(payload.userId, { name, email, phone: data.phone || '', address: data.address || '' } as any)
    return NextResponse.json({ user })
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message || 'Unable to update profile' }, { status: 500 })
  }
}
