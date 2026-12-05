"use client"

import { useState, useEffect } from 'react'
import { useAuth } from '@/context/AuthContext'
import { Card, CardContent, CardHeader } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { ArrowLeft, Calendar, User, DollarSign, Package, X } from 'lucide-react'
import Link from 'next/link'
import toast from 'react-hot-toast'

interface EquipmentRental {
  id: number
  customer_name: string
  customer_email: string
  customer_phone?: string
  start_date: string
  end_date: string
  total_days: number
  total_cost: number
  status: string
  special_requests?: string
  created_at: string
  security_deposit?: number
  amount_paid?: number
  payment_status?: string
  items: Array<{
    equipment_name: string
    quantity: number
    unit_price: number
    total_price: number
  }>
}

export default function AdminEquipmentRentalsPage() {
  const { user } = useAuth()
  const [rentals, setRentals] = useState<EquipmentRental[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedRental, setSelectedRental] = useState<EquipmentRental | null>(null)
  const [waMessage, setWaMessage] = useState('')
  const [waCustomer, setWaCustomer] = useState({ name: '', email: '', phone: '' })
  const [waStartDate, setWaStartDate] = useState('')
  const [waEndDate, setWaEndDate] = useState('')
  const [importing, setImporting] = useState(false)
  const [parsedItems, setParsedItems] = useState<Array<{ name: string; quantity: number }>>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedIds, setSelectedIds] = useState<number[]>([])

  const visibleRentals = rentals.filter(rental => {
    const query = search.trim().toLowerCase()
    const matchesSearch = !query || [rental.customer_name, rental.customer_email, String(rental.id)].some(value => String(value || '').toLowerCase().includes(query))
    return matchesSearch && (statusFilter === 'all' || rental.status === statusFilter)
  })

  const toggleSelected = (id: number) => setSelectedIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id])
  const toggleVisible = () => setSelectedIds(current => visibleRentals.every(rental => current.includes(rental.id)) ? current.filter(id => !visibleRentals.some(rental => rental.id === id)) : Array.from(new Set([...current, ...visibleRentals.map(rental => rental.id)])))

  const bulkUpdateStatus = async () => {
    if (!selectedIds.length) return toast.error('Select at least one rental')
    const status = window.prompt('New status: pending, confirmed, overdue, or cancelled', 'confirmed')?.toLowerCase()
    if (!status || !['pending', 'confirmed', 'overdue', 'cancelled'].includes(status)) return toast.error('Invalid status')
    try {
      const response = await fetch('/api/admin/equipment-rentals/bulk', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('eventmaster_token')}` }, body: JSON.stringify({ ids: selectedIds, status }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to update rentals')
      const updatedIds = new Set((data.rentals || []).map((rental: { id: number }) => rental.id))
      setRentals(current => current.map(rental => updatedIds.has(rental.id) ? { ...rental, status } : rental))
      setSelectedIds([])
      toast.success(`${data.updated} rental(s) updated`)
    } catch (error) { toast.error((error as Error).message) }
  }

  useEffect(() => {
    const fetchRentals = async () => {
      try {
        const token = localStorage.getItem('eventmaster_token')
        if (!token) return

        await fetch('/api/admin/equipment-rentals/overdue', { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } })

        const response = await fetch('/api/admin/equipment-rentals', {
          headers: { 'Authorization': `Bearer ${token}` }
        })
        
        if (response.ok) {
          const data = await response.json()
          setRentals(data.rentals)
        }
      } catch (error) {
        console.error('Error fetching rentals:', error)
        toast.error('Failed to fetch equipment rentals')
      } finally {
        setLoading(false)
      }
    }
    fetchRentals()
  }, [])

  const updateRentalStatus = async (rentalId: number, newStatus: string) => {
    try {
      const token = localStorage.getItem('eventmaster_token')
      const response = await fetch(`/api/admin/equipment-rentals/${rentalId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      })

      if (response.ok) {
        setRentals(rentals.map(rental => 
          rental.id === rentalId ? { ...rental, status: newStatus } : rental
        ))
        toast.success('Rental status updated')
      } else {
        throw new Error('Failed to update status')
      }
    } catch (error) {
      console.error('Error updating rental:', error)
      toast.error('Failed to update rental status')
    }
  }

  const deleteRental = async (rentalId: number) => {
    if (!confirm('Are you sure you want to delete this equipment rental?')) return

    try {
      const token = localStorage.getItem('eventmaster_token')
      const response = await fetch(`/api/admin/equipment-rentals/${rentalId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })

      if (response.ok) {
        setRentals(rentals.filter(rental => rental.id !== rentalId))
        toast.success('Equipment rental deleted')
      } else {
        throw new Error('Failed to delete rental')
      }
    } catch (error) {
      console.error('Error deleting rental:', error)
      toast.error('Failed to delete equipment rental')
    }
  }

  const openBill = (rentalId: number) => {
    window.open(`/admin/equipment-rentals/${rentalId}/bill`, '_blank', 'noopener,noreferrer')
  }

  const returnRental = async (rentalId: number) => {
    const returnCondition = window.prompt('Return condition (good/damaged/lost):', 'good') || 'good'
    const damageFee = Number(window.prompt('Damage/lost-item fee:', '0') || 0)
    const lateFeePerDay = Number(window.prompt('Late fee per day:', '0') || 0)
    try {
      const response = await fetch(`/api/admin/equipment-rentals/${rentalId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('eventmaster_token')}` }, body: JSON.stringify({ action: 'return', returnCondition, damageFee, lateFeePerDay }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to record return')
      setRentals(rentals.map(rental => rental.id === rentalId ? { ...rental, status: 'completed' } : rental))
      toast.success(`Return recorded. Late fee: ₹${data.lateFee}`)
    } catch (error) { toast.error((error as Error).message) }
  }

  const extendRental = async (rentalId: number) => {
    const newEndDate = window.prompt('New end date (YYYY-MM-DD):')
    if (!newEndDate) return
    try {
      const response = await fetch(`/api/admin/equipment-rentals/${rentalId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('eventmaster_token')}` }, body: JSON.stringify({ action: 'extend', newEndDate }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to extend rental')
      setRentals(rentals.map(rental => rental.id === rentalId ? { ...rental, end_date: data.rental.end_date, total_days: data.rental.total_days, total_cost: data.rental.total_cost } : rental))
      toast.success('Rental extended')
    } catch (error) { toast.error((error as Error).message) }
  }

  const recordPayment = async (rentalId: number) => {
    const paymentKind = (window.prompt('Payment kind: rent, deposit, or refund', 'rent') || 'rent').toLowerCase()
    if (!['rent', 'deposit', 'refund'].includes(paymentKind)) return toast.error('Invalid payment kind')
    const amount = Number(window.prompt('Amount:', '0') || 0)
    if (!amount || amount <= 0) return toast.error('Enter a positive amount')
    const provider = window.prompt('Provider (manual/razorpay/stripe):', 'manual') || 'manual'
    const transactionReference = window.prompt('Transaction reference (optional):', '') || ''
    try {
      const response = await fetch(`/api/admin/equipment-rentals/${rentalId}/payments`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('eventmaster_token')}` }, body: JSON.stringify({ paymentKind, amount, provider, transactionReference }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to record payment')
      setRentals(rentals.map(rental => rental.id === rentalId ? { ...rental, amount_paid: data.summary.rentPaid, payment_status: data.summary.paymentStatus } : rental))
      toast.success(`Payment recorded. Balance: ₹${data.summary.rentBalance.toLocaleString()}`)
    } catch (error) { toast.error((error as Error).message) }
  }

  const notifyCustomer = async (rentalId: number) => {
    const event = (window.prompt('Message type: confirmed, reminder, return, or payment', 'confirmed') || 'confirmed').toLowerCase()
    const channel = (window.prompt('Channel: whatsapp, email, sms, or all', 'whatsapp') || 'whatsapp').toLowerCase()
    const createPaymentLink = event === 'payment' && window.confirm('Create a provider checkout link for the outstanding balance?')
    const paymentProvider = createPaymentLink ? (window.prompt('Payment provider: stripe or razorpay', 'stripe') || 'stripe').toLowerCase() : undefined
    try {
      const response = await fetch(`/api/admin/equipment-rentals/${rentalId}/notify`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('eventmaster_token')}` }, body: JSON.stringify({ event, channel, createPaymentLink, paymentProvider }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to prepare message')
      if (data.whatsappUrl && (channel === 'whatsapp' || channel === 'all')) window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer')
      const sent = Object.values(data.delivery || {}).filter((result: any) => result.sent).length
      toast.success(`${sent} notification channel(s) processed${data.paymentCheckout?.url ? ' with payment link' : ''}`)
    } catch (error) { toast.error((error as Error).message) }
  }

  const importWhatsAppMessage = async () => {
    if (!waMessage || !waCustomer.name || !waCustomer.email || !waStartDate || !waEndDate) {
      toast.error('Enter the message, customer, and rental dates')
      return
    }
    setImporting(true)
    try {
      const response = await fetch('/api/admin/equipment-rentals/from-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('eventmaster_token')}` },
        body: JSON.stringify({ message: waMessage, customer: waCustomer, startDate: waStartDate, endDate: waEndDate })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to import message')
      setParsedItems(data.parsed)
      toast.success(`Rental #${data.rentalId} created from WhatsApp message`)
      setWaMessage('')
      const refresh = await fetch('/api/admin/equipment-rentals', { headers: { Authorization: `Bearer ${localStorage.getItem('eventmaster_token')}` } })
      if (refresh.ok) setRentals((await refresh.json()).rentals)
    } catch (error) { toast.error((error as Error).message) } finally { setImporting(false) }
  }

  if (user?.role !== 'admin') {
    return <div className="text-center py-8">Access Denied</div>
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8 flex items-center gap-4">
        <Link href="/admin">
          <Button variant="outline" size="sm">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
        </Link>
        <div>
          <h1 className="text-4xl font-bold text-gray-900">Equipment Rentals</h1>
          <p className="text-gray-600">View and manage equipment rental bookings</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <h2 className="text-2xl font-bold">All Equipment Rentals ({visibleRentals.length}/{rentals.length})</h2>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <input className="rounded border p-2" placeholder="Search customer, email, or ID" value={search} onChange={event => setSearch(event.target.value)} />
            <select className="rounded border p-2" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="overdue">Overdue</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select>
            <button className="rounded border px-3 py-2 text-sm" onClick={toggleVisible}>{visibleRentals.length > 0 && visibleRentals.every(rental => selectedIds.includes(rental.id)) ? 'Clear visible' : 'Select visible'}</button>
            <button className="rounded bg-sky-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={!selectedIds.length} onClick={bulkUpdateStatus}>Bulk update ({selectedIds.length})</button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p>Loading equipment rentals...</p>
          ) : rentals.length === 0 ? (
            <p className="text-center py-8 text-gray-500">No equipment rentals yet</p>
          ) : (
            <div className="space-y-4">
              {visibleRentals.map((rental) => (
                <div key={rental.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-3">
                        <input aria-label={`Select rental ${rental.id}`} type="checkbox" checked={selectedIds.includes(rental.id)} onChange={() => toggleSelected(rental.id)} className="mt-3 h-4 w-4" />
                        <div className="w-10 h-10 md:w-12 md:h-12 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <Package className="w-5 h-5 md:w-6 md:h-6 text-green-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-gray-900 truncate">
                            Equipment Rental #{rental.id}
                          </h3>
                          
                          <div className="flex flex-col gap-1 md:flex-row md:items-center md:gap-4 text-sm text-gray-600 mt-1">
                            <span className="flex items-center gap-1">
                              <User className="w-4 h-4 flex-shrink-0" />
                              <span className="truncate">{rental.customer_name}</span>
                            </span>
                            <span className="flex items-center gap-1">
                              <Calendar className="w-4 h-4 flex-shrink-0" />
                              <span>{new Date(rental.start_date).toLocaleDateString()} - {new Date(rental.end_date).toLocaleDateString()}</span>
                            </span>
                            <span className="flex items-center gap-1">
                              <DollarSign className="w-4 h-4 flex-shrink-0" />
                              <span>₹{rental.total_cost.toLocaleString()}</span>
                            </span>
                          </div>
                          
                          <p className="text-xs md:text-sm text-gray-500 mt-1">
                            Duration: {rental.total_days} days • Items: {rental.items.length} • Created: {new Date(rental.created_at).toLocaleDateString()}
                          </p>
                          <p className="text-xs md:text-sm text-gray-500 mt-1">
                            Payment: {rental.payment_status || 'pending'} • Paid: ₹{Number(rental.amount_paid || 0).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 mt-2 md:mt-0">
                      <select
                        value={rental.status}
                        onChange={(e) => updateRentalStatus(rental.id, e.target.value)}
                        className="text-xs md:text-sm border border-gray-300 rounded px-2 py-1"
                      >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="overdue">Overdue</option>
                        <option value="completed" disabled>Completed (record return)</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => setSelectedRental(rental)}
                        className="text-xs md:text-sm whitespace-nowrap"
                      >
                        View Details
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openBill(rental.id)}
                        className="text-xs md:text-sm whitespace-nowrap"
                      >
                        Rent Bill
                      </Button>

                      {(rental.status === 'confirmed' || rental.status === 'overdue') && <Button size="sm" variant="outline" onClick={() => extendRental(rental.id)}>Extend</Button>}
                      {(rental.status === 'confirmed' || rental.status === 'overdue') && <Button size="sm" variant="outline" onClick={() => returnRental(rental.id)}>Record Return</Button>}
                      <Button size="sm" variant="outline" onClick={() => recordPayment(rental.id)}>Payment</Button>
                      <Button size="sm" variant="outline" onClick={() => notifyCustomer(rental.id)}>Notify</Button>
                      
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => deleteRental(rental.id)}
                        className="text-xs md:text-sm bg-red-50 border-red-200 text-red-600 hover:bg-red-100"
                        >
                        Delete
                        </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-8">
        <CardHeader>
          <h2 className="text-2xl font-bold">Import WhatsApp rental request</h2>
          <p className="text-gray-600">Paste any customer wording. Aliases and quantities will be normalized into catalog items.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <textarea value={waMessage} onChange={(e) => setWaMessage(e.target.value)} rows={4} className="w-full border rounded-lg p-3" placeholder={'Example: Need 2 chairs, one sound system and 4 lights from 2026-12-10 to 2026-12-12'} />
          <div className="grid md:grid-cols-3 gap-3">
            <input className="border rounded-lg p-3" placeholder="Customer name" value={waCustomer.name} onChange={(e) => setWaCustomer({ ...waCustomer, name: e.target.value })} />
            <input className="border rounded-lg p-3" placeholder="Customer email" value={waCustomer.email} onChange={(e) => setWaCustomer({ ...waCustomer, email: e.target.value })} />
            <input className="border rounded-lg p-3" placeholder="Customer phone" value={waCustomer.phone} onChange={(e) => setWaCustomer({ ...waCustomer, phone: e.target.value })} />
            <input className="border rounded-lg p-3" type="date" value={waStartDate} onChange={(e) => setWaStartDate(e.target.value)} />
            <input className="border rounded-lg p-3" type="date" value={waEndDate} onChange={(e) => setWaEndDate(e.target.value)} />
          </div>
          <Button onClick={importWhatsAppMessage} loading={importing}>{importing ? 'Importing...' : 'Parse and create pending rental'}</Button>
          {parsedItems.length > 0 && <p className="text-sm text-green-700">Understood: {parsedItems.map(item => `${item.quantity} × ${item.name}`).join(', ')}</p>}
        </CardContent>
      </Card>

      {/* Modal for rental details */}
      {selectedRental && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-4 md:p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl md:text-2xl font-bold">Equipment Rental Details</h2>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => setSelectedRental(null)}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            
            <div className="space-y-6">
              <div>
                <h3 className="font-semibold text-lg">Rental #{selectedRental.id}</h3>
                <span className={`inline-block px-2 py-1 rounded-full text-xs font-semibold ${
                  selectedRental.status === 'confirmed' ? 'bg-green-100 text-green-800' :
                  selectedRental.status === 'completed' ? 'bg-blue-100 text-blue-800' :
                  selectedRental.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                  'bg-yellow-100 text-yellow-800'
                }`}>
                  {selectedRental.status}
                </span>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3 bg-gray-50 rounded">
                  <p className="text-sm text-gray-500">Customer Name</p>
                  <p className="font-medium">{selectedRental.customer_name}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <p className="text-sm text-gray-500">Email</p>
                  <p className="font-medium break-words">{selectedRental.customer_email}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <p className="text-sm text-gray-500">Phone</p>
                  <p className="font-medium">{selectedRental.customer_phone || 'Not provided'}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <p className="text-sm text-gray-500">Rental Period</p>
                  <p className="font-medium">
                    {new Date(selectedRental.start_date).toLocaleDateString()} - {new Date(selectedRental.end_date).toLocaleDateString()}
                  </p>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <p className="text-sm text-gray-500">Total Days</p>
                  <p className="font-medium">{selectedRental.total_days}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <p className="text-sm text-gray-500">Total Cost</p>
                  <p className="font-medium text-green-600">₹{selectedRental.total_cost.toLocaleString()}</p>
                </div>
              </div>

              {/* Equipment Items */}
              <div>
                <h4 className="font-semibold mb-3">Equipment Items</h4>
                <div className="overflow-x-auto">
                  <table className="w-full border border-gray-200 rounded">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left">Equipment</th>
                        <th className="px-4 py-2 text-left">Quantity</th>
                        <th className="px-4 py-2 text-left">Rate/Day</th>
                        <th className="px-4 py-2 text-left">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedRental.items.map((item, index) => (
                        <tr key={index} className="border-t">
                          <td className="px-4 py-2">{item.equipment_name}</td>
                          <td className="px-4 py-2">{item.quantity}</td>
                          <td className="px-4 py-2">₹{item.unit_price.toLocaleString()}</td>
                          <td className="px-4 py-2">₹{item.total_price.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              
              {selectedRental.special_requests && (
                <div>
                  <p className="text-sm text-gray-500 mb-2">Special Requests</p>
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="break-words">{selectedRental.special_requests}</p>
                  </div>
                </div>
              )}
              
              <div className="p-3 bg-gray-50 rounded">
                <p className="text-sm text-gray-500">Booking Created</p>
                <p className="font-medium">{new Date(selectedRental.created_at).toLocaleDateString()}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
