import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { AppBackground } from '../app-background';
import { ShimmerProvider, SkeletonBlock } from '../skeleton';
import { homePalette } from './palette';

/** The real card's frame (glass, border, radius) with placeholders inside. */
function Frame({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, styles } = useTheme(createStyles);
  const palette = homePalette(colors);
  return <View style={[styles.frame, { backgroundColor: palette.card, borderColor: palette.cardBorder }, style]}>{children}</View>;
}

export function HomePlanSkeleton() {
  const { styles } = useTheme(createStyles);
  return <Frame style={styles.plan}>
    <SkeletonBlock width={108} height={108} radius={54} />
    <View style={styles.planBody}>
      <SkeletonBlock width={92} height={12} radius={6} />
      <SkeletonBlock width="85%" height={22} radius={8} />
      <SkeletonBlock width="60%" height={12} radius={6} />
      <SkeletonBlock width={118} height={40} radius={20} style={styles.planButton} />
    </View>
  </Frame>;
}

export function HomeMiniSkeleton() {
  const { styles } = useTheme(createStyles);
  return <Frame style={styles.mini}>
    <View style={styles.row}><SkeletonBlock width="55%" height={14} radius={7} /><SkeletonBlock width={30} height={18} radius={7} /></View>
    <View style={styles.tiles}>{[0, 1, 2].map(i => <SkeletonBlock key={i} width="31%" height={58} radius={12} />)}</View>
    <SkeletonBlock height={6} radius={3} />
  </Frame>;
}

export function HomeWeeklySkeleton() {
  const { styles } = useTheme(createStyles);
  return <Frame style={styles.weekly}>
    <View style={styles.row}><SkeletonBlock width={140} height={16} radius={8} /><SkeletonBlock width={66} height={24} radius={9} /></View>
    <View style={styles.week}>{Array.from({ length: 7 }, (_, i) => <SkeletonBlock key={i} width="12%" height={36} radius={10} />)}</View>
    <SkeletonBlock width={160} height={12} radius={6} style={styles.gap} />
    <View style={styles.week}>{Array.from({ length: 5 }, (_, i) => <SkeletonBlock key={i} width="18%" height={52} radius={8} />)}</View>
  </Frame>;
}

/**
 * The whole home screen as placeholders, shown while the account is restored
 * on start (instead of a spinner): the layout is there at once and the real
 * screen fills it in.
 */
export function HomeScreenSkeleton() {
  const { styles } = useTheme(createStyles);
  return <SafeAreaView edges={['top']} style={styles.root}>
    <AppBackground />
    <ShimmerProvider>
      <ScrollView scrollEnabled={false} contentContainerStyle={styles.content}>
        <View style={styles.row}>
          <SkeletonBlock height={48} radius={24} style={styles.flex} />
          <SkeletonBlock width={48} height={32} radius={16} />
          <SkeletonBlock width={48} height={48} radius={24} />
        </View>
        <View style={styles.greeting}><SkeletonBlock width={170} height={26} radius={8} /><SkeletonBlock width={120} height={26} radius={8} /></View>
        <HomePlanSkeleton />
        <View style={styles.minis}><HomeMiniSkeleton /><HomeMiniSkeleton /></View>
        <SkeletonBlock width={120} height={16} radius={8} />
        <View style={styles.grid}>{Array.from({ length: 8 }, (_, i) => <SkeletonBlock key={i} width="22%" height={78} radius={15} />)}</View>
      </ScrollView>
    </ShimmerProvider>
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 120, gap: 20 },
  flex: { flex: 1 },
  frame: { borderRadius: 22, borderWidth: 1, padding: 16 },
  plan: { minHeight: 156, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 18 },
  planBody: { flex: 1, gap: 8 },
  planButton: { marginTop: 4 },
  mini: { flex: 1, gap: 12, padding: 14 },
  weekly: { borderRadius: 24, gap: 14, padding: 18 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  tiles: { flexDirection: 'row', justifyContent: 'space-between' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  gap: { marginTop: 6 },
  greeting: { gap: 8 },
  minis: { flexDirection: 'row', gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
});
