import Ionicons from '@expo/vector-icons/Ionicons';
import { AppBackground } from '../components/app-background';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../components/back-header';
import { CenterState, Notice } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { radius, useTheme, type ThemeColors, themeColor } from '../lib/theme';
import { FEATURES } from '../lib/features';

interface Entry { rank: number; userId: string; username: string; league: string; streak: number; weeklyXp: number; score: number; isPremium?: boolean }
const leagues = ['ALL', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND'] as const;

export default function LeaderboardScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { user } = useAuth();
  const [league, setLeague] = useState<(typeof leagues)[number]>('ALL');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setEntries(await api<Entry[]>(`/leaderboard${league === 'ALL' ? '' : `?league=${league}`}`)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Reyting yuklanmadi.'); }
    finally { setLoading(false); }
  }, [league]);
  useEffect(() => { void load(); }, [load]);

  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground /><BackHeader title="Haftalik reyting" /><ScrollView contentContainerStyle={styles.content}>
    <View style={styles.intro}><Ionicons name="trophy" size={42} color={colors.primary} /><Text style={styles.title}>Shon-sharaf zali</Text><Text style={styles.subtitle}>Haftalik natijalar bo‘yicha eng faol o‘quvchilar</Text></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>{leagues.map((item) => <Pressable key={item} onPress={() => setLeague(item)} style={[styles.filter, league === item && styles.filterActive]}><Text style={[styles.filterText, league === item && styles.filterTextActive]}>{item === 'ALL' ? 'Barchasi' : item}</Text></Pressable>)}</ScrollView>
    {error ? <Notice message={error} /> : null}
    {loading ? <CenterState title="Yuklanmoqda" busy /> : entries.length ? entries.map((entry) => <View key={entry.userId} style={[styles.row, entry.userId === user?.id && styles.myRow]}>{entry.rank <= 3 ? <View style={styles.rankMedal}><Ionicons name="medal" size={22} color={entry.rank === 1 ? '#E3B341' : entry.rank === 2 ? '#A8B0BA' : '#C27C47'} /></View> : <Text style={styles.rank}>#{entry.rank}</Text>}<View style={styles.avatar}><Text style={styles.avatarText}>{entry.username[0]?.toUpperCase()}</Text></View><View style={{ flex: 1 }}><Text style={styles.username}>{entry.username} {FEATURES.premium && entry.isPremium ? '✦' : ''}</Text><View style={styles.detailRow}><Text style={styles.detail}>{entry.league} · </Text><Ionicons name="flame" size={11} color={colors.muted} /><Text style={styles.detail}> {entry.streak}</Text></View></View><Text style={styles.score}>{entry.score}</Text></View>) : <CenterState title="Hali natija yo‘q" icon="trophy-outline" />}
  </ScrollView></SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({ root: { flex: 1, backgroundColor: colors.background }, content: { padding: 20, paddingTop: 9, paddingBottom: 35, gap: 12 }, intro: { alignItems: 'center', marginBottom: 6 }, trophy: { fontSize: 42 }, title: { color: colors.text, fontSize: 24, fontWeight: '900', marginTop: 7 }, subtitle: { color: colors.secondary, textAlign: 'center', fontSize: 13, marginTop: 5 }, filters: { gap: 7, paddingVertical: 4 }, filter: { paddingHorizontal: 12, paddingVertical: 8, borderColor: colors.border, borderWidth: 1, backgroundColor: colors.surface, borderRadius: 9 }, filterActive: { borderColor: colors.primary, backgroundColor: themeColor(colors, '#3C2421') }, filterText: { color: colors.secondary, fontSize: 11, fontWeight: '800' }, filterTextActive: { color: colors.primary }, row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.small, padding: 11 }, myRow: { borderColor: colors.primary, backgroundColor: themeColor(colors, '#3C2421') }, rank: { width: 31, textAlign: 'center', color: colors.text, fontWeight: '800' }, rankMedal: { width: 31, alignItems: 'center' }, detailRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 }, avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: themeColor(colors, '#3C2421'), alignItems: 'center', justifyContent: 'center' }, avatarText: { color: colors.primary, fontWeight: '900' }, username: { color: colors.text, fontWeight: '800', fontSize: 14 }, detail: { color: colors.muted, fontSize: 11 }, score: { color: colors.accent, fontWeight: '900', fontSize: 16 } });
