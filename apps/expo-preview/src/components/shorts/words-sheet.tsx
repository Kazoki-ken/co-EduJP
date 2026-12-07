import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { shortsApi, type WordState } from '../../lib/shorts-api';
import { videoWords, type ShortLine } from '../../lib/shorts-model';
import { usePremiumSheet } from '../premium-sheet';
import { DragSheet } from './drag-sheet';
import { useVideoTheme, type VideoPalette } from './palette';
import { PausedLine } from './word-sheet';

type ListProps = {
  shortId: string; lines: ShortLine[]; states: Record<string, WordState>;
  onSaved: (wordIds: string[]) => void; onOpen: (lineIdx: number, wordIndex: number) => void;
};

/** Every word of the video once, each with its state, and "Hammasini qo'shish" (add-only). */
export function WordsList({ shortId, lines, states, onSaved, onOpen, scroll = true }: ListProps & { scroll?: boolean }) {
  const { D, styles } = useVideoTheme(createStyles);
  const { handlePremiumError } = usePremiumSheet();
  const words = useMemo(() => videoWords(lines), [lines]);
  const missing = words.filter(w => states[w.word.id]?.state === 'NEW');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function saveAll() {
    if (busy || !missing.length) return;
    setBusy(true); setMessage('');
    try {
      const result = await shortsApi.saveAll(shortId);
      onSaved(words.map(w => w.word.id));
      setMessage(result.added ? `${result.added} ta so‘z qo‘shildi.` : 'Hammasi allaqachon lug‘atlaringizda.');
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (cause) {
      if (!handlePremiumError(cause, 'library')) setMessage(cause instanceof Error ? cause.message : 'Saqlab bo‘lmadi.');
    } finally { setBusy(false); }
  }

  const row = (item: (typeof words)[number]) => {
    const state = states[item.word.id];
    const line = lines.find(l => l.idx === item.lineIdx);
    const wordIndex = line ? line.words.findIndex(w => w.word?.id === item.word.id) : -1;
    return <Pressable key={item.word.id} accessibilityRole="button" accessibilityLabel={`${item.word.japaneseWord}, ${item.word.meaning}`} onPress={() => { if (line && wordIndex >= 0) onOpen(lines.indexOf(line), wordIndex); }} style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.jp}>{item.word.japaneseWord} {item.word.hiragana && item.word.hiragana !== item.word.japaneseWord ? <Text style={styles.reading}>{item.word.hiragana}</Text> : null}</Text>
        <Text style={styles.meaning} numberOfLines={1}>{item.word.meaning}</Text>
      </View>
      {state?.state === 'SAVED' ? <Ionicons name="checkmark-circle" size={22} color={D.accent} accessibilityLabel="Lug‘atlarimda bor" />
        : state?.state === 'IN_TOPIC' ? <Text style={styles.badge}>Mavzuda</Text>
        : <Ionicons name="add-circle-outline" size={22} color={D.secondary} accessibilityLabel="Hali qo‘shilmagan" />}
    </Pressable>;
  };

  return <>
    {scroll
      ? <FlatList data={words} keyExtractor={w => w.word.id} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingBottom: 12 }} renderItem={({ item }) => row(item)} />
      : <View style={{ gap: 8, paddingBottom: 12 }}>{words.map(row)}</View>}
    {message ? <Text style={styles.message}>{message}</Text> : null}
    {words.length ? <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy || !missing.length }} disabled={busy || !missing.length} onPress={() => void saveAll()}
      style={({ pressed }) => [styles.primary, !missing.length && styles.primaryDone, pressed && { opacity: 0.85 }]}>
      <Ionicons name={missing.length ? 'add' : 'checkmark-circle'} size={20} color={missing.length ? D.onPrimary : D.accent} />
      <Text style={[styles.primaryText, !missing.length && { color: D.accent }]}>{missing.length ? `Hammasini qo‘shish · ${missing.length}` : 'Hammasi lug‘atlaringizda'}</Text>
    </Pressable> : <Text style={styles.message}>Bu videoda lug‘at so‘zlari yo‘q.</Text>}
  </>;
}

/**
 * "So'zlar · N" over a short: the video waits dimmed with the line on screen
 * (as on the word card board), and the list comes up in the same sheet.
 */
export function WordsSheet({ visible, onClose, reduceMotion, line, ...list }: ListProps & { visible: boolean; onClose: () => void; reduceMotion: boolean; line: ShortLine | null }) {
  const { D, styles } = useVideoTheme(createStyles);
  const count = useMemo(() => videoWords(list.lines).length, [list.lines]);
  return <DragSheet visible={visible} onClose={onClose} reduceMotion={reduceMotion} label={`Videodagi so‘zlar, ${count} ta`}
    backdrop={<PausedLine line={line} />}
    header={<View style={styles.header}>
      <Text style={styles.title}>Videodagi so‘zlar · {count}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Yopish" onPress={onClose} hitSlop={8} style={styles.close}><Ionicons name="close" size={22} color={D.text} /></Pressable>
    </View>}>
    <WordsList {...list} />
  </DragSheet>;
}

const createStyles = (D: VideoPalette) => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  title: { fontSize: 20, fontWeight: '800', color: D.text },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: D.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: D.surfaceSoft },
  jp: { fontSize: 18, fontWeight: '700', color: D.text },
  reading: { fontSize: 13, fontWeight: '700', color: D.secondary },
  meaning: { fontSize: 14, color: D.soft, marginTop: 2 },
  badge: { fontSize: 11, fontWeight: '800', color: D.onPrimary, backgroundColor: D.primary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
  message: { fontSize: 13, fontWeight: '700', color: D.accent, textAlign: 'center', marginBottom: 8 },
  primary: { height: 52, borderRadius: 26, backgroundColor: D.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryDone: { backgroundColor: D.surfaceSoft },
  primaryText: { fontSize: 16, fontWeight: '800', color: D.onPrimary },
});
