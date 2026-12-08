import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GameTopBar } from '../../../components/games/game-top-bar';
import { PracticePad, StrokeDemoPad } from '../../../components/kanji/writing-pads';
import { CenterState, Notice } from '../../../components/ui';
import { errorText, isAbort, kanjiApi, kanjiColors, type KanjiDetail } from '../../../lib/kanji';
import { useTheme, type ThemeColors } from '../../../lib/theme';

type Tab = 'demo' | 'guided' | 'recall';
const fox = require('../../../../assets/mascot/fox-v1/fox-encourage-v1.png');

export default function KanjiWritingScreen() {
  const { colors, styles } = useTheme(createStyles);
  const k = kanjiColors(colors);
  const { char, mode } = useLocalSearchParams<{ char: string; mode?: string }>();
  const { width } = useWindowDimensions();
  const size = Math.min(width - 40, 340);
  const [kanji, setKanji] = useState<KanjiDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>(mode === 'guided' || mode === 'recall' ? mode : 'demo');
  const [guide, setGuide] = useState({ guided: true, recall: false });
  const [attempt, setAttempt] = useState(0);
  const [drawing, setDrawing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<Tab | null>(null);
  const [learnedNow, setLearnedNow] = useState(false);

  useEffect(() => {
    if (!char) return;
    const controller = new AbortController();
    kanjiApi.detail(char, controller.signal)
      .then(setKanji)
      .catch(cause => { if (!isAbort(cause)) setError(errorText(cause, 'Kanji ochilmadi.')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [char]);

  const record = useCallback(async (practice: 'guided' | 'recall') => {
    if (!kanji) return;
    setSaving(true); setSaveError(null);
    try {
      const result = await kanjiApi.practice(kanji.char, practice);
      setKanji(current => current ? { ...current, progress: result.progress, state: result.progress.learnedAt ? 'learned' : 'learning' } : current);
      if (result.learnedNow) setLearnedNow(true);
    } catch (cause) {
      setSaveError(practice);
      setError(errorText(cause, 'Mashq natijasi saqlanmadi.'));
    } finally { setSaving(false); }
  }, [kanji]);

  if (!kanji) return <SafeAreaView edges={['top']} style={styles.root}>
    <GameTopBar done={0} total={2} closeLabel="Yopish" />
    {loading ? <CenterState title="Yuklanmoqda" busy /> : <CenterState title="Kanji topilmadi" detail={error} />}
  </SafeAreaView>;

  const progress = kanji.progress;
  const doneCount = (progress?.guidedDone ? 1 : 0) + (progress?.recallDone ? 1 : 0);
  const tabs: { id: Tab; label: string }[] = [
    { id: 'demo', label: '1 · Namuna' },
    { id: 'guided', label: `${progress?.guidedDone ? '✓ ' : ''}2 · Andoza bilan` },
    { id: 'recall', label: `${progress?.recallDone ? '✓ ' : ''}3 · Xotiradan` },
  ];
  const readings = [kanji.onyomi, kanji.kunyomi].filter(Boolean).join(' · ');

  return <SafeAreaView edges={['top']} style={styles.root}>
    <GameTopBar done={doneCount} total={2} closeLabel="Yopish" chip={{ kind: 'text', value: `${doneCount} / 2 mashq`, label: `${doneCount} / 2 mashq bajarildi` }} />
    <ScrollView contentContainerStyle={styles.content} scrollEnabled={!drawing} showsVerticalScrollIndicator={false}>
      <View style={styles.headerText}>
        <Text numberOfLines={1} style={styles.headerTitle}>{kanji.char} · {kanji.meaning}</Text>
        <Text numberOfLines={1} style={styles.headerSub}>{readings ? `${readings} · ` : ''}{kanji.strokeCount} ta chiziq</Text>
      </View>

      <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: k.soft, borderColor: k.softBorder }]}>
        {tabs.map(item => <Pressable key={item.id} accessibilityRole="tab" accessibilityState={{ selected: tab === item.id }} onPress={() => { setTab(item.id); setAttempt(value => value + 1); }} style={[styles.tab, tab === item.id && styles.tabActive]}>
          <Text numberOfLines={1} style={[styles.tabText, tab === item.id && styles.tabTextActive]}>{item.label}</Text>
        </Pressable>)}
      </View>

      {tab === 'demo' ? <StrokeDemoPad key={`demo-${attempt}`} strokes={kanji.strokes} size={size} /> :
        <PracticePad key={`${tab}-${attempt}`} strokes={kanji.strokes} size={size} guide={guide[tab]}
          onToggleGuide={() => setGuide(current => ({ ...current, [tab]: !current[tab] }))}
          onDrawing={setDrawing}
          onFinished={() => void record(tab)} />}

      {saving ? <View style={styles.saving}><ActivityIndicator color={colors.primary} /><Text style={styles.savingText}>Natija saqlanmoqda…</Text></View> : null}
      {saveError ? <View style={styles.retry}><Notice message={error} /><Pressable accessibilityRole="button" onPress={() => void record(saveError === 'recall' ? 'recall' : 'guided')}><Text style={[styles.retryText, { color: k.link }]}>Qayta saqlash</Text></Pressable></View> : null}

      {learnedNow ? <View style={[styles.banner, { backgroundColor: k.okBg, borderColor: k.okBorder }]}>
        <Image source={fox} contentFit="contain" style={styles.fox} accessible={false} />
        <View style={styles.bannerText}><Text style={[styles.bannerTitle, { color: k.ok }]}>{kanji.char} o‘rganildi!</Text><Text style={styles.bannerSub}>Ikkala mashq bajarildi</Text></View>
        {kanji.next ? <Pressable accessibilityRole="button" accessibilityLabel={`Keyingi kanji: ${kanji.next}`} onPress={() => router.replace({ pathname: '/kanji/[char]', params: { char: kanji.next! } })} style={({ pressed }) => [styles.nextButton, pressed && { opacity: 0.7 }]}><Text style={styles.nextText}>{kanji.next} →</Text></Pressable> : null}
      </View> : progress?.learnedAt ? <Text style={styles.footer}>Bu kanji o‘rganilgan. Takrorlash testlarida uchraydi.</Text>
        : <Text style={styles.footer}>Ikkala mashqni tugating — kanji o‘rganilgan deb belgilanadi</Text>}
    </ScrollView>
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, gap: 14 },
  headerText: { minWidth: 0, gap: 1 },
  headerTitle: { color: colors.text, fontSize: 17, fontWeight: '900' },
  headerSub: { color: colors.secondary, fontSize: 12 },
  tabs: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, borderWidth: 1 },
  tab: { flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  tabActive: { backgroundColor: colors.surface, shadowColor: colors.primary, shadowOpacity: 0.18, shadowOffset: { width: 0, height: 1 }, shadowRadius: 4, elevation: 1 },
  tabText: { color: colors.secondary, fontSize: 12, fontWeight: '800' },
  tabTextActive: { color: colors.text },
  saving: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  savingText: { color: colors.secondary, fontSize: 12, fontWeight: '700' },
  retry: { gap: 6 },
  retryText: { alignSelf: 'center', fontSize: 13, fontWeight: '800', padding: 8 },
  banner: { borderRadius: 18, borderWidth: 1, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  fox: { width: 48, height: 48 },
  bannerText: { flex: 1, gap: 2 },
  bannerTitle: { fontSize: 15, fontWeight: '900' },
  bannerSub: { color: colors.text, fontSize: 12 },
  nextButton: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  nextText: { color: colors.onPrimary, fontSize: 13, fontWeight: '800' },
  footer: { color: colors.secondary, fontSize: 12, lineHeight: 18, textAlign: 'center' },
});
