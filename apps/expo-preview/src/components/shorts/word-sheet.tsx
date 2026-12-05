import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../lib/api';
import { usePronunciation } from '../../lib/pronunciation';
import { shortsApi } from '../../lib/shorts-api';
import type { ShortWordRef } from '../../lib/shorts-model';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { usePremiumSheet } from '../premium-sheet';

/** Word card from a subtitle: listen, save to the dictionary, open details. */
export function WordSheet({ word, surface, onClose, reduceMotion }: { word: ShortWordRef | null; surface: string; onClose: () => void; reduceMotion: boolean }) {
  const { colors, styles } = useTheme(createStyles);
  const insets = useSafeAreaInsets();
  const pronunciation = usePronunciation();
  const { handlePremiumError } = usePremiumSheet();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pop = useSharedValue(1);
  const check = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  useEffect(() => {
    setSaved(null); setError('');
    if (!word) return;
    let alive = true;
    api<{ isSaved: boolean }>(`/words/${word.id}`).then(value => { if (alive) setSaved(value.isSaved); }).catch(() => { if (alive) setSaved(false); });
    return () => { alive = false; };
  }, [word]);

  async function toggle() {
    if (!word || busy) return;
    setBusy(true); setError('');
    try {
      const result = await shortsApi.saveWord(word.id);
      setSaved(result.saved);
      if (result.saved) {
        if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        if (!reduceMotion) pop.set(withSequence(withTiming(1.25, { duration: 110 }), withSpring(1)));
      }
    } catch (cause) {
      if (!handlePremiumError(cause, 'library')) setError(cause instanceof Error ? cause.message : 'Saqlab bo‘lmadi.');
    } finally { setBusy(false); }
  }

  return <Modal visible={!!word} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose}>
    <Pressable accessibilityLabel="Yopish" style={styles.backdrop} onPress={onClose} />
    {word ? <View style={[styles.sheet, { paddingBottom: 18 + insets.bottom }]}>
      <View style={styles.handle} />
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.word}>{word.japaneseWord}</Text>
          {word.hiragana && word.hiragana !== word.japaneseWord ? <Text style={styles.reading}>{word.hiragana}</Text> : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Talaffuzni tinglash" onPress={() => pronunciation.speakWord(word)} style={styles.round}>
          <Ionicons name="volume-high" size={22} color={colors.primaryDark} />
        </Pressable>
      </View>
      <View style={styles.tags}>
        {word.jlptLevel ? <Text style={styles.tag}>{word.jlptLevel}</Text> : null}
        {word.partOfSpeech ? <Text style={styles.tag}>{word.partOfSpeech}</Text> : null}
        {surface !== word.japaneseWord ? <Text style={styles.tag}>videoda: {surface}</Text> : null}
      </View>
      <Text style={styles.meaning}>{word.meaning}</Text>
      {error || pronunciation.error ? <Text style={styles.error}>{error || pronunciation.error}</Text> : null}
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: saved === null || busy, checked: !!saved }} disabled={saved === null || busy} onPress={() => void toggle()}
          style={({ pressed }) => [styles.primary, saved && styles.primaryDone, pressed && { opacity: 0.85 }]}>
          <Animated.View style={check}><Ionicons name={saved ? 'checkmark-circle' : 'add-circle'} size={20} color={saved ? colors.primaryDark : colors.onPrimary} /></Animated.View>
          <Text style={[styles.primaryText, saved && { color: colors.primaryDark }]}>{saved ? 'Lug‘atga qo‘shilgan' : 'Lug‘atga qo‘shish'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => { onClose(); router.push({ pathname: '/word/[id]', params: { id: word.id } }); }} style={styles.ghost}>
          <Text style={styles.ghostText}>Batafsil</Text><Ionicons name="chevron-forward" size={16} color={colors.text} />
        </Pressable>
      </View>
    </View> : null}
  </Modal>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#0000005A' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 10, width: '100%', maxWidth: 560, alignSelf: 'center' },
  handle: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  word: { fontSize: 32, fontWeight: '900', color: colors.text },
  reading: { fontSize: 15, color: colors.muted, marginTop: 2 },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary + '22', alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  tag: { fontSize: 11, fontWeight: '800', color: colors.accent, backgroundColor: colors.primary + '1F', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, overflow: 'hidden' },
  meaning: { fontSize: 18, lineHeight: 26, fontWeight: '700', color: colors.text, marginTop: 14 },
  error: { color: colors.danger, fontSize: 12, marginTop: 10 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  primary: { flex: 1, height: 52, borderRadius: 16, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryDone: { backgroundColor: colors.primary + '26' },
  primaryText: { fontSize: 15, fontWeight: '900', color: colors.onPrimary },
  ghost: { height: 52, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 4 },
  ghostText: { fontSize: 14, fontWeight: '800', color: colors.text },
});
