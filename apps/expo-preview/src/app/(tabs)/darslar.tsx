import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/app-background';
import { DARK, useVideoTheme, type VideoPalette } from '../../components/shorts/palette';
import { compactCount } from '../../components/shorts/short-view';
import { FEATURES } from '../../lib/features';
import { CATEGORIES, shortsApi, type Banner, type Category, type FeedItem } from '../../lib/shorts-api';
import { clock, DIFFICULTY, type Difficulty } from '../../lib/shorts-model';

type Section = 'all' | Category;
const SECTIONS: { id: Section; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'all', label: 'Hammasi', icon: 'apps' },
  ...CATEGORIES.map(c => ({ id: c.id as Section, label: c.label, icon: c.icon as keyof typeof Ionicons.glyphMap })),
];

/** The big card at the top: an admin banner, or the first video recommended to this learner. */
type Hero = {
  key: string; eyebrow: string; title: string; image: string | null;
  difficulty: Difficulty | null; durationSec: number; viewCount: number | null;
  shortId: string | null; format: 'VERTICAL' | 'WIDE' | null;
};

function openShort(item: { id: string; format: 'VERTICAL' | 'WIDE' }, speak = false) {
  const extra = speak ? { speak: '1' } : {};
  if (item.format === 'VERTICAL') router.push({ pathname: '/shorts', params: { start: item.id, ...extra } });
  else router.push({ pathname: '/shorts/[id]', params: { id: item.id, ...extra } });
}

function heroFromBanner(banner: Banner): Hero {
  return {
    key: banner.id, eyebrow: banner.eyebrow?.trim() || 'Siz uchun tavsiya', title: banner.title,
    image: banner.imageUrl ?? banner.short?.thumbnailUrl ?? null,
    difficulty: banner.short?.difficulty ?? null, durationSec: banner.short?.durationSec ?? 0, viewCount: null,
    shortId: banner.shortId, format: banner.short?.format ?? null,
  };
}
function heroFromVideo(item: FeedItem): Hero {
  return {
    key: `video:${item.id}`, eyebrow: 'Siz uchun tavsiya', title: item.title, image: item.thumbnailUrl,
    difficulty: item.difficulty, durationSec: item.durationSec, viewCount: item.viewCount ?? 0, shortId: item.id, format: item.format,
  };
}

/**
 * YouTube's usual thumbnail (hqdefault) is 4:3 with black bands above and
 * below a 16:9 video; the hero wants the picture edge to edge, so it asks for
 * the 16:9 one (hq720) and falls back to the original if that is missing.
 */
function wideThumb(url: string): string {
  return url.replace(/^(https:\/\/i\.ytimg\.com\/vi\/[\w-]+)\/(?:hq|mq|sd)default\.jpg$/, '$1/hq720.jpg');
}

function HeroImage({ uri }: { uri: string }) {
  const [failed, setFailed] = useState(false);
  const wide = wideThumb(uri);
  return <Image source={{ uri: failed ? uri : wide }} onError={() => { if (wide !== uri) setFailed(true); }}
    contentFit="cover" contentPosition="center" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />;
}

/** Level pill in the soft style of the cards: tinted background, coloured text. */
function LevelPill({ difficulty, solid = false, small = false }: { difficulty: Difficulty; solid?: boolean; small?: boolean }) {
  const { D, styles } = useVideoTheme(createStyles);
  const level = DIFFICULTY[difficulty] ?? DIFFICULTY.EASY;
  const tint = D.level[difficulty] ?? level.color;
  return <Text style={[styles.pill, small && styles.pillSmall, solid ? { backgroundColor: level.color, color: D.onPrimary } : { backgroundColor: `${tint}26`, color: tint }]}>{level.label}</Text>;
}

/** `light`: on the hero picture, where the text is always white. */
function Views({ count, light = false }: { count: number; light?: boolean }) {
  const { D, styles } = useVideoTheme(createStyles);
  if (!count) return null;
  return <View style={styles.views} accessibilityLabel={`${count} marta ko‘rilgan`}>
    <Ionicons name="eye-outline" size={light ? 14 : 16} color={light ? DARK.text : D.muted} />
    <Text style={[styles.viewsText, light && styles.heroMetaText]}>{compactCount(count)}</Text>
  </View>;
}

/** Design «Video»: sections on top, a recommended video, a shelf of shorts, then long videos. */
export default function VideoHomeScreen() {
  const { D, styles, dark } = useVideoTheme(createStyles);
  const { width } = useWindowDimensions();
  const [section, setSection] = useState<Section>('all');
  const [banners, setBanners] = useState<Banner[]>([]);
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroBusy, setHeroBusy] = useState(false);
  const [shorts, setShorts] = useState<FeedItem[]>([]);
  const [videos, setVideos] = useState<FeedItem[]>([]);
  const [videoPage, setVideoPage] = useState(1);
  const [videosMore, setVideosMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [moreBusy, setMoreBusy] = useState(false);
  const [error, setError] = useState('');
  const run = useRef(0);

  const load = useCallback(async (refresh = false) => {
    const current = ++run.current;
    if (refresh) setRefreshing(true); else setLoading(true);
    setError('');
    const category = section === 'all' ? undefined : section;
    try {
      const [bannerResult, shortResult, videoResult] = await Promise.all([
        shortsApi.banners().catch(() => ({ items: [] as Banner[] })),
        shortsApi.feed({ format: 'VERTICAL', category, limit: 10 }),
        shortsApi.feed({ format: 'WIDE', category, limit: 10 }),
      ]);
      if (current !== run.current) return;
      setBanners(bannerResult.items); setShorts(shortResult.items);
      setVideos(videoResult.items); setVideoPage(1); setVideosMore(videoResult.hasMore);
    } catch (cause) {
      if (current === run.current) setError(cause instanceof Error ? cause.message : 'Videolar yuklanmadi.');
    } finally {
      if (current === run.current) { setLoading(false); setRefreshing(false); }
    }
  }, [section]);
  useEffect(() => { void load(); }, [load]);
  // Watched/saved marks change in the player: refresh quietly when coming back.
  const seen = useRef(false);
  useFocusEffect(useCallback(() => { if (seen.current) void load(true); seen.current = true; }, [load]));

  async function moreVideos() {
    if (moreBusy || !videosMore) return;
    setMoreBusy(true);
    try {
      const next = videoPage + 1;
      const result = await shortsApi.feed({ format: 'WIDE', category: section === 'all' ? undefined : section, page: next, limit: 10 });
      setVideos(previous => [...previous, ...result.items.filter(item => !previous.some(p => p.id === item.id))]);
      setVideoPage(next); setVideosMore(result.hasMore);
    } catch { /* the button stays; the learner can try again */ }
    finally { setMoreBusy(false); }
  }

  async function openHero(hero: Hero, speak = false) {
    if (heroBusy) return;
    if (!hero.shortId) { router.push('/shorts'); return; }
    if (hero.format) { openShort({ id: hero.shortId, format: hero.format }, speak); return; }
    setHeroBusy(true);
    try { openShort(await shortsApi.get(hero.shortId), speak); }
    catch (cause) { Alert.alert('Video ochilmadi', cause instanceof Error ? cause.message : 'Qayta urinib ko‘ring.'); }
    finally { setHeroBusy(false); }
  }

  // Admin banners first; with none, the first unfinished video of the chosen section.
  const recommended = shorts[0] ?? videos[0];
  const heroes: Hero[] = section === 'all' && banners.length ? banners.map(heroFromBanner) : recommended ? [heroFromVideo(recommended)] : [];
  const contentWidth = Math.min(width, 760) - 32;
  const heroHeight = Math.round(Math.min(contentWidth * 0.92, 440));
  const sectionLabel = SECTIONS.find(s => s.id === section)?.label ?? '';
  const nothing = !shorts.length && !videos.length;

  return <SafeAreaView edges={['top']} style={styles.root}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    {dark ? null : <AppBackground />}
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={D.primary} colors={[D.primary]} />}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>Video</Text>
        <View style={styles.segment}>
          {FEATURES.videoCourseTeaser ? <Pressable accessibilityRole="button" accessibilityLabel="Video kurs, hozircha yopiq" accessibilityState={{ disabled: true }}
            onPress={() => Alert.alert('Video kurs', 'Bosqichma-bosqich video kurs ustida ishlayapmiz. Hozircha Shorts va videolar bilan mashq qiling.')} style={styles.segmentItem}>
            <Ionicons name="lock-closed-outline" size={14} color={D.secondary} /><Text style={styles.segmentText}>Video kurs</Text>
          </Pressable> : null}
          <View accessibilityRole="text" accessibilityState={{ selected: true }} style={[styles.segmentItem, styles.segmentOn]}><Text style={styles.segmentTextOn}>Shorts</Text></View>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel="Bo‘limlar"
        style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={styles.chips}>
        {SECTIONS.map(item => {
          const on = item.id === section;
          return <Pressable key={item.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setSection(item.id)}
            style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && { opacity: 0.8 }]}>
            <Ionicons name={item.icon} size={17} color={on ? D.background : D.accent} />
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{item.label}</Text>
          </Pressable>;
        })}
      </ScrollView>

      {heroes.length ? <View>
        <FlatList data={heroes} keyExtractor={item => item.key} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
          snapToInterval={contentWidth + 12} decelerationRate="fast" contentContainerStyle={{ gap: 12 }} style={{ marginRight: -16 }}
          onMomentumScrollEnd={event => setHeroIndex(Math.round(event.nativeEvent.contentOffset.x / (contentWidth + 12)))}
          renderItem={({ item }) => <View style={[styles.hero, { width: contentWidth, height: heroHeight }]}>
            {item.image ? <HeroImage uri={item.image} /> : null}
            {/* The picture stays clear on top; a green shade rises from the bottom up to the title. */}
            <LinearGradient pointerEvents="none" colors={['rgba(45,60,14,0)', 'rgba(45,60,14,0.5)', 'rgba(38,52,12,0.88)']} locations={[0.3, 0.55, 1]} style={StyleSheet.absoluteFill} />
            <Pressable accessibilityRole="button" accessibilityLabel={`${item.title}. Videoni ochish`} onPress={() => void openHero(item)} style={StyleSheet.absoluteFill} />
            <Text style={styles.heroTag}>{item.eyebrow.toUpperCase()}</Text>
            <View style={styles.heroBody} pointerEvents="box-none">
              <Text style={styles.heroTitle} numberOfLines={2}>{item.title}</Text>
              <View style={styles.heroMeta}>
                {item.difficulty ? <LevelPill difficulty={item.difficulty} solid small /> : null}
                {item.durationSec > 0 ? <View style={styles.views}><Ionicons name="time-outline" size={14} color={DARK.text} /><Text style={[styles.viewsText, styles.heroMetaText]}>{clock(item.durationSec)}</Text></View> : null}
                <Views count={item.viewCount ?? 0} light />
              </View>
              <Pressable accessibilityRole="button" accessibilityHint="Videoni ochib, gaplarni ovoz chiqarib aytasiz" onPress={() => void openHero(item, !!item.shortId)}
                style={({ pressed }) => [styles.heroCta, pressed && { opacity: 0.9 }]}>
                {heroBusy ? <ActivityIndicator color={DARK.background} /> : <Ionicons name={item.shortId ? 'mic-outline' : 'play'} size={18} color={DARK.background} />}
                <Text style={styles.heroCtaText}>{item.shortId ? 'Gapirib ko‘rish' : 'Ko‘rish'}</Text>
              </Pressable>
            </View>
            {heroes.length > 1 ? <View style={styles.dots} pointerEvents="none">{heroes.map((h, i) => <View key={h.key} style={[styles.dot, i === heroIndex && styles.dotOn]} />)}</View> : null}
          </View>} />
      </View> : null}

      {loading && nothing ? <ActivityIndicator color={D.primary} size="large" style={{ marginTop: 40 }} />
        : error && nothing ? <View style={styles.empty}>
          <Ionicons name="cloud-offline-outline" size={40} color={D.primary} />
          <Text style={styles.emptyTitle}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.retry}><Text style={styles.retryText}>Qayta urinish</Text></Pressable>
        </View>
        : nothing ? <View style={styles.empty}>
          <Ionicons name="videocam-outline" size={40} color={D.primary} />
          <Text style={styles.emptyTitle}>{section === 'all' ? 'Videolar tez orada qo‘shiladi.' : `«${sectionLabel}» bo‘limida hali video yo‘q.`}</Text>
          {section !== 'all' ? <Pressable accessibilityRole="button" onPress={() => setSection('all')} style={styles.retry}><Text style={styles.retryText}>Hammasini ko‘rish</Text></Pressable> : null}
        </View> : <>
          {shorts.length ? <View style={{ gap: 12 }}>
            <View style={styles.sectionHead}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Shorts</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Barcha shorts" onPress={() => router.push('/shorts')} hitSlop={8} style={styles.moreLink}>
                <Text style={styles.moreLinkText}>Hammasi</Text><Ionicons name="chevron-forward" size={16} color={D.muted} />
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 14, paddingHorizontal: 16 }}>
              {shorts.map(item => <Pressable key={item.id} accessibilityRole="button"
                accessibilityLabel={[item.title, DIFFICULTY[item.difficulty]?.label, item.durationSec > 0 ? clock(item.durationSec) : null].filter(Boolean).join(', ')}
                onPress={() => openShort(item)} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]}>
                <View style={styles.tileBox}>
                  {item.thumbnailUrl ? <Image source={{ uri: item.thumbnailUrl }} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
                  {item.durationSec > 0 ? <Text style={styles.time}>{clock(item.durationSec)}</Text> : null}
                  {item.progress?.completed ? <View style={styles.done}><Ionicons name="checkmark" size={12} color={D.onPrimary} /></View> : null}
                </View>
                <Text style={styles.tileTitle} numberOfLines={2}>{item.title}</Text>
                <View style={styles.cardMeta}><LevelPill difficulty={item.difficulty} /><Views count={item.viewCount ?? 0} /></View>
              </Pressable>)}
            </ScrollView>
          </View> : null}

          {videos.length ? <View style={{ gap: 22 }}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Videolar</Text>
            {videos.map(item => <Pressable key={item.id} accessibilityRole="button"
              accessibilityLabel={[item.title, DIFFICULTY[item.difficulty]?.label, item.durationSec > 0 ? clock(item.durationSec) : null].filter(Boolean).join(', ')}
              onPress={() => openShort(item)} style={({ pressed }) => [{ gap: 10 }, pressed && { opacity: 0.88 }]}>
              <View style={styles.videoBox}>
                {item.thumbnailUrl ? <Image source={{ uri: item.thumbnailUrl }} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
                {item.durationSec > 0 ? <Text style={[styles.time, { right: 12, bottom: 12 }]}>{clock(item.durationSec)}</Text> : null}
                {item.progress?.completed ? <View style={[styles.done, { top: 12, right: 12 }]}><Ionicons name="checkmark" size={12} color={D.onPrimary} /></View> : null}
              </View>
              <Text style={styles.videoTitle} numberOfLines={2}>{item.title}</Text>
              <View style={styles.cardMeta}><LevelPill difficulty={item.difficulty} /><Views count={item.viewCount ?? 0} /></View>
            </Pressable>)}
            {videosMore ? <Pressable accessibilityRole="button" onPress={() => void moreVideos()} style={styles.more}>
              {moreBusy ? <ActivityIndicator color={D.primary} /> : <Text style={styles.moreText}>Ko‘proq video</Text>}
            </Pressable> : null}
          </View> : null}
        </>}
    </ScrollView>
  </SafeAreaView>;
}

// The hero sits on a picture: its text keeps the night colours (DARK) in both modes.
const createStyles = (D: VideoPalette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: D.background },
  content: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 120, gap: 22, width: '100%', maxWidth: 760, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { fontSize: 28, fontWeight: '800', color: D.text },
  segment: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 22, backgroundColor: D.surface, borderWidth: 1, borderColor: D.border },
  segmentItem: { height: 36, paddingHorizontal: 12, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 6 },
  segmentOn: { backgroundColor: D.primary, paddingHorizontal: 14 },
  segmentText: { fontSize: 14, fontWeight: '700', color: D.secondary },
  segmentTextOn: { fontSize: 14, fontWeight: '800', color: D.onPrimary },
  chips: { gap: 10, paddingHorizontal: 16 },
  chip: { height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: D.surfaceSoft, flexDirection: 'row', alignItems: 'center', gap: 8 },
  chipOn: { backgroundColor: D.text },
  chipText: { fontSize: 15, fontWeight: '700', color: D.text },
  chipTextOn: { color: D.background, fontWeight: '800' },
  hero: { borderRadius: 24, overflow: 'hidden', backgroundColor: '#2D3217' },
  heroTag: { position: 'absolute', left: 0, top: 0, paddingHorizontal: 12, paddingVertical: 6, borderBottomRightRadius: 14, overflow: 'hidden', backgroundColor: '#4F6B1E', color: DARK.text, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  heroBody: { position: 'absolute', left: 16, right: 16, bottom: 16, gap: 10 },
  heroTitle: { fontSize: 19, lineHeight: 24, fontWeight: '800', color: DARK.text, textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroMetaText: { color: DARK.text, fontSize: 12, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4 },
  heroCta: { height: 46, borderRadius: 23, backgroundColor: DARK.text, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  heroCtaText: { fontSize: 15, fontWeight: '800', color: DARK.background },
  dots: { position: 'absolute', top: 14, right: 16, flexDirection: 'row', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(250,249,246,0.45)' },
  dotOn: { width: 16, backgroundColor: DARK.text },
  pill: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, overflow: 'hidden', fontSize: 14, fontWeight: '800' },
  pillSmall: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, fontSize: 12 },
  views: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  viewsText: { fontSize: 14, fontWeight: '700', color: D.muted },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 21, fontWeight: '800', color: D.text },
  moreLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  moreLinkText: { fontSize: 15, fontWeight: '700', color: D.muted },
  tile: { width: 150, gap: 8 },
  tileBox: { height: 250, borderRadius: 18, overflow: 'hidden', backgroundColor: D.surfaceSoft },
  tileTitle: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: D.text },
  time: { position: 'absolute', right: 8, bottom: 8, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden', backgroundColor: 'rgba(22,21,20,0.78)', color: DARK.text, fontSize: 12, fontWeight: '700' },
  done: { position: 'absolute', top: 8, right: 8, width: 22, height: 22, borderRadius: 11, backgroundColor: D.accent, alignItems: 'center', justifyContent: 'center' },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  videoBox: { aspectRatio: 16 / 9, borderRadius: 20, overflow: 'hidden', backgroundColor: D.surfaceSoft },
  videoTitle: { fontSize: 19, lineHeight: 25, fontWeight: '800', color: D.text },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 40 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: D.text, textAlign: 'center' },
  retry: { height: 44, paddingHorizontal: 22, borderRadius: 22, backgroundColor: D.primary, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontSize: 15, fontWeight: '800', color: D.onPrimary },
  more: { height: 46, borderRadius: 23, borderWidth: 1, borderColor: D.border, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontSize: 15, fontWeight: '800', color: D.primary },
});
