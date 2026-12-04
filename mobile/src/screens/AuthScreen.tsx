import React, { useState } from 'react'
import { Alert, SafeAreaView, Text, TextInput, View } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { api } from '../api'
import { colors, styles } from '../theme'
import { User } from '../types'
import { Pressable } from 'react-native'

export default function AuthScreen({ onLogin }: { onLogin: (user: User) => void }) {
  const [register, setRegister] = useState(false); const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false)
  const submit = async () => {
    if (!email || !password || (register && !name)) return Alert.alert('Missing details', 'Complete all required fields.')
    setBusy(true)
    try { const data = await api(register ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body: JSON.stringify(register ? { name, email, password } : { email, password }) }); await AsyncStorage.setItem('eventmaster_token', data.token); onLogin(data.user) }
    catch (error) { Alert.alert('Sign-in failed', (error as Error).message) } finally { setBusy(false) }
  }
  return <SafeAreaView style={styles.safe}><View style={{ margin: 20, marginTop: 90, padding: 24, borderRadius: 22, backgroundColor: colors.white }}><Text style={{ fontSize: 32, fontWeight: '900', color: colors.navy }}>EventMaster</Text><Text style={{ color: '#64748b', marginTop: 6, marginBottom: 24 }}>Rent, manage, and deliver events</Text>{register && <TextInput style={styles.input} placeholder="Full name" value={name} onChangeText={setName} />}{<TextInput style={styles.input} placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />}<TextInput style={styles.input} placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} /><Pressable style={styles.button} onPress={submit}><Text style={styles.buttonText}>{busy ? 'Please wait...' : register ? 'Create account' : 'Sign in'}</Text></Pressable><Pressable style={[styles.button, styles.buttonSecondary]} onPress={() => setRegister(!register)}><Text style={[styles.buttonText, styles.buttonSecondaryText]}>{register ? 'Already have an account' : 'Create an account'}</Text></Pressable></View></SafeAreaView>
}
