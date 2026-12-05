type Invoice = {
  invoice_number?: string; id: number; customer_name: string; customer_email: string;
  start_date: string; end_date: string; subtotal: number; discount_amount: number;
  tax_rate: number; tax_amount: number; total_cost: number; damage_fee: number;
  late_fee: number; amount_paid: number; security_deposit: number; deposit_paid: number;
  items: Array<{ equipment_name: string; quantity: number; unit_price: number; total_price: number }>
}

const clean = (value: unknown) => String(value ?? '').normalize('NFKD').replace(/[^\x20-\x7e]/g, '?').replace(/[\\()]/g, '\\$&')
const money = (value: unknown) => `INR ${Number(value || 0).toLocaleString('en-IN')}`
const date = (value: unknown) => String(value ?? '').slice(0, 10)

export function renderInvoicePdf(invoice: Invoice): Buffer {
  const lines = [
    ['EventMaster', 20], ['EQUIPMENT RENTAL INVOICE', 12],
    [`Invoice: ${invoice.invoice_number || `EM-${invoice.id}`}`, 11],
    [`Customer: ${invoice.customer_name}`, 11], [`Email: ${invoice.customer_email}`, 10],
    [`Rental: ${date(invoice.start_date)} to ${date(invoice.end_date)}`, 10],
    ['ITEMS', 12],
    ...invoice.items.map(item => [`${item.quantity} x ${item.equipment_name}  @ ${money(item.unit_price)}/day  = ${money(item.total_price)}`, 10] as [string, number]),
    ['TOTALS', 12], [`Subtotal: ${money(invoice.subtotal)}`, 10],
    [`Discount: -${money(invoice.discount_amount)}`, 10],
    [`GST (${Number(invoice.tax_rate || 0)}%): ${money(invoice.tax_amount)}`, 10],
    [`Rental total: ${money(invoice.total_cost)}`, 11],
    [`Damage charge: ${money(invoice.damage_fee)}`, 10],
    [`Late fee: ${money(invoice.late_fee)}`, 10],
    [`Paid: ${money(invoice.amount_paid)}`, 10],
    [`Balance: ${money(Math.max(0, Number(invoice.total_cost || 0) + Number(invoice.damage_fee || 0) + Number(invoice.late_fee || 0) - Number(invoice.amount_paid || 0)))}`, 11],
    [`Security deposit: ${money(invoice.security_deposit)} (paid ${money(invoice.deposit_paid)})`, 10]
  ] as Array<[string, number]>
  const pages: string[] = []
  for (let index = 0; index < lines.length; index += 42) {
    const content = lines.slice(index, index + 42).map(([line, size], row) => `BT /F1 ${size} Tf 50 ${790 - row * 17} Td (${clean(line).slice(0, 150)}) Tj ET`).join('\n')
    pages.push(content)
  }
  const objects: string[] = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
  const kids: number[] = []
  for (const page of pages) {
    const pageId = objects.length + 1
    const contentId = pageId + 1
    kids.push(pageId)
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`)
    objects.push(`<< /Length ${Buffer.byteLength(page, 'ascii')} >>\nstream\n${page}\nendstream`)
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.map(id => `${id} 0 R`).join(' ')}] /Count ${kids.length} >>`
  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  for (let i = 0; i < objects.length; i++) { offsets.push(Buffer.byteLength(pdf, 'ascii')); pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n` }
  const xref = Buffer.byteLength(pdf, 'ascii')
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(pdf, 'ascii')
}
