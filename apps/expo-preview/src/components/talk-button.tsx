import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import type { CallPhase } from '../lib/use-sensei-call';
import { useTheme, type ThemeColors } from '../lib/theme';

/**
 * The call's one control: tap to speak, tap again to send. It stays locked
 * while the AI is thinking or speaking, so the two sides take turns.
 */
export function TalkButton({ phase, level, onPress }: { phase: CallPhase; level: number; onPress: () => void }) {
  const { colors, styles } = useTheme(createStyles);
  const ring = useRef(new Animated.Value(0)).current;
  const listening = phase === 'listening', ready = phase === 'ready';
  const enabled = listening || ready;
  useEffect(() => { Animated.timing(ring, { toValue: listening ? level : 0, duration: 120, useNativeDriver: true }).start(); }, [level, listening, ring]);
  const label = listening ? 'Yuborish' : ready ? 'Gapirish' : phase === 'speaking' ? 'Tinglang…' : 'Kuting…';
  return <View style={styles.wrap}>
    <View style={styles.stage}>
      {listening ? <Animated.View pointerEvents="none" style={[styles.ring, { backgroundColor: `${colors.danger}30`, transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }) }] }]} /> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={listening ? 'Gapni yuborish' : 'Gapirishni boshlash'} accessibilityState={{ disabled: !enabled }} disabled={!enabled} onPress={onPress}
        style={({ pressed }) => [styles.button, { backgroundColor: listening ? colors.danger : ready ? colors.primary : colors.surfaceSoft }, pressed && { transform: [{ scale: 0.94 }] }]}>
        <Ionicons name={listening ? 'send' : 'mic'} size={30} color={enabled ? (listening ? '#fff' : colors.onPrimary) : colors.muted} style={listening ? { marginLeft: 4 } : null} />
      </Pressable>
    </View>
    <Text style={[styles.label, !enabled && { color: colors.muted }]}>{label}</Text>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  wrap: { alignItems: 'center', gap: 6 },
  stage: { width: 92, height: 92, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 84, height: 84, borderRadius: 42 },
  button: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.18, shadowOffset: { width: 0, height: 6 }, shadowRadius: 12, elevation: 4 },
  label: { color: colors.text, fontSize: 13, fontWeight: '800' },
});
