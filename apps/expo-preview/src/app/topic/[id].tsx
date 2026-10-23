import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TopicGameLinks, TopicInfo, TopicManagement, TopicStudyCards, TopicToolbar, createTopicPageStyles } from '../../components/topic-study';
import { CenterState, Notice } from '../../components/ui';
import { api } from '../../lib/api';
import { radius, useTheme, type ThemeColors } from '../../lib/theme';
import { usePremiumSheet } from '../../components/premium-sheet';

interface Word { id: string; japaneseWord: string; hiragana: string; meaning: string; isSaved: boolean; imageUrl?: string | null }
interface WordPage { data: Word[]; meta: { totalPages: number } }
interface TopicSummary { id: string; name: string; isSaved: boolean; _count?: { wordTopics: number } }

export default function PublicTopicScreen() {
  const { styles: topicPageStyles } = useTheme(createTopicPageStyles);
  const { colors, styles } = useTheme(createStyles);
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const [words, setWords] = useState<Word[]>([]);
  const [loading, setLoading] = useState(true);
  const { handlePremiumError } = usePremiumSheet();
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [more, setMore] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [topic, setTopic] = useState<TopicSummary | null>(null);

  const load = useCallback(async (nextPage: number) => {
    if (!id) return;
    if (nextPage === 1) setLoading(true); else setMore(true);
    setError('');
    try { const result = await api<WordPage>(`/words?topicId=${id}&page=${nextPage}&limit=30`); setWords((current) => nextPage === 1 ? result.data : [...current, ...result.data]); setPage(nextPage); setTotalPages(result.meta.totalPages); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'So‘zlar yuklanmadi.'); }
    finally { setLoading(false); setMore(false); }
  }, [id]);
  useEffect(() => { void load(1); }, [load]);
  useEffect(() => {
    void api<TopicSummary[]>('/topics').then((topics) => { const selected = topics.find((topic) => topic.id === id); setTopic(selected ?? null); setSaved(selected?.isSaved ?? false); }).catch(() => {});
  }, [id]);

  async function toggleTopic() {
    if (!id || saving) return;
    setSaving(true); setError('');
    try {
      const result = await api<{ saved: boolean }>(`/topics/${id}/save`, { method: 'POST' });
      setSaved(result.saved);
      setWords((current) => current.map((word) => ({ ...word, isSaved: result.saved })));
    } catch (cause) { if (!handlePremiumError(cause, 'library')) setError(cause instanceof Error ? cause.message : 'Mavzu saqlanmadi.'); }
    finally { setSaving(false); }
  }

  async function saveWord(word: Word) {
    try { const result = await api<{ saved: boolean }>(`/words/${word.id}/save`, { method: 'POST' }); setWords((current) => current.map((item) => item.id === word.id ? { ...item, isSaved: result.saved } : item)); }
    catch (cause) { if (!handlePremiumError(cause, 'library')) setError(cause instanceof Error ? cause.message : 'Saqlab bo‘lmadi.'); }
  }

  return <SafeAreaView edges={['top']} style={topicPageStyles.root}>
    <Stack.Screen options={{ gestureEnabled: false }} />
    <TopicToolbar actions={[{ title: saved ? 'Saqlanganlardan olish' : 'Mavzuni saqlash', icon: saved ? 'bookmark' : 'bookmark-outline', disabled: saving || !words.length, onPress: () => void toggleTopic() }]} />
    {loading ? <CenterState title="Yuklanmoqda" busy /> : <ScrollView contentContainerStyle={topicPageStyles.content} showsVerticalScrollIndicator={false}>
      {error ? <Notice message={error} /> : null}
      <TopicStudyCards words={words} topicId={id} saved={saved} onSaveRequired={() => setError('Flashcard o‘ynash uchun avval mavzuni saqlang.')} />
      <TopicInfo name={topic?.name || name || 'Mavzu'} author="KitsuGO" count={topic?._count?.wordTopics ?? words.length} />
      {words.length > 0 ? <Pressable disabled={saving} onPress={() => void toggleTopic()} style={styles.topicSave}><Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={18} color={colors.primary} /><Text style={styles.topicSaveText}>{saving ? 'Saqlanmoqda...' : saved ? 'Mavzu saqlangan' : 'Mavzuni saqlash'}</Text></Pressable> : null}
      <TopicGameLinks topicId={id} count={topic?._count?.wordTopics ?? words.length} saved={saved} />
      <TopicManagement title="Kartochkalar ro‘yxati">
      {words.map((word) => <Pressable key={word.id} onPress={() => router.push({ pathname: '/word/[id]', params: { id: word.id } })} style={styles.row}><View style={{ flex: 1 }}><Text style={styles.japanese}>{word.japaneseWord}</Text><Text style={styles.reading}>{word.hiragana}</Text><Text style={styles.meaning}>{word.meaning}</Text></View><Pressable onPress={() => void saveWord(word)} style={styles.save}><Ionicons name={word.isSaved ? 'bookmark' : 'bookmark-outline'} size={20} color={word.isSaved ? colors.primary : colors.muted} /></Pressable></Pressable>)}
      {page < totalPages ? <Pressable disabled={more} onPress={() => void load(page + 1)} style={styles.more}><Text style={styles.moreText}>{more ? 'Yuklanmoqda...' : 'Yana ko‘rsatish'}</Text></Pressable> : null}
      </TopicManagement>
    </ScrollView>}
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  topicSave: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, padding: 14, marginTop: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 22 }, topicSaveText: { color: colors.primary, fontWeight: '800', fontSize: 13 }, row: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.small, padding: 15, flexDirection: 'row', alignItems: 'center' }, japanese: { color: colors.text, fontSize: 19, fontWeight: '800' }, reading: { color: colors.primary, fontSize: 12, marginTop: 3 }, meaning: { color: colors.secondary, fontSize: 13, marginTop: 5 }, save: { padding: 10 }, more: { alignSelf: 'center', padding: 14 }, moreText: { color: colors.primary, fontWeight: '800' },
});
