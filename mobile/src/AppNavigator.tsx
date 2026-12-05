import React, { useEffect, useState } from 'react'
import { ActivityIndicator, Platform, Text, View } from 'react-native'
import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { NavigationContainer, DarkTheme } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import AuthScreen from './screens/AuthScreen'
import HomeScreen from './screens/HomeScreen'
import InventoryScreen from './screens/InventoryScreen'
import ScannerScreen from './screens/ScannerScreen'
import ReturnPhotoScreen from './screens/ReturnPhotoScreen'
import PaymentScreen from './screens/PaymentScreen'
import SignatureScreen from './screens/SignatureScreen'
import DeliveryTrackingScreen from './screens/DeliveryTrackingScreen'
import AdminScreen from './screens/AdminScreen'
import { api } from './api'
import { colors, styles } from './theme'
import { User } from './types'

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false })
})

const Stack = createNativeStackNavigator(); const Tabs = createBottomTabNavigator()

function UserTabs({ user, logout }: { user: User; logout: () => void }) {
  return <Tabs.Navigator screenOptions={{ headerShown: false, tabBarStyle: { backgroundColor: colors.panel, borderTopColor: colors.border }, tabBarActiveTintColor: colors.cyan, tabBarInactiveTintColor: colors.muted }}><Tabs.Screen name="Home">{props => <HomeScreen {...props} user={user} onLogout={logout} onInventory={() => props.navigation.navigate('Inventory' as never)} onScanner={() => props.navigation.navigate('Scanner' as never)} />}</Tabs.Screen><Tabs.Screen name="Inventory" component={InventoryScreen} /><Tabs.Screen name="Scanner" component={ScannerScreen} /></Tabs.Navigator>
}

export default function AppNavigator() {
  const [user, setUser] = useState<User | null>(null); const [loading, setLoading] = useState(true)
  useEffect(() => { AsyncStorage.getItem('eventmaster_token').then(async token => { if (token) { try { setUser((await api('/api/auth/verify')).user) } catch { await AsyncStorage.removeItem('eventmaster_token') } } setLoading(false) }) }, [])
  const logout = async () => { await AsyncStorage.removeItem('eventmaster_token'); setUser(null) }
  useEffect(() => {
    if (!user || !Device.isDevice) return
    ;(async () => {
      const current = await Notifications.getPermissionsAsync()
      const status = current.status === 'granted' ? current.status : (await Notifications.requestPermissionsAsync()).status
      if (status !== 'granted') return
      if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'default', importance: Notifications.AndroidImportance.DEFAULT })
      const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID
      const pushToken = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data
      await api('/api/user/devices', { method: 'POST', body: JSON.stringify({ pushToken, platform: Platform.OS }) })
    })().catch(() => undefined)
  }, [user])
  if (loading) return <View style={[styles.safe, { alignItems: 'center', justifyContent: 'center' }]}><ActivityIndicator size="large" color={colors.cyan} /><Text style={styles.muted}>Loading EventMaster...</Text></View>
  if (!user) return <AuthScreen onLogin={setUser} />
  return <NavigationContainer theme={{ ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.navy, card: colors.panel, text: colors.text, primary: colors.cyan } }}><Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: colors.panel }, headerTintColor: colors.text }}><Stack.Screen name="Workspace" options={{ headerShown: false }}>{props => user.role === 'admin' || user.role === 'staff' ? <AdminScreen {...props} user={user} logout={logout} /> : <UserTabs user={user} logout={logout} />}</Stack.Screen><Stack.Screen name="Return photos" component={ReturnPhotoScreen} /><Stack.Screen name="Payment" component={PaymentScreen} /><Stack.Screen name="Signature" component={SignatureScreen} /><Stack.Screen name="Delivery tracking" component={DeliveryTrackingScreen} /></Stack.Navigator></NavigationContainer>
}
