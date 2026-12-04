import { NextRequest } from 'next/server'
import { JWTPayload, verifyTokenFromHeader } from '@/lib/auth'

export function getRequestPayload(req: NextRequest): JWTPayload | null {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  return token ? verifyTokenFromHeader(token) : null
}

export function hasPermission(payload: JWTPayload | null, permission: string) {
  if (!payload) return false
  if (payload.role === 'admin') return true
  if (payload.role !== 'staff') return false
  const permissions = (payload as JWTPayload & { permissions?: Record<string, boolean> }).permissions || {}
  return permissions[permission] === true
}
