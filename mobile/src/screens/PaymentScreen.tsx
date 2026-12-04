import React, { useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'
import RazorpayCheckout from 'react-native-razorpay'
import { api } from '../api'
import { colors, styles } from '../theme'

export default function PaymentScreen({ route }: any) {
  const { rentalId, amount, email } = route.params || {}; const [busy, setBusy] = useState(false)
  const pay = async () => {
    if (!rentalId || !amount) return Alert.alert('Payment unavailable', 'Create a rental before starting payment.')
    setBusy(true)
    try {
      const order = await api('/api/payments/rental-order', { method: 'POST', body: JSON.stringify({ rentalId, amount, email }) })
      const result = await RazorpayCheckout.open({ key: order.keyId, amount: order.amount, currency: order.currency, name: 'EventMaster', description: `Rental ${rentalId}`, order_id: order.orderId, prefill: { email } })
      await api('/api/payments/rental-verify', { method: 'POST', body: JSON.stringify({ rentalId, amount, email, ...result }) })
      Alert.alert('Payment successful', 'Your payment has been recorded.')
    } catch (error) { Alert.alert('Payment not completed', (error as Error).message) } finally { setBusy(false) }
  }
  return <View style={[styles.safe, styles.screen]}><Text style={styles.title}>Secure payment</Text><Text style={styles.subtitle}>Rental #{rentalId}</Text><View style={styles.card}><Text style={styles.text}>Amount due</Text><Text style={{ color: colors.cyan, fontSize: 32, fontWeight: '900', marginTop: 8 }}>₹{Number(amount || 0).toLocaleString()}</Text><Text style={styles.muted}>Razorpay checkout opens securely on your device.</Text></View><Pressable style={styles.button} onPress={pay} disabled={busy}><Text style={styles.buttonText}>{busy ? 'Opening checkout...' : 'Pay now'}</Text></Pressable><Text style={[styles.muted, { marginTop: 12 }]}>Payments require Razorpay keys on the backend and a native APK build. Expo Go cannot load the Razorpay native module.</Text></View>
}
