import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme, type ThemeColors, themeColor } from '../../lib/theme';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ArcadeSummary, GameAnswer, GameProgress, SessionWord } from '../../lib/games';

const palette = [
  ['#BAC97C', '#A53A6F'], ['#559BD6', '#374E9A'], ['#B8C878', '#A2B74E'],
  ['#9A84DE', '#584D9D'], ['#66BBA7', '#307B86'], ['#D384B5', '#934D8B'],
] as const;

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

export function ShooterGame({ words, onComplete, onFeedback, onProgress }: { words: SessionWord[]; onComplete: (answers: GameAnswer[], summary: ArcadeSummary) => void; onFeedback: (correct: boolean) => void; onProgress?: (progress: GameProgress) => void }) {
  const { colors, styles } = useTheme(createStyles);
  const [wave, setWave] = useState(() => shuffled(words));
  const [target, setTarget] = useState(0);
  const [cleared, setCleared] = useState<string[]>([]);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [waveNumber, setWaveNumber] = useState(1);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const outcomes = useRef(new Map<string, boolean>());
  const hits = useRef(0);
  const startedAt = useRef(Date.now());
  const finished = useRef(false);
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(bob, { toValue: 1, duration: 1500, useNativeDriver: true }),
      Animated.timing(bob, { toValue: 0, duration: 1500, useNativeDriver: true }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [bob]);

  function finish() {
    if (finished.current || outcomes.current.size === 0) return;
    finished.current = true;
    const answers: GameAnswer[] = words.flatMap((word) => {
      const outcome = outcomes.current.get(word.id);
      return outcome === undefined ? [] : [{ wordId: word.id, answer: outcome ? word.meaning : '', timeMs: 1000 }];
    });
    onComplete(answers, { score, detail: `${waveNumber} to‘lqin · ${streak} kombo` });
  }

  function shoot(word: SessionWord) {
    if (finished.current || cleared.includes(word.id)) return;
    const answer = wave[target];
    if (!answer) return;
    onFeedback(answer.id === word.id);
    if (answer.id === word.id) hits.current += 1;
    // Progress = how many of the session's words were asked at least once.
    const report = () => onProgress?.({ done: outcomes.current.size, total: words.length, correct: hits.current });
    if (answer.id !== word.id) {
      outcomes.current.set(answer.id, false);
      report();
      setWrongId(word.id);
      setTimeout(() => setWrongId(null), 500);
      setStreak(0);
      setLives((count) => {
        if (count <= 1) setTimeout(finish, 350);
        return Math.max(0, count - 1);
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      return;
    }
    outcomes.current.set(answer.id, true);
    report();
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setScore((current) => current + 10 + Math.min(streak, 5) * 2);
    setStreak((current) => current + 1);
    const nextCleared = [...cleared, answer.id];
    setCleared(nextCleared);
    startedAt.current = Date.now();
    if (nextCleared.length === wave.length) {
      setTimeout(() => {
        if (finished.current) return;
        setWave(shuffled(words)); setCleared([]); setTarget(0); setWaveNumber((current) => current + 1);
      }, 500);
    } else setTarget((current) => current + 1);
  }

  const current = wave[target];
  const float = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -7] });

  return <View style={styles.root}>
    <View style={styles.hud}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Ionicons name="rocket" size={13} color={themeColor(colors, '#F9E8BC')} /><Text style={styles.hudText}>{score} ball</Text></View><Text style={styles.hudText}>To‘lqin {waveNumber}</Text><View style={{ flexDirection: 'row', gap: 2 }} accessibilityLabel={`${lives} ta jon`}>{[0, 1, 2].map((i) => <Ionicons key={i} name={i < lives ? 'heart' : 'heart-outline'} size={14} color={themeColor(colors, '#FF696A')} />)}</View></View>
    <View style={styles.target}><Text style={styles.targetLabel}>SHU MA’NODAGI SAYYORANI TOPING</Text><Text style={styles.targetText}>{current?.meaning ?? 'Keyingi to‘lqin...'}</Text><View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>{streak > 1 ? <Ionicons name="flame" size={11} color={themeColor(colors, '#F9C47D')} /> : null}<Text style={styles.streak}>{streak > 1 ? `${streak} ta ketma-ket` : 'Sayyoraga bosing'}</Text></View></View>
    <View style={styles.space}>
      {wave.map((word, index) => <Animated.View key={word.id} style={[styles.planetWrap, { transform: [{ translateY: index % 2 ? float : Animated.multiply(float, -1) }] }]}>
        <Pressable disabled={cleared.includes(word.id) || lives === 0} onPress={() => shoot(word)} accessibilityRole="button" accessibilityLabel={word.japaneseWord} style={[styles.planet, cleared.includes(word.id) && styles.cleared, wrongId === word.id && styles.wrong]}>
          <LinearGradient colors={palette[index % palette.length]} style={styles.planetFill}><Text numberOfLines={2} adjustsFontSizeToFit style={styles.planetText}>{word.japaneseWord}</Text></LinearGradient>
        </Pressable>
      </Animated.View>)}
    </View>
    <Text style={styles.hint}>Noto‘g‘ri javob 1 ta yurakni oladi. To‘lqinlar qayta boshlanadi.</Text>
    <Pressable onPress={finish} disabled={outcomes.current.size === 0} style={[styles.finish, outcomes.current.size === 0 && { opacity: 0.45 }]}><Text style={styles.finishText}>O‘yinni yakunlash</Text></Pressable>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { backgroundColor: themeColor(colors, '#17192C'), borderRadius: 24, overflow: 'hidden', padding: 16, gap: 16 },
  hud: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, hudText: { color: themeColor(colors, '#F9E8BC'), fontSize: 12, fontWeight: '800' }, lives: { color: themeColor(colors, '#FF696A'), fontSize: 19, letterSpacing: 2 },
  target: { borderWidth: 1, borderColor: themeColor(colors, '#4C5476'), backgroundColor: themeColor(colors, '#252A45'), borderRadius: 15, padding: 16, alignItems: 'center', minHeight: 105, justifyContent: 'center' }, targetLabel: { color: themeColor(colors, '#9DA9D6'), fontSize: 10, fontWeight: '900', letterSpacing: 1, textAlign: 'center' }, targetText: { color: colors.text, fontSize: 22, fontWeight: '900', marginTop: 6, textAlign: 'center' }, streak: { color: themeColor(colors, '#F9C47D'), fontSize: 11, marginTop: 5 },
  space: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 11, paddingVertical: 14, minHeight: 260 }, planetWrap: { width: '30%', alignItems: 'center', justifyContent: 'center', height: 88 }, planet: { width: 83, height: 83, borderRadius: 42, overflow: 'hidden', borderWidth: 3, borderColor: '#FFFFFF55', shadowColor: '#FFFFFF', shadowOpacity: 0.15, shadowRadius: 8, elevation: 3 }, planetFill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 5 }, planetText: { color: '#FFFFFF', textAlign: 'center', fontSize: 15, fontWeight: '900', textShadowColor: '#0007', textShadowRadius: 3 }, cleared: { opacity: 0, transform: [{ scale: 0.3 }] }, wrong: { borderColor: '#FF4B54', borderWidth: 5 },
  hint: { color: themeColor(colors, '#9DA9D6'), fontSize: 11, textAlign: 'center' }, finish: { borderWidth: 1, borderColor: themeColor(colors, '#707AA4'), padding: 12, borderRadius: 10, alignItems: 'center' }, finishText: { color: colors.text, fontWeight: '800', fontSize: 13 },
});
