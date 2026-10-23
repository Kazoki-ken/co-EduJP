import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../components/app-background';
import { Field, Notice, PrimaryButton } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme, type ThemeColors } from '../lib/theme';

export default function CompleteGoogleProfile() {
  const { styles } = useTheme(createStyles);
  const { refreshUser } = useAuth();
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit() {
    if (busy) return;
    const name = username.trim();
    if (!/^[a-zA-Z0-9_]{3,30}$/.test(name)) { setError('Nom 3–30 ta lotin harfi, raqam yoki _ dan iborat bo‘lsin.'); return; }
    setBusy(true); setError('');
    try {
      await api('/auth/set-username', { method: 'PATCH', body: JSON.stringify({ username: name }) });
      await refreshUser();
      router.replace('/onboarding');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Profilni saqlab bo‘lmadi.'); }
    finally { setBusy(false); }
  }
  return <SafeAreaView style={styles.root}><AppBackground /><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
    <Text style={styles.title}>Hisobingiz ulandi</Text>
    <Text style={styles.subtitle}>KitsuGO uchun foydalanuvchi nomini tanlang.</Text>
    <View style={styles.form}>{error ? <Notice message={error} /> : null}
      <Field label="Foydalanuvchi nomi" icon="person-outline" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} maxLength={30} placeholder="Masalan: nihongo_student" onSubmitEditing={() => void submit()} />
      <PrimaryButton title="Davom etish" icon="arrow-forward" busy={busy} onPress={() => void submit()} />
    </View>
  </ScrollView></SafeAreaView>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, maxWidth: 520, width: '100%', alignSelf: 'center' },
  title: { color: colors.text, fontSize: 27, fontWeight: '900' },
  subtitle: { color: colors.secondary, fontSize: 15, lineHeight: 22, marginTop: 10, marginBottom: 24 },
  form: { gap: 16 },
});
