import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/app-background';
import { usePremiumSheet } from '../../components/premium-sheet';
import { Notice } from '../../components/ui';
import { CompanionTopicCard } from '../../components/companion-topic-card';
import { COMING_SOON, companionsApi, type AiCompanions, type AiTopic } from '../../lib/companions';
import { useTheme, type ThemeColors, themeColor } from '../../lib/theme';

const GAP = 14;
// react-native-web ignores snapToInterval; CSS scroll snapping does the same job there.
const webSnapRail = Platform.OS === 'web' ? ({ scrollSnapType: 'x mandatory' } as unknown as ViewStyle) : null;
const webSnapCard = Platform.OS === 'web' ? ({ scrollSnapAlign: 'center' } as unknown as ViewStyle) : null;

export default function CompanionsScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { width } = useWindowDimensions();
  const { openPremium } = usePremiumSheet();
  const [data, setData] = useState<AiCompanions | null>(null);
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);
  const scrollX = useRef(new Animated.Value(0)).current;
  const rail = useRef<ScrollView>(null);
  const screenWidth = Math.min(width, 520);
  const cardWidth = Math.min(Math.round(screenWidth * 0.64), 300);
  const cardHeight = Math.round(cardWidth * 1.28);
  const side = (width - cardWidth) / 2;
  const step = cardWidth + GAP;

  const load = useCallback(async () => {
    try { const value = await companionsApi.me(); setData(value); setError(''); setIndex(i => Math.min(i, Math.max(0, value.topics.length - 1))); }
    catch (e) { setError(e instanceof Error ? e.message : 'Mavzular yuklanmadi.'); }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const character = data?.characters.find(c => c.id === data.characterId);
  const favorites = data?.topics.filter(t => t.favorite).length ?? 0;

  async function toggleFavorite(topic: AiTopic) {
    const next = !topic.favorite;
    setData(d => d && { ...d, topics: d.topics.map(t => t.id === topic.id ? { ...t, favorite: next } : t) });
    try { await companionsApi.favorite(topic.id, next); }
    catch (e) {
      setData(d => d && { ...d, topics: d.topics.map(t => t.id === topic.id ? { ...t, favorite: !next } : t) });
      setError(e instanceof Error ? e.message : 'Saqlanmadi. Qayta urinib ko‘ring.');
    }
  }
  function open(topic: AiTopic, i: number) {
    if (i !== index) { rail.current?.scrollTo({ x: i * step, animated: true }); setIndex(i); return; }
    if (data && !data.premium) { openPremium('ai', { detail: 'AI suhbatdosh bilan ovozli suhbat Premium bilan ochiladi.' }); return; }
    router.push({ pathname: '/companion/[id]', params: { id: topic.id } });
  }

  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground />
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}><Text style={styles.title}>Suhbat</Text><Text style={styles.subtitle}>Mavzuni tanlang va AI bilan gaplashing.</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Sevimli mavzular${favorites ? `, ${favorites} ta` : ''}`} onPress={() => router.push('/companion-favorites')} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <Ionicons name={favorites ? 'heart' : 'heart-outline'} size={21} color={favorites ? colors.danger : colors.text} />
          {favorites ? <View style={styles.badge}><Text style={styles.badgeText}>{favorites > 9 ? '9+' : favorites}</Text></View> : null}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Xarakter sozlamalari" onPress={() => router.push('/companion-settings')} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}><Ionicons name="settings-outline" size={21} color={colors.text} /></Pressable>
      </View>

      {character ? <Pressable accessibilityRole="button" accessibilityLabel={`Xarakter: ${character.name}. O‘zgartirish`} onPress={() => router.push('/companion-settings')} style={styles.characterPill}>
        <View style={[styles.characterDot, { backgroundColor: character.color }]} /><Text style={styles.characterText}>{character.name} bilan gaplashasiz</Text><Ionicons name="chevron-down" size={14} color={colors.muted} />
      </Pressable> : null}

      {error ? <View style={styles.inset}><Notice message={error} /></View> : null}

      <Text style={[styles.sectionTitle, styles.inset]}>Mavzular</Text>
      {!data ? <View style={[styles.placeholder, { height: cardHeight }]}>{error ? <Pressable onPress={() => void load()}><Text style={styles.link}>Qayta yuklash</Text></Pressable> : <ActivityIndicator color={colors.primary} />}</View>
        : !data.enabled ? <View style={[styles.placeholder, styles.inset]}><Text style={styles.muted}>AI vaqtincha o‘chirilgan. Keyinroq qayting.</Text></View>
        : data.topics.length === 0 ? <View style={[styles.placeholder, styles.empty, { height: cardHeight * 0.7 }]}><Ionicons name="chatbubbles-outline" size={34} color={colors.muted} /><Text style={styles.emptyTitle}>Tez orada yangi mavzular</Text><Text style={styles.muted}>Suhbat mavzulari tayyorlanmoqda.</Text></View>
        : <>
          <Animated.ScrollView ref={rail as never} horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={step} disableIntervalMomentum
            style={[{ marginHorizontal: -16 }, webSnapRail]} contentContainerStyle={{ paddingHorizontal: side, gap: GAP, paddingVertical: 6 }} scrollEventThrottle={16}
            onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: Platform.OS !== 'web', listener: (event: { nativeEvent: { contentOffset: { x: number } } }) => {
              const next = Math.max(0, Math.min(data.topics.length - 1, Math.round(event.nativeEvent.contentOffset.x / step)));
              setIndex(i => i === next ? i : next);
            } })}>
            {data.topics.map((topic, i) => {
              const range = [(i - 1) * step, i * step, (i + 1) * step];
              const scale = scrollX.interpolate({ inputRange: range, outputRange: [0.88, 1, 0.88], extrapolate: 'clamp' });
              const opacity = scrollX.interpolate({ inputRange: range, outputRange: [0.55, 1, 0.55], extrapolate: 'clamp' });
              return <Animated.View key={topic.id} style={[{ width: cardWidth, height: cardHeight, transform: [{ scale }], opacity }, webSnapCard]}>
                <CompanionTopicCard topic={topic} onPress={() => open(topic, i)} onFavorite={() => void toggleFavorite(topic)} locked={!data.premium} />
              </Animated.View>;
            })}
          </Animated.ScrollView>
          {data.topics.length > 1 ? <View style={styles.dots}>{data.topics.map((topic, i) => <Pressable key={topic.id} accessibilityRole="button" accessibilityLabel={`${i + 1}-mavzu: ${topic.title}`} hitSlop={6} onPress={() => { rail.current?.scrollTo({ x: i * step, animated: true }); setIndex(i); }} style={[styles.dot, i === index && { width: 22, backgroundColor: topic.color }]} />)}</View> : null}
        </>}

      <Text style={[styles.sectionTitle, styles.inset, { marginTop: 26 }]}>Yana imkoniyatlar</Text>
      <View style={[styles.more, styles.inset]}>
        {COMING_SOON.map(item => <Pressable key={item.key} accessibilityRole="button" accessibilityLabel={`${item.title}. Tez orada`} onPress={() => router.push({ pathname: '/coming-soon', params: { key: item.key } })} style={({ pressed }) => [styles.moreCard, pressed && styles.pressed]}>
          <LinearGradient colors={item.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.moreGradient}>
            <View pointerEvents="none" style={styles.moreDecoration}><Ionicons name={item.icon} size={70} color="rgba(255,255,255,0.12)" /></View>
            <View style={styles.moreIcon}><Ionicons name={item.icon} size={22} color="#fff" /></View>
            <View style={{ flex: 1, gap: 3 }}><Text style={styles.moreTitle}>{item.title}</Text><Text style={styles.moreDetail} numberOfLines={2}>{item.detail}</Text></View>
            <View style={styles.soon}><Text style={styles.soonText}>Tez orada</Text></View>
          </LinearGradient>
        </Pressable>)}
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 15, paddingBottom: 120 },
  inset: { paddingHorizontal: 4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  title: { color: colors.text, fontSize: 28, lineHeight: 34, fontWeight: '900' },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 3 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: themeColor(colors, 'rgba(31,29,28,0.8)') },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  pressed: { opacity: 0.86, transform: [{ scale: 0.985 }] },
  characterPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 14, marginLeft: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  characterDot: { width: 8, height: 8, borderRadius: 4 },
  characterText: { color: colors.secondary, fontSize: 12, fontWeight: '700' },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: 22, marginBottom: 10 },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  empty: { gap: 8, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, borderRadius: 24 },
  emptyTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: 13, textAlign: 'center' },
  link: { color: colors.accent, fontSize: 13, textDecorationLine: 'underline', padding: 10 },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 12 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  more: { gap: 10 },
  moreCard: { borderRadius: 18, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.14, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4, elevation: 2 },
  moreGradient: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  moreDecoration: { position: 'absolute', right: 70, top: 2, transform: [{ rotate: '-8deg' }] },
  moreIcon: { width: 44, height: 44, borderRadius: 13, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  moreTitle: { color: '#fff', fontSize: 15, fontWeight: '800' },
  moreDetail: { color: 'rgba(255,255,255,0.85)', fontSize: 12, lineHeight: 17 },
  soon: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.22)' },
  soonText: { color: '#fff', fontSize: 10, fontWeight: '800' },
});
