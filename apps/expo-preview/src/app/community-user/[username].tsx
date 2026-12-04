import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../../components/back-header';
import { AppBackground } from '../../components/app-background';
import { PremiumIcon } from '../../components/premium-icon';
import { ProfileHeader } from '../../components/profile-header';
import { Card, CenterState, Notice, SectionTitle } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ReportMenuButton } from '../../components/report-sheet';
import { blockApi } from '../../lib/blocks';
import { radius, useTheme, type ThemeColors, themeColor } from '../../lib/theme';
import { usePremiumSheet } from '../../components/premium-sheet';
import { FEATURES } from '../../lib/features';

interface CommunityTopic { id: string; name: string; bookId: string|null; isSaved: boolean; _count: { wordTopics: number } }
interface CommunityBook { id: string; title: string; description: string|null; isSaved: boolean; _count: { topics: number } }
interface Profile { blocked?: boolean; user: { id: string; username: string; avatarUrl?: string|null; coverUrl?: string|null; isPremium: boolean; streak: number; xp: number; publicTopics: number; publicBooks: number; totalWords: number }; topics: CommunityTopic[]; books: CommunityBook[] }

export default function CommunityUserScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { username } = useLocalSearchParams<{ username: string }>();
  const [profile, setProfile] = useState<Profile|null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string|null>(null);
  const { handlePremiumError } = usePremiumSheet();
  const showPremium = FEATURES.premium && !!profile?.user.isPremium;
  const [error, setError] = useState('');
  const { user } = useAuth();
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setProfile(await api<Profile>(`/community/users/${encodeURIComponent(username)}`)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Foydalanuvchi topilmadi.'); }
    finally { setLoading(false); }
  }, [username]);
  useEffect(() => { void load(); }, [load]);

  async function unblock() {
    if (!profile || busy) return;
    setBusy('unblock'); setError('');
    try { await blockApi.unblock(profile.user.username); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Blokdan chiqarib bo‘lmadi.'); }
    finally { setBusy(null); }
  }

  async function toggle(kind: 'topic'|'book', id: string) {
    if (busy) return;
    setBusy(id); setError('');
    try {
      const result = await api<{ saved: boolean }>(`/${kind === 'topic' ? 'topics' : 'books'}/${id}/save`, { method: 'POST' });
      setProfile((current) => current ? {
        ...current,
        topics: kind === 'topic' ? current.topics.map((item) => item.id === id ? { ...item, isSaved: result.saved } : item) : current.topics,
        books: kind === 'book' ? current.books.map((item) => item.id === id ? { ...item, isSaved: result.saved } : item) : current.books,
      } : null);
    } catch (cause) { if (!handlePremiumError(cause, 'library')) setError(cause instanceof Error ? cause.message : 'Saqlab bo‘lmadi.'); }
    finally { setBusy(null); }
  }

  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground /><BackHeader title="Muallif" action={profile && !profile.blocked && profile.user.id && profile.user.username !== user?.username ? <ReportMenuButton targetType="USER" targetId={profile.user.id} blockUsername={profile.user.username} onBlocked={() => void load()} /> : undefined} />
    {loading ? <CenterState title="Yuklanmoqda" busy /> : !profile ? <CenterState title="Profil topilmadi" detail={error} action="Qayta urinish" onAction={() => void load()} /> : profile.blocked ? <CenterState icon="ban-outline" title={`@${profile.user.username} bloklangan`} detail={error || 'Siz bu foydalanuvchini bloklagansiz. Uning profili va materiallari sizga ko‘rinmaydi.'} action={busy ? undefined : 'Blokdan chiqarish'} onAction={() => void unblock()} /> : <ScrollView contentContainerStyle={styles.content}>
      {error ? <Notice message={error} /> : null}
      <ProfileHeader username={profile.user.username} avatarUrl={profile.user.avatarUrl} coverUrl={profile.user.coverUrl} testIDPrefix="author-profile"
        badge={<View style={[styles.authorBadge, showPremium && styles.premiumBadge]}>{showPremium ? <PremiumIcon size={16} /> : <Ionicons name="person-outline" size={14} color={colors.muted} />}<Text style={[styles.badgeText, showPremium && styles.premiumText]}>{showPremium ? 'Premium' : 'Muallif'}</Text></View>}
        subtitle={<View style={styles.activity}><View style={styles.activityItem}><Ionicons name="flame" size={13} color={colors.primary} /><Text style={styles.activityText}>{profile.user.streak} kun</Text></View><View style={styles.activityItem}><Ionicons name="sparkles" size={13} color={colors.accent} /><Text style={styles.activityText}>{profile.user.xp.toLocaleString()} XP</Text></View></View>}
        statistics={[
          { id: 'topics', icon: 'layers', color: colors.primary, value: profile.user.publicTopics, label: 'Mavzu' },
          { id: 'books', icon: 'book', color: colors.accent, value: profile.user.publicBooks, label: 'Kitob' },
          { id: 'words', icon: 'bookmark', color: themeColor(colors, '#CDB18D'), value: profile.user.totalWords, label: 'So‘z' },
        ]} />
      <View style={styles.sectionHeading}><SectionTitle>Ochiq mavzular</SectionTitle></View>
      {profile.topics.length ? profile.topics.map((topic) => <View key={topic.id} style={styles.row}><Pressable onPress={() => router.push({ pathname: '/community-topic/[id]', params: { id: topic.id, username: profile.user.username } })} style={styles.main}><Text style={styles.rowTitle}>{topic.name}</Text><Text style={styles.rowDetail}>{topic._count.wordTopics} ta so‘z</Text></Pressable><Pressable accessibilityLabel={topic.isSaved ? 'Mavzuni saqlanganlardan olish' : 'Mavzuni saqlash'} disabled={busy === topic.id} onPress={() => void toggle('topic', topic.id)} style={styles.save}><Ionicons name={topic.isSaved ? 'bookmark' : 'bookmark-outline'} size={21} color={colors.primary} /></Pressable></View>) : <Card><Text style={styles.empty}>Ochiq mavzu yo‘q.</Text></Card>}
      {profile.books.length ? <><View style={styles.sectionHeading}><SectionTitle>Ochiq kitoblar</SectionTitle></View>{profile.books.map((book) => <View key={book.id} style={styles.row}><Pressable onPress={() => router.push({ pathname: '/community-book/[id]', params: { id: book.id, username: profile.user.username } })} style={styles.main}><Text style={styles.rowTitle}>{book.title}</Text><Text style={styles.rowDetail}>{book._count.topics} ta mavzu</Text></Pressable><Pressable accessibilityLabel={book.isSaved ? 'Kitobni saqlanganlardan olish' : 'Kitobni saqlash'} disabled={busy === book.id} onPress={() => void toggle('book', book.id)} style={styles.save}><Ionicons name={book.isSaved ? 'bookmark' : 'bookmark-outline'} size={21} color={colors.primary} /></Pressable></View>)}</> : null}
    </ScrollView>}
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 20, paddingTop: 10, gap: 11, paddingBottom: 36 },
  authorBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 10, minHeight: 32, borderRadius: 18, marginBottom: 8 }, premiumBadge: { backgroundColor: themeColor(colors, '#3B301F'), borderColor: themeColor(colors, '#66502B') }, badgeText: { color: colors.muted, fontSize: 10, fontWeight: '800' }, premiumText: { color: colors.accent },
  activity: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }, activityItem: { flexDirection: 'row', alignItems: 'center', gap: 4 }, activityText: { color: colors.muted, fontSize: 12, lineHeight: 18 }, sectionHeading: { marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.small, paddingLeft: 15, minHeight: 70 }, main: { flex: 1, paddingVertical: 13 }, rowTitle: { color: colors.text, fontSize: 15, fontWeight: '800' }, rowDetail: { color: colors.muted, fontSize: 12, marginTop: 4 }, save: { padding: 15 }, empty: { color: colors.muted, textAlign: 'center' },
});
