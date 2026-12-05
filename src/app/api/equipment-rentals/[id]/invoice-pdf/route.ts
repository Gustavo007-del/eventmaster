import { NextRequest, NextResponse } from 'next/server'
import { getRequestPayload, hasPermission } from '@/lib/permissions'
import { db } from '@/lib/db'
import { renderInvoicePdf } from '@/lib/invoicePdf'

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const payload = getRequestPayload(req)
  if (!payload) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const id = Number(params.id)
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: 'Invalid rental id' }, { status: 400 })
  const rental = await db.getEquipmentRentalById(id)
  if (!rental || (!hasPermission(payload, 'rentals.read') && rental.customer_email.toLowerCase() !== payload.email.toLowerCase())) return NextResponse.json({ error: 'Rental not found' }, { status: 404 })
  const pdf = renderInvoicePdf(rental)
  const filename = (rental.invoice_number || `EM-${id}`).replace(/[^a-zA-Z0-9-]/g, '')
  return new NextResponse(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${filename}.pdf"`, 'Cache-Control': 'private, no-store' } })
}
