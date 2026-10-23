import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useTheme, type ThemeColors } from '../../lib/theme';

export function GameProgressBar({ completed, total, height = 8 }: { completed: number; total: number; height?: number }) {
  const { styles } = useTheme(createStyles);
  const fill = useRef(new Animated.Value(0)).current;
  const [trackWidth, setTrackWidth] = useState(0);
  const fraction = total > 0 ? Math.min(1, Math.max(0, completed / total)) : 0;

  useEffect(() => {
    const animation = Animated.timing(fill, {
      toValue: fraction,
      duration: 800,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [fill, fraction]);

  return <View
    style={[styles.track, { height }]}
    onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
    accessibilityRole="progressbar"
    accessibilityValue={{ min: 0, max: total, now: Math.min(completed, total) }}
  >
    <Animated.View style={[styles.fill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: [0, trackWidth] }) }]} />
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  track: { flex: 1, borderRadius: 99, backgroundColor: colors.surfaceSoft, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 99, backgroundColor: colors.primary },
});
