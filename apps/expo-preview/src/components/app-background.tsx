import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Mask, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme, type ThemeColors } from '../lib/theme';
import { useThemeWithPremium } from '../lib/premium-theme';

export function AppBackground({ premium = false }: { premium?: boolean } = {}) {
  const theme = useTheme(createStyles);
  const original = useThemeWithPremium();
  const { colors, mode } = premium ? original : theme;
  const styles = premium ? createStyles(colors) : theme.styles;
  const [{ width, height }, setSize] = useState({ width: 390, height: 780 });
  const id = useId().replace(/:/g, '');

  return <View testID="app-background" pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.background} onLayout={({ nativeEvent: { layout } }) => {
    if (layout.width > 0 && layout.height > 0) setSize(current => current.width === layout.width && current.height === layout.height ? current : { width: layout.width, height: layout.height });
  }}>
    {mode === 'dark' && <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <RadialGradient id={`${id}-red-glow`} cx={width * 0.96} cy={height * 0.08} r={Math.max(280, width * 0.72)} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={premium ? "#B82216" : "#81923C"} stopOpacity={0.42} /><Stop offset="0.5" stopColor={premium ? "#B82216" : "#5D692B"} stopOpacity={0.18} /><Stop offset="1" stopColor={premium ? "#B82216" : "#5D692B"} stopOpacity={0} /></RadialGradient>
        <RadialGradient id={`${id}-gold-glow`} cx={0} cy={height * 0.9} r={Math.max(300, width * 0.72)} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={premium ? "#C48200" : "#889A3F"} stopOpacity={0.16} /><Stop offset="1" stopColor={premium ? "#C48200" : "#889A3F"} stopOpacity={0} /></RadialGradient>
        <Pattern id={`${id}-wave-pattern`} width={52} height={26} patternUnits="userSpaceOnUse"><Path d="M0 26a26 26 0 0 1 52 0M6 26a20 20 0 0 1 40 0M12 26a14 14 0 0 1 28 0M18 26a8 8 0 0 1 16 0" stroke={premium ? "#B3ABA2" : "#ACB48B"} strokeWidth={0.7} strokeOpacity={0.12} fill="none" /></Pattern>
        <LinearGradient id={`${id}-pattern-fade`} x1={0} y1={height * 0.35} x2={0} y2={height} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#fff" stopOpacity={0} /><Stop offset="0.6" stopColor="#fff" stopOpacity={0.65} /><Stop offset="1" stopColor="#fff" /></LinearGradient>
        <Mask id={`${id}-pattern-mask`} x={0} y={0} width={width} height={height} maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse"><Rect width={width} height={height} fill={`url(#${id}-pattern-fade)`} /></Mask>
      </Defs>
      <Rect width={width} height={height} fill={colors.background} />
      <Rect width={width} height={height} fill={`url(#${id}-red-glow)`} />
      <Rect width={width} height={height} fill={`url(#${id}-gold-glow)`} />
      <G fill="none" stroke={colors.primary}><Circle cx={width - 22} cy={70} r={108} strokeWidth={1} strokeOpacity={0.13} /><Circle cx={width - 22} cy={70} r={131} strokeWidth={0.7} strokeOpacity={0.07} /></G>
      <Rect width={width} height={height} fill={`url(#${id}-wave-pattern)`} mask={`url(#${id}-pattern-mask)`} />
    </Svg>}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({ background: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden', backgroundColor: colors.background } });
