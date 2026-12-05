'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

type Rental = { id: number; invoice_number: string | null; start_date: string; end_date: string; status: string; total_cost: number }

export default function CustomerRentalBillsPage() {
  const [rentals, setRentals] = useState<Rental[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    const token = localStorage.getItem('eventmaster_token')
    if (!token) { setError('Sign in to view rental bills.'); return }
    fetch('/api/user/equipment-rentals', { headers: { Authorization: `Bearer ${token}` } })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Unable to load rentals'); setRentals(data.rentals || []) })
      .catch(reason => setError(reason.message || 'Unable to load rentals'))
  }, [])
  return <main className="container mx-auto max-w-4xl px-4 py-8"><Link href="/dashboard" className="text-sky-700">← Back to dashboard</Link><h1 className="mt-4 text-3xl font-bold">Rental bills</h1><p className="mb-6 text-gray-600">Open a bill and choose Print / Save PDF to keep a copy.</p>{error && <p className="text-red-600">{error}</p>}{!error && rentals.length === 0 && <p>No equipment rentals yet.</p>}<div className="space-y-3">{rentals.map(rental => <article key={rental.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"><div><h2 className="font-semibold">{rental.invoice_number || `Rental #${rental.id}`}</h2><p className="text-sm text-gray-600">{String(rental.start_date).slice(0, 10)} to {String(rental.end_date).slice(0, 10)} · {rental.status} · ₹{Number(rental.total_cost).toLocaleString()}</p></div><Link className="rounded bg-sky-700 px-4 py-2 text-white" href={`/dashboard/rentals/${rental.id}/bill`}>Open bill</Link></article>)}</div></main>
}
