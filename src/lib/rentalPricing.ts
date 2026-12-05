export type RentalPriceItem = { dailyRate: number; quantity: number }

export function calculateRentalTotals(input: { items: RentalPriceItem[]; totalDays: number; discountAmount?: number; taxRate?: number }) {
  const totalDays = Math.max(0, Math.floor(Number(input.totalDays)))
  if (!Number.isFinite(totalDays) || totalDays <= 0) throw new Error('Rental days must be positive')
  const subtotal = input.items.reduce((sum, item) => {
    const dailyRate = Number(item.dailyRate); const quantity = Number(item.quantity)
    if (!Number.isFinite(dailyRate) || dailyRate < 0 || !Number.isFinite(quantity) || quantity <= 0) throw new Error('Invalid rental price item')
    return sum + Math.round(dailyRate * quantity * totalDays)
  }, 0)
  const discountAmount = Math.min(subtotal, Math.max(0, Math.round(Number(input.discountAmount || 0))))
  const taxRate = Math.min(100, Math.max(0, Number(input.taxRate || 0)))
  const taxAmount = Math.round((subtotal - discountAmount) * taxRate / 100)
  return { subtotal, discountAmount, taxRate, taxAmount, totalCost: subtotal - discountAmount + taxAmount }
}
