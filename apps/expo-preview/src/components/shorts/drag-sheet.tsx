import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVideoTheme, type VideoPalette } from './palette';

/**
 * The bottom sheet of the Darslar boards («3 · So'zni bosish»): the paused
 * video stays behind, dimmed, and the sheet slides up from the bottom. It
 * follows the finger: pulled down far enough (or flicked) it closes; let go
 * sooner and it springs back.
 */
export function DragSheet({ visible, onClose, reduceMotion, label, backdrop, header, top, children }: {
  visible: boolean; onClose: () => void; reduceMotion: boolean; label: string;
  /**
   * Where the dimmed part starts (screen y). Above it nothing is covered:
   * the YouTube player and the line under it stay as they are (design «Uzun 6»).
   */
  top?: number;
  /** Drawn over the dimmed video, above the sheet (the paused line). */
  backdrop?: ReactNode;
  /** Sits under the handle and drags with it. */
  header?: ReactNode;
  children: ReactNode;
}) {
  const { styles } = useVideoTheme(createStyles);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  /** 0 = open, the sheet's height = hidden below the screen. */
  const offset = useRef(new Animated.Value(height)).current;
  const sheetHeight = useRef(height);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const settle = (to: number, done?: () => void) => {
    if (reduceMotion) { offset.setValue(to); done?.(); return; }
    Animated.spring(offset, { toValue: to, useNativeDriver: true, damping: 26, stiffness: 260, mass: 0.9 }).start(() => done?.());
  };
  const hide = (done?: () => void) => {
    if (reduceMotion) { offset.setValue(sheetHeight.current); done?.(); return; }
    Animated.timing(offset, { toValue: sheetHeight.current + 40, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => done?.());
  };

  useEffect(() => {
    if (visible) { setMounted(true); offset.setValue(sheetHeight.current); requestAnimationFrame(() => settle(0)); }
    else if (mounted) hide(() => setMounted(false));
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps -- opens and closes on `visible` only

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
    // Upwards it only gives a little, like a rubber band.
    onPanResponderMove: (_, g) => offset.setValue(g.dy < 0 ? g.dy / 5 : g.dy),
    onPanResponderRelease: (_, g) => {
      if (g.dy > Math.min(140, sheetHeight.current * 0.3) || g.vy > 1.1) hide(() => closeRef.current());
      else settle(0);
    },
    onPanResponderTerminate: () => settle(0),
  })).current;

  if (!mounted) return null;
  const dim = offset.interpolate({ inputRange: [0, Math.max(1, sheetHeight.current)], outputRange: [1, 0], extrapolate: 'clamp' });
  const close = () => hide(() => closeRef.current());

  return <Modal visible transparent animationType="none" onRequestClose={close} statusBarTranslucent>
    <Animated.View style={[styles.backdrop, top != null && { top }, { opacity: dim }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Videoga qaytish" onPress={close} style={StyleSheet.absoluteFill}>
        <View pointerEvents="none" style={{ paddingTop: insets.top + 110 }}>{backdrop}</View>
      </Pressable>
    </Animated.View>
    <Animated.View accessibilityViewIsModal role="dialog" aria-label={label}
      onLayout={event => { sheetHeight.current = event.nativeEvent.layout.height; }}
      style={[styles.sheet, { paddingBottom: 20 + insets.bottom, maxHeight: top != null ? Math.max(260, height - top - 14) : height * 0.78, transform: [{ translateY: offset }] }]}>
      <View {...pan.panHandlers} style={styles.grab}>
        <View style={styles.handle} />
        {header}
      </View>
      <View style={{ flexShrink: 1 }}>{children}</View>
      {/* Filled below the sheet, so pulling it up never shows the video under its edge. */}
      <View pointerEvents="none" style={styles.below} />
    </Animated.View>
  </Modal>;
}

const createStyles = (D: VideoPalette) => StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(22,21,20,0.62)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', maxWidth: 560, alignSelf: 'center', backgroundColor: D.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1, borderColor: D.border, paddingHorizontal: 20 },
  grab: { paddingTop: 12, paddingBottom: 16, userSelect: 'none' },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: D.border },
  below: { position: 'absolute', left: 0, right: 0, top: '100%', height: 1000, backgroundColor: D.surface },
});
