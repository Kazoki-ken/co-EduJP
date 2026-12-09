import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '../ui';
import { isAnswerCorrect } from '../../lib/answer-check';
import type { GameAnswer, GameProgress, SessionWord } from '../../lib/games';
import { radius, useTheme, type ThemeColors, themeColor } from '../../lib/theme';
import { WrongAnswerSheet } from './wrong-answer-sheet';
import { KanaAnswerField, KanaKeyboard } from './kana-keyboard';
import { useKanaComposer } from '../../lib/use-kana-composer';

type Mode = 'TEST' | 'WRITE' | 'SHOOTER';

/** Test / write / timed quiz. `prompt` replaces the question line (kanji tests); `kanji` shows the question as a big glyph. */
export function QuizGame({ words, mode, onComplete, onFeedback, onProgress, distractorPool, prompt, kanji = false }: { words: SessionWord[]; mode: Mode; onComplete: (answers: GameAnswer[]) => void; onFeedback: (correct: boolean) => void; onProgress?: (progress: GameProgress) => void; distractorPool?: SessionWord[]; prompt?: string; kanji?: boolean }) {
  const { colors, styles } = useTheme(createStyles);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [correct, setCorrect] = useState<boolean | null>(null);
  const [seconds, setSeconds] = useState(10);
  const answersRef = useRef<GameAnswer[]>([]);
  const correctCount = useRef(0);
  const startedAt = useRef(Date.now());
  const lockedRef = useRef(false);
  const advancedRef = useRef(false);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const current = words[index];
  const writeQuestion = mode === 'WRITE';
  const reviewWrongAnswer = mode === 'TEST' || mode === 'WRITE';

  const options = useMemo(() => {
    if (!current) return [];
    const alternatives = [...new Set((distractorPool ?? words).filter((word) => word.id !== current.id).map((word) => word.meaning))].sort(() => Math.random() - 0.5).slice(0, 3);
    return [current.meaning, ...alternatives].sort(() => Math.random() - 0.5);
  }, [current, words, distractorPool]);

  function advance() {
    if (!lockedRef.current || advancedRef.current) return;
    advancedRef.current = true;
    setCorrect(null);
    if (index >= words.length - 1) onComplete(answersRef.current);
    else {
      setIndex(index + 1); setSelected(null);
      startedAt.current = Date.now(); lockedRef.current = false;
    }
  }

  function submit(answer: string) {
    if (!current || lockedRef.current) return;
    lockedRef.current = true;
    advancedRef.current = false;
    const wasCorrect = isAnswerCorrect(current, answer, writeQuestion ? 'toJapanese' : 'toMeaning');
    onFeedback(wasCorrect);
    setSelected(answer); setCorrect(wasCorrect);
    void Haptics.notificationAsync(wasCorrect ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
    const next = [...answersRef.current, { wordId: current.id, answer, timeMs: Date.now() - startedAt.current }];
    answersRef.current = next;
    if (wasCorrect) correctCount.current += 1;
    onProgress?.({ done: next.length, total: words.length, correct: correctCount.current });
    if (!wasCorrect && reviewWrongAnswer) {
      Keyboard.dismiss();
      return;
    }
    advanceTimer.current = setTimeout(advance, 780);
  }

  const submitRef = useRef(submit);
  submitRef.current = submit;
  // WRITE: Japanese is typed on the in-app kana keyboard (or the phone's own).
  const kana = useKanaComposer({ onSubmit: (value) => submitRef.current(value), disabled: !writeQuestion || correct !== null });
  const { reset: resetKana } = kana;
  useEffect(() => { resetKana(); }, [index, resetKana]);
  useEffect(() => {
    if (mode !== 'SHOOTER') return;
    setSeconds(10);
    const interval = setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    const timeout = setTimeout(() => submitRef.current(''), 10_000);
    return () => { clearInterval(interval); clearTimeout(timeout); };
  }, [index, mode]);
  useEffect(() => () => { if (advanceTimer.current) clearTimeout(advanceTimer.current); }, []);
  if (!current) return null;
  return <View style={[styles.content, writeQuestion && styles.writeContent]}>
    {mode === 'SHOOTER' ? <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }}><Ionicons name="timer-outline" size={15} color={colors.primary} /><Text style={styles.timer}>{seconds} soniya</Text></View> : null}
    <Card style={writeQuestion ? { ...styles.questionCard, ...styles.writeCard } : styles.questionCard}>
      <Text style={styles.prompt}>{prompt ?? (writeQuestion ? 'Yaponchasini yozing' : mode === 'SHOOTER' ? 'To‘g‘ri ma’noni tez tanlang' : 'Bu so‘z nimani anglatadi?')}</Text>
      <Text style={[styles.question, kanji && !writeQuestion && styles.kanjiQuestion]}>{writeQuestion ? current.meaning : current.japaneseWord}</Text>
      {!writeQuestion && current.hiragana !== current.japaneseWord ? <Text style={styles.reading}>{current.hiragana}</Text> : null}
    </Card>
    {writeQuestion ? <View style={styles.writeArea}><KanaAnswerField composer={kana} verdict={correct === null ? 'idle' : correct ? 'correct' : 'wrong'} /></View> : <View style={styles.choices}>{options.map((option, optionIndex) => {
      const isSelected = selected === option;
      const isRight = correct !== null && option === current.meaning;
      return <Pressable key={`${option}-${optionIndex}`} disabled={correct !== null} onPress={() => submit(option)} style={[styles.choice, isSelected && (correct ? styles.rightChoice : styles.wrongChoice), isRight && styles.rightChoice]}><Text style={[styles.choiceText, (isSelected || isRight) && { fontWeight: '800' }]}>{option}</Text>{isRight ? <Ionicons name="checkmark-circle" size={20} color={colors.success} /> : null}</Pressable>;
    })}</View>}
    {correct !== null && !(reviewWrongAnswer && !correct) ? <View style={[styles.feedback, { backgroundColor: correct ? themeColor(colors, '#21372A') : themeColor(colors, '#3C2421') }]}><Text style={[styles.feedbackText, { color: correct ? colors.success : colors.danger }]}>{correct ? 'To‘g‘ri!' : `To‘g‘ri javob: ${writeQuestion ? current.japaneseWord : current.meaning}`}</Text></View> : null}
    {/* Pinned to the bottom of the screen, where a phone keyboard sits. */}
    {writeQuestion ? <View style={styles.keyboardDock}><KanaKeyboard composer={kana} /></View> : null}
    <WrongAnswerSheet visible={reviewWrongAnswer && correct === false} word={current} writeQuestion={writeQuestion} onNext={advance} />
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { gap: 17 }, kanjiQuestion: { fontSize: 96, lineHeight: 116, fontWeight: '600', marginTop: 8 }, timer: { textAlign: 'center', color: colors.primary, fontWeight: '800' },
  questionCard: { minHeight: 195, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }, prompt: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5, textAlign: 'center' }, question: { color: colors.text, fontSize: 32, fontWeight: '900', marginTop: 18, textAlign: 'center' }, reading: { color: colors.primary, fontSize: 17, marginTop: 6 },
  choices: { gap: 11 }, choice: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 60, paddingHorizontal: 16, borderRadius: radius.small, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, blockChoice: { borderRadius: 6, borderBottomWidth: 4 }, choiceText: { flex: 1, color: colors.text, fontSize: 15 }, rightChoice: { backgroundColor: themeColor(colors, '#21372A'), borderColor: colors.success }, wrongChoice: { backgroundColor: themeColor(colors, '#3C2421'), borderColor: colors.danger },
  writeArea: { gap: 12 }, writeContent: { flex: 1 }, keyboardDock: { marginTop: 'auto', paddingTop: 4 }, writeCard: { minHeight: 150 }, feedback: { borderRadius: radius.small, padding: 14 }, feedbackText: { fontWeight: '800', textAlign: 'center' },
});
