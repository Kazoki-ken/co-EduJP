import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { usePronunciation } from '../../lib/pronunciation';
import type { ShortQuestion } from '../../lib/shorts-api';
import { clock, type ShortLine } from '../../lib/shorts-model';
import { useVideoTheme, type VideoPalette } from './palette';

export type QuizItem = { key: string; question: ShortQuestion; line: ShortLine | null; title: string };

/**
 * Design «5 · Mini-test»: a few questions from the shorts just watched, one
 * try each. After the answer the right choice turns green, a wrong pick
 * amber, and a short note says why; then on to the next one or back to the feed.
 */
export function QuizCard({ items, eyebrow, topInset = 0, bottomInset = 0, active = true, onDone }: {
  items: QuizItem[]; eyebrow: string; topInset?: number; bottomInset?: number; active?: boolean; onDone: () => void;
}) {
  const { D, styles } = useVideoTheme(createStyles);
  const pronunciation = usePronunciation();
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => { if (!active) pronunciation.stop(); }, [active]); // eslint-disable-line react-hooks/exhaustive-deps -- stop is stable enough

  const item = items[Math.min(index, items.length - 1)];
  if (!item) return null;
  const { question, line } = item;
  const answered = picked !== null;
  const correct = picked === question.correctIdx;
  const last = index >= items.length - 1;

  function pick(choice: number) {
    if (answered) return;
    setPicked(choice);
    if (Platform.OS !== 'web') void Haptics.notificationAsync(choice === question.correctIdx ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
  }
  function next() {
    pronunciation.stop();
    if (last) { onDone(); return; }
    setIndex(i => i + 1); setPicked(null);
  }

  return <ScrollView style={styles.root} contentContainerStyle={[styles.body, { paddingTop: topInset + 72, paddingBottom: bottomInset + 24 }]} bounces={false}>
    <View style={styles.head}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.count}>{index + 1} / {items.length}</Text>
    </View>
    <View style={styles.steps}>
      {items.map((it, i) => <View key={it.key} style={[styles.step, i <= index && styles.stepOn]} />)}
    </View>

    <View style={{ gap: 6 }}>
      <Text style={styles.prompt} accessibilityRole="header">{question.prompt}</Text>
      <Text style={styles.from}>«{item.title}» shortsidan{line ? ' · tinglang va tanlang' : ''}</Text>
    </View>

    {line ? <Pressable accessibilityRole="button" accessibilityLabel={`Gapni eshitish: ${line.jp}`} onPress={() => pronunciation.speak(line.kana || line.jp)}
      style={({ pressed }) => [styles.audio, pressed && { opacity: 0.85 }]}>
      <View style={styles.play}><Ionicons name="play" size={26} color={D.onPrimary} /></View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.audioJp} numberOfLines={2}>{line.jp}</Text>
        <Text style={styles.audioMeta}>Gapni eshitish · {clock(line.startMs / 1000)}</Text>
      </View>
    </Pressable> : null}

    <View style={{ gap: 10 }}>
      {question.choices.map((choice, i) => {
        const right = answered && i === question.correctIdx;
        const wrong = answered && i === picked && !correct;
        return <Pressable key={i} accessibilityRole="button" accessibilityState={{ selected: picked === i, disabled: answered }} disabled={answered} onPress={() => pick(i)}
          style={({ pressed }) => [styles.option, right && styles.optionRight, wrong && styles.optionWrong, pressed && { opacity: 0.85 }]}>
          <Text style={styles.optionText}>{choice}</Text>
          {right ? <Text style={[styles.badge, { color: D.accent }]}>To‘g‘ri</Text> : wrong ? <Text style={[styles.badge, { color: D.warn }]}>Sizning javob</Text> : null}
        </Pressable>;
      })}
    </View>

    {answered ? <View style={styles.feedback} accessibilityLiveRegion="polite">
      <Ionicons name={correct ? 'checkmark-circle' : 'information-circle'} size={22} color={correct ? D.accent : D.warn} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.feedbackTitle}>{correct ? 'To‘g‘ri!' : `To‘g‘ri javob: ${question.choices[question.correctIdx]}`}</Text>
        {line ? <Text style={styles.feedbackText}>{line.jp} — {line.uz}</Text> : null}
      </View>
    </View> : null}

    <Pressable accessibilityRole="button" onPress={next} style={({ pressed }) => [styles.cta, answered && styles.ctaOn, pressed && { opacity: 0.85 }]}>
      <Text style={[styles.ctaText, answered && { color: D.onPrimary }]}>{!answered ? 'O‘tkazib yuborish' : last ? 'Lentaga qaytish' : 'Keyingi savol'}</Text>
    </Pressable>
  </ScrollView>;
}

const createStyles = (D: VideoPalette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: D.background },
  body: { paddingHorizontal: 20, gap: 20 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, overflow: 'hidden', backgroundColor: D.surfaceSoft, color: D.accent, fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  count: { color: D.secondary, fontSize: 14, fontWeight: '800' },
  steps: { flexDirection: 'row', gap: 6 },
  step: { flex: 1, height: 6, borderRadius: 3, backgroundColor: D.border },
  stepOn: { backgroundColor: D.primary },
  prompt: { color: D.text, fontSize: 24, lineHeight: 31, fontWeight: '800' },
  from: { color: D.secondary, fontSize: 14, fontWeight: '700' },
  audio: { minHeight: 96, borderRadius: 20, borderWidth: 1, borderColor: D.border, backgroundColor: D.surface, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12 },
  play: { width: 56, height: 56, borderRadius: 28, backgroundColor: D.primary, alignItems: 'center', justifyContent: 'center' },
  audioJp: { color: D.text, fontSize: 22, fontWeight: '700' },
  audioMeta: { color: D.secondary, fontSize: 13, fontWeight: '700' },
  option: { minHeight: 56, borderRadius: 18, borderWidth: 2, borderColor: D.border, backgroundColor: D.surface, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  optionRight: { borderColor: D.primary, backgroundColor: D.positiveSoft },
  optionWrong: { borderColor: D.warn, backgroundColor: D.warnSoft },
  optionText: { flex: 1, color: D.text, fontSize: 16, fontWeight: '700' },
  badge: { fontSize: 12, fontWeight: '800' },
  feedback: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: 16, backgroundColor: D.surfaceSoft },
  feedbackTitle: { color: D.text, fontSize: 15, fontWeight: '800' },
  feedbackText: { color: D.soft, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  cta: { height: 52, borderRadius: 26, backgroundColor: D.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  ctaOn: { backgroundColor: D.primary },
  ctaText: { color: D.text, fontSize: 16, fontWeight: '800' },
});
