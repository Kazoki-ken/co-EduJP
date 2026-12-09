import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../../components/back-header';
import { Card, CenterState, Notice, PrimaryButton, SectionTitle } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ReportMenuButton } from '../../components/report-sheet';
import { radius, useTheme, type ThemeColors } from '../../lib/theme';
import { usePremiumSheet } from '../../components/premium-sheet';

interface Book { id: string; title: string; description: string|null; isSaved: boolean }
interface Topic { id: string; name: string; bookId: string|null; isSaved?: boolean; _count: { wordTopics: number } }
interface Profile { user: { username: string }; books: Book[]; topics: Topic[] }

export default function CommunityBookScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { id, username } = useLocalSearchParams<{ id: string; username: string }>();
  const [book, setBook] = useState<Book|null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const { handlePremiumError } = usePremiumSheet();
  const [error, setError] = useState('');
  const { user } = useAuth();
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const result = await api<Profile>(`/community/users/${encodeURIComponent(username)}`);
      setBook(result.books.find((item) => item.id === id) ?? null);
      setTopics(result.topics.filter((item) => item.bookId === id));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Kitob ochilmadi.'); }
    finally { setLoading(false); }
  }, [id, username]);
  useEffect(() => { void load(); }, [load]);

  async function toggle() {
    if (!book || busy) return;
    setBusy(true); setError('');
    try { const result = await api<{ saved: boolean }>(`/books/${id}/save`, { method: 'POST' }); setBook({ ...book, isSaved: result.saved }); }
    catch (cause) { if (!handlePremiumError(cause, 'library')) setError(cause instanceof Error ? cause.message : 'Kitob saqlanmadi.'); }
    finally { setBusy(false); }
  }

  return <SafeAreaView edges={['top']} style={styles.root}><BackHeader title="Ochiq kitob" action={book && username !== user?.username ? <ReportMenuButton targetType="BOOK" targetId={id} blockUsername={username} onBlocked={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/dictionary')} /> : undefined} />
    {loading ? <CenterState title="Yuklanmoqda" busy /> : !book ? <CenterState title="Kitob topilmadi" detail={error} action="Qayta urinish" onAction={() => void load()} /> : <ScrollView contentContainerStyle={styles.content}>
      {error ? <Notice message={error} /> : null}
      <Card style={styles.hero}><Ionicons name="book" size={40} color={colors.accent} /><Text style={styles.title}>{book.title}</Text>{book.description ? <Text style={styles.description}>{book.description}</Text> : null}<Text style={styles.description}>{username} · {topics.length} ta ochiq mavzu</Text></Card>
      <Pressable onPress={() => void toggle()} disabled={busy} style={styles.save}><Ionicons name={book.isSaved ? 'bookmark' : 'bookmark-outline'} size={18} color={colors.primary} /><Text style={styles.saveText}>{busy ? 'Saqlanmoqda...' : book.isSaved ? 'Kitob saqlangan' : 'Kitobni saqlash'}</Text></Pressable>
      {topics.some((topic) => topic.isSaved) ? <PrimaryButton title="Kitobni mashq qilish" icon="play" onPress={() => router.push({ pathname: '/game/[type]', params: { type: 'FLASHCARD', bookId: id, name: book.title } })} /> : null}
      <SectionTitle>Mavzular</SectionTitle>
      {topics.length ? topics.map((topic) => <Pressable key={topic.id} onPress={() => router.push({ pathname: '/community-topic/[id]', params: { id: topic.id } })} style={styles.row}><Ionicons name="layers-outline" size={21} color={colors.primary} /><View style={{ flex: 1 }}><Text style={styles.rowTitle}>{topic.name}</Text><Text style={styles.rowDetail}>{topic._count.wordTopics} ta so‘z</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>) : <Card><Text style={styles.description}>Ochiq mavzu yo‘q.</Text></Card>}
    </ScrollView>}
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({ root: { flex: 1, backgroundColor: colors.background }, content: { padding: 20, paddingTop: 12, paddingBottom: 36, gap: 13 }, hero: { alignItems: 'center', paddingVertical: 26 }, title: { color: colors.text, fontSize: 24, fontWeight: '900', textAlign: 'center', marginTop: 11 }, description: { color: colors.secondary, fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 8 }, save: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: colors.primary, borderRadius: radius.small, padding: 12 }, saveText: { color: colors.primary, fontWeight: '800' }, row: { flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.small, padding: 15 }, rowTitle: { color: colors.text, fontSize: 15, fontWeight: '800' }, rowDetail: { color: colors.muted, fontSize: 12, marginTop: 4 } });
