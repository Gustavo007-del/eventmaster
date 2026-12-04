import React, { useRef, useState } from 'react'
import { Alert, Pressable, Text, TextInput, View } from 'react-native'
import SignatureCanvas from 'react-native-signature-canvas'
import { api } from '../api'
import { colors, styles } from '../theme'

export default function SignatureScreen({ route, navigation }: any) {
  const rentalId = Number(route.params?.rentalId)
  const [name, setName] = useState(route.params?.name || '')
  const [email, setEmail] = useState(route.params?.email || '')
  const [saving, setSaving] = useState(false)
  const signatureRef = useRef<any>(null)
  const agreement = `I confirm that the equipment listed on rental ${rentalId} was handed over in the recorded condition. I agree to return it on time and accept the applicable rental, damage, loss, and late-fee terms.`
  const save = async (signatureData: string) => {
    if (!name.trim()) return Alert.alert('Signer name required', 'Enter the customer name before signing.')
    setSaving(true)
    try {
      await api(`/api/equipment-rentals/${rentalId}/signature`, { method: 'POST', body: JSON.stringify({ signerName: name.trim(), signerEmail: email.trim(), signatureData, agreementText: agreement }) })
      Alert.alert('Signature saved', 'The signed rental agreement was recorded.'); navigation.goBack()
    } catch (error) { Alert.alert('Unable to save signature', (error as Error).message) } finally { setSaving(false) }
  }
  return <View style={styles.safe}><View style={styles.screen}><Text style={styles.title}>Rental agreement</Text><Text style={styles.muted}>Rental #{rentalId}</Text><TextInput style={styles.input} placeholder="Signer name" value={name} onChangeText={setName} /><TextInput style={styles.input} placeholder="Signer email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" /><Text style={styles.text}>{agreement}</Text><View style={{ height: 260, marginTop: 12, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}><SignatureCanvas ref={signatureRef} onOK={save} onEmpty={() => Alert.alert('Signature required', 'Please sign inside the box.')} descriptionText="Sign above" clearText="Clear" confirmText={saving ? 'Saving...' : 'Save signature'} autoClear={false} backgroundColor={colors.panel} penColor={colors.text} webStyle={`.m-signature-pad--footer {display:flex; justify-content:space-between;} body {background:${colors.panel};}`}/></View><Pressable style={[styles.button, { marginTop: 16 }]} disabled={saving} onPress={() => signatureRef.current?.readSignature()}><Text style={styles.buttonText}>{saving ? 'Saving...' : 'Save signed agreement'}</Text></Pressable></View></View>
}
