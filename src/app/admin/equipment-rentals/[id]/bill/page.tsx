'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'

export default function RentalBillPage() {
  const params = useParams<{ id: string }>()
  const [bill, setBill] = useState<any>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    fetch(`/api/admin/equipment-rentals/${params.id}/bill`, { headers: { Authorization: `Bearer ${localStorage.getItem('eventmaster_token')}` } })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error); setBill(data.bill) })
      .catch(error => setError(error.message || 'Unable to load bill'))
  }, [params.id])
  const downloadPdf = async () => {
    const response = await fetch(`/api/equipment-rentals/${params.id}/invoice-pdf`, { headers: { Authorization: `Bearer ${localStorage.getItem('eventmaster_token')}` } })
    if (!response.ok) { setError('Unable to download invoice PDF'); return }
    const url = URL.createObjectURL(await response.blob())
    const anchor = document.createElement('a')
    anchor.href = url; anchor.download = `${bill.invoice_number || `EM-${params.id}`}.pdf`; anchor.click()
    URL.revokeObjectURL(url)
  }
  if (error) return <main className="p-8 text-red-600">{error}</main>
  if (!bill) return <main className="p-8">Loading bill...</main>
  return <main className="max-w-3xl mx-auto p-8 bg-white min-h-screen text-gray-900">
    <div className="flex justify-between items-start border-b pb-6 mb-6"><div><h1 className="text-3xl font-bold">EventMaster</h1><p className="text-gray-500">Equipment Rental Bill</p></div><div className="text-right"><p className="font-semibold">Bill #{bill.billNumber}</p><p className="text-sm text-gray-500">{new Date(bill.issuedAt).toLocaleDateString()}</p></div></div>
    <div className="grid grid-cols-2 gap-4 mb-8"><div><p className="text-xs uppercase text-gray-500">Customer</p><p className="font-semibold">{bill.customer_name}</p><p>{bill.customer_email}</p><p>{bill.customer_phone}</p></div><div><p className="text-xs uppercase text-gray-500">Rental period</p><p>{new Date(bill.start_date).toLocaleDateString()} - {new Date(bill.end_date).toLocaleDateString()}</p><p>{bill.total_days} day(s)</p><p className="capitalize">Status: {bill.status}</p></div></div>
    <table className="w-full mb-6"><thead><tr className="border-b text-left"><th className="py-3">Item</th><th>Qty</th><th>Rate/day</th><th className="text-right">Amount</th></tr></thead><tbody>{bill.items.map((item: any) => <tr className="border-b" key={`${item.equipment_id}-${item.quantity}`}><td className="py-3">{item.equipment_name}</td><td>{item.quantity}</td><td>₹{Number(item.unit_price).toLocaleString()}</td><td className="text-right">₹{Number(item.total_price).toLocaleString()}</td></tr>)}</tbody></table>
    <div className="border-t pt-4 space-y-2">{Number(bill.subtotal || 0) > 0 && <div className="flex justify-end text-sm">Subtotal: ₹{Number(bill.subtotal).toLocaleString()}</div>}{Number(bill.discount_amount || 0) > 0 && <div className="flex justify-end text-sm">Discount{bill.discount_code ? ` (${bill.discount_code})` : ''}: -₹{Number(bill.discount_amount).toLocaleString()}</div>}{Number(bill.tax_amount || 0) > 0 && <div className="flex justify-end text-sm">GST ({bill.tax_rate}%): ₹{Number(bill.tax_amount).toLocaleString()}</div>}<div className="flex justify-end text-xl font-bold">Rental total: ₹{Number(bill.total_cost).toLocaleString()}</div>{bill.paymentSummary && <><div className="flex justify-end text-sm">Paid: ₹{Number(bill.paymentSummary.rentPaid).toLocaleString()}</div><div className="flex justify-end text-sm font-semibold">Balance: ₹{Number(bill.paymentSummary.rentBalance).toLocaleString()}</div>{Number(bill.paymentSummary.depositDue) > 0 && <div className="flex justify-end text-sm">Security deposit: ₹{Number(bill.paymentSummary.depositDue).toLocaleString()} (paid ₹{Number(bill.paymentSummary.depositPaid).toLocaleString()})</div>}</>}</div>
    <div className="mt-10 flex gap-3 print:hidden"><button className="rounded bg-sky-600 text-white px-5 py-2" onClick={downloadPdf}>Download PDF</button><button className="rounded border px-5 py-2" onClick={() => window.print()}>Print</button><button className="rounded border px-5 py-2" onClick={() => window.history.back()}>Back</button></div>
  </main>
}
