export type User = { id: number; name: string; email: string; role: 'user' | 'admin' | 'staff' }
export type Booking = { id: number; service_name: string; event_date: string; status: string; total_amount?: number; guests: number }
export type Equipment = { id: number; name: string; description?: string; daily_rate: number; category: string; in_stock: number; maintenance_status?: string }
export type Rental = { id: number; invoice_number?: string; customer_name: string; customer_email: string; customer_phone?: string; start_date: string; end_date: string; total_days: number; total_cost: number; status: string; amount_paid?: number; payment_status?: string; items: Array<{ equipment_id: number; equipment_name: string; quantity: number; unit_price: number; total_price: number }> }
