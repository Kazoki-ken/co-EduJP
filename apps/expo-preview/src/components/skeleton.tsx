import { LinearGradient } from 'expo-linear-gradient';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { useTheme } from '../lib/theme';

/** Width of the light band that sweeps across the placeholders. */
const BAND = 180;
const SWEEP_MS = 1500;

interface Shimmer { progress: SharedValue<number>; reduced: boolean; register: () => () => void }
const ShimmerContext = createContext<Shimmer | null>(null);

/**
 * One clock for every placeholder below it, so a single band sweeps the whole
 * screen from left to right (each block offsets the band by its own x), as in
 * the Facebook and LinkedIn feeds. It runs only while a block is mounted.
 * With "reduce motion" on, the blocks pulse gently instead.
 */
export function ShimmerProvider({ children }: { children: ReactNode }) {
  const progress = useSharedValue(0);
  const reduced = useReducedMotion();
  const mounted = useRef(0);

  const register = useCallback(() => {
    mounted.current += 1;
    if (mounted.current === 1) {
      progress.set(0);
      progress.set(reduced
        ? withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true)
        : withRepeat(withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.cubic) }), -1, false));
    }
    return () => {
      mounted.current -= 1;
      if (mounted.current === 0) cancelAnimation(progress);
    };
  }, [progress, reduced]);

  useEffect(() => () => cancelAnimation(progress), [progress]);
  const value = useMemo(() => ({ progress, reduced, register }), [progress, reduced, register]);
  return <ShimmerContext.Provider value={value}>{children}</ShimmerContext.Provider>;
}

export function skeletonColors(mode: 'light' | 'dark') {
  return mode === 'dark'
    ? { base: 'rgba(255,255,255,0.055)', band: ['rgba(255,255,255,0)', 'rgba(255,255,255,0.075)', 'rgba(255,255,255,0)'] as const }
    : { base: '#ECEEE6', band: ['rgba(255,255,255,0)', 'rgba(255,255,255,0.85)', 'rgba(255,255,255,0)'] as const };
}

/** A grey placeholder the size of the content it stands for. Must sit inside a ShimmerProvider. */
export function SkeletonBlock({ width = '100%', height, radius = 10, style }: { width?: DimensionValue; height: DimensionValue; radius?: number; style?: StyleProp<ViewStyle> }) {
  const shimmer = useContext(ShimmerContext);
  const { mode } = useTheme();
  const palette = skeletonColors(mode);
  const { width: screenWidth } = useWindowDimensions();
  const node = useRef<View>(null);
  const left = useSharedValue(0);
  const idle = useSharedValue(1);
  // Worklets capture only shared values, never the context object.
  const progress = shimmer?.progress ?? idle;
  const register = shimmer?.register;
  useEffect(() => register?.(), [register]);

  const bandStyle = useAnimatedStyle(() => {
    return { transform: [{ translateX: -BAND - left.value + progress.value * (screenWidth + BAND * 2) }] };
  });
  const pulseStyle = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * progress.value }));

  return <View
    ref={node}
    accessible={false}
    importantForAccessibility="no-hide-descendants"
    onLayout={() => node.current?.measureInWindow(x => left.set(x))}
    style={[{ width, height, borderRadius: radius, overflow: 'hidden' }, style]}
  >
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: palette.base }, shimmer?.reduced ? pulseStyle : null]} />
    {shimmer && !shimmer.reduced ? <Animated.View pointerEvents="none" style={[styles.band, bandStyle]}>
      <LinearGradient colors={palette.band} start={{ x: 0, y: 0.35 }} end={{ x: 1, y: 0.65 }} style={StyleSheet.absoluteFill} />
    </Animated.View> : null}
  </View>;
}

const styles = StyleSheet.create({
  band: { position: 'absolute', top: 0, bottom: 0, left: 0, width: BAND },
});
