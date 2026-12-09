import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../lib/auth';
import { isGameLocked, isPremiumGame, type GameType } from '../../lib/games';
import { premiumFeaturesOpen } from '../../lib/premium';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { usePremiumSheet } from '../premium-sheet';

export interface GameCardItem {
  id: string;
  /** Lock and Premium rules follow the game type; cards without one (kanji writing) are always open. */
  type?: GameType;
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  gradient: readonly [string, string];
  onPress: () => void;
}

/** One game in the O‘yinlar list (words and kanji use the same card). */
export function GameCard({ game, busy = false, disabled = false }: { game: GameCardItem; busy?: boolean; disabled?: boolean }) {
  const { styles } = useTheme(createStyles);
  const { user } = useAuth();
  const { openPremium } = usePremiumSheet();
  const locked = !!game.type && isGameLocked(game.type, user?.role);
  const needsPremium = !!game.type && !locked && isPremiumGame(game.type) && !premiumFeaturesOpen(user);
  return <Pressable accessibilityRole="button" accessibilityLabel={game.title} accessibilityHint={locked ? 'Tez orada' : needsPremium ? 'Premium bilan ochiladi' : undefined} accessibilityState={{ disabled: locked || disabled, busy }} disabled={locked || disabled} onPress={() => needsPremium ? openPremium('games') : game.onPress()} style={({ pressed }) => [styles.gameCard, locked && styles.locked, pressed && styles.pressed]}>
    <LinearGradient colors={game.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gameGradient}>
      <View pointerEvents="none" style={styles.gameDecoration}><Ionicons name={game.icon} size={64} color="rgba(255,255,255,0.12)" /></View>
      <View style={styles.gameIcon}><Ionicons name={game.icon} size={22} color="#fff" /></View>
      <View style={styles.gameText}><Text style={styles.gameTitle}>{game.title}</Text><Text style={styles.gameDetail}>{locked ? 'Tez orada' : game.type === 'SHOOTER' ? 'Admin sinovi' : needsPremium ? 'Premium bilan ochiladi' : game.description}</Text></View>
      {busy ? <ActivityIndicator color="#fff" /> : <Ionicons name={locked ? 'lock-closed' : needsPremium ? 'diamond' : 'chevron-forward'} size={18} color="rgba(255,255,255,0.9)" />}
    </LinearGradient>
  </Pressable>;
}

/** A GameCard that fades and slides in with the list's staggered entrance. */
export function EnteringGameCard({ game, progress, busy, disabled }: { game: GameCardItem; progress: Animated.Value; busy?: boolean; disabled?: boolean }) {
  return <Animated.View style={{ opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
    <GameCard game={game} busy={busy} disabled={disabled} />
  </Animated.View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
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
