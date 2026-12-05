'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Package, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import toast from 'react-hot-toast'

type Equipment = { id: number; name: string; description?: string; category: string; stock_quantity: number; price_per_day: number; image_url?: string; maintenance_status?: string }
type FormState = { name: string; description: string; category: string; stockQuantity: string; pricePerDay: string; imageUrl: string }
const blank: FormState = { name: '', description: '', category: 'general', stockQuantity: '0', pricePerDay: '0', imageUrl: '' }

export default function AdminEquipmentPage() {
  const [items, setItems] = useState<Equipment[]>([])
  const [form, setForm] = useState<FormState>(blank)
  const [editing, setEditing] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const token = () => localStorage.getItem('eventmaster_token') || ''
  const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` })

  const load = async () => {
    setLoading(true)
    const response = await fetch(`/api/admin/equipment${lowStockOnly ? '?lowStock=5' : ''}`, { headers: { Authorization: `Bearer ${token()}` } })
    if (response.ok) setItems((await response.json()).equipment || [])
    else toast.error('Unable to load equipment')
    setLoading(false)
  }
  useEffect(() => { load() }, [lowStockOnly])

  const save = async () => {
    if (!form.name.trim()) return toast.error('Equipment name is required')
    const response = await fetch('/api/admin/equipment', { method: editing ? 'PATCH' : 'POST', headers: headers(), body: JSON.stringify({ ...(editing ? { id: editing } : {}), ...form, stockQuantity: Number(form.stockQuantity), pricePerDay: Number(form.pricePerDay) }) })
    const data = await response.json()
    if (!response.ok) return toast.error(data.error || 'Unable to save equipment')
    const wasEditing = editing !== null
    setForm(blank); setEditing(null); await load(); toast.success(wasEditing ? 'Equipment updated' : 'Equipment created')
  }

  const edit = (item: Equipment) => { setEditing(item.id); setForm({ name: item.name, description: item.description || '', category: item.category || 'general', stockQuantity: String(item.stock_quantity), pricePerDay: String(item.price_per_day), imageUrl: item.image_url || '' }) }
  const retire = async (id: number) => {
    if (!window.confirm('Retire this equipment? It will no longer be available for new rentals.')) return
    const response = await fetch(`/api/admin/equipment?id=${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token()}` } })
    if (!response.ok) return toast.error('Unable to retire equipment')
    await load(); toast.success('Equipment retired')
  }
  const updateStatus = async (id: number, maintenanceStatus: string) => {
    const response = await fetch('/api/admin/equipment', { method: 'PATCH', headers: headers(), body: JSON.stringify({ id, maintenanceStatus }) })
    if (!response.ok) return toast.error('Unable to update maintenance status')
    setItems(current => current.map(item => item.id === id ? { ...item, maintenance_status: maintenanceStatus } : item))
  }
  const visible = items.filter(item => !search.trim() || `${item.name} ${item.category}`.toLowerCase().includes(search.trim().toLowerCase()))

  return <main className="container mx-auto px-4 py-8"><div className="mb-8 flex items-center gap-4"><Link href="/admin"><Button variant="outline" size="sm"><ArrowLeft className="mr-2 h-4 w-4" />Back</Button></Link><div><h1 className="text-4xl font-bold">Equipment Inventory</h1><p className="text-gray-600">Create, edit, retire, stock, and maintain rental equipment.</p></div></div><div className="grid gap-8 lg:grid-cols-[360px_1fr]"><section className="rounded-xl border p-5"><h2 className="mb-4 text-xl font-semibold">{editing ? 'Edit equipment' : 'Add equipment'}</h2>{(['name', 'category', 'stockQuantity', 'pricePerDay', 'imageUrl'] as const).map(field => <input key={field} className="mb-3 w-full rounded border p-3" type={field === 'stockQuantity' || field === 'pricePerDay' ? 'number' : 'text'} placeholder={field === 'stockQuantity' ? 'Stock quantity' : field === 'pricePerDay' ? 'Price per day' : field === 'imageUrl' ? 'Image URL (optional)' : field[0].toUpperCase() + field.slice(1)} value={form[field]} onChange={event => setForm({ ...form, [field]: event.target.value })} />)}<textarea className="mb-3 w-full rounded border p-3" placeholder="Description" value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} /><div className="flex gap-2"><button className="flex-1 rounded bg-sky-700 px-4 py-3 font-semibold text-white" onClick={save}><Plus className="mr-2 inline h-4 w-4" />{editing ? 'Update' : 'Create'}</button>{editing && <button className="rounded border px-4" onClick={() => { setEditing(null); setForm(blank) }}>Cancel</button>}</div></section><section><div className="mb-4 flex flex-wrap gap-3"><input className="min-w-[220px] flex-1 rounded border p-3" placeholder="Search equipment" value={search} onChange={event => setSearch(event.target.value)} /><label className="flex items-center gap-2 rounded border px-3"><input type="checkbox" checked={lowStockOnly} onChange={event => setLowStockOnly(event.target.checked)} />Low stock</label></div>{loading ? <p>Loading...</p> : <div className="space-y-3">{visible.map(item => <article className="rounded-xl border p-4" key={item.id}><div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"><div className="flex items-center gap-3"><Package className="h-8 w-8 text-sky-700" /><div><h2 className="font-semibold">{item.name}</h2><p className="text-sm text-gray-500">{item.category} · ₹{Number(item.price_per_day).toLocaleString()}/day · Stock {item.stock_quantity}</p></div></div><div className="flex flex-wrap gap-2"><select className="rounded border p-2" value={item.maintenance_status || 'available'} onChange={event => updateStatus(item.id, event.target.value)}><option value="available">Available</option><option value="maintenance">Maintenance</option><option value="retired">Retired</option></select><button className="rounded border p-2 text-sky-700" onClick={() => edit(item)} aria-label={`Edit ${item.name}`}><Pencil className="h-4 w-4" /></button><button className="rounded border p-2 text-red-600" onClick={() => retire(item.id)} aria-label={`Retire ${item.name}`}><Trash2 className="h-4 w-4" /></button></div></div></article>)}</div>}</section></div></main>
}
