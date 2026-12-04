import { AppBackground } from '../components/app-background';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../components/back-header';
import { PremiumIcon } from '../components/premium-icon';
import { ProfileHeader } from '../components/profile-header';
import { Notice } from '../components/ui';
import { AppleAuthButton } from '../components/apple-auth-button';
import { getAppleProof } from '../lib/apple-signin';
import { api, apiBaseUrl, jsonBody } from '../lib/api';
import { useAuth } from '../lib/auth';
import { FEATURES } from '../lib/features';
import { premiumFeaturesOpen } from '../lib/premium';
import { radius, useTheme, type ThemeColors, themeColor } from '../lib/theme';

const sections = [
  { title: 'Profil dizayni', icon: 'color-palette-outline' as const, href: '/profile-appearance' as const },
  { title: 'Saqlangan so‘zlar', icon: 'bookmark-outline' as const, href: '/saved-words' as const },
  ...(FEATURES.videoLessons ? [{ title: 'Dars eslatmalari', icon: 'notifications-outline' as const, href: '/course-reminders' as const }] : []),
  { title: 'AI suhbat', icon: 'chatbubbles-outline' as const, href: '/chat' as const },
  { title: 'Uskunalar', icon: 'construct-outline' as const, href: '/tools' as const },
  { title: 'Haftalik reyting', icon: 'trophy-outline' as const, href: '/leaderboard' as const },
  ...(FEATURES.premium ? [{ title: 'Premium', icon: 'premium' as const, href: '/premium' as const }] : []),
  { title: 'Parolni boshqarish', icon: 'lock-closed-outline' as const, href: '/change-password' as const },
  { title: 'Bloklanganlar', icon: 'ban-outline' as const, href: '/blocked-users' as const },
];

const SUPPORT_EMAIL = 'kazokiken@gmail.com';

export default function ProfileScreen() {
  const { colors, styles, mode, setMode, storageError } = useTheme(createStyles);
  const { user, logout, refreshUser } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Help contact from the admin settings; the default until the server answers.
  const [telegram, setTelegram] = useState('kzk_exe');
  useEffect(() => {
    if (!apiBaseUrl()) return;
    fetch(`${apiBaseUrl()}/config/public`).then((r) => r.json()).then((cfg: { support_telegram?: string }) => {
      const handle = (cfg.support_telegram ?? '').trim().replace(/^https?:\/\//, '').replace(/^t\.me\//, '').replace(/^@/, '').replace(/[^A-Za-z0-9_]/g, '');
      if (handle) setTelegram(handle);
    }).catch(() => {});
  }, []);
  const isPremium = !!user?.entitlements?.isPremium;

  function confirmLogout() {
    Alert.alert('Hisobdan chiqish', 'Tizimdan chiqishni xohlaysizmi?', [
      { text: 'Bekor qilish', style: 'cancel' },
      { text: 'Chiqish', style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  async function signOut() {
    setBusy(true); setError('');
    try { await logout(); router.replace('/'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Chiqishda xato.'); }
    finally { setBusy(false); }
  }

  async function connectApple() {
    if (busy) return; setBusy(true); setError('');
    try {
      const proof = await getAppleProof('LINK'); if (!proof) return;
      await api('/auth/apple/link', { ...jsonBody(proof), timeoutMs: 60000 }); await refreshUser();
      Alert.alert('Apple hisobi ulandi', 'Endi shu Apple hisobi orqali ham KitsuGO’ga kirishingiz mumkin.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Apple hisobini ulab bo‘lmadi.'); }
    finally { setBusy(false); }
  }

  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground /><BackHeader title="Profilim" /><ScrollView contentContainerStyle={styles.content}>
    {error ? <Notice message={error} /> : null}
    <ProfileHeader username={user?.username ?? ''} avatarUrl={user?.avatarUrl} coverUrl={user?.coverUrl} onAvatarPress={() => router.push('/profile-appearance')} onCoverPress={() => router.push('/profile-appearance')} premiumLocked={!premiumFeaturesOpen(user)}
      badge={!FEATURES.premium ? undefined : <Pressable accessibilityRole="button" accessibilityLabel="Obuna holatini ko‘rish" onPress={() => router.push('/premium')} style={({ pressed }) => [styles.tierBadge, pressed && { opacity: 0.7 }]}>{isPremium ? <PremiumIcon size={16} /> : null}<Text style={styles.tier}>{isPremium ? 'Premium' : 'Bepul hisob'}</Text><Ionicons name="chevron-forward" size={12} color={colors.accent} /></Pressable>}
      subtitle={<Text testID="profile-email" style={styles.email} numberOfLines={1}>{user?.email}</Text>}
      statistics={[
        { id: 'streak', icon: 'flame', color: colors.primary, value: user?.profile?.streak ?? 0, label: 'Seriya' },
        { id: 'xp', icon: 'sparkles', color: colors.accent, value: user?.profile?.xp ?? 0, label: 'XP' },
        { id: 'words', icon: 'bookmark', color: themeColor(colors, '#CDB18D'), value: user?._count?.savedWords ?? 0, label: 'So‘z' },
      ]} />
    <View testID="appearance-control" style={styles.appearance}>
      <View style={styles.appearanceLabel}><Ionicons name={mode === 'light' ? 'sunny-outline' : 'moon-outline'} size={22} color={colors.primary} /><Text style={styles.rowText}>Rejim</Text></View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Kun va tun rejimi" style={styles.modeOptions}>
        {([{ value: 'light', label: 'Kun', icon: 'sunny-outline' }, { value: 'dark', label: 'Tun', icon: 'moon-outline' }] as const).map(option => <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={`${option.label} rejimi`} aria-checked={mode === option.value} accessibilityState={{ checked: mode === option.value }} onPress={() => setMode(option.value)} style={({ pressed }) => [styles.modeButton, mode === option.value && styles.modeActive, pressed && { opacity: 0.75 }]}><Ionicons name={option.icon} size={17} color={mode === option.value ? colors.onPrimary : colors.secondary} /><Text style={[styles.modeText, mode === option.value && styles.modeActiveText]}>{option.label}</Text></Pressable>)}
      </View>
    </View>
    {storageError ? <Notice message={storageError} /> : null}
    <Text style={styles.heading}>Hisob</Text>
    {!user?.hasAppleLogin ? <AppleAuthButton busy={busy} onPress={() => void connectApple()} /> : <Text style={styles.email}>Apple hisobi ulangan</Text>}
    {sections.map((section) => <Pressable key={section.href} onPress={() => router.push(section.href as Href)} style={styles.row}>{section.icon === 'premium' ? <PremiumIcon size={23} /> : <Ionicons name={section.icon} size={21} color={colors.primary} />}<Text style={styles.rowText}>{section.title}</Text>{section.href === '/profile-appearance' ? <PremiumIcon size={18} /> : null}<Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>)}
    <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(`https://t.me/${telegram}`)} style={styles.row}><Ionicons name="paper-plane-outline" size={21} color={colors.primary} /><Text style={styles.rowText}>Yordam: Telegram @{telegram}</Text><Ionicons name="open-outline" size={18} color={colors.muted} /></Pressable>
    {/* Published support contact (Apple 1.2 / 1.5): the same address as edujp.uz/support.html. */}
    <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} style={styles.row}><Ionicons name="mail-outline" size={21} color={colors.primary} /><Text style={styles.rowText}>Yordam: {SUPPORT_EMAIL}</Text><Ionicons name="open-outline" size={16} color={colors.muted} /></Pressable>
    <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('https://edujp.uz/terms.html')} style={styles.row}><Ionicons name="document-text-outline" size={21} color={colors.primary} /><Text style={styles.rowText}>Foydalanish shartlari</Text><Ionicons name="open-outline" size={18} color={colors.muted} /></Pressable>
    <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('https://edujp.uz/privacy.html')} style={styles.row}><Ionicons name="shield-checkmark-outline" size={21} color={colors.primary} /><Text style={styles.rowText}>Maxfiylik siyosati</Text><Ionicons name="open-outline" size={18} color={colors.muted} /></Pressable>
    <Pressable accessibilityRole="button" onPress={() => router.push('/delete-account')} style={styles.row}><Ionicons name="trash-outline" size={21} color={colors.danger} /><Text style={styles.rowText}>Hisobni o‘chirish</Text><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>
    {user?.role === 'ADMIN' ? <Pressable accessibilityRole="button" accessibilityLabel="GIF ruxsatlarini boshqarish" onPress={() => router.push('/admin-profile-gif')} style={styles.row}><Ionicons name="film-outline" size={21} color={colors.accent} /><Text style={styles.rowText}>GIF ruxsatlari</Text><Ionicons name="shield-checkmark-outline" size={18} color={colors.accent} /></Pressable> : null}
    <Pressable disabled={busy} onPress={confirmLogout} style={styles.logout}><Ionicons name="log-out-outline" size={21} color={colors.danger} /><Text style={styles.logoutText}>{busy ? 'Chiqilmoqda...' : 'Hisobdan chiqish'}</Text></Pressable>
    {/* The version learners quote when they report a problem. */}
    <Text style={{ color: colors.muted, fontSize: 11, textAlign: 'center', marginTop: 18, opacity: 0.8 }}>KitsuGO {Constants.expoConfig?.version ?? ''}</Text>
  </ScrollView></SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  appearance: { minHeight: 68, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.card, padding: 12, paddingLeft: 16, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 3 },
  appearanceLabel: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  modeOptions: { flexDirection: 'row', padding: 4, borderRadius: 16, backgroundColor: colors.surfaceSoft, gap: 3 },
  modeButton: { minHeight: 38, paddingHorizontal: 13, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  modeActive: { backgroundColor: colors.primary }, modeText: { color: colors.secondary, fontSize: 13, fontWeight: '700' }, modeActiveText: { color: colors.onPrimary },
  root: { flex: 1, backgroundColor: colors.background }, content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 20, paddingTop: 10, paddingBottom: 36, gap: 11 },
  email: { color: colors.muted, fontSize: 12, lineHeight: 18 }, tierBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: themeColor(colors, '#3B301F'), borderColor: themeColor(colors, '#66502B'), borderWidth: 1, paddingHorizontal: 10, minHeight: 32, borderRadius: 18, marginBottom: 8 }, tier: { color: colors.accent, fontSize: 10, fontWeight: '800' },
  heading: { color: colors.text, fontSize: 19, fontWeight: '800', marginTop: 8, marginBottom: 3 }, row: { minHeight: 56, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.small, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 12 }, rowText: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '700' }, logout: { minHeight: 55, borderRadius: radius.small, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 15, backgroundColor: themeColor(colors, '#3C2421'), borderWidth: 1, borderColor: themeColor(colors, '#69403A'), marginTop: 14 }, logoutText: { color: colors.danger, fontWeight: '800' },
});
