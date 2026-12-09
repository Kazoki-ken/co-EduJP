import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
import type { HomeProgress, WeeklyActivity } from '../../lib/home-data';
import { lightColors, useTheme, type ThemeColors } from '../../lib/theme';
import { homePalette } from './palette';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const RING = 108, STROKE = 9, R = (RING - STROKE) / 2, CIRCUMFERENCE = 2 * Math.PI * R;

function PlanRing({ value, label }: { value: number; label: string }) {
  const { colors } = useTheme();
  const palette = homePalette(colors);
  const reduced = useReducedMotion();
  const shown = useSharedValue(reduced ? value : 0);
  useEffect(() => {
    shown.set(reduced ? value : withTiming(value, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [reduced, shown, value]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: CIRCUMFERENCE * (1 - shown.value) }));
  const percent = Math.round(value * 100);

  return <View style={ringStyles.ring}>
    <Svg width={RING} height={RING}>
      <Defs>
        <SvgGradient id="plan-ring" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={palette.steps[4]} />
          <Stop offset="1" stopColor={palette.lime} />
        </SvgGradient>
      </Defs>
      <Circle cx={RING / 2} cy={RING / 2} r={R} stroke={palette.track} strokeWidth={STROKE} fill="none" />
      <AnimatedCircle
        cx={RING / 2} cy={RING / 2} r={R} stroke="url(#plan-ring)" strokeWidth={STROKE} fill="none" strokeLinecap="round"
        strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`} animatedProps={arc}
        transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
      />
    </Svg>
    <View style={ringStyles.center}>
      <Text style={[ringStyles.percent, { color: colors.text }]}>{percent}%</Text>
      <Text style={[ringStyles.label, { color: palette.limeText }]}>{label}</Text>
    </View>
  </View>;
}

const ringStyles = StyleSheet.create({
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', alignItems: 'center' },
  percent: { fontSize: 24, lineHeight: 27, fontWeight: '900', letterSpacing: -0.5 },
  label: { fontSize: 9, lineHeight: 11, fontWeight: '900', letterSpacing: 1.2 },
  scene: { position: 'absolute', right: 0, bottom: 0 },
});

/** Day theme only: Mount Fuji and a pale sun in the card's lower-right corner. */
function FujiScene() {
  return <View pointerEvents="none" style={ringStyles.scene}>
    <Svg width={210} height={80} viewBox="0 0 210 80">
      <Path d="M0 80 L70 20 Q80 12 90 20 L160 80z" fill="#DCEBC0" />
      <Path d="M60 29 L70 20 Q80 12 90 20 L100 29 L92 34 L84 28 L76 34 L68 28z" fill="#FFFFFF" />
      <Path d="M100 80 L160 38 Q168 32 176 38 L230 80z" fill="#E8F2D4" />
      <Circle cx={175} cy={20} r={11} fill="#F7D9A6" opacity={0.8} />
    </Svg>
  </View>;
}

const plural = (count: number, word: string) => `${count} ${word}`;

/**
 * "Bugungi reja": how much of today's review queue is finished. The ring is
 * done ÷ (done + still due), over words and kanji together; done counts cards
 * reviewed today that left the queue (see GET /users/me/activity).
 */
export function TodayPlanCard({ progress, kanjiDue, activity, streak, failed, onRetry }: {
  progress: HomeProgress | null;
  kanjiDue: number;
  activity: WeeklyActivity | null;
  streak: number;
  failed: boolean;
  onRetry: () => void;
}) {
  const { colors, styles } = useTheme(createStyles);
  const palette = homePalette(colors);

  if (!progress) {
    return <Pressable accessibilityRole="button" onPress={onRetry} style={[styles.card, styles.retry, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
      <Ionicons name="refresh" size={22} color={palette.limeText} />
      <Text style={styles.title}>{failed ? 'Bugungi reja yuklanmadi' : 'Bugungi reja'}</Text>
      <Text style={styles.detail}>Qayta urinish uchun bosing.</Text>
    </Pressable>;
  }

  const dueWords = progress.dueTodayCount;
  const due = dueWords + kanjiDue;
  const done = (activity?.reviewedToday.words ?? 0) + (activity?.reviewedToday.kanji ?? 0);
  const value = due + done > 0 ? done / (due + done) : progress.totalSaved > 0 ? 1 : 0;

  let title: string, detail: string, action: string, onPress: () => void;
  if (progress.totalSaved === 0 && kanjiDue === 0) {
    title = 'Birinchi so‘zlaringiz';
    detail = 'Lug‘atdan so‘z saqlang, reja shu yerda tuziladi.';
    action = 'Lug‘atga o‘tish';
    onPress = () => router.push('/dictionary');
  } else if (due > 0) {
    title = [dueWords ? plural(dueWords, 'so‘z') : null, kanjiDue ? plural(kanjiDue, 'kanji') : null].filter(Boolean).join(' · ');
    detail = done > 0 ? `${done} tasi takrorlandi, ${due} tasi qoldi` : 'takrorlash navbatida';
    action = done > 0 ? 'Davom etish' : 'Boshlash';
    onPress = dueWords > 0
      ? () => router.push({ pathname: '/game/[type]', params: { type: 'MIXED', dueOnly: 'true' } })
      : () => router.push({ pathname: '/game/[type]', params: { type: 'TEST', source: 'kanji', set: 'due', kanjiMode: 'meaning' } });
  } else {
    title = done > 0 ? 'Reja bajarildi' : 'Navbat bo‘sh';
    detail = done > 0 ? `Bugun ${done} ta karta takrorlandi` : 'Yangi takrorlashlar vaqti kelganda paydo bo‘ladi.';
    action = 'Baribir mashq qilish';
    onPress = () => router.push('/games');
  }

  return <View style={[styles.glow, { shadowColor: palette.shadow, shadowOpacity: palette.shadowOpacity }]}>
    <LinearGradient colors={[palette.heroStart, palette.heroEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, { borderColor: palette.heroBorder }]}>
      {colors === lightColors ? <FujiScene /> : null}
      <View accessible accessibilityLabel={`Bugungi reja: ${Math.round(value * 100)} foiz bajarildi`}>
        <PlanRing value={value} label="BAJARILDI" />
      </View>
      <View style={styles.body}>
        <View style={styles.tag}><View style={[styles.dot, { backgroundColor: palette.lime }]} /><Text style={[styles.tagText, { color: palette.limeText }]}>Bugungi reja</Text></View>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.title}>{title}</Text>
        <Text numberOfLines={2} style={styles.detail}>{detail}</Text>
        {streak > 0 ? <View style={styles.streak}><Ionicons name="flame" size={12} color={palette.lime} /><Text style={styles.streakText}>{streak} kunlik seriya</Text></View> : null}
        <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.button, { backgroundColor: palette.lime }, pressed && styles.pressed]}>
          <Text numberOfLines={1} style={[styles.buttonText, { color: palette.onLime }]}>{action}</Text>
          <Ionicons name="arrow-forward" size={16} color={palette.onLime} />
        </Pressable>
      </View>
    </LinearGradient>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  glow: { borderRadius: 24, shadowOffset: { width: 0, height: 10 }, shadowRadius: 24, elevation: 4, backgroundColor: colors.background },
  card: { borderRadius: 24, borderWidth: 1, padding: 18, minHeight: 156, flexDirection: 'row', alignItems: 'center', gap: 18, overflow: 'hidden' },
  retry: { flexDirection: 'column', justifyContent: 'center', gap: 6 },
  body: { flex: 1, minWidth: 0, gap: 4 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  tagText: { fontSize: 12, fontWeight: '800' },
  title: { color: colors.text, fontSize: 21, lineHeight: 26, fontWeight: '900', letterSpacing: -0.4 },
  detail: { color: colors.secondary, fontSize: 12, lineHeight: 16 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  streakText: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  button: { alignSelf: 'flex-start', marginTop: 8, minHeight: 40, paddingHorizontal: 18, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttonText: { fontSize: 14, fontWeight: '900' },
  pressed: { opacity: 0.75 },
});
