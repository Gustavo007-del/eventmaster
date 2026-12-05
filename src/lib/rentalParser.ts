export type ParsedRentalItem = { equipmentId: number; name: string; quantity: number; dailyRate: number }

const numberWords: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  a: 1, an: 1, single: 1, pair: 2, dozen: 12
}

const monthNumbers: Record<string, string> = {
  jan: '01', january: '01', feb: '02', february: '02', mar: '03', march: '03',
  apr: '04', april: '04', may: '05', jun: '06', june: '06', jul: '07', july: '07',
  aug: '08', august: '08', sep: '09', sept: '09', september: '09', oct: '10',
  october: '10', nov: '11', november: '11', dec: '12', december: '12'
}

// Aliases are deliberately broad because WhatsApp messages rarely match catalog names exactly.
const aliases: Record<string, string[]> = {
  'Premium Chiavari Chairs': ['chiavari', 'chivari', 'chiavari chair', 'chiavari chairs', 'gold chairs', 'wedding chairs', 'chairs'],
  'Professional Sound System': ['sound system', 'sound', 'speaker', 'speakers', 'audio', 'music system', 'mic', 'microphone'],
  'LED Stage Lighting': ['led light', 'led lights', 'led lighting', 'stage light', 'stage lights', 'lighting', 'lights'],
  'Silent Generator': ['generator', 'silent gen', 'power generator', 'genset'],
  'Round Tables': ['round table', 'round tables', 'tables', 'dining table'],
  'Wedding Mandap': ['mandap', 'mandapam', 'wedding stage'],
  'Catering Equipment': ['catering equipment', 'catering set', 'utensils', 'serving equipment'],
  'Photo Booth Setup': ['photo booth', 'photobooth', 'selfie booth']
}

function escapeRegex(value: string) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }

function quantityBefore(text: string, alias: string) {
  const escaped = escapeRegex(alias)
  const match = text.match(new RegExp(`(?:^|\\b)(\\d+|${Object.keys(numberWords).join('|')})\\s*(?:x|nos?|units?|pieces?|pcs?)?\\s*(?:of\\s+)?${escaped}`, 'i'))
  if (!match) {
    const after = text.match(new RegExp(`${escaped}\\s*(?:x|[-:]|nos?|units?|pieces?|pcs?)?\\s*(\\d+|${Object.keys(numberWords).join('|')})\\b`, 'i'))
    if (!after) return 1
    const valueAfter = Number(after[1])
    return Number.isFinite(valueAfter) ? valueAfter : numberWords[after[1].toLowerCase()] || 1
  }
  const value = Number(match[1])
  return Number.isFinite(value) ? value : numberWords[match[1].toLowerCase()] || 1
}

export function parseRentalMessage(message: string, equipment: Array<{ id: number; name: string; daily_rate: number }>): ParsedRentalItem[] {
  const text = message.toLowerCase().replace(/[\n,;|]+/g, ' ')
  const result = new Map<number, ParsedRentalItem>()
  for (const item of equipment) {
    const itemAliases = [item.name, ...(aliases[item.name] || [])].sort((a, b) => b.length - a.length)
    const found = itemAliases.some(alias => text.includes(alias.toLowerCase()))
    if (!found) continue
    const matchedAlias = itemAliases.find(alias => text.includes(alias.toLowerCase())) || item.name
    const quantity = quantityBefore(text, matchedAlias.toLowerCase())
    result.set(item.id, { equipmentId: item.id, name: item.name, quantity, dailyRate: item.daily_rate })
  }
  return Array.from(result.values())
}

export function buildWhatsAppRentalMessage(input: { customerName: string; startDate: string; endDate: string; items: Array<{ name: string; quantity: number }>; totalCost?: number }) {
  const lines = input.items.map(item => `- ${item.quantity} x ${item.name}`)
  return [
    'Hello EventMaster, I want to rent:', ...lines,
    `Customer: ${input.customerName}`, `From: ${input.startDate}`, `To: ${input.endDate}`,
    input.totalCost !== undefined ? `Estimated total: ₹${input.totalCost}` : '',
    'Please confirm availability and final bill.'
  ].filter(Boolean).join('\n')
}

export function buildRentalStatusMessage(input: { event: 'booking' | 'confirmed' | 'reminder' | 'return' | 'overdue' | 'payment'; customerName: string; invoiceNumber?: string; startDate: string; endDate: string; totalCost: number; balance?: number; billUrl?: string; paymentUrl?: string }) {
  const intro = input.event === 'booking' ? 'We received your EventMaster rental request.' : input.event === 'confirmed' ? 'Your EventMaster rental is confirmed.' : input.event === 'reminder' ? 'Reminder: your EventMaster rental is coming up.' : input.event === 'return' ? 'Your EventMaster rental return is due today.' : input.event === 'overdue' ? 'Alert: your EventMaster rental is overdue.' : 'Payment update for your EventMaster rental.'
  return [intro, `Customer: ${input.customerName}`, `Rental period: ${input.startDate} to ${input.endDate}`, input.invoiceNumber ? `Invoice: ${input.invoiceNumber}` : '', `Total: ₹${input.totalCost}`, input.balance !== undefined ? `Balance: ₹${input.balance}` : '', input.billUrl ? `Bill: ${input.billUrl}` : '', input.paymentUrl ? `Pay securely: ${input.paymentUrl}` : '', 'Reply to this message if you need help.'].filter(Boolean).join('\n')
}

export function extractRentalDateRange(message: string) {
  const month = Object.keys(monthNumbers).join('|')
  const dateToken = `(?:\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/-]\\d{1,2}[/-]\\d{4}|\\d{1,2}\\s+(?:${month})(?:\\s+\\d{4})?|(?:${month})\\s+\\d{1,2}(?:,?\\s+\\d{4})?)`
  const match = message.match(new RegExp(`(${dateToken})\\s*(?:to|until|through|[-–—])\\s*(${dateToken})`, 'i'))
  if (!match) return null
  const normalize = (value: string, fallbackYear?: string) => {
    const cleaned = value.trim().replace(',', '')
    if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned
    if (/^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(cleaned)) {
      const [day, monthValue, year] = cleaned.split(/[/-]/)
      return `${year}-${monthValue.padStart(2, '0')}-${day.padStart(2, '0')}`
    }
    const dayFirst = cleaned.match(/^(\d{1,2})\s+([a-z]+)(?:\s+(\d{4}))?$/i)
    const monthFirst = cleaned.match(/^([a-z]+)\s+(\d{1,2})(?:\s+(\d{4}))?$/i)
    const day = dayFirst?.[1] || monthFirst?.[2]
    const monthName = (dayFirst?.[2] || monthFirst?.[1] || '').toLowerCase()
    const year = dayFirst?.[3] || monthFirst?.[3] || fallbackYear || String(new Date().getFullYear())
    if (!day || !monthNumbers[monthName]) return null
    return `${year}-${monthNumbers[monthName]}-${day.padStart(2, '0')}`
  }
  const startDate = normalize(match[1])
  const endDate = normalize(match[2], startDate?.slice(0, 4))
  if (!startDate || !endDate || new Date(`${endDate}T00:00:00Z`) <= new Date(`${startDate}T00:00:00Z`)) return null
  return { startDate, endDate }
}
