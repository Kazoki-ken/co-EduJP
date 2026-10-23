import Ionicons from '@expo/vector-icons/Ionicons';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, type ThemeColors } from '../lib/theme';

export interface TourRect { x: number; y: number; width: number; height: number }
export interface TourStep { key: string; title: string; description: string }

export function AppTour({ visible, steps, index, target, busy, error, onBack, onNext, onSkip }: {
  visible: boolean;
  steps: TourStep[];
  index: number;
  target: TourRect | null;
  busy: boolean;
  error: string;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
}) {
  const { colors, styles } = useTheme(createStyles);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const step = steps[index];
  if (!step) return null;

  const cardHeight = error ? 254 : 224;
  const above = target && target.y > height * 0.53;
  const cardTop = target
    ? above
      ? Math.max(insets.top + 12, target.y - cardHeight - 18)
      : Math.min(height - insets.bottom - cardHeight - 14, target.y + target.height + 18)
    : Math.max(insets.top + 12, (height - cardHeight) / 2);
  const x = target ? Math.max(0, Math.min(width, target.x)) : 0;
  const y = target ? Math.max(0, Math.min(height, target.y)) : 0;
  const w = target ? Math.max(0, Math.min(width - x, target.width)) : 0;
  const h = target ? Math.max(0, Math.min(height - y, target.height)) : 0;

  return <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onSkip}>
    <View style={styles.root} accessibilityViewIsModal>
      {target ? <>
        <View style={[styles.shade, { top: 0, left: 0, right: 0, height: y }]} />
        <View style={[styles.shade, { top: y, left: 0, width: x, height: h }]} />
        <View style={[styles.shade, { top: y, left: x + w, right: 0, height: h }]} />
        <View style={[styles.shade, { top: y + h, left: 0, right: 0, bottom: 0 }]} />
        <View pointerEvents="none" style={[styles.focus, { left: x, top: y, width: w, height: h }]} />
      </> : <View style={[styles.shade, StyleSheet.absoluteFill]} />}
      <View style={[styles.card, { top: cardTop, maxWidth: Math.min(370, width - 28) }]}>
        <View style={styles.header}><Text style={styles.step}>{index + 1} / {steps.length}</Text><Pressable accessibilityRole="button" accessibilityLabel="Tanishtiruvni o‘tkazib yuborish" disabled={busy} onPress={onSkip}><Text style={styles.skip}>O‘tkazib yuborish</Text></Pressable></View>
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.description}>{step.description}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={styles.footer}>
          <Pressable accessibilityRole="button" accessibilityLabel="Oldingi tushuntirish" disabled={index === 0 || busy} onPress={onBack} style={[styles.back, index === 0 && styles.disabled]}><Ionicons name="arrow-back" size={19} color={colors.secondary} /></Pressable>
          <View style={styles.dots}>{steps.map((item, dot) => <View key={item.key} style={[styles.dot, dot === index && styles.dotActive]} />)}</View>
          <Pressable accessibilityRole="button" disabled={busy} onPress={onNext} style={[styles.next, busy && styles.disabled]}><Text style={styles.nextText}>{index === steps.length - 1 ? 'Tushundim' : 'Keyingi'}</Text><Ionicons name={index === steps.length - 1 ? 'checkmark' : 'arrow-forward'} size={17} color={colors.onPrimary} /></Pressable>
        </View>
      </View>
    </View>
  </Modal>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  shade: { position: 'absolute', backgroundColor: 'rgba(8,7,9,0.73)' },
  focus: { position: 'absolute', borderWidth: 2, borderColor: colors.primary, borderRadius: 19, shadowColor: colors.primary, shadowOpacity: 0.45, shadowRadius: 12, elevation: 8 },
  card: { position: 'absolute', left: 14, right: 14, alignSelf: 'center', padding: 19, borderRadius: 21, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary, shadowColor: '#000', shadowOpacity: 0.35, shadowOffset: { width: 0, height: 14 }, shadowRadius: 26, elevation: 15 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  step: { fontSize: 12, color: colors.primary, fontWeight: '900' },
  skip: { color: colors.muted, fontWeight: '700', fontSize: 12, padding: 4 },
  title: { color: colors.text, fontWeight: '900', fontSize: 21 },
  description: { color: colors.secondary, lineHeight: 21, fontSize: 14, marginTop: 7 },
  error: { color: colors.danger, fontSize: 12, marginTop: 9 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 18 },
  back: { width: 43, height: 43, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },
  dots: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5 },
  dot: { width: 5, height: 5, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { width: 17, backgroundColor: colors.primary },
  next: { height: 43, borderRadius: 12, backgroundColor: colors.primary, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  nextText: { color: colors.onPrimary, fontSize: 13, fontWeight: '800' },
});
