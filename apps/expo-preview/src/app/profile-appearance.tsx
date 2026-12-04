import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../components/app-background';
import { BackHeader } from '../components/back-header';
import { PremiumIcon } from '../components/premium-icon';
import { FEATURES } from '../lib/features';
import { usePremiumSheet } from '../components/premium-sheet';
import { ProfileHeader } from '../components/profile-header';
import { Notice, PrimaryButton } from '../components/ui';
import { ApiError, api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { pickProfileGif, pickProfileImage, uploadProfileImage, type ProfileImageKind, type ProfileImages } from '../lib/profile-images';
import { useTheme, type ThemeColors, themeColor } from '../lib/theme';

export default function ProfileAppearanceScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { user, updateProfileImages } = useAuth();
  const [entitlement, setEntitlement] = useState<(ProfileImages & { isPremium: boolean; designOpen?: boolean; profileGifEnabled: boolean }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState<ProfileImageKind | null>(null);
  const [removeKind, setRemoveKind] = useState<ProfileImageKind | null>(null);
  const working = useRef(false);
  const mounted = useRef(true);
  const scroll = useRef<ScrollView>(null);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const result = await api<ProfileImages & { isPremium: boolean; designOpen?: boolean; profileGifEnabled: boolean }>('/profile/design-access'); if (mounted.current) { setEntitlement(result); updateProfileImages(result); } }
    catch (cause) { if (mounted.current) setError(cause instanceof Error ? cause.message : 'Hisob holati yuklanmadi.'); }
    finally { if (mounted.current) setLoading(false); }
  }, [updateProfileImages]);
  useFocusEffect(useCallback(() => { mounted.current = true; void load(); return () => { mounted.current = false; }; }, [load]));
  // designOpen: pictures are allowed now (Premium, or the server's "Tekin davr").
  const isPremium = entitlement?.isPremium === true || entitlement?.designOpen === true;
  const gifEnabled = entitlement?.profileGifEnabled === true;
  const { openPremium } = usePremiumSheet();
  useEffect(() => { if (removeKind) scroll.current?.scrollToEnd({ animated: true }); }, [removeKind]);

  async function choose(kind: ProfileImageKind, gif = false) {
    if (working.current || loading || !entitlement) return;
    if (gif && !gifEnabled) return;
    if (!gif && !isPremium) { openPremium('profile'); return; }
    working.current = true; setBusy(kind); setError(''); setSuccess(''); setRemoveKind(null);
    try {
      const image = gif ? await pickProfileGif() : await pickProfileImage(kind);
      if (!image || !mounted.current) return;
      const result = await uploadProfileImage(kind, image);
      updateProfileImages(result);
      if (mounted.current) { setSuccess(kind === 'avatar' ? 'Profil rasmi yangilandi.' : 'Profil foni yangilandi.'); scroll.current?.scrollTo({ y: 0, animated: true }); }
    } catch (cause) {
      if (mounted.current) {
        if (cause instanceof ApiError && cause.status === 402) { setEntitlement(current => current ? { ...current, isPremium: false, designOpen: false } : null); setError(''); openPremium('profile'); }
        else if (gif && cause instanceof ApiError && cause.status === 403) {
          setEntitlement(current => current ? { ...current, profileGifEnabled: false } : null);
          updateProfileImages({ avatarUrl: user?.avatarUrl?.endsWith('.gif') ? null : user?.avatarUrl ?? null, coverUrl: user?.coverUrl?.endsWith('.gif') ? null : user?.coverUrl ?? null });
          setError('GIF ruxsati bekor qilingan. Adminga murojaat qiling.');
        }
        else setError(cause instanceof Error ? cause.message : 'Rasmni yuklab bo‘lmadi. Qayta urinib ko‘ring.');
        scroll.current?.scrollTo({ y: 0, animated: true });
      }
    } finally { working.current = false; if (mounted.current) setBusy(null); }
  }

  async function remove() {
    if (!removeKind || working.current) return;
    const kind = removeKind;
    working.current = true; setBusy(kind); setError(''); setSuccess('');
    try {
      updateProfileImages(await api<ProfileImages>(`/profile/images/${kind}`, { method: 'DELETE' }));
      if (mounted.current) { setRemoveKind(null); setSuccess(kind === 'avatar' ? 'Profil rasmi olib tashlandi.' : 'Standart profil foni qaytarildi.'); }
    } catch (cause) { if (mounted.current) setError(cause instanceof Error ? cause.message : 'Rasmni olib tashlab bo‘lmadi.'); }
    finally { working.current = false; if (mounted.current) setBusy(null); }
  }

  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground /><BackHeader title="Profil dizayni" /><ScrollView ref={scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    {error ? <Notice message={error} /> : null}{success ? <Notice tone="info" message={success} /> : null}
    <ProfileHeader username={user?.username ?? ''} avatarUrl={user?.avatarUrl} coverUrl={user?.coverUrl} testIDPrefix="appearance-profile" onAvatarPress={() => void choose('avatar', !isPremium && gifEnabled)} onCoverPress={() => void choose('cover', !isPremium && gifEnabled)} premiumLocked={!isPremium && !gifEnabled} editingDisabled={!!busy || loading || !entitlement}
      badge={<View style={styles.badge}>{FEATURES.premium ? <PremiumIcon size={15} /> : null}<Text style={styles.badgeText}>{gifEnabled && !isPremium ? 'GIF dizayn' : FEATURES.premium ? 'Premium dizayn' : 'Profil dizayni'}</Text></View>}
      subtitle={<Text style={styles.email} numberOfLines={1}>{user?.email}</Text>}
      statistics={[
        { id: 'streak', icon: 'flame', color: colors.primary, value: user?.profile?.streak ?? 0, label: 'Seriya' },
        { id: 'xp', icon: 'sparkles', color: colors.accent, value: user?.profile?.xp ?? 0, label: 'XP' },
        { id: 'words', icon: 'bookmark', color: themeColor(colors, '#CDB18D'), value: user?._count?.savedWords ?? 0, label: 'So‘z' },
      ]} />
    {loading ? <View style={styles.loading}><ActivityIndicator color={colors.accent} /><Text style={styles.detail}>Hisob holati tekshirilmoqda...</Text></View> : !entitlement ? <PrimaryButton title="Qayta urinish" onPress={() => void load()} /> : !isPremium && !gifEnabled ? <View style={styles.offer} testID="profile-design-offer"><View style={styles.offerTitle}><PremiumIcon size={26} /><Text style={styles.offerHeading}>Profilingizga o‘z uslubingizni bering</Text></View><Text style={styles.offerDetail}>Premium bilan avatar va profil foniga o‘zingiz yoqtirgan rasmni qo‘ying.</Text><PrimaryButton title="Premiumni ko‘rish" icon="premium" onPress={() => router.push('/premium')} /></View> : null}
    {gifEnabled ? <View testID="profile-gif-access" style={styles.gifInfo}><Ionicons name="film-outline" size={22} color={colors.accent} /><View style={styles.optionCopy}><Text style={styles.optionTitle}>GIF ruxsati faol</Text><Text style={styles.detail}>Avatar va fon uchun 4 MB gacha GIF. Bir aylanishi 8 soniyagacha, ko‘pi bilan 60 kadr.</Text></View></View> : <Text style={styles.gifHint}>Animatsiyali GIF faqat admin alohida ruxsat bergan hisoblarda ochiladi.</Text>}
    {(['avatar', 'cover'] as const).map(kind => <View key={kind} style={styles.option}>
      <View style={styles.optionHeading}><View style={styles.optionIcon}><Ionicons name={kind === 'avatar' ? 'person-circle-outline' : 'image-outline'} size={25} color={colors.primary} /></View><View style={styles.optionCopy}><Text style={styles.optionTitle}>{kind === 'avatar' ? 'Profil rasmi' : 'Profil foni'}</Text><Text style={styles.detail}>{kind === 'avatar' ? '512 × 512 · doira ko‘rinishida' : '1440 × 600 · keng rasm tanlang'}</Text></View>{!isPremium ? <PremiumIcon size={20} /> : null}</View>
      <View style={styles.actions}><Pressable accessibilityRole="button" accessibilityLabel={kind === 'avatar' ? 'Profil rasmini tanlash' : 'Profil fonini tanlash'} disabled={!!busy || loading || !entitlement} onPress={() => void choose(kind)} style={({ pressed }) => [styles.choose, !isPremium && styles.chooseLocked, (!!busy || loading || !entitlement) && styles.disabled, pressed && { opacity: 0.7 }]}>{busy === kind ? <ActivityIndicator color={colors.accent} size="small" /> : <Ionicons name="add" size={17} color={isPremium ? colors.text : colors.accent} />}<Text style={[styles.chooseText, !isPremium && styles.lockedText]}>{busy === kind ? 'Saqlanmoqda...' : 'Rasm tanlash'}</Text></Pressable>
        {(kind === 'avatar' ? user?.avatarUrl : user?.coverUrl) ? <Pressable accessibilityRole="button" accessibilityLabel={kind === 'avatar' ? 'Profil rasmini olib tashlash' : 'Profil fonini olib tashlash'} disabled={!!busy} onPress={() => setRemoveKind(kind)} style={styles.remove}><Ionicons name="trash-outline" size={17} color={colors.muted} /></Pressable> : null}
      </View>
      {gifEnabled ? <Pressable accessibilityRole="button" accessibilityLabel={kind === 'avatar' ? 'Profil rasmi uchun GIF tanlash' : 'Profil foni uchun GIF tanlash'} disabled={!!busy || loading || !entitlement} onPress={() => void choose(kind, true)} style={[styles.gifChoose, !!busy && styles.disabled]}><Ionicons name="film-outline" size={18} color={colors.accent} /><Text style={styles.lockedText}>GIF tanlash</Text></Pressable> : null}
    </View>)}
    {removeKind ? <View style={styles.confirm}><Text style={styles.confirmText}>{removeKind === 'avatar' ? 'Profil rasmini olib tashlaysizmi?' : 'Standart fonni qaytaramizmi?'}</Text><View style={styles.confirmActions}><Pressable accessibilityRole="button" disabled={!!busy} onPress={() => setRemoveKind(null)} style={styles.confirmButton}><Text style={styles.detail}>Bekor qilish</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Rasmni olib tashlashni tasdiqlash" disabled={!!busy} onPress={() => void remove()} style={styles.confirmButton}><Text style={styles.removeText}>Olib tashlash</Text></Pressable></View></View> : null}
    <View style={styles.limits}><Ionicons name="information-circle-outline" size={18} color={colors.muted} /><Text style={styles.limitsText}>Har bir rasm ko‘pi bilan 5 MB va 16 megapiksel. JPG, PNG yoki WebP. Rasmlar avtomatik siqiladi, eskisi almashtirilganda o‘chiriladi. Avatar va fon boshqa foydalanuvchilarga ham ko‘rinadi.</Text></View>
  </ScrollView></SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 20, paddingTop: 10, paddingBottom: 36, gap: 14 }, email: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 32, paddingHorizontal: 10, borderRadius: 18, borderWidth: 1, borderColor: themeColor(colors, '#66502B'), backgroundColor: themeColor(colors, '#3B301F'), marginBottom: 8 }, badgeText: { color: colors.accent, fontWeight: '800', fontSize: 10 },
  loading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 12 }, offer: { backgroundColor: themeColor(colors, '#30251B'), borderColor: themeColor(colors, '#68502C'), borderWidth: 1, borderRadius: 22, padding: 18, gap: 14 }, offerTitle: { flexDirection: 'row', alignItems: 'center', gap: 10 }, offerHeading: { flex: 1, color: themeColor(colors, '#FBE4B3'), fontSize: 18, lineHeight: 23, fontWeight: '800' }, offerDetail: { color: themeColor(colors, '#CBB99C'), fontSize: 13, lineHeight: 20 },
  gifInfo: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, borderRadius: 17, backgroundColor: themeColor(colors, '#30291C'), borderColor: themeColor(colors, '#65512D'), borderWidth: 1 }, gifHint: { color: colors.muted, fontSize: 11, lineHeight: 17, paddingHorizontal: 4 }, gifChoose: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 13, borderWidth: 1, borderColor: themeColor(colors, '#66502B'), backgroundColor: themeColor(colors, '#3B301F') },
  option: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 20, padding: 16, gap: 14 }, optionHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 }, optionIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: themeColor(colors, '#3C2421'), alignItems: 'center', justifyContent: 'center' }, optionCopy: { flex: 1, gap: 4 }, optionTitle: { color: colors.text, fontSize: 15, fontWeight: '800' }, detail: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 }, choose: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: themeColor(colors, '#552820'), borderColor: themeColor(colors, '#884031'), borderWidth: 1, borderRadius: 13 }, chooseLocked: { backgroundColor: themeColor(colors, '#3B301F'), borderColor: themeColor(colors, '#66502B') }, chooseText: { color: colors.text, fontSize: 13, fontWeight: '700' }, lockedText: { color: colors.accent }, disabled: { opacity: 0.5 }, remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 13, borderWidth: 1, borderColor: colors.border },
  confirm: { padding: 14, gap: 8, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, confirmText: { color: colors.text, fontSize: 13, fontWeight: '700' }, confirmActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }, confirmButton: { padding: 10, minHeight: 40 }, removeText: { color: colors.danger, fontSize: 12, fontWeight: '700' }, limits: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 4, paddingTop: 2 }, limitsText: { flex: 1, color: colors.muted, fontSize: 11, lineHeight: 18 },
});
