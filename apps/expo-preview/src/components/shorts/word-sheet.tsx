import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { usePronunciation } from '../../lib/pronunciation';
import { shortsApi, type WordState } from '../../lib/shorts-api';
import { kanaToRomaji, type ShortLine, type ShortWordRef } from '../../lib/shorts-model';
import { usePremiumSheet } from '../premium-sheet';
import { DragSheet } from './drag-sheet';
import { D } from './palette';
import { SubtitleText } from './subtitle-text';

/** The tapped piece: a dictionary word (`word`), or a piece explained only by `note` (は, a name). */
export type OpenWord = { word: ShortWordRef | null; note: string | null; surface: string; formNote: string | null; line: ShortLine; lineIndex: number; wordIndex: number };

/** Over the dimmed video while a sheet is open: the pause mark and the line, the word lit (design «3»). */
export function PausedLine({ line, wordIndex }: { line: ShortLine | null; wordIndex?: number | null }) {
  return <View style={styles.paused}>
    <View style={styles.pauseIcon}><Ionicons name="pause" size={26} color={D.text} /></View>
    {line ? <SubtitleText line={line} positionMs={null} selected={wordIndex ?? null} size={24} furigana={false} align="center" /> : null}
  </View>;
}

/**
 * Design «3 · So'zni bosish → kartochka»: the video waits dimmed behind with
 * the line and the tapped word lit; the card can play the word, add it to the
 * learner's words (add-only), or open shadowing for this line.
 */
export function WordSheet({ shortId, open, state, onSaved, onClose, onSpeak, reduceMotion }: {
  shortId: string; open: OpenWord | null; state: WordState | undefined;
  onSaved: (wordId: string) => void; onClose: () => void; onSpeak?: (lineIndex: number) => void; reduceMotion: boolean;
}) {
  // Kept while the sheet slides away, so it does not empty first.
  const last = useRef<OpenWord | null>(open);
  if (open) last.current = open;
  const shown = open ?? last.current;
  const pronunciation = usePronunciation();
  const { handlePremiumError } = usePremiumSheet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pop = useSharedValue(1);
  const check = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const word = shown?.word;
  const saved = state?.state === 'SAVED';
  const reading = word ? word.hiragana ?? word.japaneseWord : '';

  async function save() {
    if (!word || busy || saved) return;
    setBusy(true); setError('');
    try {
      await shortsApi.saveWord(shortId, word.id);
      onSaved(word.id);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (!reduceMotion) pop.set(withSequence(withTiming(1.25, { duration: 110 }), withSpring(1)));
    } catch (cause) {
      if (!handlePremiumError(cause, 'library')) setError(cause instanceof Error ? cause.message : 'Saqlab bo‘lmadi.');
    } finally { setBusy(false); }
  }

  const grammar = shown?.line.grammar?.split('\n').map(s => s.trim()).filter(Boolean) ?? [];
  const formation = shown && word && shown.surface !== word.japaneseWord ? `${word.japaneseWord} → ${shown.surface}` : null;

  if (!shown) return null;
  if (!word) return <NoteSheet shown={shown} visible={!!open} onClose={onClose} onSpeak={onSpeak} reduceMotion={reduceMotion} />;
  return <DragSheet visible={!!open} onClose={onClose} reduceMotion={reduceMotion} label={`So‘z: ${word.japaneseWord}`}
    backdrop={<PausedLine line={shown.line} wordIndex={shown.wordIndex} />}>
    <ScrollView bounces={false} contentContainerStyle={{ gap: 16 }}>
      <View style={styles.head}>
        <Pressable accessibilityRole="link" accessibilityHint="So‘zning to‘liq kartasini ochadi" onPress={() => { onClose(); router.push({ pathname: '/word/[id]', params: { id: word.id } }); }} style={{ flex: 1, gap: 2 }}>
          <Text style={styles.reading}>{reading} · {kanaToRomaji(reading)}</Text>
          <Text style={styles.word}>{word.japaneseWord}</Text>
          <Text style={styles.meaning}>{word.meaning}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Talaffuzni eshitish" onPress={() => pronunciation.speakWord(word)} style={styles.round}>
          <Ionicons name="volume-high-outline" size={24} color={D.accent} />
        </Pressable>
      </View>

      <View style={styles.tags}>
        {word.jlptLevel ? <Text style={[styles.tag, styles.tagLevel]}>{word.jlptLevel}</Text> : null}
        {word.partOfSpeech ? <Text style={styles.tag}>{word.partOfSpeech}</Text> : null}
        {shown.formNote ? <Text style={styles.tag}>Videoda: {shown.formNote}</Text> : shown.surface !== word.japaneseWord ? <Text style={styles.tag}>Videoda: {shown.surface}</Text> : null}
      </View>

      {grammar.length || formation ? <View style={styles.grammar}>
        <Text style={styles.grammarEyebrow}>GRAMMATIKA</Text>
        {grammar[0] ? <Text style={styles.grammarText}>{grammar[0]}</Text> : null}
        {grammar.slice(1).map((line, i) => <Text key={i} style={styles.grammarLine}>{line}</Text>)}
        {formation && grammar.length < 2 ? <Text style={styles.grammarLine}>{formation}</Text> : null}
      </View> : null}

      {error || pronunciation.error ? <Text style={styles.error}>{error || pronunciation.error}</Text> : null}

      <View style={{ gap: 10 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy || saved || !state, checked: saved }} disabled={busy || saved || !state} onPress={() => void save()}
          style={({ pressed }) => [styles.primary, saved && styles.primaryDone, pressed && { opacity: 0.85 }]}>
          <Animated.View style={check}><Ionicons name={saved ? 'checkmark-circle' : 'add'} size={22} color={saved ? D.accent : D.onPrimary} /></Animated.View>
          <Text style={[styles.primaryText, saved && { color: D.accent }]}>{saved ? 'Lug‘atlarimda bor' : 'Lug‘atlarimga qo‘shish'}</Text>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {onSpeak && shown.line.shadowing ? <Pressable accessibilityRole="button" onPress={() => onSpeak(shown.lineIndex)} style={({ pressed }) => [styles.ghost, pressed && { opacity: 0.8 }]}>
            <Text style={styles.ghostText}>Gapni aytib ko‘rish</Text>
          </Pressable> : null}
          <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.ghost, pressed && { opacity: 0.8 }]}><Text style={styles.ghostText}>Videoga qaytish</Text></Pressable>
        </View>
      </View>
      <Text style={styles.note}>{state?.state === 'IN_TOPIC' ? `Bu so‘z «${state.topic}» mavzuingizda bor — takrorlashga allaqachon tushadi.` : 'Qo‘shilgan so‘z takrorlash (SRS) va o‘yinlarga avtomatik tushadi'}</Text>
    </ScrollView>
  </DragSheet>;
}

const PARTICLE_ROMAJI: Record<string, string> = { 'は': 'wa', 'へ': 'e', 'を': 'o' };

/**
 * A piece with no dictionary card — a particle (は), an ending (です), a name
 * (Said): the same sheet, with the admin's note instead of the card, and
 * nothing to save.
 */
function NoteSheet({ shown, visible, onClose, onSpeak, reduceMotion }: {
  shown: OpenWord; visible: boolean; onClose: () => void; onSpeak?: (lineIndex: number) => void; reduceMotion: boolean;
}) {
  const kana = /^[぀-ヿー]+$/.test(shown.surface);
  // A particle is read differently from its letter: は wa, へ e, を o.
  const romaji = PARTICLE_ROMAJI[shown.surface] ?? (kana ? kanaToRomaji(shown.surface) : null);
  return <DragSheet visible={visible} onClose={onClose} reduceMotion={reduceMotion} label={`So‘z: ${shown.surface}`}
    backdrop={<PausedLine line={shown.line} wordIndex={shown.wordIndex} />}>
    <ScrollView bounces={false} contentContainerStyle={{ gap: 16 }}>
      <View style={{ gap: 2 }}>
        {romaji ? <Text style={styles.reading}>{romaji}</Text> : null}
        <Text style={styles.word}>{shown.surface}</Text>
      </View>
      {shown.formNote ? <View style={styles.tags}><Text style={styles.tag}>Videoda: {shown.formNote}</Text></View> : null}
      <View style={styles.grammar}>
        <Text style={styles.grammarEyebrow}>IZOH</Text>
        <Text style={styles.grammarText}>{shown.note}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {onSpeak && shown.line.shadowing ? <Pressable accessibilityRole="button" onPress={() => onSpeak(shown.lineIndex)} style={({ pressed }) => [styles.ghost, pressed && { opacity: 0.8 }]}>
          <Text style={styles.ghostText}>Gapni aytib ko‘rish</Text>
        </Pressable> : null}
        <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.ghost, pressed && { opacity: 0.8 }]}><Text style={styles.ghostText}>Videoga qaytish</Text></Pressable>
      </View>
    </ScrollView>
  </DragSheet>;
}

const styles = StyleSheet.create({
  paused: { alignItems: 'center', gap: 14, paddingHorizontal: 20 },
  pauseIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(250,249,246,0.16)', alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  reading: { fontSize: 14, fontWeight: '700', color: D.secondary },
  word: { fontSize: 40, lineHeight: 48, fontWeight: '700', color: D.text },
  meaning: { fontSize: 20, fontWeight: '800', color: D.text },
  round: { width: 52, height: 52, borderRadius: 26, backgroundColor: D.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { fontSize: 12, fontWeight: '800', color: D.text, backgroundColor: D.surfaceSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, overflow: 'hidden' },
  tagLevel: { backgroundColor: D.accent, color: D.onPrimary },
  grammar: { padding: 14, borderRadius: 16, backgroundColor: D.surfaceSoft, gap: 6 },
  grammarEyebrow: { fontSize: 12, fontWeight: '800', color: D.accent, letterSpacing: 0.7 },
  grammarText: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: D.text },
  grammarLine: { fontSize: 14, lineHeight: 20, fontWeight: '500', color: D.soft },
  error: { color: D.danger, fontSize: 13 },
  primary: { height: 52, borderRadius: 26, backgroundColor: D.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryDone: { backgroundColor: D.surfaceSoft },
  primaryText: { fontSize: 16, fontWeight: '800', color: D.onPrimary },
  ghost: { flex: 1, height: 48, borderRadius: 24, backgroundColor: D.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  ghostText: { fontSize: 15, fontWeight: '800', color: D.text },
  note: { fontSize: 12, fontWeight: '700', color: D.muted, textAlign: 'center' },
});
