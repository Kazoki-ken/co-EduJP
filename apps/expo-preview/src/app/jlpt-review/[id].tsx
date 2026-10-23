import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Image, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../../components/back-header';
import { Card, CenterState } from '../../components/ui';
import { api, apiBaseUrl } from '../../lib/api';
import { useTheme, type ThemeColors, themeColor } from '../../lib/theme';

interface Choice { number: number; text: string; isCorrect: boolean }
interface Question { id: string; stem: string; focus: string|null; imageUrl: string|null; transcript: string|null; explanationUz: string|null; choices: Choice[]; chosen: number|null; isCorrect: boolean }
interface Group { id: string; section: string; instructionUz: string|null; passage: string|null; questions: Question[] }
interface Review { attempt: { score: number; maxScore: number; passed: boolean|null }; groups: Group[] }
interface Item { question: Question; group: Group; number: number }
const names: Record<string,string> = { MOJI_GOI: 'So‘z va ierogliflar', BUNPOU: 'Grammatika', DOKKAI: 'O‘qish', CHOUKAI: 'Tinglash' };
const url = (value: string) => value.startsWith('http') ? value : `${apiBaseUrl().replace(/\/api$/, '')}${value.startsWith('/') ? '' : '/'}${value}`;

export default function JlptReviewScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const [review, setReview] = useState<Review|null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setReview(await api<Review>(`/jlpt/attempts/${id}/review`)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Javoblar yuklanmadi.'); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);
  const items = useMemo<Item[]>(() => review?.groups.flatMap((group) => group.questions.map((question, questionIndex) => ({ group, question, number: questionIndex + 1 }))) ?? [], [review]);
  return <SafeAreaView edges={['top']} style={styles.root}><BackHeader title="Javoblar tahlili" />
    {loading ? <CenterState title="Yuklanmoqda" busy /> : error ? <CenterState title="Javoblar ochilmadi" detail={error} action="Qayta urinish" onAction={() => void load()} /> : review ?
      <FlatList data={items} keyExtractor={(item) => item.question.id} contentContainerStyle={styles.list} initialNumToRender={8}
        ListHeaderComponent={<Card style={styles.summary}><Ionicons name="trophy-outline" size={34} color={colors.primary} /><Text style={styles.score}>{review.attempt.score}/{review.attempt.maxScore}</Text><Text style={styles.summaryText}>{review.attempt.passed ? 'Sinovdan o‘tdingiz' : 'Savollarni ko‘rib, yana mashq qiling'}</Text></Card>}
        renderItem={({ item, index }) => <Card style={styles.questionCard}>
          <View style={styles.head}><Text style={styles.section}>{names[item.group.section] ?? item.group.section} · {index + 1}-savol</Text><Ionicons name={item.question.isCorrect ? 'checkmark-circle' : 'close-circle'} size={24} color={item.question.isCorrect ? colors.success : colors.danger} /></View>
          {item.group.instructionUz ? <Text style={styles.instruction}>{item.group.instructionUz}</Text> : null}
          {item.group.passage ? <Text style={styles.passage}>{item.group.passage}</Text> : null}
          <Text style={styles.stem}>{item.question.stem}</Text>
          {item.question.focus ? <Text style={styles.focus}>{item.question.focus}</Text> : null}
          {item.question.imageUrl ? <Image source={{ uri: url(item.question.imageUrl) }} style={styles.image} resizeMode="contain" /> : null}
          {item.question.choices.map((choice) => <View key={choice.number} style={[styles.choice, choice.isCorrect && styles.right, item.question.chosen === choice.number && !choice.isCorrect && styles.wrong]}><Text style={styles.choiceText}>{choice.number}. {choice.text}</Text>{choice.isCorrect ? <Ionicons name="checkmark" size={19} color={colors.success} /> : null}</View>)}
          {item.question.chosen === null ? <Text style={styles.unanswered}>Javob berilmagan</Text> : null}
          {item.question.explanationUz ? <View style={styles.explanation}><Text style={styles.explanationLabel}>Izoh</Text><Text style={styles.explanationText}>{item.question.explanationUz}</Text></View> : null}
          {item.question.transcript ? <Text style={styles.transcript}>Tinglash matni: {item.question.transcript}</Text> : null}
        </Card>}
      /> : null}
  </SafeAreaView>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({ root: { flex: 1, backgroundColor: colors.background }, list: { padding: 18, gap: 14, paddingBottom: 38 }, summary: { alignItems: 'center', paddingVertical: 24, gap: 7 }, score: { fontSize: 29, fontWeight: '900', color: colors.text }, summaryText: { color: colors.secondary, fontSize: 13, textAlign: 'center' }, questionCard: { gap: 10 }, head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, section: { color: colors.primary, fontSize: 12, fontWeight: '900', flex: 1 }, instruction: { color: colors.secondary, fontSize: 12, lineHeight: 19 }, passage: { color: colors.text, fontSize: 13, lineHeight: 21, backgroundColor: colors.surfaceSoft, padding: 10, borderRadius: 9 }, stem: { color: colors.text, fontSize: 16, fontWeight: '800', lineHeight: 24 }, focus: { color: colors.primary, fontSize: 18 }, image: { width: '100%', height: 160 }, choice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 10 }, right: { backgroundColor: themeColor(colors, '#21372A'), borderColor: colors.success }, wrong: { backgroundColor: themeColor(colors, '#3C2421'), borderColor: colors.danger }, choiceText: { color: colors.text, fontSize: 13, lineHeight: 19, flex: 1 }, unanswered: { color: colors.muted, fontStyle: 'italic', fontSize: 12 }, explanation: { borderLeftColor: colors.primary, borderLeftWidth: 3, paddingLeft: 11 }, explanationLabel: { color: colors.primary, fontSize: 12, fontWeight: '900' }, explanationText: { color: colors.secondary, lineHeight: 20, fontSize: 13 }, transcript: { color: colors.secondary, fontSize: 12, lineHeight: 19 } });
