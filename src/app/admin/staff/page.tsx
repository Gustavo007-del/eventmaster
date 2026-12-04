'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'

type Staff = { id: number; name: string; email: string; role: string; active: boolean; permissions: Record<string, boolean> }

export default function StaffPage() {
  const [staff, setStaff] = useState<Staff[]>([]); const [form, setForm] = useState({ name: '', email: '', password: '', permissions: 'rentals.read,rentals.write,reports.read,inventory.read' }); const [error, setError] = useState('')
  const token = () => localStorage.getItem('eventmaster_token') || ''
  const load = async () => { const response = await fetch('/api/admin/staff', { headers: { Authorization: `Bearer ${token()}` } }); if (response.ok) setStaff((await response.json()).staff || []) }
  useEffect(() => { load() }, [])
  const create = async () => { setError(''); const permissions = Object.fromEntries(form.permissions.split(',').map(item => [item.trim(), true]).filter(([key]) => key)); const response = await fetch('/api/admin/staff', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` }, body: JSON.stringify({ ...form, permissions }) }); const data = await response.json(); if (!response.ok) return setError(data.error || 'Unable to create staff'); setForm({ name: '', email: '', password: '', permissions: form.permissions }); await load() }
  return <main className="container mx-auto max-w-4xl px-4 py-8"><Link href="/admin" className="text-sky-700">Back to dashboard</Link><h1 className="text-4xl font-bold mt-4">Staff accounts</h1><p className="text-gray-600 mb-6">Create staff users with comma-separated permission keys.</p><div className="grid md:grid-cols-2 gap-3 border rounded-xl p-5 mb-8"><input className="border rounded-lg p-3" placeholder="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /><input className="border rounded-lg p-3" placeholder="Email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /><input className="border rounded-lg p-3" placeholder="Temporary password" type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /><input className="border rounded-lg p-3 md:col-span-2" placeholder="rentals.read,reports.read" value={form.permissions} onChange={e => setForm({ ...form, permissions: e.target.value })} /><Button onClick={create}>Create staff account</Button>{error && <p className="text-red-600 md:col-span-2">{error}</p>}</div><div className="space-y-3">{staff.map(item => <div className="border rounded-xl p-4" key={item.id}><div className="flex justify-between"><span className="font-semibold">{item.name}</span><span className={item.active ? 'text-green-700' : 'text-red-700'}>{item.active ? 'Active' : 'Disabled'}</span></div><p className="text-gray-600">{item.email}</p><p className="text-xs text-gray-500 mt-2">{Object.keys(item.permissions || {}).filter(key => item.permissions[key]).join(', ') || 'No permissions'}</p></div>)}</div></main>
}
