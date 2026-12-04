type CheckoutResult = { provider: string; id?: string; url?: string; amount: number; status: string }

export async function createPaymentCheckout(input: { provider: 'razorpay' | 'stripe'; amount: number; currency?: string; receipt: string; description: string; customerEmail?: string }): Promise<CheckoutResult> {
  const amount = Math.round(Number(input.amount))
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Checkout amount must be positive')
  if (input.provider === 'razorpay') {
    const keyId = process.env.RAZORPAY_KEY_ID
    const secret = process.env.RAZORPAY_KEY_SECRET
    if (!keyId || !secret) throw new Error('Razorpay is not configured')
    const auth = Buffer.from(`${keyId}:${secret}`).toString('base64')
    const response = await fetch('https://api.razorpay.com/v1/orders', { method: 'POST', headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ amount: amount * 100, currency: input.currency || 'INR', receipt: input.receipt, notes: { description: input.description } }) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error?.description || 'Unable to create Razorpay order')
    return { provider: 'razorpay', id: data.id, amount, status: data.status }
  }

  const secret = process.env.STRIPE_SECRET_KEY
  if (!secret) throw new Error('Stripe is not configured')
  const params = new URLSearchParams({ mode: 'payment', success_url: `${process.env.NEXT_PUBLIC_APP_URL || ''}/payment/success?session_id={CHECKOUT_SESSION_ID}`, cancel_url: `${process.env.NEXT_PUBLIC_APP_URL || ''}/payment/cancelled`, 'line_items[0][quantity]': '1', 'line_items[0][price_data[currency]]': (input.currency || 'inr').toLowerCase(), 'line_items[0][price_data[product_data][name]]': input.description, 'line_items[0][price_data[unit_amount]]': String(amount * 100) })
  if (input.customerEmail) params.set('customer_email', input.customerEmail)
  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: params })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error?.message || 'Unable to create Stripe checkout')
  return { provider: 'stripe', id: data.id, url: data.url, amount, status: data.payment_status || 'open' }
}
