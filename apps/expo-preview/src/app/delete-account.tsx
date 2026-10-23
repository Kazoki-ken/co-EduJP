import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../components/app-background';
import { BackHeader } from '../components/back-header';
import { Field, Notice, PrimaryButton } from '../components/ui';
import { useAuth } from '../lib/auth';
import { api, clearTokens } from '../lib/api';
import { radius, useTheme, type ThemeColors } from '../lib/theme';

const CONFIRMATION = "o'chirishga roziman";

export default function DeleteAccountScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { user, logout } = useAuth();
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  // The learner types the phrase themselves; apostrophe style does not matter.
  const confirmed = confirmation.trim().toLowerCase().replace(/[‘’ʻʼ`´]/g, "'") === CONFIRMATION;
  async function remove() {
    if (!user || busy || !confirmed) return;
    setBusy(true); setError('');
    try {
      await api('/auth/account', { method: 'DELETE', timeoutMs: 90000, body: JSON.stringify({ confirmation }) });
      await clearTokens(); await logout(); router.replace('/welcome');
    } catch (e) { setError(e instanceof Error ? e.message : 'Hisob o‘chmadi. Qayta urinib ko‘ring.'); }
    finally { setBusy(false); }
  }
  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground /><BackHeader title="Hisobni o‘chirish" /><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
    <View style={styles.card}><Ionicons name="trash-outline" size={32} color={colors.danger} />
      <Text style={styles.title}>Hisobingiz butunlay o‘chadi</Text>
      <Text style={styles.body}>Profilingiz, o‘quv natijalaringiz, AI suhbatlaringiz va shaxsiy materiallaringiz o‘chiriladi. Bu amalni qaytarib bo‘lmaydi.</Text>
      {Platform.OS === 'android' ? <><Text style={styles.body}>Hisobni o‘chirish Google Play obunangizni avtomatik bekor qilmaydi. To‘lov yangilanmasligi uchun obunani alohida bekor qiling.</Text>
      <Text onPress={() => void Linking.openURL('https://play.google.com/store/account/subscriptions')} style={styles.link}>Obunalarni boshqarish</Text></> : null}
      {error ? <Notice message={error} /> : null}
      <Field label={`Tasdiqlash uchun “${CONFIRMATION}” deb yozing`} value={confirmation} onChangeText={setConfirmation} placeholder={CONFIRMATION} autoCapitalize="none" autoCorrect={false} />
      <PrimaryButton title="Hisobni butunlay o‘chirish" busy={busy} disabled={!confirmed} onPress={() => void remove()} />
      <Text onPress={() => void Linking.openURL('https://edujp.uz/privacy.html')} style={styles.link}>Maxfiylik siyosati</Text>
    </View>
  </ScrollView></SafeAreaView>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 20, paddingBottom: 48 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.card, padding: 20, gap: 18 },
  title: { color: colors.text, fontSize: 24, fontWeight: '800' }, body: { color: colors.secondary, fontSize: 14, lineHeight: 22 }, link: { color: colors.primary, fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' },
});
