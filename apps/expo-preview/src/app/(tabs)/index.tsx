import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Notice } from '../../components/ui';
import { AppBackground } from '../../components/app-background';
import { AppTour, type TourRect, type TourStep } from '../../components/app-tour';
import { ProfileAvatar } from '../../components/profile-avatar';
import { MasteryStats } from '../../components/mastery-stats';
import { KanjiDueChip, KanjiLinkArt, TodayKanjiCard } from '../../components/kanji/home-kanji';
import { kanjiApi, type KanjiSummary } from '../../lib/kanji';
import { api } from '../../lib/api';
import { FEATURES } from '../../lib/features';
import { useAuth } from '../../lib/auth';
import { useTheme, type ThemeColors, themeColor } from '../../lib/theme';

interface Progress {
  totalSaved: number;
  dueTodayCount: number;
  newCount: number;
  reviewDueCount: number;
  levelBreakdown: { level: number; count: number }[];
}

const quickLinks = [
  { title: 'Lug‘at', detail: 'So‘z qidiring', tourKey: 'dictionary' as const, image: require('../../../assets/home/dictionary-v2.png'), href: '/dictionary' as const },
  { title: 'O‘yinlar', detail: 'Mashq qiling', tourKey: 'games' as const, image: require('../../../assets/home/games-v2.png'), href: '/games' as const },
  { title: 'Xarita', detail: 'AI topshiriqlar', tourKey: null, image: require('../../../assets/home/lessons-v2.png'), href: '/lessons' as const },
  { title: 'Sensei AI', detail: 'Ovozli suhbat', tourKey: null, image: require('../../../assets/home/sensei-ai-v1.png'), href: '/chat' as const },
  { title: 'JLPT', detail: 'Sinov testlari', tourKey: 'jlpt' as const, image: require('../../../assets/home/jlpt-v2.png'), href: '/jlpt' as const },
  { title: 'Lug‘atlarim', detail: 'Saqlanganlar', tourKey: 'library' as const, image: require('../../../assets/home/library-v2.png'), href: '/library' as const },
  { title: 'Asboblar', detail: 'Taymer, kana', tourKey: null, image: require('../../../assets/home/tools-v2.png'), href: '/tools' as const },
  { title: 'Qaydlar', detail: 'Dars yozuvlari', tourKey: null, image: require('../../../assets/home/study-notes-v1.png'), href: '/study-notes' as const },
  // Kanji has no PNG art yet: KanjiLinkArt draws its card.
  { title: 'Kanji', detail: 'Belgilarni o‘rganing', tourKey: null, image: null, href: '/kanji' as const },
].filter(link => (link.href !== '/lessons' || FEATURES.studyMap) && (link.href !== '/kanji' || FEATURES.kanji));
/** Four cards per row; a shorter last row keeps the same card width. */
const LINK_COLUMNS = 4, LINK_GAP = 9;

type TourKey = 'review' | 'dictionary' | 'games' | 'jlpt' | 'library' | 'profile';
const tourSteps: (TourStep & { key: TourKey })[] = [
  { key: 'review', title: 'Bugungi vazifangiz', description: 'Yangi so‘zlarni o‘rganish va vaqti kelganlarini takrorlashni shu yerdan boshlang.' },
  { key: 'dictionary', title: 'Lug‘at', description: 'Yaponcha yoki o‘zbekcha so‘zni qidiring. Kerakli so‘zlarni saqlab, keyin yana mashq qiling.' },
  { key: 'games', title: 'O‘yinlar', description: 'O‘rgangan so‘zlaringizni flashcard, test va boshqa qisqa mashqlarda mustahkamlang.' },
  { key: 'jlpt', title: 'JLPT tayyorgarlik', description: 'Rasmiy imtihon uslubidagi sinovlarni yechib, JLPT’ga tayyorlaning.' },
  { key: 'library', title: 'Lug‘atlarim', description: 'Yaratgan kitob va mavzularingiz, boshqalardan saqlagan materiallar ham shu yerda turadi.' },
  { key: 'profile', title: 'Profilim', description: 'Natijalar, kun yoki tun rejimi hamda hisob sozlamalarini profil orqali boshqaring.' },
];

export default function HomeScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { user, refreshUser } = useAuth();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [kanji, setKanji] = useState<KanjiSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [gridWidth, setGridWidth] = useState(0);
  const cardWidth = gridWidth ? (gridWidth - LINK_GAP * (LINK_COLUMNS - 1)) / LINK_COLUMNS : undefined;
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [screenFocused, setScreenFocused] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);
  const [tourRect, setTourRect] = useState<TourRect | null>(null);
  const [tourBusy, setTourBusy] = useState(false);
  const [tourError, setTourError] = useState('');
  const targets = useRef<Record<TourKey, View | null>>({ review: null, dictionary: null, games: null, jlpt: null, library: null, profile: null });
  const scroller = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const load = useCallback(async () => {
    setError('');
    const [progressResult, userResult, kanjiResult] = await Promise.allSettled([
      api<Progress>('/users/me/progress'),
      refreshUser(),
      FEATURES.kanji ? kanjiApi.summary() : Promise.resolve(null),
    ]);
    if (progressResult.status === 'fulfilled') setProgress(progressResult.value);
    // The kanji widget simply stays hidden when its summary fails.
    if (kanjiResult.status === 'fulfilled') setKanji(kanjiResult.value);
    else setError('Bugungi ma’lumotlar yuklanmadi. Pastga tortib qayta urinib ko‘ring.');
    void userResult;
    setLoading(false);
  }, [refreshUser]);

  useFocusEffect(useCallback(() => { setScreenFocused(true); void load(); return () => setScreenFocused(false); }, [load]));

  useEffect(() => {
    if (!user?.id || loading || !screenFocused) return;
    let active = true;
    void api<{ completedAt: string | null; tourCompletedAt: string | null }>('/auth/onboarding/first-lesson')
      .then(result => {
        if (active && result.completedAt && !result.tourCompletedAt) {
          setTourIndex(0);
          setTourOpen(true);
        }
      })
      .catch(() => { /* A failed status check must not interrupt the dashboard. */ });
    return () => { active = false; };
  }, [user?.id, loading, screenFocused]);

  useEffect(() => {
    if (!tourOpen || !screenFocused) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const key = tourSteps[tourIndex]?.key;
    setTourRect(null);
    const measure = (attempt: number) => {
      const node = key ? targets.current[key] : null;
      if (!node) return;
      node.measureInWindow((x, y, width, height) => {
        if (cancelled || width <= 0 || height <= 0) return;
        const upper = insets.top + 12;
        const lower = windowHeight - insets.bottom - 88;
        if (attempt < 2 && (y < upper || y + height > lower)) {
          const move = y < upper ? y - upper - 10 : y + height - lower + 10;
          scroller.current?.scrollTo({ y: Math.max(0, scrollY.current + move), animated: true });
          timer = setTimeout(() => measure(attempt + 1), 330);
          return;
        }
        setTourRect({ x: Math.max(6, x - 6), y: Math.max(6, y - 6), width: Math.min(windowWidth - 12, width + 12), height: height + 12 });
      });
    };
    timer = setTimeout(() => measure(0), 180);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [tourOpen, tourIndex, screenFocused, windowWidth, windowHeight, insets.top, insets.bottom]);

  const completeTour = useCallback(async () => {
    if (tourBusy) return;
    setTourBusy(true); setTourError('');
    try {
      await api('/auth/onboarding/tour/complete', { method: 'POST' });
      setTourOpen(false);
    } catch { setTourError('Tanishtirishni saqlab bo‘lmadi. Qayta urinib ko‘ring.'); }
    finally { setTourBusy(false); }
  }, [tourBusy]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const goalsDone = [
    user?.profile?.dailyTestCount,
    user?.profile?.dailyMatchCount,
    user?.profile?.dailyWriteCount,
  ].filter((count) => (count ?? 0) > 0).length;

  return <SafeAreaView edges={['top']} style={styles.root}>
    <AppBackground />
    <ScrollView ref={scroller} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" onScroll={event => { scrollY.current = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={16} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />} showsVerticalScrollIndicator={false}>
      <View style={styles.intro}>
        <View style={styles.introTopRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Qidiruvni ochish" onPress={() => router.push('/search')} style={({ pressed }) => [styles.search, pressed && styles.pressed]}>
            <Ionicons name="search-outline" size={24} color={colors.secondary} />
            <Text style={styles.searchText}>Qidirish</Text>
          </Pressable>
          <View style={styles.profileActions}>
            <View accessible accessibilityLabel={`${user?.profile?.streak ?? 0} kunlik seriya`} style={styles.streak}><Ionicons name="flame-outline" size={16} color={colors.muted} /><Text style={styles.streakValue}>{user?.profile?.streak ?? 0}</Text></View>
            <View ref={node => { targets.current.profile = node; }} collapsable={false}><Pressable accessibilityRole="button" accessibilityLabel="Profilim" hitSlop={4} onPress={() => router.push('/profile')} style={styles.avatar}><ProfileAvatar username={user?.username ?? ''} avatarUrl={user?.avatarUrl} textStyle={styles.avatarLetter} /></Pressable></View>
          </View>
        </View>
        <Text style={styles.greeting}>Konnichiwa,{"\n"}<Text style={styles.greetingName}>{user?.username}</Text>!</Text>
      </View>

      {error ? <Notice message={error} /> : null}
      <View ref={node => { targets.current.review = node; }} collapsable={false}>
      {loading && !progress ? <View style={styles.reviewCard}><ActivityIndicator color={colors.primary} /></View> : !progress ? (
        <Pressable onPress={() => void load()} style={styles.reviewCard}><Text style={styles.reviewTitle}>Takrorlash holatini yuklash</Text><Text style={styles.reviewDetail}>Qayta urinish uchun bosing.</Text></Pressable>
      ) : progress.totalSaved === 0 ? (
        <View style={styles.reviewCard}>
          <Text style={styles.reviewTitle}>Birinchi so‘zlaringizni saqlang</Text>
          <Text style={styles.reviewDetail}>Bitta so‘zdan boshlab ham takrorlash mumkin.</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/dictionary')} style={styles.reviewButton}><Text style={styles.reviewButtonText}>Lug‘atga o‘tish</Text><Ionicons name="arrow-forward" size={17} color={colors.onPrimary} /></Pressable>
        </View>
      ) : progress.dueTodayCount === 0 ? (
        <View style={styles.reviewCard}>
          <Text style={styles.reviewTitle}>Bugungi takrorlash tugadi</Text>
          <Text style={styles.reviewDetail}>Navbatdagi so‘zlar vaqti kelganda shu yerda paydo bo‘ladi.</Text>
          {kanji ? <KanjiDueChip due={kanji.due} /> : null}
          <Pressable accessibilityRole="button" onPress={() => router.push('/games')} style={styles.reviewButton}><Text style={styles.reviewButtonText}>Baribir mashq qilish</Text><Ionicons name="arrow-forward" size={17} color={colors.onPrimary} /></Pressable>
        </View>
      ) : (
        <View style={styles.reviewGlow}>
          <LinearGradient colors={[themeColor(colors, '#391F1B'), themeColor(colors, '#221D1A'), themeColor(colors, '#402718')]} locations={[0, 0.5, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.reviewDueCard}>
            <View pointerEvents="none" style={styles.reviewDecoration}><Ionicons name="sparkles-outline" size={36} color={themeColor(colors, "#81382D")} /></View>
            <View style={styles.reviewQueue}><View style={styles.dueBlock}><Text style={styles.dueCount}>{progress.dueTodayCount}</Text><Text style={styles.dueLabel}>SO‘Z</Text></View><View style={styles.queueText}><Text style={styles.reviewTitle}>Takrorlash vaqti</Text><Text style={styles.reviewDetail}>{[progress.newCount > 0 ? `${progress.newCount} ta yangi so‘z` : null, progress.reviewDueCount > 0 ? `${progress.reviewDueCount} ta takrorlash` : null].filter(Boolean).join(' · ')}</Text>{kanji ? <KanjiDueChip due={kanji.due} /> : null}</View></View>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/game/[type]', params: { type: 'MIXED', dueOnly: 'true' } })} style={[styles.reviewButton, styles.reviewDueButton]}><Text style={styles.reviewButtonText}>Takrorlashni boshlash</Text><Ionicons name="arrow-forward" size={17} color={colors.onPrimary} /></Pressable>
          </LinearGradient>
        </View>
      )}
      </View>

      {FEATURES.kanji && kanji ? <TodayKanjiCard summary={kanji} /> : null}

      <View style={styles.section}>
        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Tezkor kirish</Text><Pressable onPress={() => router.push('/tools')}><Text style={styles.sectionAction}>Barchasi →</Text></Pressable></View>
        <View style={styles.linkGrid} onLayout={event => setGridWidth(event.nativeEvent.layout.width)}>
          {quickLinks.map((link) => <View key={link.href} ref={node => { if (link.tourKey) targets.current[link.tourKey] = node; }} collapsable={false} style={[styles.linkCardWrap, cardWidth ? { width: cardWidth, flexGrow: 0 } : null]}>
            <Pressable testID={`home-card-${link.href.slice(1)}`} accessibilityRole="button" accessibilityLabel={`${link.title}. ${link.detail}`} onPress={() => router.push(link.href)} style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}>
              {link.image ? <View pointerEvents="none" style={styles.linkArt}>
                <View style={styles.linkArtBox} />
                <Image source={link.image} contentFit="contain" accessible={false} style={styles.linkImage} />
              </View> : <KanjiLinkArt />}
              <Text style={[styles.linkTitle, windowWidth < 360 && styles.linkTitleCompact]}>{link.title}</Text>
            </Pressable>
          </View>)}
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Bugungi natija</Text><Pressable onPress={() => router.push('/games')}><Text style={styles.sectionAction}>Mashqlar →</Text></Pressable></View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Kunlik maqsad: ${goalsDone} / 3. Mashqlarni ochish`} onPress={() => router.push('/games')} style={styles.goalCard}>
          <View style={styles.goalHeading}><Text style={styles.goalLabel}>Kunlik maqsad</Text><Text style={styles.goalValue}>{goalsDone} / 3</Text></View>
          <View style={styles.goalTrack}><View style={[styles.goalFill, { width: `${(goalsDone / 3) * 100}%` }]} /></View>
        </Pressable>
        {progress ? <MasteryStats totalSaved={progress.totalSaved} levelBreakdown={progress.levelBreakdown ?? []} /> : null}
      </View>
    </ScrollView>
    <AppTour visible={tourOpen && screenFocused} steps={tourSteps} index={tourIndex} target={tourRect} busy={tourBusy} error={tourError} onBack={() => { setTourError(''); setTourIndex(value => Math.max(0, value - 1)); }} onNext={() => { if (tourIndex === tourSteps.length - 1) void completeTour(); else { setTourError(''); setTourIndex(value => value + 1); } }} onSkip={() => void completeTour()} />
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  introTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  profileActions: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  search: { flex: 1, minWidth: 0, height: 48, paddingHorizontal: 14, gap: 10, borderRadius: 24, backgroundColor: themeColor(colors, 'rgba(31,29,28,0.8)'), borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center' },
  searchText: { color: colors.secondary, fontSize: 16, fontWeight: '500' },
  streak: { minWidth: 48, height: 32, paddingHorizontal: 10, borderRadius: 17, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  streakValue: { color: colors.text, fontWeight: '800', fontSize: 13 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: themeColor(colors, '#3C2421'), borderWidth: 1, borderColor: themeColor(colors, '#6A3630'), alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { color: colors.primary, fontWeight: '900', fontSize: 20 },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 120, gap: 23 },
  intro: { gap: 14 },
  greeting: { color: colors.text, fontSize: 26, lineHeight: 30, fontWeight: '900', letterSpacing: -0.5 },
  greetingName: { color: colors.primary },
  reviewCard: { backgroundColor: themeColor(colors, 'rgba(31,29,28,0.9)'), borderWidth: 1, borderColor: colors.border, borderRadius: 22, padding: 18, minHeight: 142, justifyContent: 'center', gap: 16, overflow: 'hidden' },
  reviewGlow: { borderRadius: 22, backgroundColor: themeColor(colors, '#211E1D'), shadowColor: colors.primary, shadowOpacity: 0.18, shadowOffset: { width: 0, height: 10 }, shadowRadius: 20, elevation: 5 },
  reviewDueCard: { borderWidth: 1, borderColor: themeColor(colors, '#5A2B22'), borderRadius: 22, padding: 18, minHeight: 142, justifyContent: 'center', gap: 16, overflow: 'hidden' },
  reviewDecoration: { position: 'absolute', top: -16, right: -12, width: 80, height: 80, borderRadius: 26, backgroundColor: themeColor(colors, '#3B211D'), alignItems: 'center', justifyContent: 'center' },
  reviewTitle: { color: colors.text, fontSize: 17, fontWeight: '900' },
  reviewDetail: { color: colors.secondary, fontSize: 12, lineHeight: 18 },
  reviewButton: { minHeight: 40, backgroundColor: colors.primary, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  reviewDueButton: { shadowColor: colors.primary, shadowOpacity: 0.32, shadowOffset: { width: 0, height: 3 }, shadowRadius: 12, elevation: 4 },
  reviewButtonText: { color: colors.onPrimary, fontSize: 13, fontWeight: '800' },
  reviewQueue: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  dueBlock: { minWidth: 39, paddingRight: 16, borderRightWidth: 1, borderRightColor: colors.border, alignItems: 'center' },
  dueCount: { color: colors.primary, fontSize: 30, lineHeight: 33, fontWeight: '900' },
  dueLabel: { color: colors.muted, fontSize: 10, lineHeight: 12, fontWeight: '700', letterSpacing: 1 },
  queueText: { flex: 1, gap: 3 },
  section: { gap: 12 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  sectionAction: { color: colors.primary, fontSize: 11, fontWeight: '800' },
  linkGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: LINK_GAP },
  linkCardWrap: { width: '22%', flexGrow: 1 },
  linkCard: { flex: 1, minHeight: 93, paddingTop: 4, paddingBottom: 6, alignItems: 'center', gap: 7 },
  linkArt: { width: '100%', height: 62, alignItems: 'center', justifyContent: 'flex-end' },
  linkArtBox: { width: '85%', maxWidth: 70, height: 54, borderRadius: 15, backgroundColor: colors.background === '#FFFFFF' ? '#E2EBC9' : '#39452A' },
  linkImage: { position: 'absolute', top: -6, width: '92%', maxWidth: 96, height: 70 },
  pressed: { opacity: 0.7 },
  linkTitle: { color: colors.text, fontSize: 12, lineHeight: 14, fontWeight: '900', textAlign: 'center' },
  linkTitleCompact: { fontSize: 10 },
  goalCard: { backgroundColor: themeColor(colors, 'rgba(42,39,37,0.9)'), borderWidth: 1, borderColor: colors.border, borderRadius: 20, padding: 15, gap: 12 },
  goalHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  goalLabel: { color: colors.secondary, fontSize: 12, fontWeight: '700' },
  goalValue: { color: colors.primary, fontSize: 12, fontWeight: '900' },
  goalTrack: { height: 7, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' },
  goalFill: { height: 7, borderRadius: 4, backgroundColor: colors.primary },
});
