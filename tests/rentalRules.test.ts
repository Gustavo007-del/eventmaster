import assert from 'node:assert/strict'
import test from 'node:test'
import { parseRentalMessage, extractRentalDateRange } from '../src/lib/rentalParser'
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
})

test('calculates subtotal, capped discount, GST, and total deterministically', () => {
  assert.deepEqual(calculateRentalTotals({ items: [{ dailyRate: 200, quantity: 5 }, { dailyRate: 8000, quantity: 1 }], totalDays: 2, discountAmount: 1000, taxRate: 18 }), { subtotal: 18000, discountAmount: 1000, taxRate: 18, taxAmount: 3060, totalCost: 20060 })
  assert.equal(calculateRentalTotals({ items: [{ dailyRate: 100, quantity: 1 }], totalDays: 1, discountAmount: 500, taxRate: 0 }).discountAmount, 100)
})
