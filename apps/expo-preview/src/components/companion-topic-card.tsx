import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { shade, topicImageUrl, type AiTopic } from '../lib/companions';
import { FEATURES } from '../lib/features';
import { useTheme, type ThemeColors } from '../lib/theme';

/** A conversation card: the admin's picture (or a colour field), title and like button. */
export function CompanionTopicCard({ topic, onPress, onFavorite, locked, compact = false }: { topic: AiTopic; onPress: () => void; onFavorite: () => void; locked: boolean; compact?: boolean }) {
  const { styles } = useTheme(createStyles);
  const image = topicImageUrl(topic.imageUrl);
  // The card's tap area and the like button are siblings: a button inside a
  // button is invalid on the web and swallows the inner press on some devices.
  // The shadow sits on an outer layer: iOS draws no shadow on a view that clips.
  return <View style={styles.shadow}><View style={styles.card}>
    <LinearGradient colors={[topic.color, shade(topic.color, 0.55)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
    {image ? <Image source={{ uri: image }} contentFit="cover" transition={200} accessible={false} style={styles.fill} />
      : <View pointerEvents="none" style={styles.art}><Ionicons name="chatbubbles" size={compact ? 54 : 92} color="rgba(255,255,255,0.22)" /></View>}
    <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.18)', 'rgba(0,0,0,0.78)']} locations={[0.35, 0.6, 1]} style={StyleSheet.absoluteFill} />
    <View pointerEvents="none" style={[styles.bottom, compact && { padding: 12 }]}>
      <Text style={[styles.title, compact && { fontSize: 16, lineHeight: 20 }]} numberOfLines={2}>{topic.title}</Text>
      {!compact && topic.description ? <Text style={styles.detail} numberOfLines={2}>{topic.description}</Text> : null}
      {!compact ? <View style={styles.action}><Ionicons name={locked ? (FEATURES.premium ? 'diamond' : 'lock-closed') : 'mic'} size={14} color="#202817" /><Text style={styles.actionText}>{locked ? (FEATURES.premium ? 'Premium' : 'Yopiq') : 'Gaplashish'}</Text></View> : null}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={`${topic.title}. ${topic.description}`} accessibilityHint={locked ? (FEATURES.premium ? 'Premium bilan ochiladi' : 'Hozircha yopiq') : 'Ovozli suhbatni ochadi'} onPress={onPress} style={({ pressed }) => [StyleSheet.absoluteFill, pressed && styles.pressed]} />
    <View pointerEvents="box-none" style={styles.top}>
      <View pointerEvents="none" style={styles.language}><Text style={styles.languageText}>{topic.language === 'ja' ? '日本語' : topic.language === 'mix' ? '日本語 + O‘zbek' : 'O‘zbekcha'}</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel={topic.favorite ? 'Sevimlilardan olib tashlash' : 'Sevimlilarga qo‘shish'} accessibilityState={{ selected: topic.favorite }} hitSlop={8} onPress={onFavorite} style={({ pressed }) => [styles.heart, compact && styles.heartSmall, pressed && { transform: [{ scale: 0.9 }] }]}>
        <Ionicons name={topic.favorite ? 'heart' : 'heart-outline'} size={compact ? 22 : 27} color="#fff" style={styles.heartIcon} />
      </Pressable>
    </View>
  </View></View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  shadow: { flex: 1, borderRadius: 26, backgroundColor: colors.surfaceSoft, shadowColor: '#000', shadowOpacity: 0.16, shadowOffset: { width: 0, height: 8 }, shadowRadius: 16, elevation: 5 },
  card: { flex: 1, borderRadius: 26, overflow: 'hidden' },
  pressed: { backgroundColor: 'rgba(0,0,0,0.12)' },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%' },
  art: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12 },
  language: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.32)' },
  languageText: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  // No backdrop: a white outline, filled white once liked. The soft shadow keeps it readable on light pictures.
  heart: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  heartSmall: { width: 34, height: 34 },
  heartIcon: { textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  bottom: { marginTop: 'auto', padding: 16, gap: 6 },
  title: { color: '#fff', fontSize: 22, lineHeight: 27, fontWeight: '900' },
  detail: { color: 'rgba(255,255,255,0.86)', fontSize: 12, lineHeight: 17 },
  action: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.primary },
  actionText: { color: '#202817', fontSize: 12, fontWeight: '800' },
});
