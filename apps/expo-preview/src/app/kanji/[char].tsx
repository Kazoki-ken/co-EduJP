import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Fragment, useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackButton, KanjiCredit, KanjiGlyph, RoundButton } from '../../components/kanji/kanji-ui';
import { CenterState, Notice } from '../../components/ui';
import { strokesViewBox } from '../../lib/kanji-geometry';
import { errorText, isAbort, KANJI_STATE_LABEL, kanjiApi, kanjiColors, speechReading, type KanjiDetail } from '../../lib/kanji';
import { usePronunciation } from '../../lib/pronunciation';
import { radius, useTheme, type ThemeColors } from '../../lib/theme';

export default function KanjiDetailScreen() {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  const { char } = useLocalSearchParams<{ char: string }>();
  const pronunciation = usePronunciation();
  const [kanji, setKanji] = useState<KanjiDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback((signal?: AbortSignal) => {
    if (!char) return;
    setError('');
    kanjiApi.detail(char, signal)
      .then(setKanji)
      .catch(cause => { if (!isAbort(cause)) setError(errorText(cause, 'Kanji ochilmadi.')); })
      .finally(() => { if (!signal?.aborted) setLoading(false); });
  }, [char]);

  // Focus reload: the writing screen changes progress, and its result shows here on return.
  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]));

  async function toggleSave() {
    if (!kanji || saving) return;
    const next = !kanji.saved;
    setSaving(true); setError('');
    setKanji({ ...kanji, saved: next });
    try {
      const result = await kanjiApi.setSaved(kanji.char, next);
      setKanji(current => current ? { ...current, saved: result.saved } : current);
      void Haptics.selectionAsync().catch(() => {});
    } catch (cause) {
      setKanji(current => current ? { ...current, saved: !next } : current);
      setError(errorText(cause, 'Saqlab bo‘lmadi.'));
    } finally { setSaving(false); }
  }

  const go = (target: string) => router.replace({ pathname: '/kanji/[char]', params: { char: target } });
  const open = (target: string) => router.push({ pathname: '/kanji/[char]', params: { char: target } });

  if (!kanji) return <SafeAreaView edges={['top']} style={styles.root}>
    <View style={styles.headerPad}><BackButton /></View>
    {loading ? <CenterState title="Yuklanmoqda" busy /> : <CenterState title="Kanji topilmadi" detail={error} action="Qayta urinish" onAction={() => { setLoading(true); load(); }} />}
  </SafeAreaView>;

  const { strokes } = kanji;
  const shortCategory = kanji.category.name.split(' ').slice(-1)[0].replace(/^./, ch => ch.toUpperCase());
  const progress = kanji.progress;

  return <SafeAreaView edges={['top']} style={styles.root}>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.topRow}>
        <BackButton />
        <Text numberOfLines={1} style={styles.position}>{shortCategory} · {kanji.position.index} / {kanji.position.total}</Text>
        <RoundButton icon={kanji.saved ? 'bookmark' : 'bookmark-outline'} color={kanji.saved ? colors.primary : colors.text} active={kanji.saved} label={kanji.saved ? 'Lug‘atlarimdan olib tashlash' : 'Lug‘atlarimga saqlash'} onPress={() => void toggleSave()} />
      </View>
      {error ? <Notice message={error} /> : null}

      <View style={styles.hero}>
        <View style={[styles.glyphBox, { backgroundColor: k.soft, borderColor: k.line }]}>
          <KanjiGlyph paths={strokes.paths} size={148} color={k.ink} grid={k.learningBorder} label={`${kanji.char} kanjisi`} />
        </View>
        <View style={styles.heroText}>
          <View style={styles.meaningBlock}>
            <Text style={styles.meaning}>{kanji.meaning}</Text>
            <Text style={styles.romaji}>{kanji.romaji}</Text>
          </View>
          <View style={styles.tags}>
            <View style={styles.levelTag}><Text style={styles.levelTagText}>{kanji.level}</Text></View>
            <View style={[styles.tag, { backgroundColor: k.chip }]}><Text style={styles.tagText}>{shortCategory}</Text></View>
            <View style={[styles.tag, { backgroundColor: k.chip }]}><Text style={styles.tagText}>{kanji.strokeCount} ta chiziq</Text></View>
            {kanji.state !== 'new' ? <View style={[styles.tag, { backgroundColor: kanji.state === 'learned' ? k.learned : k.soft }]}><Text style={styles.tagText}>{KANJI_STATE_LABEL[kanji.state]}</Text></View> : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`${kanji.char} o‘qilishini tinglash`} onPress={() => pronunciation.speak(speechReading(kanji))} style={({ pressed }) => [styles.listen, pressed && styles.pressed]}>
            <Ionicons name="volume-high-outline" size={18} color={k.link} /><Text style={[styles.listenText, { color: k.link }]}>Tinglash</Text>
          </Pressable>
        </View>
      </View>
      {pronunciation.error ? <Notice message={pronunciation.error} /> : null}

      <View style={styles.readings}>
        <View style={styles.reading}><Text style={styles.readingLabel}>On’yomi</Text><Text style={styles.readingValue}>{kanji.onyomi || '—'}</Text></View>
        <View style={styles.reading}><Text style={styles.readingLabel}>Kun’yomi</Text><Text style={styles.readingValue}>{kanji.kunyomi || '—'}</Text></View>
      </View>

      <Pressable accessibilityRole="button" accessibilityLabel="Yozilish tartibi va mashq" onPress={() => router.push({ pathname: '/kanji/write/[char]', params: { char: kanji.char } })} style={({ pressed }) => [styles.writeCard, { backgroundColor: k.soft }, pressed && styles.pressed]}>
        <View style={styles.writeHead}>
          <View style={styles.flex}><Text style={styles.writeTitle}>Yozilish tartibi va mashq</Text><Text style={styles.writeText}>{progress?.learnedAt ? 'Kanji o‘rganildi — xohlasangiz yana mashq qiling' : 'Ikkala mashq tugasa — kanji o‘rganildi'}</Text></View>
          <View style={styles.writeIcon}><Ionicons name="brush-outline" size={20} color={colors.onPrimary} /></View>
        </View>
        <View style={styles.writeSteps}>
          {['1 · Namuna', `${progress?.guidedDone ? '✓ ' : ''}2 · Andoza bilan`, `${progress?.recallDone ? '✓ ' : ''}3 · Xotiradan`].map(label => <View key={label} style={styles.writeStep}><Text style={styles.writeStepText}>{label}</Text></View>)}
        </View>
      </Pressable>

      {kanji.parts.length ? <View style={styles.section}>
        <View style={styles.sectionHead}><Text style={styles.sectionTitle}>Tarkibi</Text><Text style={styles.sectionHint}>qaysi qismlardan tuzilgan</Text></View>
        <View style={styles.parts}>
          {kanji.parts.map((part, index) => {
            const comp = strokes.comps.find(entry => entry[0] === part.char);
            const paths = comp ? comp[2].map(i => strokes.paths[i]).filter(Boolean) : [];
            return <Fragment key={`${part.char}-${index}`}>
              {index > 0 ? <Text style={styles.operator}>+</Text> : null}
              <View style={styles.part}>
                {paths.length ? <KanjiGlyph paths={paths} size={52} color={k.ink} strokeWidth={4} viewBox={strokesViewBox(paths)} label={`${part.char} qismi`} /> : <Text style={styles.partChar}>{part.char}</Text>}
                <Text style={styles.partMeaning}>{part.meaning}</Text>
                {part.target ? <Pressable accessibilityRole="link" onPress={() => open(part.target!)} hitSlop={6}><Text style={[styles.partLink, { color: k.link }]}>{`O‘rganish ${part.target !== part.char ? `${part.target} ` : ''}→`}</Text></Pressable> : null}
              </View>
            </Fragment>;
          })}
          <Text style={styles.operator}>=</Text>
          <View style={[styles.part, styles.partResult, { backgroundColor: k.soft, borderColor: colors.primary }]}>
            <Text style={styles.resultChar}>{kanji.char}</Text>
            <Text numberOfLines={2} style={styles.resultMeaning}>{kanji.meaning}</Text>
          </View>
        </View>
        {kanji.note ? <Text style={styles.note}>{kanji.note}</Text> : null}
      </View> : null}

      {kanji.examples.length ? <View style={styles.section}>
        <View style={styles.sectionHead}><Text style={styles.sectionTitle}>Misollar</Text><Text style={styles.sectionHint}>{kanji.level} darajasidagi so‘zlar</Text></View>
        <View style={styles.examples}>
          {kanji.examples.map((example, index) => {
            const at = example.word.indexOf(kanji.char);
            return <View key={`${example.word}-${index}`} style={[styles.example, index > 0 && { borderTopWidth: 1, borderTopColor: k.divider }]}>
              <Text style={styles.exampleWord}>{at >= 0 ? <>{example.word.slice(0, at)}<Text style={{ color: k.link }}>{kanji.char}</Text>{example.word.slice(at + kanji.char.length)}</> : example.word}</Text>
              <View style={styles.flex}>
                <Text style={styles.exampleKana}>{example.kana} · {example.romaji}</Text>
                <Text style={styles.exampleMeaning}>{example.meaning}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`${example.word} so‘zini tinglash`} onPress={() => pronunciation.speak(example.kana || example.word)} style={({ pressed }) => [styles.exampleListen, { backgroundColor: k.soft }, pressed && styles.pressed]}>
                <Ionicons name="volume-medium-outline" size={19} color={k.link} />
              </Pressable>
            </View>;
          })}
        </View>
      </View> : null}

      <View style={styles.nav}>
        {kanji.prev ? <Pressable accessibilityRole="button" accessibilityLabel={`Oldingi kanji: ${kanji.prev}`} onPress={() => go(kanji.prev!)} style={({ pressed }) => [styles.navCard, pressed && styles.pressed]}><Text style={styles.navChar}>{kanji.prev}</Text><Text style={styles.navText}>← oldingi</Text></Pressable> : <View style={styles.navSpacer} />}
        {kanji.next ? <Pressable accessibilityRole="button" accessibilityLabel={`Keyingi kanji: ${kanji.next}`} onPress={() => go(kanji.next!)} style={({ pressed }) => [styles.navCard, styles.navNext, pressed && styles.pressed]}><Text style={styles.navText}>keyingi →</Text><Text style={styles.navChar}>{kanji.next}</Text></Pressable> : <View style={styles.navSpacer} />}
      </View>
      <KanjiCredit />
    </ScrollView>
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  headerPad: { paddingHorizontal: 20, paddingTop: 16 },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 36, gap: 16 },
  pressed: { opacity: 0.7 },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  position: { flex: 1, textAlign: 'center', color: colors.secondary, fontSize: 13, fontWeight: '700' },
  hero: { flexDirection: 'row', gap: 16, alignItems: 'stretch' },
  glyphBox: { width: 150, height: 150, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  heroText: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 10 },
  meaningBlock: { gap: 3 },
  meaning: { color: colors.text, fontSize: 23, lineHeight: 27, fontWeight: '900' },
  romaji: { color: colors.secondary, fontSize: 14, fontWeight: '700' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  levelTag: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9, backgroundColor: colors.primary },
  levelTagText: { color: colors.onPrimary, fontSize: 11, fontWeight: '900' },
  tag: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9 },
  tagText: { color: colors.text, fontSize: 11, fontWeight: '800' },
  listen: { minHeight: 40, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  listenText: { fontSize: 13, fontWeight: '800' },
  readings: { flexDirection: 'row', gap: 10 },
  reading: { flex: 1, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 12, gap: 4 },
  readingLabel: { color: colors.muted, fontSize: 11, fontWeight: '800' },
  readingValue: { color: colors.text, fontSize: 20, fontWeight: '700' },
  writeCard: { borderRadius: 22, borderWidth: 1.5, borderColor: colors.primary, padding: 14, gap: 12 },
  writeHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  writeTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  writeText: { color: colors.secondary, fontSize: 12 },
  writeIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  writeSteps: { flexDirection: 'row', gap: 6 },
  writeStep: { flex: 1, paddingVertical: 8, paddingHorizontal: 4, borderRadius: 10, backgroundColor: colors.surface },
  writeStepText: { color: colors.text, fontSize: 11, fontWeight: '800', textAlign: 'center' },
  section: { gap: 10 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  sectionHint: { color: colors.muted, fontSize: 12 },
  parts: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  part: { flex: 1, minWidth: 0, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', gap: 4 },
  partChar: { color: colors.text, fontSize: 36, lineHeight: 52, fontWeight: '600' },
  partMeaning: { color: colors.text, fontSize: 11, lineHeight: 14, fontWeight: '700', textAlign: 'center' },
  partLink: { fontSize: 11, fontWeight: '800', paddingVertical: 4 },
  partResult: { borderWidth: 1.5, alignSelf: 'stretch', justifyContent: 'center' },
  resultChar: { color: colors.text, fontSize: 44, lineHeight: 52, fontWeight: '600' },
  resultMeaning: { color: colors.text, fontSize: 11, fontWeight: '800', textAlign: 'center' },
  operator: { color: colors.muted, fontSize: 18, fontWeight: '900' },
  note: { color: colors.secondary, fontSize: 13, lineHeight: 19 },
  examples: { borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', backgroundColor: colors.surface },
  example: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  exampleWord: { color: colors.text, fontSize: 20, fontWeight: '700', minWidth: 76 },
  exampleKana: { color: colors.secondary, fontSize: 12 },
  exampleMeaning: { color: colors.text, fontSize: 14, fontWeight: '800' },
  exampleListen: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  nav: { flexDirection: 'row', gap: 10 },
  navCard: { flex: 1, minHeight: 56, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  navNext: { justifyContent: 'flex-end' },
  navSpacer: { flex: 1 },
  navChar: { color: colors.text, fontSize: 26, fontWeight: '600' },
  navText: { color: colors.secondary, fontSize: 12, fontWeight: '700' },
});
