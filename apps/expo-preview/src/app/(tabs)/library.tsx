import { AppBackground } from '../../components/app-background';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardSheet } from '../../components/keyboard-sheet';
import { Card, CenterState, CloseButton, Notice, PrimaryButton } from '../../components/ui';
import { usePremiumSheet } from '../../components/premium-sheet';
import { api, jsonBody } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { FEATURES } from '../../lib/features';
import { LibraryKanjiPanel } from '../../components/kanji/library-kanji';
import { radius, useTheme, type ThemeColors, themeColor } from '../../lib/theme';

interface LibrarySummary { bookCount: number; topicCount: number; wordCount: number; publicTopics: number }
interface MyBook { id: string; title: string; description: string | null; isPublic: boolean; _count: { topics: number } }
interface MyTopic { id: string; name: string; description?: string | null; isPublic: boolean; _count: { wordTopics: number }; book?: { title: string } | null }
interface SavedBook { id: string; title: string; authorId: string | null; author: { username: string } | null; _count: { topics: number } }
interface SavedTopic { id: string; name: string; authorId: string | null; author: { username: string } | null; _count: { wordTopics: number }; book?: { title: string } | null }
interface SavedPage<T> { data: T[]; meta: { page: number; totalPages: number } }

export default function LibraryScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { user } = useAuth();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<'books' | 'topics' | 'kanji'>(FEATURES.kanji && params.tab === 'kanji' ? 'kanji' : 'books');
  const [kanjiCount, setKanjiCount] = useState<number | null>(null);
  // Opened again from the kanji hub's bookmark button: switch to the tab and consume the param.
  useEffect(() => {
    if (!FEATURES.kanji || params.tab !== 'kanji') return;
    setTab('kanji');
    router.setParams({ tab: undefined });
  }, [params.tab]);
  const [summary, setSummary] = useState<LibrarySummary | null>(null);
  const [books, setBooks] = useState<MyBook[]>([]);
  const [topics, setTopics] = useState<MyTopic[]>([]);
  const [savedBooks, setSavedBooks] = useState<SavedBook[]>([]);
  const [savedTopics, setSavedTopics] = useState<SavedTopic[]>([]);
  const [savedBookPage, setSavedBookPage] = useState(1);
  const [savedBookPages, setSavedBookPages] = useState(1);
  const [savedTopicPage, setSavedTopicPage] = useState(1);
  const [savedTopicPages, setSavedTopicPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const { handlePremiumError } = usePremiumSheet();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [nextSummary, nextBooks, nextTopics, nextSavedBooks, nextSavedTopics] = await Promise.all([
        api<LibrarySummary>('/library/summary'),
        api<{ data: MyBook[] }>('/library/books'),
        api<{ data: MyTopic[] }>('/library/topics'),
        api<SavedPage<SavedBook>>('/users/me/saved-books?page=1&limit=20'),
        api<SavedPage<SavedTopic>>('/users/me/saved-topics?page=1&limit=20'),
      ]);
      setSummary(nextSummary); setBooks(nextBooks.data); setTopics(nextTopics.data);
      setSavedBooks(nextSavedBooks.data); setSavedBookPage(1); setSavedBookPages(nextSavedBooks.meta.totalPages);
      setSavedTopics(nextSavedTopics.data); setSavedTopicPage(1); setSavedTopicPages(nextSavedTopics.meta.totalPages);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Shaxsiy lug‘at yuklanmadi.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function loadMoreSaved() {
    if (loadingMore) return;
    const isBook = tab === 'books';
    const page = isBook ? savedBookPage + 1 : savedTopicPage + 1;
    if (page > (isBook ? savedBookPages : savedTopicPages)) return;
    setLoadingMore(true); setError('');
    try {
      if (isBook) {
        const result = await api<SavedPage<SavedBook>>(`/users/me/saved-books?page=${page}&limit=20`);
        setSavedBooks(current => [...current, ...result.data]); setSavedBookPage(page); setSavedBookPages(result.meta.totalPages);
      } else {
        const result = await api<SavedPage<SavedTopic>>(`/users/me/saved-topics?page=${page}&limit=20`);
        setSavedTopics(current => [...current, ...result.data]); setSavedTopicPage(page); setSavedTopicPages(result.meta.totalPages);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Saqlanganlar yuklanmadi.'); }
    finally { setLoadingMore(false); }
  }

  async function create() {
    if (!name.trim()) { setError('Nom kiriting.'); return; }
    setCreating(true); setError('');
    try {
      await api('/library/books', jsonBody({ title: name.trim(), isPublic: false }));
      setCreateOpen(false); setName(''); await load();
    } catch (cause) { if (!handlePremiumError(cause, 'library')) setError(cause instanceof Error ? cause.message : 'Yaratib bo‘lmadi.'); }
    finally { setCreating(false); }
  }

  const externalSavedBooks = savedBooks.filter(book => book.authorId !== user?.id);
  const externalSavedTopics = savedTopics.filter(topic => topic.authorId !== user?.id);

  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground />
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.primary} />} showsVerticalScrollIndicator={false}>
      <View style={styles.header}><View><Text style={styles.title}>Lug‘atlarim</Text><Text style={styles.subtitle}>Yaratgan va saqlagan materiallaringiz</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Yangi yaratish" onPress={() => { if (tab === 'kanji') router.push('/kanji'); else if (tab === 'topics') router.push('/new-topic'); else setCreateOpen(true); }} style={styles.addButton}><Ionicons name="add" size={24} color={colors.onPrimary} /></Pressable></View>
      {error ? <Notice message={error} /> : null}
      <View style={styles.stats}><Card style={styles.stat}><Text style={styles.statNumber}>{summary?.bookCount ?? '—'}</Text><Text style={styles.statLabel}>Yaratgan kitob</Text></Card><Card style={styles.stat}><Text style={styles.statNumber}>{summary?.topicCount ?? '—'}</Text><Text style={styles.statLabel}>Yaratgan mavzu</Text></Card>{tab === 'kanji' ? <Card style={StyleSheet.flatten([styles.stat, styles.statActive])}><Text style={styles.statNumber}>{kanjiCount ?? '—'}</Text><Text style={styles.statLabel}>Saqlangan kanji</Text></Card> : <Card style={styles.stat}><Text style={styles.statNumber}>{summary?.wordCount ?? '—'}</Text><Text style={styles.statLabel}>Yaratgan so‘z</Text></Card>}</View>
      <View style={styles.segment}><Pressable onPress={() => setTab('books')} style={[styles.segmentButton, tab === 'books' && styles.segmentSelected]}><Text style={[styles.segmentText, tab === 'books' && styles.segmentTextSelected]}>Kitoblar</Text></Pressable><Pressable onPress={() => setTab('topics')} style={[styles.segmentButton, tab === 'topics' && styles.segmentSelected]}><Text style={[styles.segmentText, tab === 'topics' && styles.segmentTextSelected]}>Mavzular</Text></Pressable>{FEATURES.kanji ? <Pressable accessibilityRole="tab" accessibilityState={{ selected: tab === 'kanji' }} onPress={() => setTab('kanji')} style={[styles.segmentButton, styles.segmentKanji, tab === 'kanji' && styles.segmentSelected]}><Text style={[styles.segmentText, styles.segmentGlyph, tab === 'kanji' && styles.segmentTextSelected]}>漢</Text><Text style={[styles.segmentText, tab === 'kanji' && styles.segmentTextSelected]}>Kanjilar</Text></Pressable> : null}</View>
      {tab === 'kanji' ? <LibraryKanjiPanel onCount={setKanjiCount} /> : loading ? <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 50 }} /> : tab === 'books' ? <>
        {books.length > 0 ? <Text style={styles.sectionTitle}>Kitoblarim</Text> : null}
        {books.map(book => <Pressable key={book.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/my-book/[id]', params: { id: book.id } })} style={styles.row}><View style={styles.rowIcon}><Ionicons name="book-outline" size={22} color={colors.primary} /></View><View style={styles.rowText}><Text style={styles.rowTitle}>{book.title}</Text><Text style={styles.rowDetail}>{book._count.topics} ta mavzu{book.description ? ` · ${book.description}` : ''}</Text><View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Ionicons name={book.isPublic ? 'globe-outline' : 'lock-closed-outline'} size={12} color={colors.primary} /><Text style={styles.visibility}>{book.isPublic ? 'Ochiq' : 'Shaxsiy'}</Text></View></View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>)}
        {externalSavedBooks.length > 0 ? <Text style={styles.sectionTitle}>Saqlangan kitoblar</Text> : null}
        {externalSavedBooks.map(book => <Pressable key={book.id} accessibilityRole="button" onPress={() => book.author ? router.push({ pathname: '/community-book/[id]', params: { id: book.id, username: book.author.username } }) : router.push({ pathname: '/book/[id]', params: { id: book.id } })} style={styles.row}><View style={styles.rowIcon}><Ionicons name="bookmark" size={21} color={colors.primary} /></View><View style={styles.rowText}><Text style={styles.rowTitle}>{book.title}</Text><Text style={styles.rowDetail}>{book._count.topics} ta mavzu</Text><Text style={styles.visibility}>{book.author ? `Muallif: ${book.author.username}` : 'KitsuGO materiali'}</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>)}
        {savedBookPage < savedBookPages ? <Pressable accessibilityRole="button" disabled={loadingMore} onPress={() => void loadMoreSaved()} style={styles.more}><Text style={styles.moreText}>{loadingMore ? 'Yuklanmoqda...' : 'Yana ko‘rsatish'}</Text></Pressable> : null}
        {!books.length && !externalSavedBooks.length && savedBookPage >= savedBookPages ? <CenterState title="Hali kitob yo‘q" detail="Kitob yarating yoki boshqalarning kitobini saqlang." icon="book-outline" action="Kitob yaratish" onAction={() => setCreateOpen(true)} /> : null}
      </> : <>
        {topics.length > 0 ? <Text style={styles.sectionTitle}>Mavzularim</Text> : null}
        {topics.map(topic => <Pressable key={topic.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/my-topic/[id]', params: { id: topic.id } })} style={styles.row}><View style={styles.rowIcon}><Ionicons name="layers-outline" size={22} color={colors.primary} /></View><View style={styles.rowText}><Text style={styles.rowTitle}>{topic.name}</Text><Text style={styles.rowDetail}>{topic._count.wordTopics} ta so‘z{topic.book ? ` · ${topic.book.title}` : ''}</Text><View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Ionicons name={topic.isPublic ? 'globe-outline' : 'lock-closed-outline'} size={12} color={colors.primary} /><Text style={styles.visibility}>{topic.isPublic ? 'Ochiq' : 'Shaxsiy'}</Text></View></View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>)}
        {externalSavedTopics.length > 0 ? <Text style={styles.sectionTitle}>Saqlangan mavzular</Text> : null}
        {externalSavedTopics.map(topic => <Pressable key={topic.id} accessibilityRole="button" onPress={() => topic.author ? router.push({ pathname: '/community-topic/[id]', params: { id: topic.id } }) : router.push({ pathname: '/topic/[id]', params: { id: topic.id, name: topic.name } })} style={styles.row}><View style={styles.rowIcon}><Ionicons name="bookmark" size={21} color={colors.primary} /></View><View style={styles.rowText}><Text style={styles.rowTitle}>{topic.name}</Text><Text style={styles.rowDetail}>{topic._count.wordTopics} ta so‘z{topic.book ? ` · ${topic.book.title}` : ''}</Text><Text style={styles.visibility}>{topic.author ? `Muallif: ${topic.author.username}` : 'KitsuGO materiali'}</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>)}
        {savedTopicPage < savedTopicPages ? <Pressable accessibilityRole="button" disabled={loadingMore} onPress={() => void loadMoreSaved()} style={styles.more}><Text style={styles.moreText}>{loadingMore ? 'Yuklanmoqda...' : 'Yana ko‘rsatish'}</Text></Pressable> : null}
        {!topics.length && !externalSavedTopics.length && savedTopicPage >= savedTopicPages ? <CenterState title="Hali mavzu yo‘q" detail="Mavzu yarating yoki boshqalarning mavzusini saqlang." icon="layers-outline" action="Mavzu yaratish" onAction={() => router.push('/new-topic')} /> : null}
      </>}
    </ScrollView>
    <KeyboardSheet visible={createOpen} onClose={() => setCreateOpen(false)}><View style={styles.modal}><View style={styles.modalHeader}><Text style={styles.modalTitle}>Yangi kitob</Text><CloseButton label="Yaratish oynasini yopish" onPress={() => setCreateOpen(false)} /></View><TextInput value={name} onChangeText={setName} placeholder="Kitob nomi" placeholderTextColor={colors.muted} autoFocus style={styles.modalInput} maxLength={120} /><PrimaryButton title="Yaratish" busy={creating} onPress={() => void create()} /></View></KeyboardSheet>
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, content: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 120, gap: 17, flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, title: { color: colors.text, fontSize: 27, fontWeight: '900' }, subtitle: { color: colors.muted, fontSize: 12, marginTop: 4 }, addButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', gap: 9 }, stat: { flex: 1, alignItems: 'center', paddingVertical: 13, paddingHorizontal: 4 }, statNumber: { color: colors.primary, fontSize: 20, fontWeight: '900' }, statLabel: { color: colors.muted, fontSize: 11, marginTop: 3 },
  segment: { flexDirection: 'row', borderRadius: radius.small, padding: 4, backgroundColor: colors.surfaceSoft }, segmentButton: { flex: 1, paddingVertical: 11, alignItems: 'center', borderRadius: 9 }, segmentSelected: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, segmentText: { color: colors.muted, fontWeight: '700' }, segmentTextSelected: { color: colors.primary },
  segmentKanji: { flexDirection: 'row', justifyContent: 'center', gap: 5 }, segmentGlyph: { fontWeight: '600' }, statActive: { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: themeColor(colors, '#3C2421') },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '800', marginTop: 6 }, more: { alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 12 }, moreText: { color: colors.primary, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.small, padding: 13 }, rowIcon: { width: 44, height: 44, borderRadius: 11, backgroundColor: themeColor(colors, '#3C2421'), alignItems: 'center', justifyContent: 'center' }, rowText: { flex: 1 }, rowTitle: { color: colors.text, fontSize: 15, fontWeight: '800' }, rowDetail: { color: colors.muted, fontSize: 12, marginTop: 4 }, visibility: { color: colors.primary, fontSize: 11, marginTop: 5, fontWeight: '700' },
  modal: { backgroundColor: colors.background, borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large, padding: 22, gap: 20, paddingBottom: 38 }, modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, modalTitle: { color: colors.text, fontSize: 21, fontWeight: '800' }, modalInput: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.small, paddingHorizontal: 14, minHeight: 52, fontSize: 16, color: colors.text },
});
