import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../../components/back-header';
import { Card, CenterState, Notice, SectionTitle } from '../../components/ui';
import { api } from '../../lib/api';
import { usePronunciation } from '../../lib/pronunciation';
import { radius, useTheme, type ThemeColors, themeColor } from '../../lib/theme';
import { usePremiumSheet } from '../../components/premium-sheet';
import { KanjiWordText, useWordKanji, WordKanjiSection } from '../../components/kanji/word-kanji';

interface Word {
  id: string; japaneseWord: string; hiragana: string; meaning: string; isSaved: boolean;
  exampleSentence?: string | null; exampleTranslation?: string | null; partOfSpeech?: string | null;
  jlptLevel?: string | null; userNote?: string | null;
  wordTopics?: { topic: { id: string; name: string } }[];
}

export default function WordScreen() {
  const { colors, styles } = useTheme(createStyles);
  const pronunciation = usePronunciation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [word, setWord] = useState<Word | null>(null);
  const [loading, setLoading] = useState(true);
  const { handlePremiumError } = usePremiumSheet();
  const [error, setError] = useState('');
  const kanji = useWordKanji(word?.japaneseWord);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true); setError('');
    try { setWord(await api<Word>(`/words/${id}`)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'So‘z ochilmadi.'); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  async function toggleSave() {
    if (!word) return;
    try {
      const result = await api<{ saved: boolean }>(`/words/${word.id}/save`, { method: 'POST' });
      setWord({ ...word, isSaved: result.saved });
    } catch (cause) { if (!handlePremiumError(cause, 'library')) setError(cause instanceof Error ? cause.message : 'Saqlab bo‘lmadi.'); }
  }

  return <SafeAreaView edges={['top']} style={styles.root}>
    <BackHeader title="So‘z ma’lumoti" />
    {loading ? <CenterState title="Yuklanmoqda" busy /> : !word ? <CenterState title="So‘z topilmadi" detail={error} action="Qayta urinish" onAction={() => void load()} /> :
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {error ? <Notice message={error} /> : null}
        <Card style={styles.hero}>
          <KanjiWordText text={word.japaneseWord} items={kanji} style={styles.japanese} />
          <Text style={styles.reading}>{word.hiragana}</Text>
          <Text style={styles.meaning}>{word.meaning}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Yaponcha talaffuzni eshitish" onPress={() => pronunciation.speakWord(word)} style={styles.speakButton}><Ionicons name="volume-high-outline" size={19} color={colors.primary} /><Text style={styles.speakText}>Talaffuzni eshitish</Text></Pressable>
          {pronunciation.error ? <Notice message={pronunciation.error} /> : null}
          <View style={styles.badges}>{word.jlptLevel ? <Text style={styles.badge}>{word.jlptLevel}</Text> : null}{word.partOfSpeech ? <Text style={styles.badge}>{word.partOfSpeech}</Text> : null}</View>
          <Pressable accessibilityRole="button" onPress={() => void toggleSave()} style={styles.saveButton}><Ionicons name={word.isSaved ? 'bookmark' : 'bookmark-outline'} size={19} color={colors.primary} /><Text style={styles.saveText}>{word.isSaved ? 'Saqlangan' : 'So‘zni saqlash'}</Text></Pressable>
        </Card>
        <WordKanjiSection items={kanji} />
        {word.exampleSentence ? <View style={styles.section}><SectionTitle>Misol</SectionTitle><Card><Text style={styles.example}>{word.exampleSentence}</Text>{word.exampleTranslation ? <Text style={styles.translation}>{word.exampleTranslation}</Text> : null}</Card></View> : null}
        {word.userNote ? <View style={styles.section}><SectionTitle>Izohim</SectionTitle><Card><Text style={styles.translation}>{word.userNote}</Text></Card></View> : null}
        {word.wordTopics?.length ? <View style={styles.section}><SectionTitle>Mavzular</SectionTitle><View style={styles.topicWrap}>{word.wordTopics.map((entry) => <Text key={entry.topic.id} style={styles.topic}>{entry.topic.name}</Text>)}</View></View> : null}
      </ScrollView>}
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, content: { paddingHorizontal: 20, paddingVertical: 15, paddingBottom: 36, gap: 24 }, hero: { alignItems: 'center', paddingVertical: 30 },
  japanese: { color: colors.text, fontSize: 38, fontWeight: '900', textAlign: 'center' }, reading: { color: colors.primary, fontSize: 18, marginTop: 7 }, meaning: { color: colors.secondary, fontSize: 19, fontWeight: '700', textAlign: 'center', marginTop: 16 },
  badges: { flexDirection: 'row', gap: 7, marginTop: 16 }, badge: { color: colors.accent, backgroundColor: themeColor(colors, '#3B301F'), borderRadius: 7, paddingHorizontal: 8, paddingVertical: 4, fontSize: 11, fontWeight: '700' },
  speakButton: { flexDirection: 'row', gap: 7, alignItems: 'center', padding: 10, marginTop: 13 }, speakText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  saveButton: { marginTop: 24, flexDirection: 'row', alignItems: 'center', gap: 7, borderColor: colors.primary, borderWidth: 1, borderRadius: radius.small, paddingHorizontal: 16, paddingVertical: 11 }, saveText: { color: colors.primary, fontWeight: '800' },
  section: { gap: 10 }, example: { color: colors.text, fontSize: 18, fontWeight: '700' }, translation: { color: colors.secondary, fontSize: 14, lineHeight: 21, marginTop: 7 }, topicWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, topic: { color: colors.primary, backgroundColor: themeColor(colors, '#3C2421'), paddingHorizontal: 11, paddingVertical: 7, borderRadius: 8, fontWeight: '700', fontSize: 12 },
});
