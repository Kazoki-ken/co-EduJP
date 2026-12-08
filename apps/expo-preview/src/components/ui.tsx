import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useRef, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { radius, useTheme, type ThemeColors, themeColor } from '../lib/theme';
import { PremiumIcon } from './premium-icon';
import { AppBackground } from './app-background';

export function Screen({ children, scroll = true, style, decorative = false }: { children: ReactNode; scroll?: boolean; style?: ViewStyle; decorative?: boolean }) {
  const { styles } = useTheme(createStyles);
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      {decorative ? <AppBackground /> : null}
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.content, style]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : <View style={[styles.flex, style]}>{children}</View>}
    </SafeAreaView>
  );
}

/**
 * The app's one round icon button: back and close on every screen and sheet,
 * and the small actions beside them (bookmark, menu). 44 pt circle with the
 * theme border, so every way out of a screen looks and sits the same.
 */
export function RoundIconButton({ icon, label, onPress, disabled = false, active = false, color, style, testID }: {
  icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void;
  disabled?: boolean; active?: boolean; color?: string; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const { colors, styles } = useTheme(createStyles);
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, selected: active }} testID={testID} hitSlop={4} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [styles.round, active && styles.roundActive, style, (pressed || disabled) && styles.roundPressed]}>
    <Ionicons name={icon} size={21} color={color ?? (active ? colors.primaryDark : colors.text)} />
  </Pressable>;
}

const leaveScreen = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Round back button (arrow). Without onPress it goes back, or home when there is nothing to go back to. */
export function BackButton({ label = 'Orqaga', onPress = leaveScreen, disabled, style }: { label?: string; onPress?: () => void; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  return <RoundIconButton icon="arrow-back" label={label} onPress={onPress} disabled={disabled} style={style} />;
}

/** Round close button (×) for full-screen flows, sheets and dialogs. Without onPress it leaves the screen. */
export function CloseButton({ label = 'Yopish', onPress = leaveScreen, disabled, style, color }: { label?: string; onPress?: () => void; disabled?: boolean; style?: StyleProp<ViewStyle>; color?: string }) {
  return <RoundIconButton icon="close" label={label} onPress={onPress} disabled={disabled} style={style} color={color} />;
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { styles } = useTheme(createStyles);
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Title({ children, subtitle }: { children: ReactNode; subtitle?: string }) {
  const { styles } = useTheme(createStyles);
  return <View style={styles.titleBlock}><Text style={styles.title}>{children}</Text>{subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}</View>;
}

export function SectionTitle({ children, action, onAction }: { children: ReactNode; action?: string; onAction?: () => void }) {
  const { styles } = useTheme(createStyles);
  return <View style={styles.sectionRow}><Text style={styles.sectionTitle}>{children}</Text>{action ? <Pressable onPress={onAction}><Text style={styles.sectionAction}>{action}</Text></Pressable> : null}</View>;
}

export function Field({ label, icon, rightAccessory, ...props }: TextInputProps & { label: string; icon?: keyof typeof Ionicons.glyphMap; rightAccessory?: ReactNode }) {
  const { colors, styles } = useTheme(createStyles);
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.fieldBox}>
        {icon ? <Ionicons name={icon} size={19} color={colors.muted} style={styles.fieldIcon} /> : null}
        <TextInput
          {...props}
          placeholderTextColor={colors.muted}
          style={[styles.fieldInput, props.style]}
          selectionColor={colors.primary}
        />
        {rightAccessory ? <View style={styles.fieldAccessory}>{rightAccessory}</View> : null}
      </View>
    </View>
  );
}

export function PrimaryButton({ title, onPress, busy = false, disabled = false, icon }: {
  title: string; onPress: () => void; busy?: boolean; disabled?: boolean; icon?: keyof typeof Ionicons.glyphMap | 'premium';
}) {
  const { colors, styles } = useTheme(createStyles);
  const scale = useRef(new Animated.Value(1)).current;
  return (
    <Animated.View style={{ transform: [{ scale }], opacity: disabled ? 0.6 : 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        disabled={disabled || busy}
        onPressIn={() => Animated.spring(scale, { toValue: 0.97, useNativeDriver: true, speed: 32 }).start()}
        onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 24 }).start()}
        onPress={() => { void Haptics.selectionAsync().catch(() => {}); onPress(); }}
      >
        <LinearGradient colors={[colors.primary, colors.primaryDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.primaryButton}>
          {busy ? <ActivityIndicator color={colors.onPrimary} /> : <>{icon === 'premium' ? <PremiumIcon size={22} color={colors.onPrimary} /> : icon ? <Ionicons name={icon} size={20} color={colors.onPrimary} /> : null}<Text style={styles.primaryButtonText}>{title}</Text></>}
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

export function GhostButton({ title, onPress, icon }: { title: string; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap }) {
  const { colors, styles } = useTheme(createStyles);
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.ghostButton, pressed && { opacity: 0.65 }]}>
    {icon ? <Ionicons name={icon} size={19} color={colors.primary} /> : null}<Text style={styles.ghostText}>{title}</Text>
  </Pressable>;
}

export function Notice({ message, tone = 'error' }: { message: string; tone?: 'error' | 'info' }) {
  const { colors, styles } = useTheme(createStyles);
  return <View style={[styles.notice, tone === 'info' && styles.noticeInfo]}><Ionicons name={tone === 'error' ? 'alert-circle-outline' : 'information-circle-outline'} size={18} color={tone === 'error' ? colors.danger : colors.accent} /><Text style={[styles.noticeText, tone === 'info' && { color: colors.accent }]}>{message}</Text></View>;
}

export function CenterState({ title, detail, icon = 'cloud-offline-outline', action, onAction, busy = false }: {
  title: string; detail?: string; icon?: keyof typeof Ionicons.glyphMap; action?: string; onAction?: () => void; busy?: boolean;
}) {
  const { colors, styles } = useTheme(createStyles);
  return <View style={styles.centerState}>
    {busy ? <ActivityIndicator size="large" color={colors.primary} /> : <Ionicons name={icon} size={43} color={colors.primary} />}
    <Text style={styles.centerTitle}>{title}</Text>
    {detail ? <Text style={styles.centerDetail}>{detail}</Text> : null}
    {action && onAction ? <GhostButton title={action} onPress={onAction} /> : null}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 32, gap: 20 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  roundActive: { borderColor: colors.primary, backgroundColor: themeColor(colors, '#3C2421') },
  roundPressed: { opacity: 0.6 },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: 18 },
  titleBlock: { gap: 5 },
  title: { fontSize: 28, color: colors.text, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: colors.secondary, lineHeight: 21 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  sectionAction: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  fieldWrap: { gap: 7 },
  fieldLabel: { fontSize: 13, color: colors.secondary, fontWeight: '700' },
  fieldBox: { minHeight: 54, borderWidth: 1, borderColor: colors.border, borderRadius: radius.small, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 },
  fieldIcon: { marginRight: 10 },
  fieldInput: { flex: 1, color: colors.text, fontSize: 16, minHeight: 52 },
  fieldAccessory: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', marginLeft: 6 },
  primaryButton: { minHeight: 54, borderRadius: radius.small, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 18 },
  primaryButtonText: { color: colors.onPrimary, fontSize: 16, fontWeight: '800' },
  ghostButton: { minHeight: 48, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.small, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  ghostText: { color: colors.accent, fontSize: 14, fontWeight: '700' },
  notice: { flexDirection: 'row', gap: 9, alignItems: 'flex-start', backgroundColor: themeColor(colors, '#3B2421'), borderWidth: 1, borderColor: themeColor(colors, '#764039'), borderRadius: radius.small, padding: 12 },
  noticeInfo: { backgroundColor: themeColor(colors, '#3B301F'), borderColor: themeColor(colors, '#756035') },
  noticeText: { color: colors.danger, lineHeight: 19, flex: 1, fontSize: 13 },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 12 },
  centerTitle: { fontSize: 18, color: colors.text, fontWeight: '800', textAlign: 'center' },
  centerDetail: { fontSize: 14, color: colors.secondary, textAlign: 'center', lineHeight: 21 },
});
