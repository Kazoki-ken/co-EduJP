import { AppBackground } from '../components/app-background';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../components/back-header';
import { PremiumIcon } from '../components/premium-icon';
import { ProfileHeader } from '../components/profile-header';
import { Notice } from '../components/ui';
import { useAuth } from '../lib/auth';
import { FEATURES } from '../lib/features';
import { premiumFeaturesOpen } from '../lib/premium';
import { radius, useTheme, type ThemeColors, themeColor } from '../lib/theme';

const sections = [
  { title: 'Profil dizayni', icon: 'color-palette-outline' as const, href: '/profile-appearance' as const },
  { title: 'Saqlangan so‘zlar', icon: 'bookmark-outline' as const, href: '/saved-words' as const },
  ...(FEATURES.ai ? [{ title: 'AI suhbat', icon: 'chatbubbles-outline' as const, href: '/chat' as const }] : []),
  { title: 'Uskunalar', icon: 'construct-outline' as const, href: '/tools' as const },
  { title: 'Haftalik reyting', icon: 'trophy-outline' as const, href: '/leaderboard' as const },
  ...(FEATURES.premium ? [{ title: 'Premium', icon: 'premium' as const, href: '/premium' as const }] : []),
  { title: 'Bloklanganlar', icon: 'ban-outline' as const, href: '/blocked-users' as const },
];

export default function ProfileScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { user, logout } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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
    <Text style={styles.heading}>Hisob</Text>
    {sections.map((section) => <Pressable key={section.href} onPress={() => router.push(section.href as Href)} style={styles.row}>{section.icon === 'premium' ? <PremiumIcon size={23} /> : <Ionicons name={section.icon} size={21} color={colors.primary} />}<Text style={styles.rowText}>{section.title}</Text>{section.href === '/profile-appearance' ? <PremiumIcon size={18} /> : null}<Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>)}
    <Pressable testID="profile-settings" accessibilityRole="button" onPress={() => router.push('/settings')} style={styles.row}><Ionicons name="settings-outline" size={21} color={colors.primary} /><Text style={styles.rowText}>Sozlamalar</Text><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>
    {user?.role === 'ADMIN' ? <Pressable accessibilityRole="button" accessibilityLabel="GIF ruxsatlarini boshqarish" onPress={() => router.push('/admin-profile-gif')} style={styles.row}><Ionicons name="film-outline" size={21} color={colors.accent} /><Text style={styles.rowText}>GIF ruxsatlari</Text><Ionicons name="shield-checkmark-outline" size={18} color={colors.accent} /></Pressable> : null}
    <Pressable disabled={busy} onPress={confirmLogout} style={styles.logout}><Ionicons name="log-out-outline" size={21} color={colors.danger} /><Text style={styles.logoutText}>{busy ? 'Chiqilmoqda...' : 'Hisobdan chiqish'}</Text></Pressable>
    {/* The version learners quote when they report a problem. */}
    <Text style={{ color: colors.muted, fontSize: 11, textAlign: 'center', marginTop: 18, opacity: 0.8 }}>KitsuGO {Constants.expoConfig?.version ?? ''}</Text>
  </ScrollView></SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 20, paddingTop: 10, paddingBottom: 36, gap: 11 },
  email: { color: colors.muted, fontSize: 12, lineHeight: 18 }, tierBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: themeColor(colors, '#3B301F'), borderColor: themeColor(colors, '#66502B'), borderWidth: 1, paddingHorizontal: 10, minHeight: 32, borderRadius: 18, marginBottom: 8 }, tier: { color: colors.accent, fontSize: 10, fontWeight: '800' },
  heading: { color: colors.text, fontSize: 19, fontWeight: '800', marginTop: 8, marginBottom: 3 }, row: { minHeight: 56, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.small, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 12 }, rowText: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '700' }, logout: { minHeight: 55, borderRadius: radius.small, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 15, backgroundColor: themeColor(colors, '#3C2421'), borderWidth: 1, borderColor: themeColor(colors, '#69403A'), marginTop: 14 }, logoutText: { color: colors.danger, fontWeight: '800' },
});
