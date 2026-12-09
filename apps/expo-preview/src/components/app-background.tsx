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
    {mode === 'light' && !premium && <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id={`${id}-matcha`} x1={0} y1={0} x2={0} y2={height} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#EAF3D8" /><Stop offset="0.32" stopColor="#F7FAF0" /><Stop offset="1" stopColor="#FFFFFF" /></LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id}-matcha)`} />
      <Bamboo id={id} x={width - 375} />
      {/* Two soft matcha circles. */}
      <Circle cx={40} cy={height * 0.54} r={80} fill="#E3EFC9" opacity={0.45} />
      <Circle cx={width - 30} cy={height * 0.76} r={60} fill="#E3EFC9" opacity={0.45} />
    </Svg>}
  </View>;
}

/** One bamboo leaf pointing right from its stem: x, y, angle in degrees, length scale, opacity. */
const LEAVES: [number, number, number, number, number][] = [
  [334, 40, 160, 1, 0.9], [334, 40, 196, 0.8, 0.8], [342, 95, 150, 1.15, 0.85], [342, 95, 128, 0.75, 0.75],
  [334, 150, 168, 0.95, 0.8], [358, 30, 205, 0.7, 0.7], [358, 80, 170, 0.85, 0.75], [366, 80, 25, 0.6, 0.6],
];
const LEAF = 'M0 0 C 14 -6, 38 -5, 58 2 C 38 7, 15 6, 0 0z';

/** Day theme: two bamboo stalks with nodes and leaves in the top-right corner, drawn on a 375-wide frame. */
function Bamboo({ id, x }: { id: string; x: number }) {
  const stalk = (cx: number, w: number, top: number, bottom: number, nodes: number[], key: string) => <G key={key}>
    <Rect x={cx - w / 2} y={top} width={w} height={bottom - top} rx={w / 2} fill={`url(#${id}-stalk)`} />
    {nodes.map(y => <G key={y}>
      <Rect x={cx - w / 2 - 1} y={y - 1.5} width={w + 2} height={3} rx={1.5} fill="#8FB45A" />
      <Path d={`M${cx - w / 2 + 1.5} ${y + 3}h${w - 3}`} stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={1} />
    </G>)}
  </G>;
  return <G transform={`translate(${x} 0)`}>
    <Defs>
      <LinearGradient id={`${id}-stalk`} x1={0} y1={0} x2={1} y2={0}><Stop offset="0" stopColor="#A9C878" /><Stop offset="0.45" stopColor="#CFE3A6" /><Stop offset="1" stopColor="#9BBE68" /></LinearGradient>
      <LinearGradient id={`${id}-leaf`} x1={0} y1={0} x2={1} y2={0}><Stop offset="0" stopColor="#8DB35A" /><Stop offset="1" stopColor="#C4DC98" /></LinearGradient>
    </Defs>
    <G opacity={0.75}>
      {stalk(342, 9, -10, 205, [40, 95, 150], 'a')}
      {stalk(362, 6, -10, 128, [30, 80], 'b')}
      {LEAVES.map(([lx, ly, angle, scale, opacity], index) => <G key={index} transform={`translate(${lx} ${ly}) rotate(${angle}) scale(${scale})`} opacity={opacity}>
        <Path d={LEAF} fill={`url(#${id}-leaf)`} />
        <Path d="M2 0.5 C 20 0, 38 0.5, 54 2" stroke="#7CA24A" strokeOpacity={0.5} strokeWidth={0.8} fill="none" />
      </G>)}
    </G>
  </G>;
}

const createStyles =(colors: ThemeColors) => StyleSheet.create({ background: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden', backgroundColor: colors.background } });
