"use client"

import { useEffect, useState } from 'react'

export function Testimonials() {
  const [reviews, setReviews] = useState<Array<{ id: number; rating: number; comment: string; user_name?: string; event_type?: string }>>([])
  useEffect(() => { fetch('/api/reviews').then(response => response.json()).then(data => setReviews(data.reviews || [])).catch(() => undefined) }, [])
  return (
    <section className="py-16 bg-white">
      <div className="container mx-auto px-4">
        <div className="text-center">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">Happy Clients</h2>
          <p className="text-xl text-gray-600">Trusted by thousands</p>
        </div>
        {reviews.length > 0 && <div className="mt-10 grid gap-5 md:grid-cols-3">{reviews.slice(0, 6).map(review => <article className="rounded-2xl border border-gray-100 bg-gray-50 p-5" key={review.id}><div className="text-amber-500">{'★'.repeat(Math.max(1, Math.min(5, review.rating)))}</div><p className="mt-3 text-gray-700">“{review.comment}”</p><p className="mt-4 text-sm font-semibold text-gray-900">{review.user_name || 'Verified client'}</p>{review.event_type && <p className="text-xs text-gray-500">{review.event_type}</p>}</article>)}</div>}
      </div>
    </section>
  )
}
