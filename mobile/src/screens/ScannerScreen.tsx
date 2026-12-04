import React, { useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { api } from '../api'
import { colors, styles } from '../theme'

export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions(); const [scanned, setScanned] = useState(false); const [result, setResult] = useState('')
  if (!permission) return <View style={styles.safe} />
  if (!permission.granted) return <View style={[styles.safe, styles.screen]}><Text style={styles.title}>Scan equipment</Text><Text style={styles.muted}>Camera permission is required to scan QR or barcode labels.</Text><Pressable style={styles.button} onPress={requestPermission}><Text style={styles.buttonText}>Allow camera</Text></Pressable></View>
  return <View style={styles.safe}><CameraView style={{ flex: 1 }} barcodeScannerSettings={{ barcodeTypes: ['qr', 'code128', 'ean13', 'ean8'] }} onBarcodeScanned={scanned ? undefined : async ({ data }) => { setScanned(true); setResult(data); try { const response = await api(`/api/equipments?id=${encodeURIComponent(data)}`); const item = response.equipments?.[0]; Alert.alert(item ? 'Equipment found' : 'Code scanned', item ? `${item.name}\nAvailable: ${item.in_stock}` : data) } catch { Alert.alert('Code scanned', data) } }}><View style={{ flex: 1, justifyContent: 'flex-end', padding: 20 }}><View style={styles.card}><Text style={styles.text}>{result ? `Scanned: ${result}` : 'Align the equipment code inside the frame'}</Text>{scanned && <Pressable style={styles.button} onPress={() => { setScanned(false); setResult('') }}><Text style={styles.buttonText}>Scan another</Text></Pressable>}</View></View></CameraView></View>
}
