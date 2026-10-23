import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, CenterState, Notice, PrimaryButton, Screen, Title } from '../components/ui';
import { api, jsonBody } from '../lib/api';
import { usePronunciation } from '../lib/pronunciation';
import { radius, useTheme, type ThemeColors, themeColor } from '../lib/theme';

interface LessonWord { id: string; japaneseWord: string; hiragana: string|null; meaning: string; exampleSentence: string|null; exampleTranslation: string|null }
interface Lesson { level: string; completedAt: string|null; words: LessonWord[] }

export default function FirstLessonScreen() {
  const { colors, styles } = useTheme(createStyles);
  const pronunciation = usePronunciation();
  const [lesson, setLesson] = useState<Lesson|null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stage, setStage] = useState<'study'|'quiz'>('study');
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string|null>(null);
  const [score, setScore] = useState(0);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setLesson(await api<Lesson>('/auth/onboarding/first-lesson')); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Birinchi dars yuklanmadi.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const questions = useMemo(() => lesson?.words.slice(0, 3).map((word, questionIndex) => {
    const count = questionIndex + 2;
    const alternatives = lesson.words.filter((item) => item.id !== word.id).slice(0, count - 1).map((item) => item.meaning);
    const choices = [...alternatives]; choices.splice(questionIndex % count, 0, word.meaning);
    return { word, choices };
  }) ?? [], [lesson]);
  async function finish(finalScore: number) {
    if (!lesson || busy) return;
    setBusy(true); setError('');
    try {
      await api('/auth/onboarding/first-lesson/complete', jsonBody({ wordIds: lesson.words.map((word) => word.id), score: finalScore }));
      router.replace('/(tabs)');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Dars natijasi saqlanmadi.'); }
    finally { setBusy(false); }
  }
  if (loading) return <Screen><CenterState title="Birinchi dars tayyorlanmoqda" busy /></Screen>;
  if (!lesson || lesson.words.length < 4) return <Screen><Title>Birinchi dars</Title><CenterState title="Darsni ochib bo‘lmadi" detail={error || 'Yetarli so‘z topilmadi.'} action="Qayta urinish" onAction={() => void load()} /></Screen>;
  if (lesson.completedAt) return <Screen><Title>Birinchi dars yakunlangan</Title><PrimaryButton title="Bosh sahifaga qaytish" onPress={() => router.replace('/(tabs)')} /></Screen>;
  const word = stage === 'study' ? lesson.words[index] : questions[index]?.word;
  if (!word) return <Screen><CenterState title="Savol topilmadi" /></Screen>;
  function advance() {
    if (stage === 'study') {
      if (index >= lesson!.words.length - 1) { setStage('quiz'); setIndex(0); }
      else setIndex(index + 1);
      return;
    }
    if (!selected) return;
    if (index >= questions.length - 1) void finish(score);
    else { setIndex(index + 1); setSelected(null); }
  }
  return <Screen><View style={styles.top}><Text style={styles.step}>{stage === 'study' ? 'O‘RGANISH' : 'TEKSHIRISH'}</Text><Text style={styles.count}>{index + 1} / {stage === 'study' ? lesson.words.length : questions.length}</Text></View>
    <Title subtitle={stage === 'study' ? 'So‘zni ko‘rib, talaffuzini eshiting' : 'To‘g‘ri ma’noni tanlang'}>{stage === 'study' ? 'Birinchi so‘zlaringiz' : 'Nimani eslab qoldingiz?'}</Title>
    {error ? <Notice message={error} /> : null}
    {pronunciation.error ? <Notice message={pronunciation.error} /> : null}
    <Card style={styles.wordCard}><Text style={styles.japanese}>{word.japaneseWord}</Text><Text style={styles.reading}>{word.hiragana}</Text><Pressable onPress={() => pronunciation.speakWord(word)} style={styles.speak}><Ionicons name="volume-high-outline" size={20} color={colors.primary} /><Text style={styles.speakText}>Eshitish</Text></Pressable>
      {stage === 'study' ? <><Text style={styles.meaning}>{word.meaning}</Text>{word.exampleSentence ? <Text style={styles.example}>{word.exampleSentence}</Text> : null}{word.exampleTranslation ? <Text style={styles.translation}>{word.exampleTranslation}</Text> : null}</> : null}
    </Card>
    {stage === 'quiz' ? <View style={styles.choices}>{questions[index].choices.map((choice) => <Pressable key={choice} disabled={selected !== null} onPress={() => { setSelected(choice); if (choice === word.meaning) setScore((value) => value + 1); }} style={[styles.choice, selected === choice && { borderColor: choice === word.meaning ? colors.success : colors.danger, backgroundColor: choice === word.meaning ? themeColor(colors, '#21372A') : themeColor(colors, '#3C2421') }, selected && choice === word.meaning && styles.correct]}><Text style={styles.choiceText}>{choice}</Text>{selected && choice === word.meaning ? <Ionicons name="checkmark-circle" size={21} color={colors.success} /> : null}</Pressable>)}{selected ? <Text style={styles.feedback}>{selected === word.meaning ? 'To‘g‘ri!' : `To‘g‘ri javob: ${word.meaning}`}</Text> : null}</View> : null}
    <PrimaryButton title={stage === 'study' ? index === lesson.words.length - 1 ? 'Testga o‘tish' : 'Keyingi so‘z' : index === questions.length - 1 ? 'Darsni yakunlash' : 'Keyingi savol'} icon="arrow-forward" disabled={stage === 'quiz' && !selected} busy={busy} onPress={advance} />
  </Screen>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({ top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, step: { color: colors.primary, fontSize: 12, fontWeight: '900', letterSpacing: 1 }, count: { color: colors.muted, fontSize: 12, fontWeight: '800' }, wordCard: { minHeight: 260, alignItems: 'center', justifyContent: 'center', paddingVertical: 27 }, japanese: { color: colors.text, fontSize: 38, fontWeight: '900', textAlign: 'center' }, reading: { color: colors.primary, fontSize: 17, marginTop: 6 }, speak: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12, padding: 7 }, speakText: { color: colors.primary, fontWeight: '800', fontSize: 13 }, meaning: { color: colors.secondary, fontWeight: '800', fontSize: 21, marginTop: 15, textAlign: 'center' }, example: { color: colors.text, marginTop: 15, fontSize: 14, textAlign: 'center' }, translation: { color: colors.muted, marginTop: 5, fontSize: 12, textAlign: 'center' }, choices: { gap: 10 }, choice: { minHeight: 54, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.small, paddingHorizontal: 15 }, correct: { borderColor: colors.success, backgroundColor: themeColor(colors, '#21372A') }, choiceText: { color: colors.text, fontWeight: '700', flex: 1 }, feedback: { color: colors.primary, fontWeight: '800', textAlign: 'center', marginTop: 3 } });
