import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
    const payload = token ? verifyTokenFromHeader(token) : null
    if (!payload) return NextResponse.json({ message: 'Invalid or missing token' }, { status: 401 })

    const user = await db.getUserById(payload.userId)
    if (!user) return NextResponse.json({ message: 'User not found' }, { status: 401 })
    return NextResponse.json({ user })
  } catch (error) {
    console.error('Auth verification error:', error)
    return NextResponse.json({ message: 'Unable to verify session' }, { status: 500 })
  }
}
