'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'

type ResourceType = 'venues' | 'vendors' | 'packages'

export default function EventResourcesPage() {
  const [type, setType] = useState<ResourceType>('venues')
  const [items, setItems] = useState<any[]>([])
  const [message, setMessage] = useState('')

  useEffect(() => {
    fetch(`/api/event-resources?type=${type}`)
      .then(response => response.json())
      .then(data => { if (data.error) setMessage(data.error); else { setItems(data.items || []); setMessage('') } })
      .catch(() => setMessage('Unable to load event options'))
  }, [type])

  const details = (item: any) => {
    if (type === 'venues') return <><p className="mt-2 text-gray-600">{item.address || 'Address available on request'}</p><p className="mt-1 text-sm text-gray-500">Capacity: {item.capacity || 'Flexible'} · From ₹{Number(item.price_from || 0).toLocaleString()}</p>{item.amenities?.length > 0 && <p className="mt-3 text-sm text-gray-600">{item.amenities.join(' · ')}</p>}</>
    if (type === 'vendors') return <><p className="mt-2 text-gray-600">{item.category || 'Event vendor'}</p><p className="mt-1 text-sm text-gray-500">Contact our team for availability and pricing.</p></>
    return <><p className="mt-2 capitalize text-sky-700">{item.package_type}</p><p className="mt-1 text-gray-600">{item.description || 'Curated event package'}</p><p className="mt-3 font-semibold">From ₹{Number(item.price_from || 0).toLocaleString()}</p>{item.features?.length > 0 && <p className="mt-2 text-sm text-gray-600">{item.features.join(' · ')}</p>}</>
  }

  return <><Header /><main className="min-h-screen bg-gray-50"><div className="container mx-auto max-w-6xl px-4 py-12"><Link href="/booking" className="text-sky-700">← Start a booking</Link><h1 className="mt-4 text-4xl font-bold text-gray-900">Plan your event</h1><p className="mt-2 mb-8 text-gray-600">Browse venues, vendors, and curated catering or decoration packages.</p><div className="mb-8 flex flex-wrap gap-3">{(['venues', 'vendors', 'packages'] as ResourceType[]).map(option => <button key={option} className={`rounded-lg px-5 py-3 font-semibold ${type === option ? 'bg-sky-700 text-white' : 'border bg-white text-gray-700'}`} onClick={() => setType(option)}>{option === 'packages' ? 'Catering & decoration' : option[0].toUpperCase() + option.slice(1)}</button>)}</div>{message && <p className="rounded-lg bg-red-50 p-4 text-red-700">{message}</p>}<div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{items.length === 0 && !message ? <p className="text-gray-500">No active options have been added yet.</p> : items.map(item => <article className="rounded-2xl bg-white p-5 shadow-sm" key={item.id}><h2 className="text-xl font-semibold text-gray-900">{item.name}</h2>{details(item)}</article>)}</div></div></main><Footer /></>
}
