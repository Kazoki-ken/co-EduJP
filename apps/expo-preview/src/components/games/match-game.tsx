import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { GameAnswer, SessionWord } from '../../lib/games';
import { radius, useTheme, type ThemeColors, themeColor } from '../../lib/theme';
import { GameProgressBar } from './game-progress-bar';

const GROUP_SIZE = 4;

function shuffleWords(words: SessionWord[]) {
  const result = [...words];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function MatchGame({ words, onComplete, onFeedback, showProgress = true }: { words: SessionWord[]; onComplete: (answers: GameAnswer[]) => void; onFeedback: (correct: boolean) => void; showProgress?: boolean }) {
  const { styles } = useTheme(createStyles);
  const [groupIndex, setGroupIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const answersRef = useRef<GameAnswer[]>([]);
  const selectionRef = useRef<string | null>(null);
  const advancingRef = useRef(false);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrongTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startedAt = useRef(Date.now());
  const group = useMemo(() => shuffleWords(words.slice(groupIndex * GROUP_SIZE, (groupIndex + 1) * GROUP_SIZE)), [words, groupIndex]);
  const meanings = useMemo(() => {
    const shuffled = shuffleWords(group);
    // The two columns must not reveal the answers by using identical order.
    return shuffled.length > 1 && shuffled.every((word, index) => word.id === group[index].id)
      ? [...shuffled.slice(1), shuffled[0]] : shuffled;
  }, [group]);
  const totalGroups = Math.ceil(words.length / GROUP_SIZE);

  useEffect(() => () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    if (wrongTimer.current) clearTimeout(wrongTimer.current);
  }, []);

  function selectWord(word: SessionWord) {
    if (advancingRef.current || matched.includes(word.id)) return;
    selectionRef.current = word.id;
    setSelectedId(word.id); setWrongId(null);
    if (wrongTimer.current) clearTimeout(wrongTimer.current);
  }

  function selectMeaning(word: SessionWord) {
    if (!selectionRef.current || advancingRef.current || matched.includes(word.id)) return;
    const selected = group.find((item) => item.id === selectionRef.current);
    if (!selected) return;
    // Consume the selection immediately so a double tap cannot answer twice.
    selectionRef.current = null;
    const right = selected.id === word.id;
    onFeedback(right);
    answersRef.current.push({ wordId: selected.id, answer: word.meaning, timeMs: Date.now() - startedAt.current });
    if (right) {
      const nextMatched = [...matched, selected.id];
      setMatched(nextMatched); setSelectedId(null); setWrongId(null);
      void Haptics.selectionAsync().catch(() => {});
      if (nextMatched.length === group.length) {
        advancingRef.current = true;
        advanceTimer.current = setTimeout(() => {
          if (groupIndex >= totalGroups - 1) onComplete(answersRef.current);
          else { setGroupIndex(groupIndex + 1); setMatched([]); setSelectedId(null); startedAt.current = Date.now(); advancingRef.current = false; }
        }, 450);
      }
    } else {
      setWrongId(word.id); setSelectedId(null);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      if (wrongTimer.current) clearTimeout(wrongTimer.current);
      wrongTimer.current = setTimeout(() => setWrongId(null), 500);
    }
  }

  return <View style={styles.content}>
    {showProgress ? <View style={styles.progressRow}><GameProgressBar completed={groupIndex * GROUP_SIZE + matched.length} total={words.length} /><Text style={styles.progressLabel}>{groupIndex + 1}/{totalGroups}</Text></View> : null}
    <Text style={styles.counter}>Juftliklar</Text>
    <Text style={styles.instruction}>Avval yaponcha so‘zni, keyin uning ma’nosini tanlang.</Text>
    <View style={styles.columns}>
      <View style={styles.column}>{group.map((word) => <Pressable key={word.id} disabled={matched.includes(word.id)} onPress={() => selectWord(word)} style={[styles.tile, selectedId === word.id && styles.selected, matched.includes(word.id) && styles.matched]}><Text style={styles.wordText}>{word.japaneseWord}</Text></Pressable>)}</View>
      <View style={styles.column}>{meanings.map((word) => <Pressable key={word.id} disabled={matched.includes(word.id)} onPress={() => selectMeaning(word)} style={[styles.tile, wrongId === word.id && styles.wrong, matched.includes(word.id) && styles.matched]}><Text style={styles.meaningText}>{word.meaning}</Text></Pressable>)}</View>
    </View>
    <Text style={styles.score}>{matched.length}/{group.length} juftlik topildi</Text>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { gap: 18 }, progressRow: { flexDirection: 'row', alignItems: 'center', gap: 12 }, progressLabel: { color: colors.muted, fontSize: 12, fontWeight: '700' }, counter: { color: colors.primary, textAlign: 'center', fontWeight: '900', fontSize: 16 }, instruction: { color: colors.secondary, textAlign: 'center', fontSize: 13, lineHeight: 19 }, columns: { flexDirection: 'row', gap: 10 }, column: { flex: 1, gap: 10 }, tile: { minHeight: 72, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.small, alignItems: 'center', justifyContent: 'center', padding: 9 }, selected: { borderColor: colors.primary, backgroundColor: themeColor(colors, '#3C2421') }, matched: { borderColor: themeColor(colors, '#B8DAC1'), backgroundColor: themeColor(colors, '#21372A'), opacity: 0.5 }, wrong: { borderColor: colors.danger, backgroundColor: themeColor(colors, '#3C2421') }, wordText: { color: colors.text, fontWeight: '800', fontSize: 16, textAlign: 'center' }, meaningText: { color: colors.text, fontWeight: '700', fontSize: 13, textAlign: 'center' }, score: { color: colors.muted, textAlign: 'center', fontSize: 12 },
});
