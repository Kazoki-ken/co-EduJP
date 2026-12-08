import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import type { GameType, KanjiGameMode } from '../../lib/games';
import { errorText, KANJI_LEVELS, kanjiApi, type KanjiCategorySummary, type KanjiSetSource, type KanjiSummary } from '../../lib/kanji';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { EnteringGameCard, type GameCardItem } from '../games/game-card';
import { Notice } from '../ui';
import { Chip } from './kanji-ui';

interface KanjiSet { id: string; source: KanjiSetSource; value?: string; label: string; info: string; name: string }

/** The kanji cards of the O‘yinlar list; FLASHCARD / TEST / MATCH open the shared game screen. */
const KANJI_GAMES: (Omit<GameCardItem, 'onPress'> & { kanjiMode?: KanjiGameMode })[] = [
  { id: 'flash', type: 'FLASHCARD', title: 'Flashcard', description: 'Kanjini ko‘ring — ma’no va o‘qilishini eslang', icon: 'layers-outline', gradient: ['#0EA5E9', '#4338CA'] },
  { id: 'strokes', title: 'Chiziq tartibi', description: 'Kanjini barmoq bilan to‘g‘ri tartibda yozing', icon: 'brush-outline', gradient: ['#7C8C3A', '#4E5A24'] },
  { id: 'reading', type: 'TEST', kanjiMode: 'reading', title: 'O‘qilishni top', description: 'Kanji berilgan — to‘g‘ri o‘qilishni tanlang', icon: 'volume-medium-outline', gradient: ['#0F8A5F', '#065F46'] },
  { id: 'meaning', type: 'TEST', kanjiMode: 'meaning', title: 'Ma’noni top', description: 'Kanji berilgan — o‘zbekcha ma’nosini tanlang', icon: 'list-outline', gradient: ['#5B5FC7', '#3730A3'] },
  { id: 'match', type: 'MATCH', title: 'Mos juftliklar', description: 'Kanji va ma’noni ulang', icon: 'link-outline', gradient: ['#78716C', '#292524'] },
];
/** Shown first, above the full list (as for words). */
const RECOMMENDED = ['flash', 'strokes'];

/** Route params of the shared game screen for a kanji game. */
export const kanjiGameParams = (type: GameType, set: { source: KanjiSetSource; value?: string; name?: string }, kanjiMode?: KanjiGameMode) => ({
  type, source: 'kanji', set: set.source,
  ...(set.value ? { value: set.value } : {}), ...(set.name ? { name: set.name } : {}), ...(kanjiMode ? { kanjiMode } : {}),
});

/** O‘yinlar → "漢 Kanji": choose a kanji set, then a game from the same card list as words. */
export function KanjiGamesPanel({ initialSet, entrances }: { initialSet?: string; entrances: Animated.Value[] }) {
  const { colors, styles } = useTheme(createStyles);
  const [summary, setSummary] = useState<KanjiSummary | null>(null);
  const [category, setCategory] = useState<KanjiCategorySummary | null>(null);
  const [selected, setSelected] = useState<string | null>(initialSet ?? null);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    void (async () => {
      try {
        const next = await kanjiApi.summary();
        if (!active) return;
        setSummary(next);
        const level = await kanjiApi.level(next.today.level);
        if (active) setCategory(level.categories.find(item => item.learned < item.total) ?? level.categories[0] ?? null);
      } catch (cause) { if (active) setError(errorText(cause, 'Kanji to‘plamlari yuklanmadi.')); }
    })();
    return () => { active = false; };
  }, []));

  if (!summary) return error ? <Notice message={error} /> : <ActivityIndicator color={colors.primary} style={styles.loading} />;

  const sets: KanjiSet[] = [
    { id: 'saved', source: 'saved', name: 'Saqlangan kanjilar', label: `Saqlanganlar · ${summary.saved}`, info: summary.saved ? `${summary.saved} ta saqlangan kanji` : 'Hali saqlangan kanji yo‘q — kanji kartasida saqlang' },
    ...(summary.due > 0 ? [{ id: 'due', source: 'due' as const, name: 'Takrorlash', label: `Takrorlash · ${summary.due}`, info: `Faqat vaqti kelgan ${summary.due} ta kanji` }] : []),
    ...KANJI_LEVELS.map(level => {
      const info = summary.levels.find(item => item.level === level);
      return { id: level, source: 'level' as const, value: level, name: level, label: level, info: `${level} · ${info?.total ?? 0} ta kanji${info?.learned ? ` · ${info.learned} tasi o‘rganilgan` : ''}` };
    }),
    ...(category ? [{ id: 'category', source: 'category' as const, value: category.id, name: category.name, label: `Bo‘lim: ${category.name}`, info: `${category.name} · ${category.total} ta kanji` }] : []),
  ];
  const fallback = summary.saved > 0 ? 'saved' : summary.today.level;
  const current = sets.find(item => item.id === selected) ?? sets.find(item => item.id === fallback) ?? sets[0];

  async function openStrokes() {
    setOpening(true); setError('');
    try {
      const { results } = await kanjiApi.set(current.source, current.value, 50);
      const target = results.find(item => item.state !== 'learned') ?? results[0];
      if (target) router.push({ pathname: '/kanji/write/[char]', params: { char: target.char } });
      else setError('Bu to‘plamda kanji yo‘q. Boshqa to‘plamni tanlang.');
    } catch (cause) { setError(errorText(cause, 'Kanji topilmadi.')); }
    finally { setOpening(false); }
  }

  const items: GameCardItem[] = KANJI_GAMES.map(({ kanjiMode, ...game }) => ({
    ...game,
    onPress: () => game.type ? router.push({ pathname: '/game/[type]', params: kanjiGameParams(game.type, current, kanjiMode) }) : void openStrokes(),
  }));
  const recommended = items.filter(item => RECOMMENDED.includes(item.id));
  const others = items.filter(item => !RECOMMENDED.includes(item.id));
  const card = (game: GameCardItem, index: number) => <EnteringGameCard key={game.id} game={game} progress={entrances[index]} disabled={opening} busy={opening && game.id === 'strokes'} />;

  return <View>
    <View style={styles.sets}>
      <Text style={styles.setsLabel}>Kanji to‘plami</Text>
      <View style={styles.chips}>{sets.map(set => <Chip key={set.id} label={set.label} active={set.id === current.id} onPress={() => setSelected(set.id)} />)}</View>
      <Text style={styles.setInfo}>{current.info}</Text>
    </View>
    {error ? <View style={styles.error}><Notice message={error} /></View> : null}
    <Text style={styles.sectionTitle}>Tavsiya etiladi</Text>
    <View style={[styles.list, styles.recommended]}>{recommended.map((game, index) => card(game, index))}</View>
    <Text style={styles.sectionTitle}>Barcha mashqlar</Text>
    <View style={styles.list}>{others.map((game, index) => card(game, recommended.length + index))}</View>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  loading: { marginTop: 40 },
  sets: { gap: 8, paddingHorizontal: 4, marginBottom: 24 },
  setsLabel: { color: colors.secondary, fontSize: 12, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  setInfo: { color: colors.secondary, fontSize: 12 },
  error: { marginBottom: 16 },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '800', marginBottom: 12 },
  list: { gap: 10 },
  recommended: { marginBottom: 28 },
});
