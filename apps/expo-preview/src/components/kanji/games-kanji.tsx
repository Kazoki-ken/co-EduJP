import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import type { GameType, KanjiGameMode } from '../../lib/games';
import { errorText, kanjiApi, type KanjiSetSource } from '../../lib/kanji';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { EnteringGameCard, type GameCardItem } from '../games/game-card';
import { Notice } from '../ui';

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

/** O‘yinlar → "漢 Kanji": the games run only on the user's saved kanji. */
const SAVED = { source: 'saved' as const, name: 'Saqlangan kanjilar' };

export function KanjiGamesPanel({ entrances }: { entrances: Animated.Value[] }) {
  const { colors, styles } = useTheme(createStyles);
  const [saved, setSaved] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    kanjiApi.summary()
      .then(next => { if (active) setSaved(next.saved); })
      .catch(cause => { if (active) setError(errorText(cause, 'Saqlangan kanjilar yuklanmadi.')); });
    return () => { active = false; };
  }, []));

  if (saved === null) return error ? <Notice message={error} /> : <ActivityIndicator color={colors.primary} style={styles.loading} />;
  const current = SAVED;

  async function openStrokes() {
    setOpening(true); setError('');
    try {
      const { results } = await kanjiApi.set(current.source, undefined, 50);
      const target = results.find(item => item.state !== 'learned') ?? results[0];
      if (target) router.push({ pathname: '/kanji/write/[char]', params: { char: target.char } });
      else setError('Hali saqlangan kanji yo‘q — kanji kartasida saqlang.');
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
    {saved === 0 ? <Text style={styles.empty}>Hali saqlangan kanji yo‘q — kanji kartasida saqlang.</Text> : null}
    {error ? <View style={styles.error}><Notice message={error} /></View> : null}
    <Text style={styles.sectionTitle}>Tavsiya etiladi</Text>
    <View style={[styles.list, styles.recommended]}>{recommended.map((game, index) => card(game, index))}</View>
    <Text style={styles.sectionTitle}>Barcha mashqlar</Text>
    <View style={styles.list}>{others.map((game, index) => card(game, recommended.length + index))}</View>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  loading: { marginTop: 40 },
  empty: { color: colors.secondary, fontSize: 12, paddingHorizontal: 4, marginBottom: 16 },
  error: { marginBottom: 16 },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '800', marginBottom: 12 },
  list: { gap: 10 },
  recommended: { marginBottom: 28 },
});
