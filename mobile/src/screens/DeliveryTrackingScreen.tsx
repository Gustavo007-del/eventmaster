import React, { useEffect, useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'
import * as Location from 'expo-location'
import { api } from '../api'
import { colors, styles } from '../theme'

export default function DeliveryTrackingScreen({ route }: any) {
  const rentalId = Number(route.params?.rentalId)
  const [sharing, setSharing] = useState(false); const [status, setStatus] = useState('in_transit'); const [last, setLast] = useState<any>(null)
  const sendLocation = async () => {
    const permission = await Location.requestForegroundPermissionsAsync()
    if (permission.status !== 'granted') return Alert.alert('Location permission needed', 'Allow location access to track this delivery.')
    const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
    const data = await api(`/api/equipment-rentals/${rentalId}/location`, { method: 'POST', body: JSON.stringify({ latitude: current.coords.latitude, longitude: current.coords.longitude, accuracy: current.coords.accuracy, status }) })
    setLast(data.location)
  }
  useEffect(() => { if (!sharing) return; let timer: ReturnType<typeof setInterval> | undefined; sendLocation().catch(error => Alert.alert('Location update failed', (error as Error).message)); timer = setInterval(() => { sendLocation().catch(() => undefined) }, 60_000); return () => { if (timer) clearInterval(timer) } }, [sharing, status])
  return <View style={styles.safe}><View style={styles.screen}><Text style={styles.title}>Delivery tracking</Text><Text style={styles.muted}>Rental #{rentalId}</Text><Text style={styles.text}>Location is shared with authorized EventMaster staff while tracking is active.</Text><View style={styles.row}>{['assigned', 'in_transit', 'delivered', 'picked_up'].map(item => <Pressable key={item} style={[styles.button, status === item ? null : styles.buttonSecondary, { flex: 1 }]} onPress={() => setStatus(item)}><Text style={[styles.buttonText, status === item ? null : styles.buttonSecondaryText]}>{item.replace('_', ' ')}</Text></Pressable>)}</View><Pressable style={styles.button} onPress={() => setSharing(value => !value)}><Text style={styles.buttonText}>{sharing ? 'Stop sharing location' : 'Start sharing location'}</Text></Pressable><Pressable style={[styles.button, styles.buttonSecondary]} onPress={() => sendLocation().catch(error => Alert.alert('Location update failed', (error as Error).message))}><Text style={[styles.buttonText, styles.buttonSecondaryText]}>Send location now</Text></Pressable>{last && <Text style={styles.muted}>Last sent: {new Date(last.created_at).toLocaleString()} ({last.latitude}, {last.longitude})</Text>}</View></View>
}
