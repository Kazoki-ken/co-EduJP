import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../../components/back-header';
import { Card, CenterState, Notice, PrimaryButton } from '../../components/ui';
import { api } from '../../lib/api';
import { radius, useTheme, type ThemeColors, themeColor } from '../../lib/theme';
import { usePremiumSheet } from '../../components/premium-sheet';

interface Book { id: string; title: string; description?: string | null; isSaved?: boolean; _count?: { topics: number } }
interface Topic { id: string; name: string; isSaved?: boolean; _count?: { wordTopics: number } }

export default function PublicBookScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const [book, setBook] = useState<Book | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const { handlePremiumError } = usePremiumSheet();
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true); setError('');
    try { const [nextBook, nextTopics] = await Promise.all([api<Book>(`/books/${id}`), api<Topic[]>(`/books/${id}/topics`)]); setBook(nextBook); setTopics(nextTopics); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Kitob ochilmadi.'); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  async function toggleSave() {
    if (!book) return;
    try { const result = await api<{ saved: boolean }>(`/books/${book.id}/save`, { method: 'POST' }); setBook({ ...book, isSaved: result.saved }); }
    catch (cause) { if (!handlePremiumError(cause, 'library')) setError(cause instanceof Error ? cause.message : 'Saqlab bo‘lmadi.'); }
  }

  return <SafeAreaView edges={['top']} style={styles.root}><BackHeader title="Kitob" />
    {loading ? <CenterState title="Yuklanmoqda" busy /> : !book ? <CenterState title="Kitob topilmadi" detail={error} action="Qayta urinish" onAction={() => void load()} /> : <ScrollView contentContainerStyle={styles.content}>
      {error ? <Notice message={error} /> : null}
      <Card style={styles.hero}><View style={styles.bookIcon}><Ionicons name="book" size={34} color={colors.accent} /></View><Text style={styles.title}>{book.title}</Text>{book.description ? <Text style={styles.description}>{book.description}</Text> : null}<Text style={styles.count}>{topics.length} ta mavzu</Text><Pressable onPress={() => void toggleSave()} style={styles.save}><Ionicons name={book.isSaved ? 'bookmark' : 'bookmark-outline'} size={18} color={colors.primary} /><Text style={styles.saveText}>{book.isSaved ? 'Saqlangan' : 'Kitobni saqlash'}</Text></Pressable></Card>
      {/* Saving the book is a bookmark; practice uses the lessons saved from it. */}{topics.some((topic) => topic.isSaved) ? <PrimaryButton title="Kitobni mashq qilish" icon="play" onPress={() => router.push({ pathname: '/game/[type]', params: { type: 'FLASHCARD', bookId: book.id, name: book.title } })} /> : null}
      <Text style={styles.heading}>Mavzular</Text>
      {topics.map((topic) => <Pressable key={topic.id} onPress={() => router.push({ pathname: '/topic/[id]', params: { id: topic.id, name: topic.name } })} style={styles.row}><View style={styles.topicIcon}><Ionicons name="layers-outline" size={20} color={colors.primary} /></View><View style={{ flex: 1 }}><Text style={styles.topicName}>{topic.name}</Text><Text style={styles.topicCount}>{topic._count?.wordTopics ?? 0} ta so‘z</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>)}
    </ScrollView>}
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, content: { padding: 20, paddingTop: 14, paddingBottom: 36, gap: 10 }, hero: { alignItems: 'center', paddingVertical: 26, marginBottom: 16 }, bookIcon: { width: 72, height: 72, borderRadius: 19, backgroundColor: themeColor(colors, '#3B301F'), alignItems: 'center', justifyContent: 'center', marginBottom: 16 }, title: { color: colors.text, fontSize: 24, fontWeight: '900', textAlign: 'center' }, description: { color: colors.secondary, textAlign: 'center', fontSize: 14, lineHeight: 21, marginTop: 8 }, count: { color: colors.muted, marginTop: 9, fontSize: 12 }, save: { flexDirection: 'row', gap: 7, borderWidth: 1, borderColor: colors.primary, borderRadius: 10, paddingHorizontal: 15, paddingVertical: 10, marginTop: 18 }, saveText: { color: colors.primary, fontWeight: '800' }, heading: { color: colors.text, fontWeight: '800', fontSize: 19, marginBottom: 5 }, row: { flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.small, padding: 12 }, topicIcon: { width: 42, height: 42, backgroundColor: themeColor(colors, '#3C2421'), borderRadius: 11, alignItems: 'center', justifyContent: 'center' }, topicName: { color: colors.text, fontWeight: '800', fontSize: 14 }, topicCount: { color: colors.muted, fontSize: 12, marginTop: 4 },
});
