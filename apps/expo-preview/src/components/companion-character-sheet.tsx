import Ionicons from '@expo/vector-icons/Ionicons';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiBaseUrl, freshAccessToken } from '../lib/api';
import { type AiCharacter } from '../lib/companions';
import { CompanionOrb } from './companion-orb';
import { useTheme, type ThemeColors } from '../lib/theme';

/**
 * Voice samples recorded once with each starting character's Gemini TTS voice
 * and shipped with the app. A character added later gets its sample from the
 * server, which synthesises it once and stores it; the app keeps it for the session.
 */
const VOICE_SAMPLES: Record<string, number> = {
  'char-friendly': require('../../assets/ai/voices/char-friendly.wav'),
  'char-joker': require('../../assets/ai/voices/char-joker.wav'),
  'char-wise': require('../../assets/ai/voices/char-wise.wav'),
  'char-curious': require('../../assets/ai/voices/char-curious.wav'),
  'char-expert': require('../../assets/ai/voices/char-expert.wav'),
};

/** Downloaded samples, by character, for the rest of the app session. */
const remoteSamples = new Map<string, { uri: string; headers?: Record<string, string> }>();

export function CompanionCharacterSheet({ visible, characters, selectedId, onSelect, onClose }: {
  visible: boolean; characters: AiCharacter[]; selectedId: string | null;
  onSelect: (id: string) => Promise<void>; onClose: () => void;
}) {
  const { colors, styles } = useTheme(createStyles);
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height } = useWindowDimensions();
  const width = Math.min(windowWidth, 560);
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pageHeight, setPageHeight] = useState(0);
  const pager = useRef<ScrollView>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulse = useRef(new Animated.Value(0)).current;
  const still = useRef(new Animated.Value(0)).current;
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const current = characters[index];
  const playing = status.playing;

  const playRequest = useRef(0);
  async function sampleSource(id: string) {
    if (VOICE_SAMPLES[id]) return VOICE_SAMPLES[id];
    const known = remoteSamples.get(id); if (known) return known;
    const token = await freshAccessToken();
    const uri = `${apiBaseUrl()}/ai/companions/characters/${encodeURIComponent(id)}/sample`;
    let source: { uri: string; headers?: Record<string, string> } = { uri, headers: token ? { Authorization: `Bearer ${token}` } : undefined };
    if (Platform.OS === 'web') {
      const response = await fetch(uri, { headers: source.headers });
      if (!response.ok) throw new Error('sample');
      source = { uri: URL.createObjectURL(await response.blob()) };
    }
    remoteSamples.set(id, source); return source;
  }
  function play(id: string | undefined) {
    const request = ++playRequest.current;
    if (!id) { player.pause(); return; }
    void sampleSource(id).then(source => {
      // A newer swipe wins; an older download must not start playing over it.
      if (request !== playRequest.current) return;
      player.replace(source); player.seekTo(0); player.play();
    }).catch(() => { /* A preview that can't play is not an error worth showing. */ });
  }
  // Opening the sheet lands on the chosen character and plays its voice.
  useEffect(() => {
    if (!visible) { player.pause(); return; }
    setError('');
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    const start = Math.max(0, characters.findIndex(c => c.id === selectedId));
    setIndex(start);
    const timer = setTimeout(() => { pager.current?.scrollTo({ x: start * width, animated: false }); play(characters[start]?.id); }, 60);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  useEffect(() => {
    if (!playing) { pulse.stopAnimation(); pulse.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([Animated.timing(pulse, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }), Animated.timing(pulse, { toValue: 0, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver: true })]));
    loop.start(); return () => loop.stop();
  }, [playing, pulse]);

  function onScroll(x: number) {
    const next = Math.max(0, Math.min(characters.length - 1, Math.round(x / width)));
    if (next !== index) setIndex(next);
    // Play once the swipe settles, not for every page passed on the way.
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => { if (Math.abs(x - next * width) < 4 || Platform.OS !== 'web') play(characters[next]?.id); }, 220);
  }
  function go(i: number) { pager.current?.scrollTo({ x: i * width, animated: true }); setIndex(i); }
  async function choose() {
    if (!current || saving || current.id === selectedId) return;
    setSaving(true); setError('');
    try { await onSelect(current.id); }
    catch (e) { setError(e instanceof Error ? e.message : 'Saqlanmadi.'); }
    finally { setSaving(false); }
  }
  const selected = current?.id === selectedId;

  return <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
    <View style={styles.overlay}>
      <Pressable accessibilityLabel="Yopish" style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={[styles.sheet, { height: Math.min(height * 0.9, 760), width, paddingBottom: insets.bottom + 18 }]}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Yopish" onPress={onClose} style={styles.close}><Ionicons name="chevron-down" size={22} color={colors.text} /></Pressable>
          <Text style={styles.title}>Ovozni tanlang</Text>
          <View style={styles.spacer} />
        </View>
        {/* flex: 1 alone — an extra flexGrow: 0 collapsed the pager to zero height on phones, leaving only the dots. */}
        <ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={16} onScroll={event => onScroll(event.nativeEvent.contentOffset.x)} onLayout={event => setPageHeight(event.nativeEvent.layout.height)} style={styles.pager}>
          {characters.map(character => <View key={character.id} style={[styles.page, { width, height: pageHeight || undefined }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${character.name} ovozini tinglash`} onPress={() => play(character.id)}>
              <CompanionOrb color={character.color} size={Math.min(width * 0.52, 230)} pulse={character.id === current?.id ? pulse : still} />
            </Pressable>
            <Text style={styles.name}>{character.name}</Text>
            {character.description ? <Text style={styles.description}>{character.description}</Text> : null}
            {<Pressable onPress={() => play(character.id)} style={styles.listen}><Ionicons name={playing && character.id === current?.id ? 'volume-high' : 'play'} size={14} color={colors.secondary} /><Text style={styles.listenText}>{playing && character.id === current?.id ? 'Eshitilmoqda…' : 'Ovozni tinglash'}</Text></Pressable>}
          </View>)}
        </ScrollView>
        <View style={styles.dots}>{characters.map((c, i) => <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={c.name} hitSlop={8} onPress={() => go(i)} style={[styles.dot, i === index && styles.dotActive]} />)}</View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: selected || saving }} disabled={selected || saving || !current} onPress={() => void choose()} style={[styles.button, selected && styles.buttonSelected]}>
          {saving ? <ActivityIndicator color={colors.onPrimary} /> : <Ionicons name={selected ? 'checkmark' : 'radio-button-on'} size={20} color={selected ? '#fff' : colors.onPrimary} />}
          <Text style={[styles.buttonText, selected && { color: '#fff' }]}>{selected ? 'Tanlangan' : 'Shu ovozni tanlash'}</Text>
        </Pressable>
      </View>
    </View>
  </Modal>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: colors.background, paddingTop: 8 },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: 6 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 6 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceSoft },
  spacer: { width: 44, height: 44 },
  title: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 22, fontWeight: '900' },
  pager: { flex: 1 },
  page: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 6 },
  name: { color: colors.text, fontSize: 28, fontWeight: '900', marginTop: 4 },
  description: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 300 },
  listen: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.surfaceSoft },
  listenText: { color: colors.secondary, fontSize: 12, fontWeight: '700' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 9, paddingVertical: 14 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { backgroundColor: colors.text },
  error: { color: colors.danger, fontSize: 12, textAlign: 'center', marginBottom: 8 },
  button: { marginHorizontal: 22, height: 60, borderRadius: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary },
  buttonSelected: { backgroundColor: '#8A8A8A' },
  buttonText: { color: colors.onPrimary, fontSize: 17, fontWeight: '800' },
});
