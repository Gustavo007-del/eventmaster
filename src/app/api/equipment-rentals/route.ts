import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { calculateRentalTotals } from '@/lib/rentalPricing'
import { buildRentalStatusMessage } from '@/lib/rentalParser'
import { sendWhatsAppText } from '@/lib/whatsapp'
import { sendEmail, sendSms, DeliveryResult } from '@/lib/notifications'
import { getRequestPayload } from '@/lib/permissions'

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
    const payload = getRequestPayload(req)
    if (!payload) return NextResponse.json({ error: 'Sign in to rent equipment' }, { status: 401 })
    const { customer, cart, startDate, endDate, specialRequests, couponCode } = await req.json()

    if (!customer?.name || !customer?.email || !cart?.length || !startDate || !endDate) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }
    if (String(customer.email).trim().toLowerCase() !== payload.email.toLowerCase()) return NextResponse.json({ error: 'Use your signed-in email for this rental' }, { status: 403 })
    const taxRate = Number(process.env.RENTAL_TAX_RATE || 0)
    const securityDeposit = Number(process.env.RENTAL_SECURITY_DEPOSIT || 0)
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100 || !Number.isFinite(securityDeposit) || securityDeposit < 0) throw new Error('Rental pricing configuration is invalid')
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
      security_deposit: Math.max(0, securityDeposit),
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
    const message = buildRentalStatusMessage({ event: 'booking', customerName: customer.name, invoiceNumber: rental.invoice_number, startDate, endDate, totalCost: finalTotal, balance: finalTotal })
    const channels: Array<{ name: string; target: string; deliver: () => Promise<DeliveryResult> }> = [
      { name: 'whatsapp', target: recipient, deliver: () => recipient ? sendWhatsAppText(recipient, message) : Promise.resolve({ sent: false, reason: 'Phone number missing' }) },
      { name: 'email', target: customer.email, deliver: () => sendEmail(customer.email, 'EventMaster rental request received', message) },
      { name: 'sms', target: recipient, deliver: () => recipient ? sendSms(recipient, message) : Promise.resolve({ sent: false, reason: 'Phone number missing' }) }
    ]
    for (const channel of channels) {
      try {
        const delivery = await channel.deliver()
        await db.query('INSERT INTO rental_notifications (rental_id, channel, event_type, recipient, message, status, provider_message_id, sent_at) VALUES ($1, $2, \'booking\', $3, $4, $5, $6, CASE WHEN $5 = \'sent\' THEN NOW() ELSE NULL END)', [rental.id, channel.name, channel.target, message, delivery.sent ? 'sent' : 'failed', delivery.messageId || null])
      } catch (notificationError) { console.error(`${channel.name} booking notification failed:`, notificationError) }
    }
    return NextResponse.json({ success: true, rentalId: rental.id, subtotal, discountAmount, taxAmount, totalCost: finalTotal, invoiceNumber: rental.invoice_number })
  } catch (error) {
    console.error('Error creating equipment rental:', error)
    const message = (error as Error).message || 'Server error'
    const conflict = /available for those dates|equipment item not found/i.test(message)
    return NextResponse.json({ error: conflict ? message : 'Server error' }, { status: conflict ? 409 : 500 })
  }
}
