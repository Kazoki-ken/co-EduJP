import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useTheme, type ThemeColors } from '../lib/theme';

export function MasteryStats({ totalSaved, levelBreakdown }: { totalSaved: number; levelBreakdown: { level: number; count: number }[] }) {
  const { colors, styles } = useTheme(createStyles);
  const bars = useRef(Array.from({ length: 5 }, () => new Animated.Value(0))).current;
  const entrance = useRef(new Animated.Value(0)).current;
  const counts = [1, 2, 3, 4, 5].map(level => Math.max(0, levelBreakdown.find(item => item.level === level)?.count ?? 0));
  const countsKey = counts.join(',');

  useFocusEffect(useCallback(() => {
    let active = true;
    let animation: Animated.CompositeAnimation | undefined;
    entrance.setValue(0);
    bars.forEach(bar => bar.setValue(0));
    void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (!active) return;
      const values = countsKey.split(',').map(Number);
      const maximum = Math.max(1, ...values);
      if (reduced) {
        entrance.setValue(1);
        bars.forEach((bar, index) => bar.setValue(values[index] > 0 ? Math.max(0.08, values[index] / maximum) : 0));
        return;
      }
      animation = Animated.parallel([
        Animated.timing(entrance, { toValue: 1, duration: 320, useNativeDriver: true }),
        Animated.stagger(65, bars.map((bar, index) => Animated.timing(bar, {
          toValue: values[index] > 0 ? Math.max(0.08, values[index] / maximum) : 0, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: false,
        }))),
      ]);
      animation.start();
    }).catch(() => {
      if (!active) return;
      entrance.setValue(1);
      const values = countsKey.split(',').map(Number);
      const maximum = Math.max(1, ...values);
      bars.forEach((bar, index) => bar.setValue(values[index] > 0 ? Math.max(0.08, values[index] / maximum) : 0));
    });
    return () => { active = false; animation?.stop(); };
  }, [bars, entrance, countsKey]));

  return <Animated.View style={[styles.card, { opacity: entrance, transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>
    <View style={styles.heading}>
      <View style={styles.titleRow}><Ionicons name="stats-chart-outline" size={16} color={colors.primary} /><Text style={styles.title}>O‘zlashtirish darajalari</Text></View>
      <Text style={styles.total}>{totalSaved} ta saqlangan so‘z</Text>
    </View>
    <View style={styles.chart}>
      {counts.map((count, index) => <View key={index} accessible accessibilityLabel={`${index + 1}-daraja: ${count} ta so‘z`} style={styles.column}>
        <View style={styles.track}><Animated.View style={[styles.fill, { height: bars[index].interpolate({ inputRange: [0, 1], outputRange: [0, 84] }), opacity: 0.55 + index * 0.11 }]} /></View>
        <Text style={styles.count}>{count}</Text><Text style={styles.level}>{index + 1}</Text>
      </View>)}
    </View>
    <View style={styles.legend}><Text style={styles.hint}>1 — yangi so‘z</Text><View style={styles.legendLine} /><Text style={styles.learned}>5 — o‘zlashtirilgan</Text></View>
    {totalSaved === 0 ? <Text style={styles.empty}>So‘z saqlang va ilk darajadan boshlang.</Text> : null}
  </Animated.View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 22, padding: 16, gap: 16, shadowColor: colors.primary, shadowOpacity: 0.06, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  heading: { gap: 6 }, titleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 }, title: { color: colors.text, fontWeight: '800', fontSize: 13 }, total: { color: colors.muted, fontSize: 11 },
  chart: { flexDirection: 'row', gap: 9 }, column: { flex: 1, alignItems: 'center', gap: 5 }, track: { width: '100%', height: 84, borderRadius: 12, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', justifyContent: 'flex-end' }, fill: { width: '100%', backgroundColor: colors.primary, borderRadius: 10 }, count: { color: colors.text, fontSize: 14, fontWeight: '900' }, level: { color: colors.muted, fontSize: 10 },
  legend: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }, legendLine: { width: 18, height: 1, backgroundColor: colors.border }, hint: { color: colors.muted, fontSize: 10 }, learned: { color: colors.primary, fontSize: 10, fontWeight: '700' }, empty: { color: colors.secondary, fontSize: 12, textAlign: 'center' },
});
