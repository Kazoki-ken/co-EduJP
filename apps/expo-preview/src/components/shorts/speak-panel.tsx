import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { shortsApi } from '../../lib/shorts-api';
import { heardMarks, scoreVerdict, speechScore, type ShortLine } from '../../lib/shorts-model';
import { useShadowingRecognizer } from '../../lib/speech-recognizer';

type Result = { score: number; heard: string };

/**
 * Shadowing: hear the line, say it, get a score. Scoring runs on the phone
 * (text similarity against the line and its kana); the server only keeps the
 * learner's best score for their own stats.
 */
export function SpeakPanel({ shortId, lines, dark, reduceMotion, onPlayLine }: { shortId: string; lines: ShortLine[]; dark: boolean; reduceMotion: boolean; onPlayLine: (line: ShortLine) => void }) {
  const practice = useMemo(() => lines.filter(line => line.shadowing), [lines]);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Record<string, Result>>({});
  const line = practice[Math.min(index, practice.length - 1)];
  const recognizer = useShadowingRecognizer(alternatives => {
    if (!line) return;
    const score = speechScore(alternatives, line);
    setResults(previous => ({ ...previous, [line.id]: { score, heard: alternatives[0] ?? '' } }));
    if (Platform.OS !== 'web') void Haptics.notificationAsync(score >= 85 ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
    if (alternatives.length) void shortsApi.speak(shortId, score).catch(() => {});
  });
  const ring = useSharedValue(1);
  useEffect(() => { ring.value = withTiming(1 + recognizer.volume * 0.45, { duration: reduceMotion ? 0 : 110 }); }, [recognizer.volume, reduceMotion, ring]);
  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: ring.value }], opacity: 0.25 + (ring.value - 1) }));
  const palette = dark ? { text: '#F4F6EE', dim: '#9AA392', card: '#FFFFFF12', ok: '#9BD27A', miss: '#FF8A8A' } : { text: '#20251A', dim: '#6B7280', card: '#F2F6E8', ok: '#247348', miss: '#C2410C' };

  if (!line) return <Text style={[styles.note, { color: palette.dim }]}>Bu videoda takrorlash uchun gap yo‘q.</Text>;
  const result = results[line.id];
  const verdict = result ? scoreVerdict(result.score) : null;
  const marks = result ? heardMarks(line.kana, result.heard) : null;
  const listening = recognizer.state === 'listening';
  const unavailable = recognizer.state === 'unsupported' || recognizer.state === 'checking';

  return <View style={styles.root}>
    <View style={styles.pager}>
      <Pressable accessibilityRole="button" accessibilityLabel="Oldingi gap" disabled={index === 0} onPress={() => setIndex(i => i - 1)} style={[styles.step, index === 0 && { opacity: 0.3 }]}><Ionicons name="chevron-back" size={20} color={palette.text} /></Pressable>
      <Text style={[styles.counter, { color: palette.dim }]}>{index + 1} / {practice.length}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Keyingi gap" disabled={index >= practice.length - 1} onPress={() => setIndex(i => i + 1)} style={[styles.step, index >= practice.length - 1 && { opacity: 0.3 }]}><Ionicons name="chevron-forward" size={20} color={palette.text} /></Pressable>
    </View>
    <View style={[styles.card, { backgroundColor: palette.card }]}>
      <Text style={[styles.jp, { color: palette.text }]}>{line.jp}</Text>
      <Text accessibilityLabel={marks ? 'Eshitilgan bo‘g‘inlar yashil, tushib qolganlari qizil' : undefined} style={styles.kanaRow}>
        {[...line.kana].map((ch, i) => <Text key={i} style={[styles.kana, { color: marks ? (marks[i] ? palette.ok : palette.miss) : palette.dim }]}>{ch}</Text>)}
      </Text>
      <Text style={[styles.uz, { color: palette.dim }]}>{line.uz}</Text>
      <Pressable accessibilityRole="button" onPress={() => onPlayLine(line)} style={styles.listen}>
        <Ionicons name="play-circle" size={20} color="#9AAE47" /><Text style={styles.listenText}>Asl ovozni tinglash</Text>
      </Pressable>
    </View>

    <View style={styles.micArea}>
      <Animated.View pointerEvents="none" style={[styles.ring, ringStyle, !listening && { opacity: 0 }]} />
      <Pressable accessibilityRole="button" accessibilityLabel={listening ? 'To‘xtatish' : 'Gapirishni boshlash'} disabled={unavailable || recognizer.state === 'downloading'}
        onPress={() => (listening ? recognizer.stop() : void recognizer.start([line.jp, line.kana]))}
        style={({ pressed }) => [styles.mic, listening && styles.micLive, (unavailable || pressed) && { opacity: unavailable ? 0.4 : 0.85 }]}>
        <Ionicons name={listening ? 'stop' : 'mic'} size={34} color="#FFFFFF" />
      </Pressable>
    </View>
    {listening ? <Text style={[styles.hint, { color: palette.dim }]}>{recognizer.partial || 'Gapiring…'}</Text> : null}

    {verdict && result ? <View style={styles.score}>
      <Text style={[styles.scoreValue, { color: verdict.tone === 'great' ? palette.ok : verdict.tone === 'good' ? '#C59A2E' : palette.miss }]}>{result.score}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[styles.verdict, { color: palette.text }]}>{verdict.label}</Text>
        <Text style={[styles.heard, { color: palette.dim }]} numberOfLines={2}>Eshitildi: {result.heard || '—'}</Text>
      </View>
    </View> : null}

    {recognizer.state === 'needs-model' ? <Pressable accessibilityRole="button" onPress={() => void recognizer.downloadModel()} style={styles.model}>
      <Ionicons name="cloud-download-outline" size={18} color="#6E853E" /><Text style={styles.modelText}>Yapon tili modelini telefonga yuklash (internetsiz ishlaydi)</Text>
    </Pressable> : null}
    {recognizer.state === 'unsupported' ? <Text style={[styles.note, { color: palette.dim }]}>Bu qurilmada nutqni tanish mavjud emas. Ilovaning yangi versiyasida (Expo Go emas) ishlaydi.</Text> : null}
    {recognizer.error ? <Text style={[styles.note, { color: palette.miss }]}>{recognizer.error}</Text> : null}
    {recognizer.state === 'ready' || recognizer.state === 'listening' ? <Text style={[styles.privacy, { color: palette.dim }]}>
      {recognizer.onDevice ? 'Ovoz telefonning o‘zida tekshiriladi.' : Platform.OS === 'web' ? 'Brauzerning nutq xizmati ishlatiladi.' : 'Telefonning nutq xizmati ishlatiladi.'}
    </Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: 16, paddingBottom: 24 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 8 },
  step: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  counter: { fontSize: 12, fontWeight: '800' },
  card: { borderRadius: 20, padding: 16 },
  jp: { fontSize: 24, lineHeight: 32, fontWeight: '900' },
  kanaRow: { marginTop: 6 },
  kana: { fontSize: 15, fontWeight: '700', letterSpacing: 1 },
  uz: { fontSize: 13, marginTop: 8, lineHeight: 19 },
  listen: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, alignSelf: 'flex-start' },
  listenText: { fontSize: 13, fontWeight: '800', color: '#9AAE47' },
  micArea: { alignItems: 'center', justifyContent: 'center', height: 120, marginTop: 12 },
  ring: { position: 'absolute', width: 96, height: 96, borderRadius: 48, backgroundColor: '#9AAE47' },
  mic: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#9AAE47', alignItems: 'center', justifyContent: 'center', borderBottomWidth: 5, borderBottomColor: '#6E853E' },
  micLive: { backgroundColor: '#D9534F', borderBottomColor: '#A33A37' },
  hint: { textAlign: 'center', fontSize: 14, fontWeight: '700' },
  score: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 },
  scoreValue: { fontSize: 44, fontWeight: '900', minWidth: 76, textAlign: 'center' },
  verdict: { fontSize: 16, fontWeight: '900' },
  heard: { fontSize: 12, marginTop: 3 },
  model: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: '#E9F0D9', marginTop: 12 },
  modelText: { flex: 1, color: '#55752A', fontSize: 12, fontWeight: '800' },
  note: { fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 10 },
  privacy: { fontSize: 10, textAlign: 'center', marginTop: 12 },
});
