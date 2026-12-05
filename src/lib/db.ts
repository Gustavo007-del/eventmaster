import { Pool } from 'pg'
import { User, Booking, DatabaseUser } from '@/types'
// PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
})

// Test database connection
export async function testConnection() {
  try {
    const client = await pool.connect()
    const result = await client.query('SELECT NOW()')
    client.release()
    console.log('✅ Database connected successfully at:', result.rows[0].now)
    return true
  } catch (error) {
    console.error('❌ Database connection failed:', error)
    return false
  }
}

// User database operations
export const db = {
  // Get user by email (returns DatabaseUser with password)
  async getUserByEmail(email: string): Promise<DatabaseUser | null> {
    try {
      const result = await pool.query('SELECT * FROM users WHERE email = $1', [email])
      return result.rows[0] || null
    } catch (error) {
      console.error('Error getting user by email:', error)
      throw error
    }
  },

  // Get user by ID (returns public User without password)
  async getUserById(id: string | number): Promise<User | null> {
    try {
      const result = await pool.query(
        'SELECT id, name, email, role, phone, address, created_at, updated_at FROM users WHERE id = $1',
        [id]
      )
      return result.rows[0] || null
    } catch (error) {
      console.error('Error getting user by ID:', error)
      throw error
    }
  },

  // Create new user (returns public User without password)
  async createUser(userData: { name: string; email: string; password: string; role?: string; referralCode?: string; referredBy?: string }): Promise<User> {
    try {
      const { name, email, password, role = 'user' } = userData
      const result = await pool.query(
        'INSERT INTO users (name, email, password, role, referral_code, referred_by, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW()) RETURNING id, name, email, role, referral_code, loyalty_points, created_at, updated_at',
        [name, email, password, role, userData.referralCode || null, userData.referredBy || null]
      )
      return result.rows[0]
    } catch (error) {
      console.error('Error creating user:', error)
      throw error
    }
  },

  // Update user (returns public User without password)
  async updateUser(id: string | number, userData: Partial<Omit<User, 'id'>>): Promise<User | null> {
    try {
      const fields = []
      const values = []
      let paramCount = 1

      Object.entries(userData).forEach(([key, value]) => {
        if (key !== 'id' && value !== undefined) {
          fields.push(`${key} = $${paramCount}`)
          values.push(value)
          paramCount++
        }
      })

      if (fields.length === 0) return null

      fields.push(`updated_at = NOW()`)
      values.push(id)

      const query = `UPDATE users SET ${fields.join(', ')} WHERE id = $${paramCount} RETURNING id, name, email, role, created_at, updated_at`
      const result = await pool.query(query, values)
      return result.rows[0] || null
    } catch (error) {
      console.error('Error updating user:', error)
      throw error
    }
  },

  // Get all users (returns public Users without passwords)
  async getAllUsers(): Promise<User[]> {
    try {
      const result = await pool.query('SELECT id, name, email, role, phone, address, created_at, updated_at FROM users ORDER BY created_at DESC')
      return result.rows
    } catch (error) {
      console.error('Error getting all users:', error)
      throw error
    }
  },

  // Get user count
  async getUserCount(): Promise<number> {
    try {
      const result = await pool.query('SELECT COUNT(*) as count FROM users')
      return parseInt(result.rows[0].count)
    } catch (error) {
      console.error('Error getting user count:', error)
      throw error
    }
  },

  // Booking operations
  async createBooking(bookingData: Omit<Booking, 'id' | 'created_at' | 'updated_at'>): Promise<Booking> {
    try {
      const {
        user_id,
        service_name,
        event_date,
        status = 'pending',
        total_amount,
        event_type,
        guests,
        message
      } = bookingData

      const result = await pool.query(
        'INSERT INTO bookings (user_id, service_name, event_date, status, total_amount, event_type, guests, message, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW()) RETURNING *',
        [user_id, service_name, event_date, status, total_amount, event_type, guests, message]
      )
      return result.rows[0]
    } catch (error) {
      console.error('Error creating booking:', error)
      throw error
    }
  },

  // Get bookings by user
  async getBookingsByUser(userId: string | number): Promise<Booking[]> {
    try {
      const result = await pool.query(
        'SELECT * FROM bookings WHERE user_id = $1 AND (deleted = FALSE OR deleted IS NULL) ORDER BY created_at DESC', 
        [userId]
      )
      return result.rows
    } catch (error) {
      console.error('Error getting bookings by user:', error)
      throw error
    }
  },

  // Get all bookings (admin) - Updated to exclude deleted bookings
  async getAllBookings(): Promise<Booking[]> {
    try {
      const result = await pool.query(`
        SELECT b.*, u.name AS user_name, u.email AS user_email 
        FROM bookings b 
        LEFT JOIN users u ON b.user_id = u.id 
        WHERE b.deleted = FALSE OR b.deleted IS NULL
        ORDER BY b.created_at DESC
      `)
      return result.rows
    } catch (error) {
      console.error('Error getting all bookings:', error)
      throw error
    }
  },

  // Update booking status - Updated version
  async updateBookingStatus(bookingId: number, status: string): Promise<Booking | null> {
    try {
      const result = await pool.query(
        'UPDATE bookings SET status = $1, updated_at = NOW() WHERE id = $2 AND (deleted = FALSE OR deleted IS NULL) RETURNING *',
        [status, bookingId]
      )
      return result.rows[0] || null
    } catch (error) {
      console.error('Error updating booking status:', error)
      throw error
    }
  },

  // Delete booking (soft delete) - New method
  async deleteBooking(bookingId: number): Promise<Booking | null> {
    try {
      const result = await pool.query(
        'UPDATE bookings SET deleted = TRUE, updated_at = NOW() WHERE id = $1 RETURNING *',
        [bookingId]
      )
      return result.rows[0] || null
    } catch (error) {
      console.error('Error deleting booking:', error)
      throw error
    }
  },

  // Equipment methods - New methods
  async getAllEquipments(startDate?: string, endDate?: string) {
    try {
      const result = await pool.query(`
        SELECT e.id, e.name, e.description, e.price_per_day AS daily_rate, e.category,
               e.maintenance_status,
               CASE WHEN e.available = FALSE OR e.maintenance_status <> 'available' THEN 0 ELSE GREATEST(e.stock_quantity - COALESCE((
                 SELECT MAX(day_usage.reserved) FROM (
                   SELECT day::date, COALESCE(SUM(eri.quantity), 0) AS reserved
                   FROM generate_series($1::date, $2::date - 1, INTERVAL '1 day') AS day
                   LEFT JOIN equipment_rentals er ON er.start_date <= day AND er.end_date > day
                     AND (er.deleted = FALSE OR er.deleted IS NULL) AND er.status IN ('pending', 'confirmed', 'overdue')
                   LEFT JOIN equipment_rental_items eri ON eri.rental_id = er.id AND eri.equipment_id = e.id
                   GROUP BY day
                 ) day_usage
               ), 0), 0) END AS in_stock,
               e.image_url
        FROM equipment e
        ORDER BY e.category, e.name
      `, [startDate || new Date().toISOString().slice(0, 10), endDate || new Date(Date.now() + 86400000).toISOString().slice(0, 10)])
      return result.rows
    } catch (error) {
      console.error('Error getting all equipments:', error)
      throw error
    }
  },

  async createEquipmentRentalWithItems(rental: {
    customer_name: string
    customer_email: string
    customer_phone?: string
    start_date: string
    end_date: string
    total_days: number
    total_cost: number
    special_requests?: string
    security_deposit?: number
    subtotal?: number
    discount_code?: string
    discount_amount?: number
    tax_rate?: number
    tax_amount?: number
    invoice_number?: string
  }, items: Array<{ equipment_id: number; quantity: number; unit_price: number; total_price: number }>) {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const normalizedItems = Array.from(items.reduce((grouped, item) => {
        const existing = grouped.get(item.equipment_id)
        if (existing) {
          existing.quantity += item.quantity
          existing.total_price += item.total_price
        } else {
          grouped.set(item.equipment_id, { ...item })
        }
        return grouped
      }, new Map<number, { equipment_id: number; quantity: number; unit_price: number; total_price: number }>()).values()).sort((a, b) => a.equipment_id - b.equipment_id)
      for (const item of normalizedItems) {
        const stockResult = await client.query('SELECT id, name, stock_quantity, price_per_day FROM equipment WHERE id = $1 FOR UPDATE', [item.equipment_id])
        const catalogItem = stockResult.rows[0]
        if (!catalogItem) throw new Error('Equipment item not found')
        const reservedResult = await client.query(`
          SELECT COALESCE(MAX(day_usage.reserved), 0) AS reserved FROM (
            SELECT day::date, COALESCE(SUM(eri.quantity), 0) AS reserved
            FROM generate_series($2::date, $3::date - 1, INTERVAL '1 day') AS day
            LEFT JOIN equipment_rentals er ON er.start_date <= day AND er.end_date > day
              AND (er.deleted = FALSE OR er.deleted IS NULL) AND er.status IN ('pending', 'confirmed', 'overdue')
            LEFT JOIN equipment_rental_items eri ON eri.rental_id = er.id AND eri.equipment_id = $1
            GROUP BY day
          ) day_usage
        `, [item.equipment_id, rental.start_date, rental.end_date])
        const available = Number(catalogItem.stock_quantity) - Number(reservedResult.rows[0].reserved || 0)
        if (item.quantity > available) throw new Error(`${catalogItem.name} has only ${Math.max(available, 0)} available for those dates`)
      }

      const rentalResult = await client.query(`
        INSERT INTO equipment_rentals
          (customer_name, customer_email, customer_phone, start_date, end_date, total_days, total_cost, special_requests, security_deposit, subtotal, discount_code, discount_amount, tax_rate, tax_amount, invoice_number)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, COALESCE($15, 'EM-' || LPAD(nextval('rental_invoice_number_seq')::text, 6, '0')))
        RETURNING *
      `, [rental.customer_name, rental.customer_email, rental.customer_phone || '', rental.start_date, rental.end_date, rental.total_days, rental.total_cost, rental.special_requests || '', Math.max(0, Number(rental.security_deposit || 0)), Math.max(0, Number(rental.subtotal || rental.total_cost)), rental.discount_code || null, Math.max(0, Number(rental.discount_amount || 0)), Math.max(0, Number(rental.tax_rate || 0)), Math.max(0, Number(rental.tax_amount || 0)), rental.invoice_number || null])
      const createdRental = rentalResult.rows[0]
      for (const item of normalizedItems) {
        await client.query(`
          INSERT INTO equipment_rental_items (rental_id, equipment_id, quantity, unit_price, total_price)
          VALUES ($1, $2, $3, $4, $5)
        `, [createdRental.id, item.equipment_id, item.quantity, item.unit_price, item.total_price])
      }
      await client.query('COMMIT')
      return createdRental
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally { client.release() }
  },

  async createEquipmentRental(rental: {
    customer_name: string
    customer_email: string
    customer_phone?: string
    start_date: string
    end_date: string
    total_days: number
    total_cost: number
    special_requests?: string
    security_deposit?: number
  }) {
    try {
      const result = await pool.query(`
        INSERT INTO equipment_rentals 
          (customer_name, customer_email, customer_phone, start_date, end_date, total_days, total_cost, special_requests, security_deposit)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *
      `, [
        rental.customer_name,
        rental.customer_email,
        rental.customer_phone || '',
        rental.start_date,
        rental.end_date,
        rental.total_days,
        rental.total_cost,
        rental.special_requests || '',
        Math.max(0, Number(rental.security_deposit || 0))
      ])
      return result.rows[0]
    } catch (error) {
      console.error('Error creating equipment rental:', error)
      throw error
    }
  },

  async addEquipmentRentalItem(item: {
    rental_id: number
    equipment_id: number
    quantity: number
    unit_price: number
    total_price: number
  }) {
    try {
      const result = await pool.query(`
        INSERT INTO equipment_rental_items (rental_id, equipment_id, quantity, unit_price, total_price)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `, [item.rental_id, item.equipment_id, item.quantity, item.unit_price, item.total_price])
      return result.rows[0]
    } catch (error) {
      console.error('Error adding equipment rental item:', error)
      throw error
    }
  },

  async getAllEquipmentRentals() {
    try {
      const result = await pool.query(`
        SELECT 
          er.id, er.customer_name, er.customer_email, er.customer_phone,
          er.start_date, er.end_date, er.total_days, er.total_cost,
          CASE WHEN er.status = 'confirmed' AND er.end_date < CURRENT_DATE THEN 'overdue' ELSE er.status END AS status,
          er.special_requests, er.created_at, er.returned_at, er.return_condition, er.damage_fee, er.late_fee,
          er.security_deposit, er.deposit_paid, er.amount_paid, er.payment_status, er.refund_amount,
          er.subtotal, er.discount_code, er.discount_amount, er.tax_rate, er.tax_amount, er.invoice_number,
          COALESCE(
            json_agg(
              CASE WHEN e.id IS NOT NULL THEN
                json_build_object(
                  'equipment_id', e.id, 'equipment_name', e.name,
                  'quantity', eri.quantity,
                  'unit_price', eri.unit_price,
                  'total_price', eri.total_price
                )
              END
            ) FILTER (WHERE e.id IS NOT NULL), 
            '[]'::json
          ) as items
        FROM equipment_rentals er
        LEFT JOIN equipment_rental_items eri ON er.id = eri.rental_id
        LEFT JOIN equipment e ON eri.equipment_id = e.id
        WHERE er.deleted = FALSE OR er.deleted IS NULL
        GROUP BY er.id, er.customer_name, er.customer_email, er.customer_phone,
                 er.start_date, er.end_date, er.total_days, er.total_cost,
                 er.status, er.special_requests, er.created_at, er.returned_at, er.return_condition, er.damage_fee, er.late_fee,
                 er.security_deposit, er.deposit_paid, er.amount_paid, er.payment_status, er.refund_amount,
                 er.subtotal, er.discount_code, er.discount_amount, er.tax_rate, er.tax_amount, er.invoice_number
        ORDER BY er.created_at DESC
      `)
      return result.rows
    } catch (error) {
      console.error('Error getting all equipment rentals:', error)
      throw error
    }
  },

  async getEquipmentRentalById(rentalId: number) {
    const result = await pool.query(`
      SELECT er.id, er.customer_name, er.customer_email, er.customer_phone,
             er.start_date, er.end_date, er.total_days, er.total_cost,
             er.status, er.special_requests, er.created_at, er.inventory_deducted,
             er.returned_at, er.return_condition, er.damage_fee, er.late_fee,
             er.security_deposit, er.deposit_paid, er.amount_paid, er.payment_status, er.refund_amount,
             er.subtotal, er.discount_code, er.discount_amount, er.tax_rate, er.tax_amount, er.invoice_number,
             COALESCE(json_agg(
               CASE WHEN e.id IS NOT NULL THEN json_build_object(
                 'equipment_id', e.id, 'equipment_name', e.name,
                 'quantity', eri.quantity, 'unit_price', eri.unit_price,
                 'total_price', eri.total_price
               ) END
             ) FILTER (WHERE e.id IS NOT NULL), '[]'::json) AS items
      FROM equipment_rentals er
      LEFT JOIN equipment_rental_items eri ON er.id = eri.rental_id
      LEFT JOIN equipment e ON eri.equipment_id = e.id
      WHERE er.id = $1 AND (er.deleted = FALSE OR er.deleted IS NULL)
      GROUP BY er.id
    `, [rentalId])
    return result.rows[0] || null
  },

  async getRentalPaymentSummary(rentalId: number) {
    const rentalResult = await pool.query('SELECT id, total_cost, security_deposit, damage_fee, late_fee, amount_paid, deposit_paid, payment_status, refund_amount FROM equipment_rentals WHERE id = $1 AND (deleted = FALSE OR deleted IS NULL)', [rentalId])
    const rental = rentalResult.rows[0]
    if (!rental) return null
    const payments = await pool.query('SELECT id, payment_kind, amount, provider, transaction_reference, notes, status, created_at FROM rental_payments WHERE rental_id = $1 ORDER BY created_at DESC', [rentalId])
    const rentDue = Number(rental.total_cost) + Number(rental.damage_fee || 0) + Number(rental.late_fee || 0)
    const rentPaid = Number(rental.amount_paid || 0)
    const depositDue = Number(rental.security_deposit || 0)
    const depositPaid = Number(rental.deposit_paid || 0)
    return { rentDue, rentPaid, rentBalance: Math.max(0, rentDue - rentPaid), depositDue, depositPaid, depositBalance: Math.max(0, depositDue - depositPaid), paymentStatus: rental.payment_status, refundAmount: Number(rental.refund_amount || 0), payments: payments.rows }
  },

  async getCouponByCode(code: string) {
    const result = await pool.query(`
      SELECT * FROM rental_coupons
      WHERE UPPER(code) = UPPER($1) AND active = TRUE
        AND (valid_from IS NULL OR valid_from <= CURRENT_DATE)
        AND (valid_until IS NULL OR valid_until >= CURRENT_DATE)
        AND (usage_limit IS NULL OR used_count < usage_limit)
    `, [code.trim()])
    return result.rows[0] || null
  },

  async incrementCouponUsage(code: string) {
    await pool.query('UPDATE rental_coupons SET used_count = used_count + 1 WHERE UPPER(code) = UPPER($1)', [code.trim()])
  },

  async recordRentalPayment(rentalId: number, input: { paymentKind: 'rent' | 'deposit' | 'refund'; amount: number; provider?: string; transactionReference?: string; notes?: string; refundTarget?: 'rent' | 'deposit' }) {
    const amount = Math.round(Number(input.amount))
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('Payment amount must be positive')
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const result = await client.query('SELECT * FROM equipment_rentals WHERE id = $1 AND (deleted = FALSE OR deleted IS NULL) FOR UPDATE', [rentalId])
      const rental = result.rows[0]
      if (!rental) { await client.query('ROLLBACK'); return null }
      const target = input.refundTarget || 'rent'
      let amountPaid = Number(rental.amount_paid || 0)
      let depositPaid = Number(rental.deposit_paid || 0)
      let refundAmount = Number(rental.refund_amount || 0)
      if (input.paymentKind === 'rent') amountPaid += amount
      if (input.paymentKind === 'deposit') depositPaid += amount
      if (input.paymentKind === 'refund') {
        if (target === 'deposit') depositPaid = Math.max(0, depositPaid - amount)
        else amountPaid = Math.max(0, amountPaid - amount)
        refundAmount += amount
      }
      const rentDue = Number(rental.total_cost) + Number(rental.damage_fee || 0) + Number(rental.late_fee || 0)
      const paymentStatus = amountPaid >= rentDue ? 'paid' : amountPaid > 0 ? 'partial' : 'pending'
      await client.query(`INSERT INTO rental_payments (rental_id, payment_kind, amount, provider, transaction_reference, notes) VALUES ($1, $2, $3, $4, $5, $6)`, [rentalId, input.paymentKind, amount, input.provider || 'manual', input.transactionReference || '', input.notes || ''])
      const updated = await client.query('UPDATE equipment_rentals SET amount_paid = $1, deposit_paid = $2, payment_status = $3, refund_amount = $4, updated_at = NOW() WHERE id = $5 RETURNING *', [amountPaid, depositPaid, paymentStatus, refundAmount, rentalId])
      await client.query('COMMIT')
      return updated.rows[0] || null
    } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
  },

  async completeInitiatedRentalPayment(provider: string, transactionReference: string, expectedAmount?: number) {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const paymentResult = await client.query('SELECT * FROM rental_payments WHERE provider = $1 AND transaction_reference = $2 ORDER BY created_at DESC LIMIT 1 FOR UPDATE', [provider, transactionReference])
      const payment = paymentResult.rows[0]
      if (!payment) { await client.query('ROLLBACK'); return null }
      const rentalResult = await client.query('SELECT * FROM equipment_rentals WHERE id = $1 AND (deleted = FALSE OR deleted IS NULL) FOR UPDATE', [payment.rental_id])
      const rental = rentalResult.rows[0]
      if (!rental) { await client.query('ROLLBACK'); return null }
      if (payment.status === 'completed') { await client.query('COMMIT'); return rental }
      if (expectedAmount !== undefined && Math.round(Number(payment.amount)) !== Math.round(Number(expectedAmount))) throw new Error('Payment amount mismatch')
      const amountPaid = Number(rental.amount_paid || 0) + Number(payment.amount)
      const rentDue = Number(rental.total_cost) + Number(rental.damage_fee || 0) + Number(rental.late_fee || 0)
      const paymentStatus = amountPaid >= rentDue ? 'paid' : amountPaid > 0 ? 'partial' : 'pending'
      await client.query("UPDATE rental_payments SET status = 'completed' WHERE id = $1", [payment.id])
      const updated = await client.query('UPDATE equipment_rentals SET amount_paid = $1, payment_status = $2, updated_at = NOW() WHERE id = $3 RETURNING *', [amountPaid, paymentStatus, rental.id])
      await client.query('COMMIT')
      return updated.rows[0] || rental
    } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
  },

  async updateEquipmentRentalStatus(rentalId: number, status: string) {
    try {
      const result = await pool.query(
        "UPDATE equipment_rentals SET status = $1, updated_at = NOW() WHERE id = $2 AND status IN ('pending', 'confirmed', 'overdue') AND (deleted = FALSE OR deleted IS NULL) RETURNING *",
        [status, rentalId]
      )
      return result.rows[0] || null
    } catch (error) {
      console.error('Error updating equipment rental status:', error)
      throw error
    }
  },

  async markOverdueEquipmentRentals() {
    const result = await pool.query(`
      UPDATE equipment_rentals SET status = 'overdue', updated_at = NOW()
      WHERE status = 'confirmed' AND end_date < CURRENT_DATE
        AND (deleted = FALSE OR deleted IS NULL)
      RETURNING id
    `)
    return result.rowCount || 0
  },

  async returnEquipmentRental(rentalId: number, returnCondition: string, damageFee: number, lateFeePerDay: number) {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const result = await client.query("SELECT *, GREATEST(CURRENT_DATE - end_date, 0)::int AS late_days FROM equipment_rentals WHERE id = $1 AND status IN ('confirmed', 'overdue') AND (deleted = FALSE OR deleted IS NULL) FOR UPDATE", [rentalId])
      const rental = result.rows[0]
      if (!rental) { await client.query('ROLLBACK'); return null }
      const lateDays = Number(rental.late_days)
      const lateFee = lateDays * Math.max(0, Number(lateFeePerDay) || 0)
      const newDamageFee = Math.max(0, Number(damageFee) || 0)
      const rentDue = Number(rental.total_cost) + newDamageFee + lateFee
      const amountPaid = Number(rental.amount_paid || 0)
      const paymentStatus = amountPaid >= rentDue ? 'paid' : amountPaid > 0 ? 'partial' : 'pending'
      const updated = await client.query(`
        UPDATE equipment_rentals
        SET status = 'completed', returned_at = NOW(), return_condition = $1,
            damage_fee = $2, late_fee = $3, payment_status = $4, updated_at = NOW()
        WHERE id = $5 RETURNING *
      `, [returnCondition || 'good', newDamageFee, lateFee, paymentStatus, rentalId])
      await client.query('COMMIT')
      return { rental: updated.rows[0], lateDays, lateFee }
    } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
  },

  async extendEquipmentRental(rentalId: number, newEndDate: string) {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const rentalResult = await client.query("SELECT * FROM equipment_rentals WHERE id = $1 AND status IN ('pending', 'confirmed', 'overdue') AND (deleted = FALSE OR deleted IS NULL) FOR UPDATE", [rentalId])
      const rental = rentalResult.rows[0]
      if (!rental) { await client.query('ROLLBACK'); return null }
      const newDays = Math.ceil((new Date(newEndDate).getTime() - new Date(rental.start_date).getTime()) / 86400000)
      if (!Number.isFinite(newDays) || newDays <= 0) throw new Error('Invalid extension date')
      const items = await client.query(`SELECT eri.*, e.stock_quantity, e.name FROM equipment_rental_items eri JOIN equipment e ON e.id = eri.equipment_id WHERE eri.rental_id = $1 ORDER BY e.id FOR UPDATE OF e`, [rentalId])
      let totalCost = 0
      for (const item of items.rows) {
        const reserved = await client.query(`
          SELECT COALESCE(MAX(day_usage.reserved), 0) AS reserved FROM (
            SELECT day::date, COALESCE(SUM(eri.quantity), 0) AS reserved
            FROM generate_series($3::date, $4::date - 1, INTERVAL '1 day') AS day
            LEFT JOIN equipment_rentals er ON er.start_date <= day AND er.end_date > day
              AND er.id <> $2 AND (er.deleted = FALSE OR er.deleted IS NULL)
              AND er.status IN ('pending', 'confirmed', 'overdue')
            LEFT JOIN equipment_rental_items eri ON eri.rental_id = er.id AND eri.equipment_id = $1
            GROUP BY day
          ) day_usage
        `, [item.equipment_id, rentalId, rental.start_date, newEndDate])
        const available = Number(item.stock_quantity) - Number(reserved.rows[0].reserved || 0)
        if (item.quantity > available) throw new Error(`${item.name} is not available for the extended period`)
        totalCost += Number(item.unit_price) * Number(item.quantity) * newDays
      }
      const taxRate = Number(rental.tax_rate || 0)
      const discountRatio = Number(rental.subtotal || rental.total_cost) > 0 ? Number(rental.discount_amount || 0) / Number(rental.subtotal || rental.total_cost) : 0
      const newDiscount = Math.round(totalCost * discountRatio)
      const newTax = Math.round((totalCost - newDiscount) * taxRate / 100)
      const finalCost = totalCost - newDiscount + newTax
      const updated = await client.query('UPDATE equipment_rentals SET end_date = $1, total_days = $2, subtotal = $3, discount_amount = $4, tax_amount = $5, total_cost = $6, updated_at = NOW() WHERE id = $7 RETURNING *', [newEndDate, newDays, totalCost, newDiscount, newTax, finalCost, rentalId])
      await client.query('COMMIT')
      return updated.rows[0] || null
    } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
  },

  async updateEquipmentMaintenance(equipmentId: number, status: string, notes?: string) {
    const result = await pool.query(
      'UPDATE equipment SET maintenance_status = $1, maintenance_notes = $2, updated_at = NOW() WHERE id = $3 RETURNING id, name, maintenance_status, maintenance_notes',
      [status, notes || '', equipmentId]
    )
    return result.rows[0] || null
  },

  async writeAuditLog(input: { actorUserId?: number; action: string; entityType: string; entityId?: string | number; details?: Record<string, unknown> }) {
    await pool.query('INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, details) VALUES ($1, $2, $3, $4, $5)', [input.actorUserId || null, input.action, input.entityType, input.entityId ? String(input.entityId) : null, JSON.stringify(input.details || {})])
  },

  async deleteEquipmentRental(rentalId: number) {
    try {
      const result = await pool.query(
        'UPDATE equipment_rentals SET deleted = TRUE, updated_at = NOW() WHERE id = $1 RETURNING *',
        [rentalId]
      )
      return result.rows[0] || null
    } catch (error) {
      console.error('Error deleting equipment rental:', error)
      throw error
    }
  },

  // Contact operations - Your existing methods
  async createContact(data: {
    first_name: string
    last_name: string
    email: string
    phone: string
    subject: string
    message: string
  }) {
    try {
      const { first_name, last_name, email, phone, subject, message } = data
      const result = await pool.query(
        `INSERT INTO contacts
         (first_name, last_name, email, phone, subject, message, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,NOW())
         RETURNING *`,
        [first_name, last_name, email, phone, subject, message]
      )
      return result.rows[0]
    } catch (error) {
      console.error('Error creating contact:', error)
      throw error
    }
  },

  // Fetch all contacts (for admin)
  async getAllContacts() {
    try {
      const result = await pool.query(
        `SELECT id, first_name, last_name, email, phone, subject, message, created_at
         FROM contacts
         ORDER BY created_at DESC`
      )
      return result.rows
    } catch (error) {
      console.error('Error getting all contacts:', error)
      throw error
    }
  },

  // Utility method for custom queries
  async query(text: string, params?: any[]) {
    return pool.query(text, params)
  }
}

export default pool
