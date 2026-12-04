import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../components/app-background';
import { BackHeader } from '../components/back-header';
import { CompanionTopicCard } from '../components/companion-topic-card';
import { usePremiumSheet } from '../components/premium-sheet';
import { FEATURES } from '../lib/features';
import { CenterState, Notice } from '../components/ui';
import { companionsApi, type AiCompanions, type AiTopic } from '../lib/companions';
import { useTheme, type ThemeColors } from '../lib/theme';

export default function CompanionFavoritesScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { width } = useWindowDimensions();
  const { openPremium } = usePremiumSheet();
  const [data, setData] = useState<AiCompanions | null>(null);
  const [error, setError] = useState('');
  const columns = width >= 700 ? 3 : 2;
  const cardWidth = (Math.min(width, 900) - 32 - 12 * (columns - 1)) / columns;

  const load = useCallback(async () => {
    try { setData(await companionsApi.me()); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Yuklanmadi.'); }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  // A removed topic disappears at once; an error brings it back.
  async function unlike(topic: AiTopic) {
    setData(d => d && { ...d, topics: d.topics.map(t => t.id === topic.id ? { ...t, favorite: false } : t) });
    try { await companionsApi.favorite(topic.id, false); }
    catch (e) { setData(d => d && { ...d, topics: d.topics.map(t => t.id === topic.id ? { ...t, favorite: true } : t) }); setError(e instanceof Error ? e.message : 'Saqlanmadi.'); }
  }
  function open(topic: AiTopic) {
    if (data && !data.premium) { openPremium('ai', { detail: FEATURES.premium ? 'AI suhbatdosh bilan ovozli suhbat Premium bilan ochiladi.' : 'AI suhbat hozircha yopiq. Keyinroq qayta urinib ko‘ring.' }); return; }
    router.push({ pathname: '/companion/[id]', params: { id: topic.id } });
  }
  const liked = data?.topics.filter(t => t.favorite) ?? [];

  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground />
    <BackHeader title="Sevimli mavzular" action={<View style={styles.headerHeart}><Ionicons name="heart" size={20} color={colors.danger} /></View>} />
    {!data && !error ? <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>
      : <ScrollView contentContainerStyle={styles.content}>
        {error ? <Notice message={error} /> : null}
        {data && liked.length === 0 ? <CenterState icon="heart-outline" title="Hali sevimli mavzu yo‘q" detail="Mavzu kartasidagi ♥ tugmasini bosing — u shu yerda saqlanadi." action="Mavzularga qaytish" onAction={() => router.back()} /> : null}
        {liked.length ? <Text style={styles.count}>{liked.length} ta mavzu</Text> : null}
        <View style={styles.grid}>
          {liked.map(topic => <View key={topic.id} style={{ width: cardWidth, height: cardWidth * 1.25 }}>
            <CompanionTopicCard compact topic={topic} locked={!data?.premium} onPress={() => open(topic)} onFavorite={() => void unlike(topic)} />
          </View>)}
        </View>
        {data && liked.length ? <Pressable onPress={() => router.back()}><Text style={styles.link}>Barcha mavzular →</Text></Pressable> : null}
      </ScrollView>}
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 40, gap: 12, width: '100%', maxWidth: 900, alignSelf: 'center' },
  headerHeart: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  count: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  link: { color: colors.accent, fontSize: 13, fontWeight: '700', textAlign: 'center', paddingVertical: 12 },
});
