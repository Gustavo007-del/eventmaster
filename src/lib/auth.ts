import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'

function jwtSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret || secret === 'fallback-secret-key') throw new Error('JWT_SECRET must be configured')
  return secret
}

export interface JWTPayload {
  userId: string
  email: string
  role: string
  permissions?: Record<string, boolean>
  iat?: number
  exp?: number
}

// Generate JWT token
export function generateToken(payload: Omit<JWTPayload, 'iat' | 'exp'>): string {
  return jwt.sign(payload, jwtSecret(), { expiresIn: '7d' })
}

// Verify JWT token
export function verifyToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, jwtSecret()) as JWTPayload
  } catch (error) {
    console.error('Token verification failed:', error)
    return null
  }
}

// Hash password
export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 12
  return bcrypt.hash(password, saltRounds)
}

// Compare password
export async function comparePassword(password: string, hashedPassword: string): Promise<boolean> {
  try {
    return await bcrypt.compare(password, hashedPassword)
  } catch (error) {
    console.error('Password comparison failed:', error)
    return false
  }
}

// Get token from request headers
export function getTokenFromRequest(request: Request): string | null {
  const authHeader = request.headers.get('authorization')
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7)
  }
  return null
}

// Validate email format
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

// Normalize email (lowercase and trim)
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}
export function verifyTokenFromHeader(token: string) {
  try {
    return jwt.verify(token, jwtSecret()) as {
      userId: string
      email: string
      role: string
      permissions?: Record<string, boolean>
    }
  } catch {
    return null
  }
}
