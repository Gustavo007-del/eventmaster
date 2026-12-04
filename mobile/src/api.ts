import AsyncStorage from '@react-native-async-storage/async-storage'

export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000'

export async function api(path: string, options: RequestInit = {}) {
  const token = await AsyncStorage.getItem('eventmaster_token')
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) }
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || data.message || 'Request failed')
  return data
}

export async function uploadPhoto(path: string, rentalId: number, uri: string) {
  const token = await AsyncStorage.getItem('eventmaster_token')
  const form = new FormData()
  form.append('rentalId', String(rentalId))
  form.append('photo', { uri, name: `return-${rentalId}.jpg`, type: 'image/jpeg' } as any)
  const response = await fetch(`${API_URL}${path}`, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'Photo upload failed')
  return data
}

export async function openWhatsApp(phone: string, message: string) {
  const digits = phone.replace(/\D/g, '')
  const url = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
  const { Linking } = await import('react-native')
  await Linking.openURL(url)
}
