import { StyleSheet } from 'react-native';

const BLUE = '#1463d8';

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  pad: { padding: 16, gap: 10 },
  map: { flex: 1 },
  top: { paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  bottom: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  flexText: { flex: 1, color: '#111', fontSize: 15 },
  input: { borderWidth: 1, borderColor: '#c7ccd4', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: '#111' },
  results: { maxHeight: 220 },
  result: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#c7ccd4' },
  text: { color: '#111', fontSize: 15 },
  hint: { color: '#5b6472', fontSize: 13 },
  heading: { fontSize: 24, fontWeight: '700', color: '#111' },
  label: { fontSize: 13, color: '#5b6472', marginTop: 6 },
  big: { fontSize: 34, fontWeight: '800', color: '#111' },
  error: { color: '#b3261e', fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#c7ccd4', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
  chipOn: { backgroundColor: BLUE, borderColor: BLUE },
  chipText: { color: '#111' },
  chipTextOn: { color: '#fff', fontWeight: '600' },
  primary: { backgroundColor: BLUE, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 18, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  secondary: { borderWidth: 1, borderColor: BLUE, borderRadius: 12, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center' },
  secondaryText: { color: BLUE, fontWeight: '600', fontSize: 16 },
  stop: { backgroundColor: '#b3261e' },
});
