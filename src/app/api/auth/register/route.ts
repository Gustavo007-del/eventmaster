import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, generateToken, isValidEmail, normalizeEmail } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    console.log('📝 Registration request received')

    const { name, email, password, referralCode } = await request.json()

    console.log('Registration attempt:', { name, email })

    // Validate input
    if (!name || !email || !password) {
      console.log('❌ Missing required fields')
      return NextResponse.json(
        { message: 'Name, email, and password are required' },
        { status: 400 }
      )
    }

    if (name.length < 2) {
      console.log('❌ Name too short')
      return NextResponse.json(
        { message: 'Name must be at least 2 characters' },
        { status: 400 }
      )
    }

    if (!isValidEmail(email)) {
      console.log('❌ Invalid email format')
      return NextResponse.json(
        { message: 'Invalid email format' },
        { status: 400 }
      )
    }

    if (password.length < 6) {
      console.log('❌ Password too short')
      return NextResponse.json(
        { message: 'Password must be at least 6 characters' },
        { status: 400 }
      )
    }

    const emailNormalized = normalizeEmail(email)

    // Check if user already exists
    console.log('🔍 Checking if user exists:', emailNormalized)
    const existingUser = await db.getUserByEmail(emailNormalized)
    if (existingUser) {
      console.log('❌ User already exists')
      return NextResponse.json(
        { message: 'User already exists with this email' },
        { status: 409 }
      )
    }

    // Hash password
    console.log('🔒 Hashing password')
    const hashedPassword = await hashPassword(password)

    // Create user (this returns public User without password)
    console.log('👤 Creating user')
    const generatedReferralCode = `EVT${Date.now().toString(36).toUpperCase().slice(-8)}`
    let referredBy: string | undefined
    if (referralCode) {
      const referrer = await db.query('SELECT referral_code FROM users WHERE UPPER(referral_code) = UPPER($1)', [String(referralCode).trim()])
      if (!referrer.rows[0]) return NextResponse.json({ message: 'Invalid referral code' }, { status: 400 })
      referredBy = referrer.rows[0].referral_code
    }
    const user = await db.createUser({
      name: name.trim(),
      email: emailNormalized,
      password: hashedPassword,
      role: 'user',
      referralCode: generatedReferralCode,
      referredBy
    })

    if (referredBy) await db.query('UPDATE users SET loyalty_points = loyalty_points + 100 WHERE referral_code = $1', [referredBy])

    console.log('✅ User created successfully:', user.id)

    // Generate token
    const token = generateToken({
      userId: user.id.toString(),
      email: user.email,
      role: user.role,
    })

    return NextResponse.json({
      user: user,
      token,
      message: 'Registration successful'
    }, { status: 201 })
  } catch (error) {
    console.error('💥 Registration error:', error)
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    )
  }
}
