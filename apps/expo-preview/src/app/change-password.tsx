import { useTheme } from '../lib/theme';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { BackHeader } from '../components/back-header';
import { Field, Notice, PrimaryButton, Screen, Title } from '../components/ui';
import { api, storedRefreshToken } from '../lib/api';
import { useAuth } from '../lib/auth';

export default function ChangePasswordScreen() {
  const { styles } = useTheme(createStyles);
  const { user, refreshUser } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const hasPassword = user?.hasPassword !== false;

  async function save() {
    if (next.length < 8) { setMessage('Yangi parol kamida 8 ta belgi bo‘lsin.'); return; }
    if (next !== confirm) { setMessage('Parollar mos kelmadi.'); return; }
    if (hasPassword && !current) { setMessage('Joriy parolni kiriting.'); return; }
    setBusy(true); setMessage('');
    try {
      const refreshToken = await storedRefreshToken();
      const keepSession = refreshToken ? { refreshToken } : {};
      await api(hasPassword ? '/auth/change-password' : '/auth/set-password', {
        method: 'PATCH', body: JSON.stringify(hasPassword ? { currentPassword: current, newPassword: next, ...keepSession } : { password: next, ...keepSession }),
      });
      await refreshUser();
      router.back();
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Parol saqlanmadi.'); }
    finally { setBusy(false); }
  }

  return <Screen><BackHeader title="Parol" /><Title subtitle="Hisobingiz xavfsizligi uchun yangi parol tanlang">{hasPassword ? 'Parolni almashtirish' : 'Parol o‘rnatish'}</Title>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.form}>
      {message ? <Notice message={message} /> : null}
      {hasPassword ? <Field label="Joriy parol" icon="lock-closed-outline" value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" textContentType="password" /> : null}
      <Field label="Yangi parol" icon="key-outline" value={next} onChangeText={setNext} secureTextEntry autoCapitalize="none" textContentType="newPassword" />
      <Field label="Yangi parolni tasdiqlang" icon="shield-checkmark-outline" value={confirm} onChangeText={setConfirm} secureTextEntry autoCapitalize="none" textContentType="newPassword" />
      <PrimaryButton title="Parolni saqlash" busy={busy} onPress={() => void save()} />
    </KeyboardAvoidingView>
  </Screen>;
}
const createStyles = () => StyleSheet.create({ form: { gap: 17 } });
