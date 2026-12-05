import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { calculateRentalTotals } from '@/lib/rentalPricing'
import { buildRentalStatusMessage } from '@/lib/rentalParser'
import { sendWhatsAppText } from '@/lib/whatsapp'

// Fetch equipment list
export async function GET() {
  try {
    const equipments = await db.getAllEquipments()
    return NextResponse.json({ equipments })
  } catch (error) {
    console.error('Error fetching equipments:', error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

// Handle rental booking
export async function POST(req: NextRequest) {
  try {
    const { customer, cart, startDate, endDate, totalDays, totalCost, specialRequests, securityDeposit, couponCode, taxRate } = await req.json()

    if (!customer?.name || !customer?.email || !cart?.length || !startDate || !endDate) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }
    const start = new Date(startDate); const end = new Date(endDate)
    const calculatedDays = Math.ceil((end.getTime() - start.getTime()) / 86400000)
    if (!Number.isFinite(calculatedDays) || calculatedDays <= 0) return NextResponse.json({ error: 'Invalid rental dates' }, { status: 400 })
    const equipment = await db.getAllEquipments(startDate, endDate)
    const byId = new Map(equipment.map(item => [Number(item.id), item]))
    const priceItems: Array<{ dailyRate: number; quantity: number }> = []
    for (const item of cart) {
      const catalogItem = byId.get(Number(item.id))
      const quantity = Number(item.quantity)
      if (!catalogItem || !Number.isInteger(quantity) || quantity <= 0) return NextResponse.json({ error: 'Invalid equipment or quantity' }, { status: 400 })
      if (quantity > Number(catalogItem.in_stock)) return NextResponse.json({ error: `${catalogItem.name} has only ${catalogItem.in_stock} available` }, { status: 409 })
      priceItems.push({ dailyRate: Number(catalogItem.daily_rate), quantity })
    }

    const coupon = couponCode ? await db.getCouponByCode(couponCode) : null
    if (couponCode && !coupon) return NextResponse.json({ error: 'Invalid or expired coupon' }, { status: 400 })
    const preliminary = calculateRentalTotals({ items: priceItems, totalDays: calculatedDays, taxRate })
    const couponDiscount = coupon ? coupon.discount_type === 'percentage' ? Math.min(preliminary.subtotal, Math.round(preliminary.subtotal * Number(coupon.discount_value) / 100)) : Math.min(preliminary.subtotal, Number(coupon.discount_value)) : 0
    const totals = calculateRentalTotals({ items: priceItems, totalDays: calculatedDays, discountAmount: couponDiscount, taxRate })
    const { subtotal, discountAmount, taxRate: normalizedTaxRate, taxAmount, totalCost: finalTotal } = totals
    const rental = await db.createEquipmentRentalWithItems({
      customer_name: customer.name,
      customer_email: customer.email,
      customer_phone: customer.phone || '',
      start_date: startDate,
      end_date: endDate,
      total_days: calculatedDays,
      total_cost: finalTotal,
      special_requests: specialRequests || '',
      security_deposit: Number(securityDeposit || 0),
      subtotal,
      discount_code: coupon?.code,
      discount_amount: discountAmount,
      tax_rate: normalizedTaxRate,
      tax_amount: taxAmount
    }, cart.map((item: any) => {
      const catalogItem = byId.get(Number(item.id))!
      return { equipment_id: Number(item.id), quantity: Number(item.quantity), unit_price: Number(catalogItem.daily_rate), total_price: Number(catalogItem.daily_rate) * Number(item.quantity) * calculatedDays }
    }))

    if (coupon) await db.incrementCouponUsage(coupon.code)
    const recipient = String(customer.phone || '').replace(/\D/g, '')
    if (recipient) {
      const message = buildRentalStatusMessage({ event: 'booking', customerName: customer.name, invoiceNumber: rental.invoice_number, startDate, endDate, totalCost: finalTotal, balance: finalTotal })
      try {
        const delivery = await sendWhatsAppText(recipient, message)
        await db.query('INSERT INTO rental_notifications (rental_id, channel, event_type, recipient, message, status, provider_message_id, sent_at) VALUES ($1, \'whatsapp\', \'booking\', $2, $3, $4, $5, CASE WHEN $4 = \'sent\' THEN NOW() ELSE NULL END)', [rental.id, recipient, message, delivery.sent ? 'sent' : 'failed', delivery.messageId || null])
      } catch (notificationError) {
        console.error('Booking notification failed:', notificationError)
      }
    }
    return NextResponse.json({ success: true, rentalId: rental.id, subtotal, discountAmount, taxAmount, totalCost: finalTotal, invoiceNumber: rental.invoice_number })
  } catch (error) {
    console.error('Error creating equipment rental:', error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
