import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

function payloadFor(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  return token ? verifyTokenFromHeader(token) : null
}

async function canAccess(req: NextRequest, rentalId: number) {
  const payload = payloadFor(req)
  if (!payload) return { payload: null, rental: null }
  const rental = await db.getEquipmentRentalById(rentalId)
  const owner = rental && rental.customer_email.toLowerCase() === payload.email.toLowerCase()
  const staff = hasPermission(payload, 'rentals.read')
  return { payload, rental: rental && (owner || staff) ? rental : null }
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { payload, rental } = await canAccess(req, Number(params.id))
    if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    if (!rental) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    const result = await db.query('SELECT id, rental_id, signer_name, signer_email, agreement_text, created_at FROM rental_signatures WHERE rental_id = $1 ORDER BY created_at DESC', [rental.id])
    return NextResponse.json({ signatures: result.rows })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to load signatures' }, { status: 500 }) }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { payload, rental } = await canAccess(req, Number(params.id))
    if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    if (!rental) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    const body = await req.json()
    const signatureData = String(body.signatureData || '')
    const agreementText = String(body.agreementText || '').trim()
    const signerName = String(body.signerName || rental.customer_name).trim()
    if (!signatureData || !agreementText || !signerName) return NextResponse.json({ error: 'Signature, agreement, and signer name are required' }, { status: 400 })
    if (signatureData.length > 2_000_000 || agreementText.length > 20_000) return NextResponse.json({ error: 'Signature or agreement is too large' }, { status: 413 })
    const result = await db.query('INSERT INTO rental_signatures (rental_id, signer_user_id, signer_name, signer_email, signature_data, agreement_text, ip_address) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, rental_id, signer_name, signer_email, agreement_text, created_at', [rental.id, Number(payload.userId) || null, signerName, body.signerEmail || rental.customer_email, signatureData, agreementText, req.headers.get('x-forwarded-for') || null])
    await db.writeAuditLog({ actorUserId: Number(payload.userId), action: 'rental.signature.created', entityType: 'equipment_rental', entityId: rental.id, details: { signatureId: result.rows[0].id } })
    return NextResponse.json({ signature: result.rows[0] }, { status: 201 })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to save signature' }, { status: 400 }) }
}
