import { AppBackground } from '../../components/app-background';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../../lib/api';
import { GAME_TITLES, isGameHidden, type GameType } from '../../lib/games';
import { FEATURES } from '../../lib/features';
import { useTheme, type ThemeColors, themeColor } from '../../lib/theme';
import { EnteringGameCard, type GameCardItem } from '../../components/games/game-card';
import { KanjiGamesPanel } from '../../components/kanji/games-kanji';

const games: Omit<GameCardItem, 'id' | 'title' | 'onPress'>[] = [
  { type: 'FLASHCARD', description: 'Chapga yoki o‘ngga suring', icon: 'layers-outline', gradient: ['#0EA5E9', '#4338CA'] },
  { type: 'MIXED', description: 'Test, juftlik va yozish', icon: 'shuffle-outline', gradient: ['#6366F1', '#6D28D9'] },
  { type: 'TEST', description: 'To‘g‘ri javobni tanlang', icon: 'list-outline', gradient: ['#10B981', '#065F46'] },
  { type: 'MATCH', description: 'So‘z va ma’noni ulang', icon: 'link-outline', gradient: ['#78716C', '#292524'] },
  { type: 'WRITE', description: 'So‘zni eslab yozing', icon: 'create-outline', gradient: ['#B3C46F', '#626F2D'] },
  { type: 'SHOOTER', description: 'Tezkor javob bering', icon: 'rocket-outline', gradient: ['#ACBE61', '#697731'] },
  { type: 'BLOCKS', description: 'Bloklarni sudrab joylang', icon: 'grid-outline', gradient: ['#A6BA57', '#626F2D'] },
];
const wordGames: GameCardItem[] = games.filter((game) => game.type && !isGameHidden(game.type)).map((game) => {
  const type = game.type as GameType;
  return { ...game, id: type, title: GAME_TITLES[type], onPress: () => router.push({ pathname: '/game/[type]', params: { type } }) };
});

/** Shown first, above the full list. */
const RECOMMENDED: readonly string[] = ['FLASHCARD', 'BLOCKS'];
const recommendedGames = wordGames.filter((game) => RECOMMENDED.includes(game.id));
const otherGames = wordGames.filter((game) => !RECOMMENDED.includes(game.id));

interface GameQuota {
  isPremium: boolean;
  limits: { dailyGames: number | null };
  usage: { gamesToday: number };
}

export default function GamesScreen() {
  const { colors, styles } = useTheme(createStyles);
  const [quota, setQuota] = useState<{ used: number; limit: number } | null>(null);
  const params = useLocalSearchParams<{ source?: string; set?: string }>();
  const [source, setSource] = useState<'words' | 'kanji'>(FEATURES.kanji && params.source === 'kanji' ? 'kanji' : 'words');
  const [kanjiSet, setKanjiSet] = useState<string | undefined>(params.set);
  // "Saqlangan kanjilar bilan mashq" (Lug‘atlarim) opens this tab on the kanji source.
  useEffect(() => {
    if (!FEATURES.kanji || params.source !== 'kanji') return;
    setSource('kanji'); setKanjiSet(params.set);
    router.setParams({ source: undefined, set: undefined });
  }, [params.source, params.set]);
  const entrances = useRef(games.map(() => new Animated.Value(0))).current;

  // The cards slide in on focus and again when the source changes.
  useFocusEffect(useCallback(() => {
    if (!source) return;
    entrances.forEach((value) => value.setValue(0));
    const animation = Animated.stagger(80, entrances.map((value) => Animated.timing(value, {
      toValue: 1,
      duration: 350,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    })));
    animation.start();
    return () => animation.stop();
  }, [entrances, source]));

  useFocusEffect(useCallback(() => {
    let active = true;
    void api<GameQuota>('/premium/me').then((result) => {
      if (!active) return;
      const limit = result.limits.dailyGames;
      setQuota(!result.isPremium && limit !== null && limit > 0 ? { used: result.usage.gamesToday, limit } : null);
    }).catch(() => { if (active) setQuota(null); });
    return () => { active = false; };
  }, []));

  const quotaPercent = quota ? Math.min(100, Math.max(0, (quota.used / quota.limit) * 100)) : 0;

  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground /><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    <View style={styles.intro}>
      <Text style={styles.title}>O‘yinlar</Text>
      <Text style={styles.subtitle}>O‘yin tanlang va darhol boshlang.</Text>
    </View>

    {FEATURES.kanji ? <View accessibilityRole="tablist" style={styles.sourceSwitch}>
      <Pressable accessibilityRole="tab" accessibilityState={{ selected: source === 'words' }} onPress={() => setSource('words')} style={[styles.sourceButton, source === 'words' && styles.sourceActive]}><Text style={[styles.sourceText, source === 'words' && styles.sourceTextActive]}>So‘zlar</Text></Pressable>
      <Pressable accessibilityRole="tab" accessibilityState={{ selected: source === 'kanji' }} onPress={() => setSource('kanji')} style={[styles.sourceButton, source === 'kanji' && styles.sourceActive]}><Text style={[styles.sourceGlyph, source === 'kanji' && styles.sourceTextActive]}>漢</Text><Text style={[styles.sourceText, source === 'kanji' && styles.sourceTextActive]}>Kanji</Text></Pressable>
    </View> : null}

    {quota ? <View style={styles.quotaCard}>
      <Ionicons name="game-controller-outline" size={15} color={colors.muted} />
      <View style={styles.quotaContent}>
        <View style={styles.quotaHeading}><Text style={styles.quotaLabel}>Bugungi o‘yinlar</Text><Text style={styles.quotaValue}>{quota.used}/{quota.limit}</Text></View>
        <View style={styles.quotaTrack}><View style={[styles.quotaFill, { width: `${quotaPercent}%`, backgroundColor: quota.used >= quota.limit ? colors.danger : quota.limit - quota.used <= 1 ? colors.accent : colors.primary }]} /></View>
      </View>
      {FEATURES.premium ? <Pressable accessibilityRole="button" onPress={() => router.push('/premium')}><Text style={styles.quotaAction}>Cheksiz →</Text></Pressable> : null}
    </View> : null}

    {source === 'kanji' ? <KanjiGamesPanel key={kanjiSet ?? 'default'} initialSet={kanjiSet} entrances={entrances} /> : <>
    <Text style={styles.sectionTitle}>Tavsiya etiladi</Text>
    <View style={[styles.gameList, styles.recommended]}>{recommendedGames.map((game, index) => <EnteringGameCard key={game.id} game={game} progress={entrances[index]} />)}</View>

    <Text style={styles.sectionTitle}>Barcha mashqlar</Text>
    <View style={styles.gameList}>{otherGames.map((game, index) => <EnteringGameCard key={game.id} game={game} progress={entrances[recommendedGames.length + index]} />)}</View>
    </>}
  </ScrollView></SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 15, paddingBottom: 120 },
  intro: { marginBottom: 24, paddingHorizontal: 4 },
  sourceSwitch: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 16, backgroundColor: colors.surfaceSoft, marginTop: -8, marginBottom: 18 },
  sourceButton: { flex: 1, minHeight: 44, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  sourceActive: { backgroundColor: colors.surface, shadowColor: '#505F31', shadowOpacity: 0.2, shadowOffset: { width: 0, height: 1 }, shadowRadius: 5, elevation: 1 },
  sourceText: { color: colors.secondary, fontSize: 15, fontWeight: '800' },
  sourceGlyph: { color: colors.secondary, fontSize: 17, fontWeight: '600' },
  sourceTextActive: { color: colors.text },
  title: { color: colors.text, fontSize: 28, lineHeight: 34, fontWeight: '900' },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 3 },
  quotaCard: { minHeight: 49, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 28, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: themeColor(colors, 'rgba(31,29,28,0.8)'), shadowColor: '#000', shadowOpacity: 0.25, shadowOffset: { width: 0, height: 8 }, shadowRadius: 24, elevation: 3 },
  quotaContent: { flex: 1, gap: 6 },
  quotaHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  quotaLabel: { color: colors.secondary, fontSize: 12, fontWeight: '600' },
  quotaValue: { color: colors.muted, fontSize: 12 },
  quotaTrack: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.surfaceSoft },
  quotaFill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
  quotaAction: { color: colors.accent, fontSize: 11, fontWeight: '800' },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '800', marginBottom: 12 },
  recommended: { marginBottom: 28 },
  gameList: { gap: 10 },
});
