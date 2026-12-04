import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'

function isAdmin(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  return Boolean(payload?.role === 'admin')
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  const summary = await db.getRentalPaymentSummary(Number(params.id))
  if (!summary) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
  return NextResponse.json({ summary })
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
  try {
    const body = await req.json()
    if (!['rent', 'deposit', 'refund'].includes(body.paymentKind)) return NextResponse.json({ error: 'Invalid payment kind' }, { status: 400 })
    const rental = await db.recordRentalPayment(Number(params.id), {
      paymentKind: body.paymentKind,
      amount: body.amount,
      provider: body.provider,
      transactionReference: body.transactionReference,
      notes: body.notes,
      refundTarget: body.refundTarget
    })
    if (!rental) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    return NextResponse.json({ rental, summary: await db.getRentalPaymentSummary(Number(params.id)) }, { status: 201 })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to record payment' }, { status: 400 }) }
}
