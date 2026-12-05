import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

export async function POST(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token || !verifyTokenFromHeader(token)) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  try {
    const form = await req.formData()
    const rentalId = Number(form.get('rentalId'))
    const photo = form.get('photo')
    if (!rentalId || !(photo instanceof File)) return NextResponse.json({ error: 'rentalId and photo are required' }, { status: 400 })
    const rental = await db.getEquipmentRentalById(rentalId)
    const payload = verifyTokenFromHeader(token)
    if (!rental || (!payload || !hasPermission(payload, 'rentals.write') && rental.customer_email.toLowerCase() !== payload.email.toLowerCase())) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type || 'image/jpeg')) return NextResponse.json({ error: 'Only JPEG, PNG, or WebP photos are allowed' }, { status: 415 })
    const bytes = Buffer.from(await photo.arrayBuffer())
    if (bytes.length > 8 * 1024 * 1024) return NextResponse.json({ error: 'Photo is too large' }, { status: 413 })
    const result = await db.query('INSERT INTO rental_return_photos (rental_id, file_name, mime_type, photo_data) VALUES ($1, $2, $3, $4) RETURNING id, created_at', [rentalId, photo.name, photo.type || 'image/jpeg', bytes.toString('base64')])
    return NextResponse.json({ photo: result.rows[0] }, { status: 201 })
  } catch (error) { return NextResponse.json({ error: (error as Error).message || 'Unable to save photo' }, { status: 400 }) }
}
