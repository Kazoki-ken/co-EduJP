import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { KanjiSummary } from '../../lib/kanji';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { homePalette } from './palette';

function MiniCard({ title, badge, label, onPress, children }: { title: string; badge: string; label: string; onPress: () => void; children: ReactNode }) {
  const { colors, styles } = useTheme(createStyles);
  const palette = homePalette(colors);
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder, shadowColor: palette.shadow, shadowOpacity: palette.shadowOpacity * 0.6 }, pressed && styles.pressed]}>
    <View style={styles.head}>
      <Text numberOfLines={1} style={styles.title}>{title}</Text>
      <View style={[styles.badge, { borderColor: palette.lime, backgroundColor: palette.limeSoft }]}><Text style={[styles.badgeText, { color: palette.limeText }]}>{badge}</Text></View>
    </View>
    {children}
  </Pressable>;
}

function Meter({ value, total, left, right }: { value: number; total: number; left: string; right: string }) {
  const { colors, styles } = useTheme(createStyles);
  const palette = homePalette(colors);
  const pct = total > 0 ? Math.min(100, (value / total) * 100) : 0;
  return <View style={styles.meter}>
    <View style={styles.meterRow}><Text style={styles.meterLeft}>{left}</Text><Text numberOfLines={1} style={[styles.meterRight, { color: palette.limeText }]}>{right}</Text></View>
    <View style={[styles.track, { backgroundColor: palette.track }]}><View style={[styles.fill, { width: `${pct}%`, backgroundColor: palette.lime }]} /></View>
  </View>;
}

/** "Bugungi Kanji": three of today's new kanji at the current JLPT level and the level's progress. */
export function TodayKanjiMiniCard({ summary }: { summary: KanjiSummary }) {
  const { colors, styles } = useTheme(createStyles);
  const palette = homePalette(colors);
  const { today } = summary;
  const level = summary.levels.find(item => item.level === today.level);
  const first = today.newChars[0];
  const open = () => first ? router.push({ pathname: '/kanji/[char]', params: { char: first.char } }) : router.push('/kanji');
  return <MiniCard title="Bugungi Kanji" badge={today.level} label={`Bugungi kanji, ${today.level}. ${today.newChars.length} ta yangi`} onPress={open}>
    {today.newChars.length ? <View style={styles.tiles}>
      {today.newChars.slice(0, 3).map(item => <Pressable key={item.char} accessibilityRole="button" accessibilityLabel={`${item.char} — ${item.meaning}`} onPress={() => router.push({ pathname: '/kanji/[char]', params: { char: item.char } })} style={({ pressed }) => [styles.tile, { backgroundColor: palette.tile, borderColor: palette.tileBorder }, pressed && styles.pressed]}>
        <Text style={styles.tileChar}>{item.char}</Text>
        <Text numberOfLines={1} style={styles.tileCaption}>{item.meaning}</Text>
      </Pressable>)}
    </View> : <View style={[styles.doneBox, { backgroundColor: palette.tile, borderColor: palette.tileBorder }]}><Ionicons name="checkmark-circle" size={20} color={palette.lime} /><Text style={styles.doneText}>{today.level} o‘rganildi</Text></View>}
    {level ? <Meter value={level.learned} total={level.total} left={`${level.learned} / ${level.total}`} right={today.newChars.length ? `${today.newChars.length} ta yangi` : 'Takrorlash'} /> : null}
  </MiniCard>;
}

const PRACTICE: { key: 'dailyTestCount' | 'dailyMatchCount' | 'dailyWriteCount'; type: 'TEST' | 'MATCH' | 'WRITE'; label: string; icon: ComponentProps<typeof Ionicons>['name'] }[] = [
  { key: 'dailyTestCount', type: 'TEST', label: 'Test', icon: 'list' },
  { key: 'dailyMatchCount', type: 'MATCH', label: 'Juftlik', icon: 'git-compare' },
  { key: 'dailyWriteCount', type: 'WRITE', label: 'Yozish', icon: 'create' },
];

/**
 * "Kunlik mashq": the three daily goals (one finished test, match and writing
 * game each), as tiles that open that game.
 */
export function DailyPracticeCard({ counts }: { counts: Partial<Record<(typeof PRACTICE)[number]['key'], number>> }) {
  const { colors, styles } = useTheme(createStyles);
  const palette = homePalette(colors);
  const done = PRACTICE.filter(item => (counts[item.key] ?? 0) > 0).length;
  return <MiniCard title="Kunlik mashq" badge={`${done} / 3`} label={`Kunlik mashq: ${done} / 3 bajarildi. O‘yinlarni ochish`} onPress={() => router.push('/games')}>
    <View style={styles.tiles}>
      {PRACTICE.map(item => {
        const finished = (counts[item.key] ?? 0) > 0;
        return <Pressable key={item.key} accessibilityRole="button" accessibilityLabel={`${item.label}${finished ? ', bajarildi' : ''}`} onPress={() => router.push({ pathname: '/game/[type]', params: { type: item.type } })} style={({ pressed }) => [styles.tile, finished ? { backgroundColor: palette.lime, borderColor: palette.lime } : { backgroundColor: palette.tile, borderColor: palette.tileBorder }, pressed && styles.pressed]}>
          <Ionicons name={finished ? 'checkmark' : `${item.icon}-outline` as ComponentProps<typeof Ionicons>['name']} size={22} color={finished ? palette.onLime : colors.text} />
          <Text numberOfLines={1} style={[styles.tileCaption, finished && { color: palette.onLime }]}>{item.label}</Text>
        </Pressable>;
      })}
    </View>
    <Meter value={done} total={3} left="Kunlik maqsad" right={done === 3 ? 'Bajarildi' : `${3 - done} ta qoldi`} />
  </MiniCard>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  card: { flex: 1, minWidth: 0, borderRadius: 22, borderWidth: 1, padding: 14, gap: 12, shadowOffset: { width: 0, height: 6 }, shadowRadius: 16, elevation: 2 },
  pressed: { opacity: 0.75 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  title: { flexShrink: 1, color: colors.text, fontSize: 14, fontWeight: '900' },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 7, borderWidth: 1 },
  badgeText: { fontSize: 11, fontWeight: '900' },
  tiles: { flexDirection: 'row', gap: 6 },
  tile: { flex: 1, height: 58, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 1, paddingHorizontal: 2 },
  tileChar: { color: colors.text, fontSize: 23, lineHeight: 27, fontWeight: '600' },
  tileCaption: { color: colors.secondary, fontSize: 9, fontWeight: '700', maxWidth: '100%' },
  doneBox: { height: 58, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  doneText: { color: colors.text, fontSize: 12, fontWeight: '800' },
  meter: { gap: 6 },
  meterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  meterLeft: { color: colors.secondary, fontSize: 11, fontWeight: '800' },
  meterRight: { flexShrink: 1, fontSize: 11, fontWeight: '800' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
