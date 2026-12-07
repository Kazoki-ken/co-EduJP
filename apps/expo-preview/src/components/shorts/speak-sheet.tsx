import { useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent, type ExpoSpeechRecognitionErrorCode } from 'expo-speech-recognition';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { shortsApi, type SpeakResult } from '../../lib/shorts-api';
import type { ShortLine } from '../../lib/shorts-model';
import { ForwardIcon, MicIcon, PersonIcon, SpeakerIcon } from './icons';
import { useVideoTheme, type VideoPalette } from './palette';
import { SubtitleText } from './subtitle-text';

type Phase = 'idle' | 'recording' | 'checking' | 'result' | 'error';
const SLOW = 0.75;

function recognitionError(code: ExpoSpeechRecognitionErrorCode): string {
  if (code === 'no-speech' || code === 'speech-timeout') return 'Ovoz eshitilmadi. Telefonni yaqinroq tutib, balandroq ayting.';
  if (code === 'not-allowed') return 'Gapirish uchun mikrofon va nutqni aniqlash ruxsatini yoqing (Sozlamalar → KitsuGO).';
  if (code === 'language-not-supported') return 'Telefoningizda yapon tilini aniqlash o‘rnatilmagan. Telefon sozlamalarida yapon tilini (日本語) qo‘shing.';
  if (code === 'network') return 'Telefon yapon tilini o‘zida aniqlay olmadi, buning uchun internet kerak.';
  if (code === 'busy') return 'Mikrofon band. Bir soniyadan keyin qayta bosing.';
  return 'Ovozni aniqlab bo‘lmadi. Qayta urinib ko‘ring.';
}

/** Android: the Japanese model is installed, so nothing leaves the phone. iOS decides by itself (`supportsOnDeviceRecognition`). */
async function onDeviceJapanese(): Promise<boolean> {
  try {
    if (Platform.OS === 'ios') return ExpoSpeechRecognitionModule.supportsOnDeviceRecognition();
    if (Platform.OS !== 'android') return false;
    const { installedLocales } = await ExpoSpeechRecognitionModule.getSupportedLocales({ androidRecognitionServicePackage: 'com.google.android.as' });
    return installedLocales.some(locale => locale.toLowerCase().startsWith('ja'));
  } catch { return false; }
}

function verdict(score: number, D: VideoPalette) {
  if (score >= 85) return { label: 'Juda yaxshi!', color: D.primary };
  if (score >= 60) return { label: 'Yaxshi, yana bir bor', color: D.warn };
  return { label: 'Qayta urinib ko‘ring', color: D.level.HARD };
}

/** The lines to practise: those marked for shadowing, or every line when none is marked. */
export function practiceLines(lines: ShortLine[]): { line: ShortLine; index: number }[] {
  const all = lines.map((l, i) => ({ line: l, index: i }));
  const flagged = all.filter(x => x.line.shadowing);
  return flagged.length ? flagged : all;
}

/**
 * Design «4 · Gapirib ko'r (shadowing)» without the video: the learner hears
 * the line (through whatever player the screen has), says it, and gets a
 * score, which syllables came out right and one tip from Sensei.
 * «Keyingi» moves to the next line meant for shadowing.
 */
export function SpeakPanel({ shortId, lines, lineIndex, onListen, onQuiet, onClose, onLineChange, bottomInset = 0, header, autoListen = true }: {
  shortId: string; lines: ShortLine[]; lineIndex: number;
  /** Play this line once, slowly. */
  onListen: (line: ShortLine) => void;
  /** Stop the video (recording or playing back the learner's own voice). */
  onQuiet: () => void;
  onClose: () => void;
  onLineChange?: (lineIndex: number) => void;
  bottomInset?: number;
  /** Drawn above the score when the panel sits under a player (counter and close). */
  header?: (info: { position: number; total: number }) => ReactNode;
  /** Play each new line once by itself (the sheet); off where the video should stay stopped. */
  autoListen?: boolean;
}) {
  const { D, styles } = useVideoTheme(createStyles);
  const practice = practiceLines(lines);
  const [current, setCurrent] = useState(lineIndex);
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<SpeakResult | null>(null);
  const [message, setMessage] = useState('');
  const [mine, setMine] = useState<string | null>(null);
  const minePlayer = useAudioPlayer(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  /** The phone's recognizer is running for this panel. */
  const listening = useRef(false);
  /** What it has heard so far: settled parts, and the newest guess. */
  const heard = useRef('');
  const guess = useRef('');
  const [live, setLive] = useState('');
  const [seconds, setSeconds] = useState(0);
  const line = lines[current];
  const position = practice.findIndex(p => p.index === current);

  const clearTimers = () => {
    if (stopTimer.current) { clearTimeout(stopTimer.current); stopTimer.current = null; }
    if (tick.current) { clearInterval(tick.current); tick.current = null; }
  };
  useEffect(() => { setCurrent(lineIndex); setPhase('idle'); setResult(null); setMine(null); setMessage(''); }, [lineIndex]);
  useEffect(() => () => { clearTimers(); if (listening.current) { listening.current = false; ExpoSpeechRecognitionModule.abort(); } }, []);
  // Each new line is heard once first.
  useEffect(() => { if (line) { onLineChange?.(current); if (autoListen) onListen(line); } }, [current]); // eslint-disable-line react-hooks/exhaustive-deps -- a new line plays once

  useSpeechRecognitionEvent('result', event => {
    if (!listening.current) return;
    const text = event.results[0]?.transcript ?? '';
    if (event.isFinal) { heard.current += text; guess.current = ''; } else guess.current = text;
    setLive(heard.current + guess.current);
  });
  useSpeechRecognitionEvent('audioend', event => { if (event.uri) setMine(event.uri); });
  useSpeechRecognitionEvent('error', event => {
    if (!listening.current || event.error === 'aborted') return;
    listening.current = false; clearTimers();
    setPhase('error'); setMessage(recognitionError(event.error));
  });
  useSpeechRecognitionEvent('end', () => {
    if (!listening.current) return;
    listening.current = false; clearTimers();
    const said = (heard.current + guess.current).trim();
    if (!said) { setPhase('error'); setMessage(recognitionError('no-speech')); return; }
    void check(said);
  });

  async function start() {
    if (!line || phase === 'checking' || phase === 'recording') return;
    onQuiet(); minePlayer.pause();
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        setPhase('error'); setMessage(recognitionError('not-allowed'));
        if (!permission.canAskAgain && Platform.OS !== 'web') void Linking.openSettings().catch(() => {});
        return;
      }
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) { setPhase('error'); setMessage('Bu qurilmada nutqni aniqlash ishlamaydi.'); return; }
      const onDevice = await onDeviceJapanese();
      heard.current = ''; guess.current = ''; setLive(''); setResult(null); setMine(null); setMessage(''); setSeconds(0);
      listening.current = true;
      ExpoSpeechRecognitionModule.start({
        lang: 'ja-JP', interimResults: true, maxAlternatives: 1, continuous: false, addsPunctuation: false,
        requiresOnDeviceRecognition: onDevice,
        ...(onDevice && Platform.OS === 'android' ? { androidRecognitionServicePackage: 'com.google.android.as' } : {}),
        // The line itself, so the recognizer expects these words.
        contextualStrings: [line.jp],
        iosTaskHint: 'dictation',
        // «Mening yozuvim»: the phone keeps the take (iOS, Android 13+).
        ...(Platform.OS === 'ios' || (Platform.OS === 'android' && Number(Platform.Version) >= 33) ? { recordingOptions: { persist: true } } : {}),
      });
      setPhase('recording');
      if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      tick.current = setInterval(() => setSeconds(n => n + 1), 1000);
      // Long enough to say the line twice over, never endless.
      const limit = Math.min(15_000, Math.max(4_000, (line.endMs - line.startMs) * 2.5 + 1500));
      stopTimer.current = setTimeout(stop, limit);
    } catch {
      listening.current = false; clearTimers();
      setPhase('error'); setMessage('Mikrofon ishga tushmadi. Qayta urinib ko‘ring.');
    }
  }

  /** Done speaking: the recognizer settles its text and sends `end`, which checks it. */
  function stop() {
    if (!listening.current) return;
    clearTimers();
    setPhase('checking');
    ExpoSpeechRecognitionModule.stop();
  }

  async function check(said: string) {
    setPhase('checking');
    try {
      const checked = await shortsApi.speakHeard(shortId, line.idx, said);
      setResult(checked); setPhase('result');
      if (Platform.OS !== 'web') void Haptics.notificationAsync(checked.score >= 60 ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
    } catch (cause) {
      setPhase('error'); setMessage(cause instanceof Error ? cause.message : 'Ovozni tekshirib bo‘lmadi.');
    }
  }

  function playMine() {
    if (!mine) return;
    onQuiet();
    minePlayer.replace({ uri: mine });
    minePlayer.play();
  }

  function next() {
    const following = practice[position + 1];
    if (!following) { onClose(); return; }
    setCurrent(following.index); setPhase('idle'); setResult(null); setMine(null); setMessage('');
  }

  const score = result?.score ?? 0;
  const tone = verdict(score, D);
  const recording = phase === 'recording';
  const kana = line ? [...line.kana] : [];

  return <View style={styles.panel}>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.body}>
      {header?.({ position: Math.max(0, position) + 1, total: practice.length })}
      {phase === 'result' && result ? <View style={styles.scoreRow}>
        <View accessibilityRole="image" accessibilityLabel={`Natija ${score} / 100`} style={[styles.ring, { borderColor: tone.color }, score < 95 && { borderLeftColor: D.border }]}>
          <Text style={[styles.ringText, { color: score >= 85 ? D.accent : tone.color }]}>{score}</Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.verdict}>{tone.label}</Text>
          <Text style={styles.sub}>Shu videodagi eng yaxshi natijangiz: {result.bestSpeakScore}</Text>
        </View>
      </View> : <View style={{ gap: 4 }}>
        <Text style={styles.verdict}>{recording ? 'Gapiring…' : phase === 'checking' ? 'Tekshirilmoqda…' : 'Shu gapni ayting'}</Text>
        <Text style={styles.sub}>{recording ? 'Tugatgach, tugmani yana bosing.' : `Karnay tugmasi gapni ${SLOW}x da qo‘yadi. Tinglang, keyin mikrofonni bosib ayting.`}</Text>
      </View>}

      {line ? <View style={styles.card}>
        {phase === 'result' && result ? <Text style={styles.kanaLine} accessibilityLabel={line.kana}>
          {kana.map((ch, i) => <Text key={i} style={result.marks[i] === false ? styles.bad : styles.good}>{ch}</Text>)}
        </Text> : <SubtitleText line={line} positionMs={null} size={28} shadow={false} variant="plain" palette={D} />}
        {line.romaji ? <Text style={styles.romaji}>{line.romaji}</Text> : null}
        {phase === 'result' ? <View style={styles.legend}>
          <View style={styles.legendItem}><View style={[styles.dot, { backgroundColor: D.accent }]} /><Text style={styles.legendText}>To‘g‘ri</Text></View>
          <View style={styles.legendItem}><View style={[styles.dot, { backgroundColor: D.warn }]} /><Text style={styles.legendText}>Yana mashq qiling</Text></View>
        </View> : <Text style={styles.uz}>{line.uz}</Text>}
      </View> : null}

      {phase === 'result' && result?.tip ? <View style={styles.tip}>
        <View style={styles.sensei}><Text style={styles.senseiText}>先</Text></View>
        <Text style={styles.tipText}>{result.tip}</Text>
      </View> : null}
      {phase === 'checking' ? <ActivityIndicator color={D.accent} style={{ marginTop: 8 }} /> : null}
      {phase === 'error' && message ? <Text style={styles.error} accessibilityLiveRegion="polite">{message}</Text> : null}
    </ScrollView>

    {recording ? <View style={styles.liveBox} accessibilityLiveRegion="polite">
      <Text style={styles.live} numberOfLines={2}>{live || '…'}</Text>
      <Text style={styles.timer}>{seconds} s</Text>
    </View> : null}
    <View style={[styles.controls, { paddingBottom: 28 + bottomInset }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Asl ovozni eshitish" onPress={() => line && onListen(line)} style={styles.small}><SpeakerIcon color={D.text} /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Mening yozuvimni eshitish" accessibilityState={{ disabled: !mine }} disabled={!mine} onPress={playMine} style={[styles.small, !mine && { opacity: 0.4 }]}>
        <PersonIcon color={D.text} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={recording ? 'Yozishni tugatish' : phase === 'result' ? 'Qayta yozish' : 'Yozishni boshlash'}
        accessibilityState={{ busy: phase === 'checking' }} disabled={phase === 'checking'} onPress={() => (recording ? stop() : void start())}
        style={({ pressed }) => [styles.mic, recording && styles.micOn, pressed && { opacity: 0.85 }]}>
        {recording ? <View style={styles.stopSquare} /> : <MicIcon size={32} />}
      </Pressable>
      <Pressable accessibilityRole="button" onPress={next} style={styles.next}>
        <Text style={styles.nextText}>{practice[position + 1] ? 'Keyingi' : 'Tayyor'}</Text>
        <ForwardIcon size={18} color={D.background} width={2.6} />
      </Pressable>
    </View>
  </View>;
}

const createStyles = (D: VideoPalette) => StyleSheet.create({
  panel: { flex: 1 },
  body: { padding: 20, gap: 18 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  ring: { width: 84, height: 84, borderRadius: 42, borderWidth: 7, alignItems: 'center', justifyContent: 'center' },
  ringText: { fontSize: 28, fontWeight: '800' },
  verdict: { fontSize: 22, fontWeight: '800', color: D.text },
  sub: { fontSize: 14, fontWeight: '700', color: D.secondary },
  card: { padding: 16, borderRadius: 20, backgroundColor: D.surface, borderWidth: 1, borderColor: D.border, gap: 10 },
  kanaLine: { fontSize: 28, lineHeight: 44, fontWeight: '700' },
  good: { color: D.accent },
  bad: { color: D.warn, textDecorationLine: 'underline', textDecorationColor: D.warn },
  romaji: { fontSize: 15, fontWeight: '700', color: D.soft },
  uz: { fontSize: 14, fontWeight: '600', color: D.secondary },
  legend: { flexDirection: 'row', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 12, fontWeight: '800', color: D.secondary },
  tip: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 16, backgroundColor: D.surfaceSoft },
  sensei: { width: 36, height: 36, borderRadius: 18, backgroundColor: D.text, alignItems: 'center', justifyContent: 'center' },
  senseiText: { fontSize: 13, fontWeight: '800', color: D.background },
  tipText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '600', color: D.text },
  error: { fontSize: 14, fontWeight: '700', color: D.level.HARD },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8 },
  small: { width: 56, height: 56, borderRadius: 28, backgroundColor: D.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  mic: { width: 80, height: 80, borderRadius: 40, backgroundColor: D.primary, alignItems: 'center', justifyContent: 'center' },
  micOn: { backgroundColor: '#F2A08E' },
  stopSquare: { width: 26, height: 26, borderRadius: 6, backgroundColor: D.onPrimary },
  next: { height: 56, paddingHorizontal: 18, borderRadius: 28, backgroundColor: D.text, flexDirection: 'row', alignItems: 'center', gap: 6 },
  nextText: { fontSize: 15, fontWeight: '800', color: D.background },
  liveBox: { alignItems: 'center', gap: 2, paddingHorizontal: 20 },
  live: { color: D.accent, fontSize: 18, fontWeight: '700', textAlign: 'center' },
  timer: { alignSelf: 'center', color: D.secondary, fontSize: 13, fontWeight: '800' },
});
