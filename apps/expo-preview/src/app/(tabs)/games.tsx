import { AppBackground } from '../../components/app-background';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { isGameHidden, isGameLocked, isPremiumGame } from '../../lib/games';
import { FEATURES } from '../../lib/features';
import { premiumFeaturesOpen } from '../../lib/premium';
import { usePremiumSheet } from '../../components/premium-sheet';
import { useTheme, type ThemeColors, themeColor } from '../../lib/theme';

const games = [
  { type: 'FLASHCARD', title: 'Flashcard', description: 'Chapga yoki o‘ngga suring', icon: 'layers-outline', gradient: ['#0EA5E9', '#4338CA'] },
  { type: 'MIXED', title: 'Aralash mashq', description: 'Test, juftlik va yozish', icon: 'shuffle-outline', gradient: ['#6366F1', '#6D28D9'] },
  { type: 'TEST', title: 'Variantli test', description: 'To‘g‘ri javobni tanlang', icon: 'list-outline', gradient: ['#10B981', '#065F46'] },
  { type: 'MATCH', title: 'Mos juftliklar', description: 'So‘z va ma’noni ulang', icon: 'link-outline', gradient: ['#78716C', '#292524'] },
  { type: 'WRITE', title: 'Yozish amaliyoti', description: 'So‘zni eslab yozing', icon: 'create-outline', gradient: ['#B3C46F', '#626F2D'] },
  { type: 'SHOOTER', title: 'Kosmik otishma', description: 'Tezkor javob bering', icon: 'rocket-outline', gradient: ['#ACBE61', '#697731'] },
  { type: 'BLOCKS', title: 'Blok jumboq', description: 'Bloklarni sudrab joylang', icon: 'grid-outline', gradient: ['#A6BA57', '#626F2D'] },
] as const;

/** Shown first, above the full list. */
const RECOMMENDED: readonly string[] = ['FLASHCARD', 'BLOCKS'];
const recommendedGames = games.filter((game) => RECOMMENDED.includes(game.type) && !isGameHidden(game.type));
const otherGames = games.filter((game) => !RECOMMENDED.includes(game.type) && !isGameHidden(game.type));

interface GameQuota {
  isPremium: boolean;
  limits: { dailyGames: number | null };
  usage: { gamesToday: number };
}

function GameCard({ game }: { game: (typeof games)[number] }) {
  const { styles } = useTheme(createStyles);
  const { user } = useAuth();
  const { openPremium } = usePremiumSheet();
  const locked = isGameLocked(game.type, user?.role);
  const needsPremium = !locked && isPremiumGame(game.type) && !premiumFeaturesOpen(user);
  return <Pressable accessibilityRole="button" accessibilityLabel={game.title} accessibilityHint={locked ? 'Tez orada' : needsPremium ? 'Premium bilan ochiladi' : undefined} accessibilityState={{ disabled: locked }} disabled={locked} onPress={() => needsPremium ? openPremium('games') : router.push({ pathname: '/game/[type]', params: { type: game.type } })} style={({ pressed }) => [styles.gameCard, locked && styles.locked, pressed && styles.pressed]}>
    <LinearGradient colors={game.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gameGradient}>
      <View pointerEvents="none" style={styles.gameDecoration}><Ionicons name={game.icon} size={64} color="rgba(255,255,255,0.12)" /></View>
      <View style={styles.gameIcon}><Ionicons name={game.icon} size={22} color="#fff" /></View>
      <View style={styles.gameText}><Text style={styles.gameTitle}>{game.title}</Text><Text style={styles.gameDetail}>{locked ? 'Tez orada' : game.type === 'SHOOTER' ? 'Admin sinovi' : needsPremium ? 'Premium bilan ochiladi' : game.description}</Text></View>
      <Ionicons name={locked ? 'lock-closed' : needsPremium ? 'diamond' : 'chevron-forward'} size={18} color="rgba(255,255,255,0.9)" />
    </LinearGradient>
  </Pressable>;
}

function EnteringGameCard({ game, progress }: { game: (typeof games)[number]; progress: Animated.Value }) {
  return <Animated.View style={{ opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
    <GameCard game={game} />
  </Animated.View>;
}

export default function GamesScreen() {
  const { colors, styles } = useTheme(createStyles);
  const [quota, setQuota] = useState<{ used: number; limit: number } | null>(null);
  const entrances = useRef(games.map(() => new Animated.Value(0))).current;

  useFocusEffect(useCallback(() => {
    entrances.forEach((value) => value.setValue(0));
    const animation = Animated.stagger(80, entrances.map((value) => Animated.timing(value, {
      toValue: 1,
      duration: 350,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    })));
    animation.start();
    return () => animation.stop();
  }, [entrances]));

  useFocusEffect(useCallback(() => {
    let active = true;
    void api<GameQuota>('/premium/me').then((result) => {
      if (!active) return;
      const limit = result.limits.dailyGames;
      setQuota(!result.isPremium && limit !== null && limit > 0 ? { used: result.usage.gamesToday, limit } : null);
    }).catch(() => { if (active) setQuota(null); });
    return () => { active = false; };
  }, []));

  const quotaPercent = quota ? Math.min(100, Math.max(0, (quota.used / quota.limit) * 100)) : 0;

  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground /><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    <View style={styles.intro}>
      <Text style={styles.title}>O‘yinlar</Text>
      <Text style={styles.subtitle}>O‘yin tanlang va darhol boshlang.</Text>
    </View>

    {quota ? <View style={styles.quotaCard}>
      <Ionicons name="game-controller-outline" size={15} color={colors.muted} />
      <View style={styles.quotaContent}>
        <View style={styles.quotaHeading}><Text style={styles.quotaLabel}>Bugungi o‘yinlar</Text><Text style={styles.quotaValue}>{quota.used}/{quota.limit}</Text></View>
        <View style={styles.quotaTrack}><View style={[styles.quotaFill, { width: `${quotaPercent}%`, backgroundColor: quota.used >= quota.limit ? colors.danger : quota.limit - quota.used <= 1 ? colors.accent : colors.primary }]} /></View>
      </View>
      {FEATURES.premium ? <Pressable accessibilityRole="button" onPress={() => router.push('/premium')}><Text style={styles.quotaAction}>Cheksiz →</Text></Pressable> : null}
    </View> : null}

    <Text style={styles.sectionTitle}>Tavsiya etiladi</Text>
    <View style={[styles.gameList, styles.recommended]}>{recommendedGames.map((game, index) => <EnteringGameCard key={game.type} game={game} progress={entrances[index]} />)}</View>

    <Text style={styles.sectionTitle}>Barcha mashqlar</Text>
    <View style={styles.gameList}>{otherGames.map((game, index) => <EnteringGameCard key={game.type} game={game} progress={entrances[recommendedGames.length + index]} />)}</View>
  </ScrollView></SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 15, paddingBottom: 120 },
  intro: { marginBottom: 24, paddingHorizontal: 4 },
  title: { color: colors.text, fontSize: 28, lineHeight: 34, fontWeight: '900' },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 3 },
  quotaCard: { minHeight: 49, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 28, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: themeColor(colors, 'rgba(31,29,28,0.8)'), shadowColor: '#000', shadowOpacity: 0.25, shadowOffset: { width: 0, height: 8 }, shadowRadius: 24, elevation: 3 },
  quotaContent: { flex: 1, gap: 6 },
  quotaHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  quotaLabel: { color: colors.secondary, fontSize: 12, fontWeight: '600' },
  quotaValue: { color: colors.muted, fontSize: 12 },
  quotaTrack: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.surfaceSoft },
  quotaFill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
  quotaAction: { color: colors.accent, fontSize: 11, fontWeight: '800' },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '800', marginBottom: 12 },
  recommended: { marginBottom: 28 },
  gameList: { gap: 10 },
  gameCard: { borderRadius: 17, backgroundColor: colors.surface, shadowColor: '#000', shadowOpacity: 0.14, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4, elevation: 2 },
  pressed: { opacity: 0.86, transform: [{ scale: 0.985 }] },
  locked: { opacity: 0.6 },
  gameGradient: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 17, overflow: 'hidden' },
  gameDecoration: { position: 'absolute', right: 6, top: 4, transform: [{ rotate: '-8deg' }] },
  gameIcon: { width: 44, height: 44, borderRadius: 13, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  gameText: { flex: 1, gap: 2 },
  gameTitle: { color: '#fff', fontSize: 14, fontWeight: '800' },
  gameDetail: { color: 'rgba(255,255,255,0.85)', fontSize: 12, lineHeight: 17, fontWeight: '500' },
});
