import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Text } from 'react-native';
import { BackHeader } from '../components/back-header';
import { Card, Field, Notice, PrimaryButton, Screen, Title } from '../components/ui';
import { ConsentNotice } from '../components/privacy-consent';
import { api, jsonBody, type AuthTokens } from '../lib/api';
import { useAuth, type AuthUser } from '../lib/auth';
import { accountEntryRoute } from '../lib/account-entry';
import { radius, useTheme, type ThemeColors } from '../lib/theme';

interface StartResult { token: string; botUsername: string }
interface StatusResult { status: 'PENDING'|'VERIFIED'; accessToken?: string; refreshToken?: string; user?: AuthUser; isNewUser?: boolean }

export default function RegisterPhoneScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { phone: initialPhone, mode } = useLocalSearchParams<{ phone?: string; mode?: string }>();
  // Same Telegram flow, two purposes: open an account, or set a new password.
  const reset = mode === 'reset';
  /** The number already has an account: the bot confirms it and the app signs in. */
  const signIn = mode === 'login';
  const { completePhoneLogin } = useAuth();
  const [phone, setPhone] = useState(initialPhone ?? '+998');
  const [session, setSession] = useState<StartResult|null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const checking = useRef(false);
  const completed = useRef(false);

  const check = useCallback(async () => {
    if (!session || checking.current || completed.current) return;
    checking.current = true;
    try {
      const result = await api<StatusResult>(`/auth/phone/status/${encodeURIComponent(session.token)}`, {}, false);
      if (result.status === 'VERIFIED' && result.accessToken && result.refreshToken && result.user) {
        completed.current = true;
        await completePhoneLogin(result as AuthTokens, result.user);
        // A new account first chooses its name, then onboarding — the same
        // path Google and Apple sign-ups take.
        router.replace(accountEntryRoute(result.user));
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Tasdiqlash tekshiruvi ishlamadi.';
      setError(message);
      if (/muddati|topilmadi|expired/i.test(message)) setSession(null);
    } finally { checking.current = false; }
  }, [session, completePhoneLogin]);
  useEffect(() => {
    if (!session) return;
    const interval = setInterval(() => { void check(); }, 3000);
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') void check(); });
    return () => { clearInterval(interval); listener.remove(); };
  }, [session, check]);

  const start = useCallback(async () => {
    const digits = phone.replace(/\D/g, '');
    if (!/^998\d{9}$/.test(digits)) { setError('O‘zbekiston raqamini +998 bilan to‘liq kiriting.'); return; }
    setBusy(true); setError('');
    try {
      const next = await api<StartResult>(reset ? '/auth/phone/reset/start' : '/auth/phone/start', jsonBody({ phone: `+${digits}` }), false);
      setSession(next);
      await Linking.openURL(`https://t.me/${next.botUsername.replace(/^@/, '')}?start=${encodeURIComponent(next.token)}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Telegram ochilmadi.'); }
    finally { setBusy(false); }
  }, [phone, reset]);

  return <Screen><BackHeader title="Telefon orqali" /><Title subtitle="Telegram botda raqamingizni tasdiqlang">{reset ? 'Parolni tiklash' : signIn ? 'Telegram orqali kirish' : 'Telefon bilan ro‘yxatdan o‘tish'}</Title>
    {error ? <Notice message={error} /> : null}
    {!session ? <><Card><Text style={styles.step}>1. Telefon raqamingizni kiriting</Text><Text style={styles.detail}>{reset ? 'Botda raqamingizni yuborasiz va yangi parol yozasiz. Keyin ilova o‘zi kiradi.' : signIn ? 'Bu raqamga hisob ochilgan. Botda raqamingizni yuboring — ilova o‘zi kiradi, parol kerak emas.' : 'Faqat +998 raqamlar qo‘llanadi. Botda raqamingizni yuborib, parol tanlaysiz; nomni keyin ilovada tanlaysiz.'}</Text></Card><Field label="Telefon raqam" icon="call-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+998 90 123 45 67" /><Text style={styles.muted}>Bir akkauntda bitta faol qurilma bo‘ladi. Yangi qurilmada kirish avvalgisidan chiqaradi.</Text><PrimaryButton title="Telegramda tasdiqlash" icon="paper-plane-outline" busy={busy} onPress={() => void start()} />{reset ? null : <ConsentNotice />}</> : <><Card style={styles.waitCard}><Ionicons name="phone-portrait-outline" size={39} color={colors.primary} /><Text style={styles.waitTitle}>Telegram tasdiqlash kutilmoqda</Text><Text style={styles.detail}>Botda 2 qadam: raqam → parol. Bot «Tayyor» demaguncha qaytmang — keyin ilovada o‘zingizga nom tanlaysiz.</Text><Text style={styles.timer}>Havola 5 daqiqa amal qiladi</Text></Card><PrimaryButton title="Telegramga qaytish" icon="paper-plane-outline" onPress={() => void Linking.openURL(`https://t.me/${session.botUsername.replace(/^@/, '')}?start=${encodeURIComponent(session.token)}`)} /><Pressable onPress={() => void check()} style={styles.retry}><Text style={styles.retryText}>Holatni hozir tekshirish</Text></Pressable><Pressable onPress={() => setSession(null)} style={styles.retry}><Text style={styles.muted}>Boshqa raqam kiritish</Text></Pressable></>}
  </Screen>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({ step: { color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 8 }, detail: { color: colors.secondary, fontSize: 14, lineHeight: 21, textAlign: 'center' }, waitCard: { alignItems: 'center', gap: 11, paddingVertical: 26 }, waitTitle: { color: colors.text, fontWeight: '900', fontSize: 18, textAlign: 'center' }, timer: { color: colors.primary, fontWeight: '800', marginTop: 8 }, retry: { alignItems: 'center', padding: 11, borderRadius: radius.small }, retryText: { color: colors.primary, fontWeight: '800' }, muted: { color: colors.muted, fontWeight: '700' } });
