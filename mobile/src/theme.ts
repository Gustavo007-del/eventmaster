import { StyleSheet } from 'react-native'

export const colors = { navy: '#0f172a', panel: '#1e293b', blue: '#0284c7', cyan: '#38bdf8', text: '#f8fafc', muted: '#94a3b8', border: '#334155', white: '#ffffff', danger: '#f87171', green: '#4ade80' }
export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.navy },
  screen: { flexGrow: 1, padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 },
  title: { color: colors.text, fontSize: 26, fontWeight: '800' },
  subtitle: { color: colors.muted, marginTop: 4 },
  card: { backgroundColor: colors.panel, borderRadius: 18, padding: 16, marginBottom: 12 },
  input: { backgroundColor: '#f8fafc', borderRadius: 12, padding: 14, color: colors.navy, marginBottom: 12 },
  button: { backgroundColor: colors.blue, padding: 14, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  buttonSecondary: { backgroundColor: '#e0f2fe' },
  buttonText: { color: colors.white, fontWeight: '800' },
  buttonSecondaryText: { color: '#0369a1' },
  section: { color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 20, marginBottom: 10 },
  muted: { color: colors.muted },
  text: { color: colors.text },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  badge: { backgroundColor: '#164e63', color: '#bae6fd', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10, overflow: 'hidden', textTransform: 'capitalize' }
})
