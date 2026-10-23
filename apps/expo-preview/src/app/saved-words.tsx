import { AppBackground } from '../components/app-background';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../components/back-header';
import { CenterState, Notice } from '../components/ui';
import { api } from '../lib/api';
import { radius, useTheme, type ThemeColors } from '../lib/theme';

interface SavedWord { id?: string; wordId?: string; word?: { id: string; japaneseWord: string; hiragana: string; meaning: string }; japaneseWord?: string; hiragana?: string; meaning?: string }

export default function SavedWordsScreen() {
  const { colors, styles } = useTheme(createStyles);
  const [words, setWords] = useState<SavedWord[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async (nextPage: number) => {
    if (nextPage === 1) setLoading(true);
    setError('');
    try { const result = await api<{ data: SavedWord[]; meta: { totalPages: number } }>(`/users/me/saved-words?page=${nextPage}&limit=30`); setWords((current) => nextPage === 1 ? result.data : [...current, ...result.data]); setPage(nextPage); setPages(result.meta.totalPages); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Saqlangan so‘zlar yuklanmadi.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(1); }, [load]);

  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground /><BackHeader title="Saqlangan so‘zlar" />{loading ? <CenterState title="Yuklanmoqda" busy /> : <ScrollView contentContainerStyle={styles.content}>{error ? <Notice message={error} /> : null}{words.map((entry, index) => { const word = entry.word ?? entry; const id = word.id ?? entry.wordId; return <Pressable key={`${id}-${index}`} onPress={() => id && router.push({ pathname: '/word/[id]', params: { id } })} style={styles.row}><View style={{ flex: 1 }}><Text style={styles.japanese}>{word.japaneseWord}</Text><Text style={styles.reading}>{word.hiragana}</Text><Text style={styles.meaning}>{word.meaning}</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>; })}{words.length === 0 ? <CenterState title="Saqlangan so‘z yo‘q" detail="Lug‘atdan so‘zlarni saqlang." action="Lug‘atga o‘tish" onAction={() => router.push('/dictionary')} icon="bookmark-outline" /> : null}{page < pages ? <Pressable onPress={() => void load(page + 1)}><Text style={styles.more}>Yana ko‘rsatish</Text></Pressable> : null}</ScrollView>}</SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({ root: { flex: 1, backgroundColor: colors.background }, content: { padding: 20, paddingBottom: 36, gap: 9, flexGrow: 1 }, row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.small, padding: 14 }, japanese: { color: colors.text, fontWeight: '800', fontSize: 18 }, reading: { color: colors.primary, marginTop: 3, fontSize: 12 }, meaning: { color: colors.secondary, marginTop: 5, fontSize: 13 }, more: { color: colors.primary, textAlign: 'center', padding: 14, fontWeight: '800' } });
