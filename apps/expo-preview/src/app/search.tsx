import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import type { NativeStackNavigationProp } from 'expo-router/native-stack';
import type { ParamListBase } from 'expo-router/react-navigation';
import { useCallback, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Notice } from '../components/ui';
import { clearSearchHistory, getSearchHistory, rememberSearch, SEARCH_QUERY_MAX_LENGTH } from '../lib/search-history';
import { useTheme, type ThemeColors } from '../lib/theme';

export default function SearchScreen() {
  const { colors, styles } = useTheme(createStyles);
  const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<TextInput>(null);
  const submitting = useRef(false);
  const active = useRef(false);
  const entrance = useRef(new Animated.Value(0)).current;

  useFocusEffect(useCallback(() => {
    active.current = true;
    submitting.current = false;
    setLoading(true);
    entrance.setValue(0);
    let animation: Animated.CompositeAnimation | undefined;
    let focusFrame: number | undefined;
    let transitionFinished = false;
    const focusInput = () => {
      if (!active.current || submitting.current) return;
      const field = input.current;
      if (!field) return;
      if (Platform.OS !== 'web' && field.isFocused() && Keyboard.isVisible()) return;
      // A native transition can hide the keyboard while leaving the input focused.
      if (Platform.OS !== 'web') field.blur();
      if (focusFrame !== undefined) cancelAnimationFrame(focusFrame);
      focusFrame = requestAnimationFrame(() => {
        if (active.current && !submitting.current) field.focus();
      });
    };
    const stopTransitionListener = navigation.addListener('transitionEnd', event => {
      if (event.data.closing) return;
      transitionFinished = true;
      focusInput();
    });
    // Deep links and web routes may open without a native transition event.
    const focusTimer = setTimeout(() => { if (!transitionFinished) focusInput(); }, 450);
    void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (!active.current) return;
      if (reduced) { entrance.setValue(1); return; }
      animation = Animated.timing(entrance, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true });
      animation.start();
    }).catch(() => { if (active.current) entrance.setValue(1); });
    void getSearchHistory().then(items => {
      if (active.current) { setHistory(items); setError(''); }
    }).catch(() => {
      if (active.current) setError('Qidiruv tarixini o‘qib bo‘lmadi. Qidirishni davom ettirishingiz mumkin.');
    }).finally(() => { if (active.current) setLoading(false); });
    return () => {
      active.current = false;
      clearTimeout(focusTimer);
      stopTransitionListener();
      if (focusFrame !== undefined) cancelAnimationFrame(focusFrame);
      animation?.stop();
    };
  }, [entrance, navigation]));

  function cancel() {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  async function search(value = query) {
    const term = value.trim();
    if (!term || submitting.current || clearing) return;
    submitting.current = true;
    Keyboard.dismiss();
    try { await rememberSearch(term); }
    catch { /* A local storage failure must not prevent dictionary search. */ }
    if (!active.current) return;
    router.dismissTo({ pathname: '/dictionary', params: { q: term } });
  }

  async function clearHistory() {
    if (clearing || submitting.current) return;
    setClearing(true);
    setError('');
    try {
      await clearSearchHistory();
      if (active.current) setHistory([]);
    } catch {
      if (active.current) setError('Tarixni tozalab bo‘lmadi. Qayta urinib ko‘ring.');
    } finally { if (active.current) setClearing(false); }
  }

  return <SafeAreaView edges={['top', 'bottom']} style={styles.root}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <Animated.View style={[styles.content, { opacity: entrance, transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>
        <View style={styles.header}>
          <View style={[styles.searchField, focused && styles.searchFieldFocused]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Qidirish" onPress={() => void search()} disabled={!query.trim()} style={styles.searchIcon}><Ionicons name="search-outline" size={23} color={colors.secondary} /></Pressable>
            <TextInput ref={input} autoFocus showSoftInputOnFocus accessibilityLabel="Lug‘atdan qidirish" placeholder="So‘z, romaji yoki ma’no" placeholderTextColor={colors.muted} value={query} onChangeText={setQuery} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} maxLength={SEARCH_QUERY_MAX_LENGTH} autoCorrect={false} autoCapitalize="none" returnKeyType="search" selectionColor={colors.primary} onSubmitEditing={() => void search()} style={styles.input} />
            {query ? <Pressable accessibilityRole="button" accessibilityLabel="Qidiruv matnini tozalash" hitSlop={4} style={styles.clearInput} onPress={() => { setQuery(''); input.current?.focus(); }}><Ionicons name="close-circle" size={19} color={colors.muted} /></Pressable> : null}
          </View>
          <Pressable accessibilityRole="button" onPress={cancel} style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}><Text style={styles.cancelText}>Bekor</Text></Pressable>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} contentContainerStyle={styles.historyContent}>
          <View style={styles.historyHeader}>
            <Text accessibilityRole="header" style={styles.historyTitle}>Oxirgi qidiruvlar</Text>
            {history.length > 0 ? <Pressable accessibilityRole="button" accessibilityLabel="Qidiruv tarixini tozalash" disabled={clearing} onPress={() => void clearHistory()} style={({ pressed }) => [styles.clearHistory, pressed && styles.pressed]}>{clearing ? <ActivityIndicator color={colors.accent} size="small" /> : <Text style={styles.clearHistoryText}>Hammasini{ '\n' }tozalash</Text>}</Pressable> : null}
          </View>
          {error ? <Notice message={error} /> : null}
          {loading ? <ActivityIndicator style={styles.loader} color={colors.primary} /> : history.length > 0 ? history.map(item => <Pressable key={item} accessibilityRole="button" accessibilityLabel={`${item} — qayta qidirish`} disabled={clearing} onPress={() => void search(item)} style={({ pressed }) => [styles.historyRow, pressed && styles.historyRowPressed]}><Ionicons name="time-outline" size={23} color={colors.secondary} /><Text numberOfLines={2} style={styles.historyText}>{item}</Text><Ionicons name="arrow-up-outline" size={18} color={colors.muted} style={styles.historyArrow} /></Pressable>) : <View style={styles.empty}><View style={styles.emptyIcon}><Ionicons name="time-outline" size={30} color={colors.accent} /></View><Text style={styles.emptyTitle}>Hali qidiruv yo‘q</Text><Text style={styles.emptyDetail}>Yaponcha so‘z yoki o‘zbekcha ma’noni yozing.</Text></View>}
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchField: { flex: 1, minWidth: 0, height: 48, borderRadius: 24, borderWidth: 1, borderColor: 'transparent', backgroundColor: colors.surfaceSoft, flexDirection: 'row', alignItems: 'center', paddingRight: 12 },
  searchFieldFocused: { borderColor: colors.primary },
  searchIcon: { width: 42, height: 48, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minWidth: 0, height: '100%', paddingVertical: 0, fontSize: 16, fontWeight: '500', fontFamily: Platform.OS === 'web' ? 'system-ui' : undefined, color: colors.text, outlineWidth: 0 },
  clearInput: { width: 30, height: 44, alignItems: 'center', justifyContent: 'center' },
  cancel: { minHeight: 48, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  cancelText: { color: colors.text, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.6 },
  historyContent: { paddingTop: 38, paddingBottom: 24, gap: 8 },
  historyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  historyTitle: { flex: 1, color: colors.text, fontSize: 23, fontWeight: '800', letterSpacing: -0.6 },
  clearHistory: { minHeight: 48, justifyContent: 'center', paddingLeft: 8 },
  clearHistoryText: { color: colors.accent, fontSize: 13, lineHeight: 18, fontWeight: '700', textAlign: 'right' },
  historyRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 16, paddingHorizontal: 4, paddingVertical: 12 },
  historyRowPressed: { backgroundColor: colors.surfaceSoft },
  historyText: { flex: 1, color: colors.text, fontSize: 18, lineHeight: 25, fontWeight: '500' },
  historyArrow: { transform: [{ rotate: '-45deg' }] },
  loader: { marginTop: 20 },
  empty: { alignItems: 'center', paddingTop: 32, paddingHorizontal: 20, gap: 12 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  emptyDetail: { color: colors.secondary, fontSize: 14, lineHeight: 22, textAlign: 'center' },
});
