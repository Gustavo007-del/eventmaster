import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyTokenFromHeader } from '@/lib/auth'
import { parseRentalMessage } from '@/lib/rentalParser'
import { hasPermission } from '@/lib/permissions'
import { calculateRentalTotals } from '@/lib/rentalPricing'

export async function POST(req: NextRequest) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const payload = token ? verifyTokenFromHeader(token) : null
  if (!hasPermission(payload, 'rentals.write')) return NextResponse.json({ error: 'Rental write permission required' }, { status: 403 })
  try {
    const { message, customer, startDate, endDate, specialRequests, securityDeposit, couponCode, taxRate } = await req.json()
    if (!message || !customer?.name || !customer?.email || !startDate || !endDate) {
      return NextResponse.json({ error: 'Message, customer, and rental dates are required' }, { status: 400 })
    }
    const start = new Date(startDate); const end = new Date(endDate)
    const totalDays = Math.ceil((end.getTime() - start.getTime()) / 86400000)
    if (!Number.isFinite(totalDays) || totalDays <= 0) return NextResponse.json({ error: 'Invalid rental dates' }, { status: 400 })
    const equipment = await db.getAllEquipments(startDate, endDate)
    const parsed = parseRentalMessage(message, equipment)
    if (!parsed.length) return NextResponse.json({ error: 'No known equipment names were found in the message' }, { status: 400 })
    const priceItems = parsed.map(item => ({ dailyRate: item.dailyRate, quantity: item.quantity }))
    const preliminary = calculateRentalTotals({ items: priceItems, totalDays, taxRate })
    const coupon = couponCode ? await db.getCouponByCode(couponCode) : null
    if (couponCode && !coupon) return NextResponse.json({ error: 'Invalid or expired coupon' }, { status: 400 })
    const couponDiscount = coupon ? coupon.discount_type === 'percentage' ? Math.min(preliminary.subtotal, Math.round(preliminary.subtotal * Number(coupon.discount_value) / 100)) : Math.min(preliminary.subtotal, Number(coupon.discount_value)) : 0
    const { subtotal, discountAmount, taxRate: normalizedTaxRate, taxAmount, totalCost } = calculateRentalTotals({ items: priceItems, totalDays, discountAmount: couponDiscount, taxRate })
    const rental = await db.createEquipmentRentalWithItems({ customer_name: customer.name, customer_email: customer.email, customer_phone: customer.phone || '', start_date: startDate, end_date: endDate, total_days: totalDays, total_cost: totalCost, special_requests: specialRequests || message, security_deposit: Number(securityDeposit || 0), subtotal, discount_code: coupon?.code, discount_amount: discountAmount, tax_rate: normalizedTaxRate, tax_amount: taxAmount }, parsed.map(item => ({ equipment_id: item.equipmentId, quantity: item.quantity, unit_price: item.dailyRate, total_price: item.dailyRate * item.quantity * totalDays })))
    if (coupon) await db.incrementCouponUsage(coupon.code)
    return NextResponse.json({ rentalId: rental.id, parsed, subtotal, discountAmount, taxAmount, totalCost, invoiceNumber: rental.invoice_number }, { status: 201 })
  } catch (error) {
    const message = (error as Error).message || 'Unable to create rental from message'
    const conflict = /available for those dates|equipment item not found/i.test(message)
    return NextResponse.json({ error: message }, { status: conflict ? 409 : 500 })
  }
}
