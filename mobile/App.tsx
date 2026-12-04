import React, { useEffect, useState } from 'react'
import {
  ActivityIndicator, Alert, FlatList, Pressable, SafeAreaView,
  ScrollView, StyleSheet, Text, TextInput, View
} from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { StatusBar } from 'expo-status-bar'

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000'
type User = { id: number; name: string; email: string; role: 'user' | 'admin' }
type Booking = { id: number; service_name: string; event_date: string; status: string; total_amount?: number; guests: number }

async function api(path: string, options: RequestInit = {}) {
  const token = await AsyncStorage.getItem('eventmaster_token')
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) }
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || data.message || 'Request failed')
  return data
}

function Button({ title, onPress, secondary = false }: { title: string; onPress: () => void; secondary?: boolean }) {
  return <Pressable style={[styles.button, secondary && styles.secondaryButton]} onPress={onPress}><Text style={[styles.buttonText, secondary && styles.secondaryText]}>{title}</Text></Pressable>
}

function Login({ onLogin }: { onLogin: (user: User) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [register, setRegister] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    if (!email || !password || (register && !name)) return Alert.alert('Missing details', 'Complete all required fields.')
    setBusy(true)
    try {
      const data = await api(register ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body: JSON.stringify(register ? { name, email, password } : { email, password }) })
      await AsyncStorage.setItem('eventmaster_token', data.token)
      onLogin(data.user)
    } catch (e) { Alert.alert('Unable to sign in', (e as Error).message) } finally { setBusy(false) }
  }
  return <SafeAreaView style={styles.safe}><StatusBar style="light" /><View style={styles.authCard}>
    <Text style={styles.brand}>EventMaster</Text><Text style={styles.subtitle}>{register ? 'Create your account' : 'Plan beautiful events'}</Text>
    {register && <TextInput style={styles.input} placeholder="Full name" value={name} onChangeText={setName} />}
    <TextInput style={styles.input} placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
    <TextInput style={styles.input} placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} />
    <Button title={busy ? 'Please wait...' : register ? 'Create account' : 'Sign in'} onPress={submit} />
    <Button title={register ? 'I already have an account' : 'Create a new account'} onPress={() => setRegister(!register)} secondary />
  </View></SafeAreaView>
}

function UserHome({ user, logout }: { user: User; logout: () => void }) {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [showForm, setShowForm] = useState(false)
  const [service, setService] = useState('')
  const [date, setDate] = useState('')
  const [guests, setGuests] = useState('')
  const [busy, setBusy] = useState(false)
  const load = async () => { try { setBookings((await api('/api/bookings')).bookings || []) } catch (e) { Alert.alert('Could not load bookings', (e as Error).message) } }
  useEffect(() => { load() }, [])
  const book = async () => {
    if (!service || !date || !guests) return Alert.alert('Missing details', 'Choose a service, date, and guest count.')
    setBusy(true)
    try { await api('/api/bookings', { method: 'POST', body: JSON.stringify({ serviceName: service, eventDate: date, guests: Number(guests), budget: 0, message: '' }) }); setShowForm(false); setService(''); setDate(''); setGuests(''); await load(); Alert.alert('Submitted', 'Your booking request is pending review.') }
    catch (e) { Alert.alert('Booking failed', (e as Error).message) } finally { setBusy(false) }
  }
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.container}><View style={styles.header}><View><Text style={styles.title}>Hello, {user.name}</Text><Text style={styles.muted}>Your event dashboard</Text></View><Pressable onPress={logout}><Text style={styles.link}>Log out</Text></Pressable></View>
    <View style={styles.stat}><Text style={styles.statNumber}>{bookings.length}</Text><Text style={styles.muted}>Total bookings</Text></View><Button title={showForm ? 'Close booking form' : 'New booking'} onPress={() => setShowForm(!showForm)} />
    {showForm && <View style={styles.card}><Text style={styles.cardTitle}>Request an event</Text><TextInput style={styles.input} placeholder="Service (e.g. Wedding)" value={service} onChangeText={setService} /><TextInput style={styles.input} placeholder="Event date (YYYY-MM-DD)" value={date} onChangeText={setDate} /><TextInput style={styles.input} placeholder="Number of guests" keyboardType="number-pad" value={guests} onChangeText={setGuests} /><Button title={busy ? 'Submitting...' : 'Submit request'} onPress={book} /></View>}
    <Text style={styles.sectionTitle}>Recent bookings</Text><FlatList data={bookings} scrollEnabled={false} keyExtractor={item => String(item.id)} ListEmptyComponent={<Text style={styles.muted}>No bookings yet.</Text>} renderItem={({ item }) => <View style={styles.card}><View style={styles.row}><Text style={styles.cardTitle}>{item.service_name}</Text><Text style={styles.badge}>{item.status}</Text></View><Text style={styles.muted}>{item.event_date} · {item.guests} guests</Text></View>} />
  </ScrollView></SafeAreaView>
}

function AdminHome({ user, logout }: { user: User; logout: () => void }) {
  const [stats, setStats] = useState<any>(null); const [bookings, setBookings] = useState<Booking[]>([]); const [users, setUsers] = useState<User[]>([])
  const load = async () => { try { const [s, b, u] = await Promise.all([api('/api/admin/stats'), api('/api/admin/bookings'), api('/api/admin/users')]); setStats(s); setBookings(b.bookings || []); setUsers(u.users || []) } catch (e) { Alert.alert('Admin data unavailable', (e as Error).message) } }
  useEffect(() => { load() }, [])
  const update = async (id: number, status: string) => { try { await api(`/api/admin/bookings/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }); await load() } catch (e) { Alert.alert('Update failed', (e as Error).message) } }
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.container}><View style={styles.header}><View><Text style={styles.title}>Admin console</Text><Text style={styles.muted}>{user.email}</Text></View><Pressable onPress={logout}><Text style={styles.link}>Log out</Text></Pressable></View><View style={styles.metrics}><View style={styles.metric}><Text style={styles.statNumber}>{stats?.totalUsers ?? '—'}</Text><Text style={styles.muted}>Users</Text></View><View style={styles.metric}><Text style={styles.statNumber}>{stats?.totalBookings ?? '—'}</Text><Text style={styles.muted}>Bookings</Text></View><View style={styles.metric}><Text style={styles.statNumber}>₹{Number(stats?.revenue || 0).toLocaleString()}</Text><Text style={styles.muted}>Revenue</Text></View></View><Text style={styles.sectionTitle}>Manage bookings</Text>{bookings.map(item => <View style={styles.card} key={item.id}><View style={styles.row}><Text style={styles.cardTitle}>{item.service_name}</Text><Text style={styles.badge}>{item.status}</Text></View><Text style={styles.muted}>{item.event_date} · {item.guests} guests</Text>{item.status === 'pending' && <View style={styles.actions}><Button title="Confirm" onPress={() => update(item.id, 'confirmed')} /><Button title="Cancel" secondary onPress={() => update(item.id, 'cancelled')} /></View>}</View>)}<Text style={styles.sectionTitle}>Users ({users.length})</Text>{users.slice(0, 10).map(item => <View style={styles.userRow} key={item.id}><Text style={styles.cardTitle}>{item.name}</Text><Text style={styles.muted}>{item.email}</Text></View>)}</ScrollView></SafeAreaView>
}

export default function App() {
  const [user, setUser] = useState<User | null>(null); const [loading, setLoading] = useState(true)
  useEffect(() => { AsyncStorage.getItem('eventmaster_token').then(async token => { if (token) { try { setUser((await api('/api/auth/verify')).user) } catch { await AsyncStorage.removeItem('eventmaster_token') } } setLoading(false) }) }, [])
  const logout = async () => { await AsyncStorage.removeItem('eventmaster_token'); setUser(null) }
  if (loading) return <SafeAreaView style={styles.safe}><ActivityIndicator size="large" color="#38bdf8" /></SafeAreaView>
  if (!user) return <Login onLogin={setUser} />
  return user.role === 'admin' ? <AdminHome user={user} logout={logout} /> : <UserHome user={user} logout={logout} />
}

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: '#0f172a' }, container: { padding: 20, paddingBottom: 40 }, authCard: { margin: 20, marginTop: 100, padding: 24, borderRadius: 20, backgroundColor: '#fff' }, brand: { fontSize: 32, fontWeight: '800', color: '#0f172a' }, subtitle: { color: '#64748b', marginTop: 6, marginBottom: 24, fontSize: 16 }, input: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 14, marginBottom: 12, color: '#0f172a' }, button: { backgroundColor: '#0284c7', padding: 14, borderRadius: 12, alignItems: 'center', marginTop: 8, flex: 1 }, secondaryButton: { backgroundColor: '#e0f2fe' }, buttonText: { color: '#fff', fontWeight: '700' }, secondaryText: { color: '#0369a1' }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }, title: { color: '#fff', fontSize: 26, fontWeight: '800' }, muted: { color: '#94a3b8', marginTop: 4 }, link: { color: '#7dd3fc', fontWeight: '700' }, stat: { backgroundColor: '#1e293b', padding: 20, borderRadius: 16, marginBottom: 12 }, statNumber: { color: '#fff', fontSize: 28, fontWeight: '800' }, card: { backgroundColor: '#1e293b', padding: 16, borderRadius: 16, marginTop: 12 }, cardTitle: { color: '#fff', fontSize: 16, fontWeight: '700' }, row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, badge: { backgroundColor: '#164e63', color: '#bae6fd', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10, overflow: 'hidden', textTransform: 'capitalize' }, sectionTitle: { color: '#fff', fontSize: 20, fontWeight: '800', marginTop: 26, marginBottom: 8 }, actions: { flexDirection: 'row', gap: 8, marginTop: 10 }, metrics: { flexDirection: 'row', gap: 8 }, metric: { backgroundColor: '#1e293b', padding: 14, borderRadius: 14, flex: 1 }, userRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#1e293b' } })
