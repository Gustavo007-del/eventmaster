import assert from 'node:assert/strict'
import test from 'node:test'
import { parseRentalMessage, extractRentalDateRange, buildRentalStatusMessage } from '../src/lib/rentalParser'
import { calculateRentalTotals } from '../src/lib/rentalPricing'

const catalog = [
  { id: 1, name: 'Premium Chiavari Chairs', daily_rate: 200 },
  { id: 2, name: 'Professional Sound System', daily_rate: 8000 },
  { id: 3, name: 'Wedding Mandap', daily_rate: 25000 }
]

test('parses aliases and quantities from varied rental wording', () => {
  const result = parseRentalMessage('Please reserve 25 gold chairs, 2 speakers and one mandapam', catalog)
  assert.deepEqual(result.map(item => [item.equipmentId, item.quantity]), [[1, 25], [2, 2], [3, 1]])
})

test('extracts ISO and day-month date ranges', () => {
  assert.deepEqual(extractRentalDateRange('from 2026-04-10 to 2026-04-12'), { startDate: '2026-04-10', endDate: '2026-04-12' })
  assert.deepEqual(extractRentalDateRange('10/04/2026 until 12/04/2026'), { startDate: '2026-04-10', endDate: '2026-04-12' })
  assert.deepEqual(extractRentalDateRange('from 10 April 2026 through 12 April 2026'), { startDate: '2026-04-10', endDate: '2026-04-12' })
  const year = new Date().getFullYear()
  assert.deepEqual(extractRentalDateRange('June 1 to June 4'), { startDate: `${year}-06-01`, endDate: `${year}-06-04` })
})

test('calculates subtotal, capped discount, GST, and total deterministically', () => {
  assert.deepEqual(calculateRentalTotals({ items: [{ dailyRate: 200, quantity: 5 }, { dailyRate: 8000, quantity: 1 }], totalDays: 2, discountAmount: 1000, taxRate: 18 }), { subtotal: 18000, discountAmount: 1000, taxRate: 18, taxAmount: 3060, totalCost: 20060 })
  assert.equal(calculateRentalTotals({ items: [{ dailyRate: 100, quantity: 1 }], totalDays: 1, discountAmount: 500, taxRate: 0 }).discountAmount, 100)
})

test('builds customer notifications with invoice, balance, and payment link', () => {
  const message = buildRentalStatusMessage({ event: 'payment', customerName: 'Asha', invoiceNumber: 'EM-001001', startDate: '2026-04-10', endDate: '2026-04-12', totalCost: 20060, balance: 10060, paymentUrl: 'https://pay.example.test/checkout' })
  assert.match(message, /Payment update/)
  assert.match(message, /Invoice: EM-001001/)
  assert.match(message, /Balance: ₹10060/)
  assert.match(message, /Pay securely: https:\/\/pay\.example\.test\/checkout/)
})
