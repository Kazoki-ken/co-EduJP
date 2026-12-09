import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import type { WeeklyActivity } from '../../lib/home-data';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { homePalette, type HomePalette } from './palette';

const DAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];
const DAY_NAMES = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'];
const BAR_TRACK = 52;

function DayChip({ index, active, today, future, palette }: { index: number; active: boolean; today: boolean; future: boolean; palette: HomePalette }) {
  const { styles } = useTheme(createStyles);
  const shade = Math.round((index * (palette.steps.length - 1)) / 6);
  const state = active ? 'faol' : future ? 'hali oldinda' : today ? 'bugun, hali mashq qilinmadi' : 'mashq qilinmagan';
  return <View accessible accessibilityLabel={`${DAY_NAMES[index]}: ${state}`} style={styles.day}>
    <View style={[
      styles.chip,
      active ? { backgroundColor: palette.steps[shade], borderColor: palette.steps[shade] } : { backgroundColor: palette.tile, borderColor: palette.tileBorder },
      today && [styles.today, { borderColor: palette.lime, shadowColor: palette.lime }],
      today && !active && { backgroundColor: palette.limeSoft },
      future && styles.future,
    ]}>
      {active ? <Ionicons name="checkmark" size={15} color={palette.stepText[shade]} />
        : today ? <View style={[styles.todayDot, { backgroundColor: palette.lime, shadowColor: palette.lime }]} /> : null}
    </View>
    <Text style={[styles.dayLabel, today && { color: palette.limeText, fontWeight: '900' }]}>{DAYS[index]}</Text>
  </View>;
}

function SrsBar({ index, count, max, palette }: { index: number; count: number; max: number; palette: HomePalette }) {
  const { styles } = useTheme(createStyles);
  const reduced = useReducedMotion();
  const target = count > 0 ? Math.max(8, (count / Math.max(1, max)) * BAR_TRACK) : 0;
  const height = useSharedValue(reduced ? target : 0);
  useEffect(() => {
    height.set(reduced ? target : withDelay(index * 70, withTiming(target, { duration: 650, easing: Easing.out(Easing.cubic) })));
  }, [height, index, reduced, target]);
  const fill = useAnimatedStyle(() => ({ height: height.value }));
  return <View accessible accessibilityLabel={`D${index + 1} bosqich: ${count} ta so‘z`} style={styles.barColumn}>
    <Text style={styles.barCount}>{count}</Text>
    <View style={[styles.barTrack, { backgroundColor: palette.track }]}>
      <Animated.View style={[styles.barFill, { backgroundColor: palette.steps[index] }, fill]} />
    </View>
    <Text style={styles.barLabel}>D{index + 1}</Text>
  </View>;
}

/**
 * "Haftalik faollik": this week's days with a finished game, then how the
 * saved words spread over the five spaced-repetition steps (D1 new → D5 learned).
 */
export function WeeklyActivityCard({ activity, totalSaved, levelBreakdown }: { activity: WeeklyActivity | null; totalSaved: number; levelBreakdown: { level: number; count: number }[] }) {
  const { colors, styles } = useTheme(createStyles);
  const palette = homePalette(colors);
  const counts = [1, 2, 3, 4, 5].map(level => Math.max(0, levelBreakdown.find(item => item.level === level)?.count ?? 0));
  const max = Math.max(...counts);
  const todayIndex = activity?.todayIndex ?? (new Date().getDay() + 6) % 7;

  return <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder, shadowColor: palette.shadow, shadowOpacity: palette.shadowOpacity * 0.6 }]}>
    <View style={styles.head}>
      <Text style={styles.title}>Haftalik faollik</Text>
      <View style={[styles.badge, { borderColor: palette.lime, backgroundColor: palette.limeSoft }]}>
        <Text style={[styles.badgeText, { color: palette.limeText }]}>{activity ? activity.activeDays : '–'} / 7 kun</Text>
      </View>
    </View>
    <View style={styles.week}>
      {DAYS.map((_, index) => <DayChip key={index} index={index} palette={palette}
        active={!!activity?.week[index]?.active} today={index === todayIndex} future={index > todayIndex} />)}
    </View>

    <View style={[styles.divider, { backgroundColor: palette.divider }]} />

    <View style={styles.head}>
      <Text style={styles.subtitle}>SRS xotira taqsimoti</Text>
      <Text style={styles.total}>{totalSaved} so‘z</Text>
    </View>
    <View style={styles.bars}>
      {counts.map((count, index) => <SrsBar key={index} index={index} count={count} max={max} palette={palette} />)}
    </View>
    <Text style={styles.legend}>{totalSaved === 0 ? 'So‘z saqlang va D1 bosqichdan boshlang.' : 'D1 — yangi so‘z · D5 — o‘zlashtirilgan'}</Text>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  card: { borderRadius: 24, borderWidth: 1, padding: 18, gap: 14, shadowOffset: { width: 0, height: 8 }, shadowRadius: 18, elevation: 2 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { color: colors.text, fontSize: 17, fontWeight: '900' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9, borderWidth: 1 },
  badgeText: { fontSize: 12, fontWeight: '900' },
  week: { flexDirection: 'row', gap: 7 },
  day: { flex: 1, alignItems: 'center', gap: 6 },
  chip: { alignSelf: 'stretch', height: 36, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 2, shadowOpacity: 0.45, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 3 },
  todayDot: { width: 9, height: 9, borderRadius: 5, shadowOpacity: 0.9, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } },
  future: { opacity: 0.5 },
  dayLabel: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  divider: { height: 1, marginVertical: 2 },
  subtitle: { color: colors.secondary, fontSize: 13, fontWeight: '700' },
  total: { color: colors.text, fontSize: 15, fontWeight: '900' },
  bars: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  barColumn: { flex: 1, alignItems: 'center', gap: 6 },
  barCount: { color: colors.text, fontSize: 13, fontWeight: '900' },
  barTrack: { alignSelf: 'stretch', height: BAR_TRACK, borderRadius: 8, overflow: 'hidden', justifyContent: 'flex-end' },
  barFill: { borderRadius: 8 },
  barLabel: { color: colors.muted, fontSize: 10, fontWeight: '700' },
  legend: { color: colors.muted, fontSize: 10, textAlign: 'center' },
});
