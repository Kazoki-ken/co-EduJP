import { LinearGradient } from 'expo-linear-gradient';
import { Animated, StyleSheet, View } from 'react-native';
import { shade } from '../lib/companions';

function lighten(hex: string, amount: number) {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift: number) => Math.round(((value >> shift) & 255) + (255 - ((value >> shift) & 255)) * amount);
  return `#${[16, 8, 0].map(s => channel(s).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * A companion character: a glossy ball with two eyes, tinted with the character's colour.
 * `pulse` (0…1) breathes the ball and its rings; the whole thing takes size × 1.6 of room.
 * `rings: false` drops the soft halo rings for small avatars.
 */
export function CompanionOrb({ color, size, pulse, rings = true }: { color: string; size: number; pulse: Animated.Value; rings?: boolean }) {
  const eye = { width: size * 0.085, height: size * 0.2, borderRadius: size * 0.05 };
  const box = rings ? size * 1.6 : size;
  return <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
    {rings ? [1.55, 1.32, 1.14].map((scale, i) => <Animated.View key={scale} pointerEvents="none" style={{ position: 'absolute', width: size * scale, height: size * scale, borderRadius: size * scale / 2, backgroundColor: color, opacity: [0.05, 0.08, 0.12][i], transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06 + i * 0.02] }) }] }} />) : null}
    <Animated.View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }] }}>
      <LinearGradient colors={[lighten(color, 0.55), lighten(color, 0.15), color, shade(color, 0.18)]} locations={[0, 0.35, 0.55, 1]} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={['rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']} start={{ x: 0.3, y: 0 }} end={{ x: 0.5, y: 0.45 }} style={StyleSheet.absoluteFill} />
      {/* Two eyes placed symmetrically around the ball's centre, looking straight ahead. */}
      {[0.4, 0.6].map(centre => <View key={centre} style={[eye, { position: 'absolute', left: size * centre - eye.width / 2, top: size * 0.42 - eye.height / 2, backgroundColor: '#111' }]}>
        <View style={{ position: 'absolute', top: eye.height * 0.14, left: eye.width * 0.22, width: eye.width * 0.55, height: eye.width * 0.55, borderRadius: eye.width, backgroundColor: '#fff' }} />
      </View>)}
    </Animated.View>
  </View>;
}
