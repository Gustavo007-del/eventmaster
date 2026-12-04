'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/Button'

type Equipment = { id: number; name: string; category: string; in_stock: number; daily_rate: number; maintenance_status?: string; maintenance_notes?: string }

export default function AdminEquipmentPage() {
  const [items, setItems] = useState<Equipment[]>([])
  const [loading, setLoading] = useState(true)
  const load = async () => {
    const response = await fetch('/api/equipments')
    if (response.ok) setItems((await response.json()).equipments || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])
  const updateStatus = async (id: number, maintenanceStatus: string) => {
    const response = await fetch('/api/admin/equipment', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('eventmaster_token')}` }, body: JSON.stringify({ id, maintenanceStatus }) })
    if (response.ok) setItems(items.map(item => item.id === id ? { ...item, maintenance_status: maintenanceStatus } : item))
  }
  return <main className="container mx-auto px-4 py-8"><div className="flex items-center gap-4 mb-8"><Link href="/admin"><Button variant="outline" size="sm"><ArrowLeft className="w-4 h-4 mr-2" />Back</Button></Link><div><h1 className="text-4xl font-bold">Equipment Inventory</h1><p className="text-gray-600">Manage stock and maintenance availability</p></div></div>{loading ? <p>Loading...</p> : <div className="space-y-3">{items.map(item => <div className="border rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3" key={item.id}><div><h2 className="font-semibold">{item.name}</h2><p className="text-sm text-gray-500">{item.category} • ₹{Number(item.daily_rate).toLocaleString()}/day • Available for selected dates: {item.in_stock}</p></div><select className="border rounded-lg px-3 py-2" value={item.maintenance_status || 'available'} onChange={(e) => updateStatus(item.id, e.target.value)}><option value="available">Available</option><option value="maintenance">Maintenance</option><option value="retired">Retired</option></select></div>)}</div>}</main>
}
