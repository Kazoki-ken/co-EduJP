import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { type ComponentProps, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FEATURES } from '../lib/features';
import { useTheme, type ThemeColors } from '../lib/theme';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];
type Props = TabBarProps & { reducedMotion: boolean };
/** The raised centre button: Darslar when it is on, else the study map (if on). */
const centreTab = FEATURES.darslar ? 'darslar' : FEATURES.studyMap ? 'lessons' : null;
const visibleTabs = ['index', 'dictionary', centreTab, 'games', 'library'].filter((name): name is string => !!name);

export function useReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (mounted) setReducedMotion(enabled);
    }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => { mounted = false; subscription.remove(); };
  }, []);
  return reducedMotion;
}

export default function IslandTabBar({ state, descriptors, navigation, reducedMotion }: Props) {
  const { colors, styles, mode } = useTheme(createStyles);
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(Keyboard.isVisible());
  const offset = useRef(new Animated.Value(0)).current;
  const visibility = useRef(new Animated.Value(1)).current;
  const previousWidth = useRef(0);
  const routes = state.routes.filter(route => visibleTabs.includes(route.name));
  const activeIndex = routes.findIndex(route => route.key === state.routes[state.index].key);
  const cellWidth = width / routes.length;
  const showIndicator = activeIndex >= 0 && routes[activeIndex].name !== centreTab;

  useEffect(() => {
    const animation = Animated.timing(visibility, {
      toValue: showIndicator ? 1 : 0, duration: reducedMotion ? 0 : 140, useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [reducedMotion, showIndicator, visibility]);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  useEffect(() => {
    if (!width || activeIndex < 0) return;
    const target = activeIndex * cellWidth + 2;
    if (reducedMotion || previousWidth.current !== width) {
      offset.setValue(target);
      previousWidth.current = width;
      return;
    }
    const animation = Animated.spring(offset, {
      toValue: target, damping: 23, stiffness: 240, mass: 0.85,
      useNativeDriver: Platform.OS !== 'web', overshootClamping: true,
    });
    animation.start();
    return () => animation.stop();
  }, [activeIndex, cellWidth, offset, reducedMotion, width]);

  if (keyboardVisible) return null;
  const dark = mode === 'dark';
  return <View testID="island-tab-bar" style={[styles.bar, {
    bottom: Math.max(insets.bottom, 12), backgroundColor: dark ? '#242523F5' : '#FFFFFFF5',
    borderColor: dark ? '#454A3D' : '#FFFFFF',
  }]}>
    <View accessibilityRole="tablist" style={styles.track} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && activeIndex >= 0 && <Animated.View pointerEvents="none" testID="island-tab-indicator" style={[styles.indicator, {
        width: cellWidth - 4, opacity: visibility, transform: [{ translateX: offset }],
        borderColor: dark ? '#707965' : '#FFFFFF',
      }]}>
        <LinearGradient colors={dark ? ['#59614D', '#3E4635', '#4D5542'] : ['#F1F5E8', '#DCE5C9', '#EAF0DE']}
          start={{ x: 0.15, y: 0 }} end={{ x: 0.85, y: 1 }} style={styles.glass}>
          <View style={[styles.glint, { backgroundColor: dark ? '#FFFFFF24' : '#FFFFFFB8' }]} />
        </LinearGradient>
      </Animated.View>}
      {routes.map(route => {
        const { options } = descriptors[route.key];
        const focused = state.routes[state.index].key === route.key;
        const color = focused ? colors.primaryDark : colors.muted;
        const label = typeof options.tabBarLabel === 'string' ? options.tabBarLabel : options.title ?? route.name;
        const centre = route.name === centreTab;
        return <Pressable key={route.key} testID={centre ? `${route.name}-tab` : `island-tab-${route.name}`}
          accessibilityRole="tab" accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
          accessibilityState={{ selected: focused }}
          aria-selected={focused}
          onPress={() => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
          }}
          onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
          style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
          {centre
            ? <View style={[styles.play, { backgroundColor: focused ? colors.primaryDark : colors.primary }]}><Ionicons name={route.name === 'darslar' ? 'play' : 'map'} size={22} color="#FFFFFF" /></View>
            : <View style={styles.icon}>{options.tabBarIcon?.({ focused, color, size: 22 })}</View>}
          <Text numberOfLines={1} style={[styles.label, { color }]}>{label}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  bar: { position: 'absolute', left: 14, right: 14, height: 72, borderRadius: 36, padding: 7, borderWidth: 1,
    shadowColor: '#1C2911', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 24, elevation: 14 },
  track: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  indicator: { position: 'absolute', top: 0, height: 56, borderRadius: 28, borderWidth: 1, zIndex: 0,
    shadowColor: '#506031', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 5 },
  glass: { flex: 1, overflow: 'hidden', borderRadius: 28 },
  glint: { position: 'absolute', top: 2, left: '18%', right: '18%', height: 1, borderRadius: 1 },
  tab: { flex: 1, height: 56, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: 28, zIndex: 1 },
  pressed: { opacity: 0.65 },
  icon: { height: 29, alignItems: 'center', justifyContent: 'center' },
  play: { width: 43, height: 35, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.primaryDark, shadowOpacity: 0.2, shadowOffset: { width: 0, height: 3 }, shadowRadius: 6, elevation: 3 },
  label: { fontSize: 9, lineHeight: 12, fontWeight: '700' },
});
