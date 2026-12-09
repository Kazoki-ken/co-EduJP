import { AppBackground } from '../../components/app-background';
import { ProfileAvatar } from '../../components/profile-avatar';
import { PremiumIcon } from '../../components/premium-icon';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CenterState, Notice } from '../../components/ui';
import { api } from '../../lib/api';
import { rememberSearch, SEARCH_QUERY_MAX_LENGTH } from '../../lib/search-history';
import { radius, useTheme, type ThemeColors, themeColor } from '../../lib/theme';
import { usePremiumSheet } from '../../components/premium-sheet';
import { FEATURES } from '../../lib/features';
import { KanjiSearchResults, KanjiSearchStrip, useSearchKanji } from '../../components/kanji/dictionary-kanji';

type Tab = 'words' | 'kanji' | 'topics' | 'books' | 'users';
interface Word { id: string; japaneseWord: string; hiragana: string; meaning: string; isSaved: boolean }
interface Book { id: string; title: string; description?: string|null; _count?: { topics: number }; isSaved: boolean }
interface Topic { id: string; name: string; bookId?: string|null; _count?: { wordTopics: number }; isSaved: boolean }
interface Author { id: string; username: string; avatarUrl?: string|null; isPremium: boolean; publicTopics: number; publicBooks: number; saves?: number }
interface Page<T> { data: T[]; meta: { page: number; totalPages: number; total: number } }

const tabs = [
  { id: 'words', label: 'So‘zlar' },
  // Kanji appear only in search (and on word pages): no separate kanji browser here.
  ...(FEATURES.kanji ? [{ id: 'kanji', label: '漢 Kanji' } as const] : []),
  { id: 'topics', label: 'Mavzular' },
  { id: 'books', label: 'Kitoblar' },
  { id: 'users', label: 'Mualliflar' },
] as const;

export default function DictionaryScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { q } = useLocalSearchParams<{ q?: string | string[] }>();
  const incomingQuery = Array.isArray(q) ? q[0] : q;
  const [tab, setTab] = useState<Tab>('words');
  const [query, setQuery] = useState(incomingQuery ?? '');
  const [term, setTerm] = useState(incomingQuery?.trim() ?? '');
  const [words, setWords] = useState<Word[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [authors, setAuthors] = useState<Author[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { handlePremiumError } = usePremiumSheet();
  const [error, setError] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const requestId = useRef(0);

  useFocusEffect(useCallback(() => {
    if (incomingQuery === undefined) return;
    setTab('words'); setQuery(incomingQuery); setTerm(incomingQuery.trim()); setPage(1); setError('');
    // Consume the search so the same word can be submitted again from Home.
    router.setParams({ q: undefined });
  }, [incomingQuery]));

  useEffect(() => { const timer = setTimeout(() => setTerm(query.trim()), 350); return () => clearTimeout(timer); }, [query]);

  const load = useCallback(async (nextPage = 1, append = false) => {
    const serial = ++requestId.current;
    if (append) setMore(true); else setLoading(true);
    setError('');
    try {
      if (tab === 'kanji') {
        // KanjiSearchResults loads its own list.
      } else if (tab === 'words') {
        const result = await api<Page<Word>>(`/words?page=${nextPage}&limit=25&compact=true${term ? `&search=${encodeURIComponent(term)}` : ''}`);
        if (serial !== requestId.current) return;
        setWords((current) => append ? [...current, ...result.data] : result.data);
        setPage(result.meta.page); setPages(result.meta.totalPages); setTotal(result.meta.total);
      } else if (tab === 'topics') {
        const result = await api<Topic[]>('/topics');
        if (serial !== requestId.current) return;
        setTopics(result); setTotal(result.length); setPages(1); setPage(1);
      } else if (tab === 'books') {
        const result = await api<Page<Book>>(`/books?page=${nextPage}&limit=100`);
        if (serial !== requestId.current) return;
        setBooks((current) => append ? [...current, ...result.data] : result.data);
        setPage(result.meta.page); setPages(result.meta.totalPages); setTotal(result.meta.total);
      } else {
        const result = term
          ? await api<Page<Author>>(`/community/users?search=${encodeURIComponent(term)}&page=${nextPage}&limit=24`)
          : { data: (await api<{ data: Author[] }>('/community/users?sort=popular&limit=10')).data, meta: { page: 1, totalPages: 1, total: 0 } };
        if (serial !== requestId.current) return;
        setAuthors((current) => append ? [...current, ...result.data] : result.data);
        setPage(result.meta.page); setPages(result.meta.totalPages); setTotal(result.meta.total || result.data.length);
      }
    } catch (cause) {
      if (serial === requestId.current) setError(cause instanceof Error ? cause.message : 'Qidiruv yuklanmadi.');
    } finally {
      if (serial === requestId.current) { setLoading(false); setMore(false); setRefreshing(false); }
    }
  }, [tab, term]);

  useFocusEffect(useCallback(() => { void load(); return () => { requestId.current++; }; }, [load]));

  function selectTab(next: Tab) {
    if (next === tab) return;
    setTab(next); setTerm(query.trim()); setPage(1); setError('');
    void Haptics.selectionAsync().catch(() => {});
  }

  function submitSearch() {
    const search = query.trim();
    setTerm(search);
    if (search) void rememberSearch(search).catch(() => {});
  }

  async function toggleWord(word: Word) {
    try {
      const result = await api<{ saved: boolean }>(`/words/${word.id}/save`, { method: 'POST' });
      setWords((current) => current.map((item) => item.id === word.id ? { ...item, isSaved: result.saved } : item));
      void Haptics.selectionAsync().catch(() => {});
    } catch (cause) { if (!handlePremiumError(cause, 'library')) setError(cause instanceof Error ? cause.message : 'So‘z saqlanmadi.'); }
  }

  const searchKanji = useSearchKanji(term, words.slice(0, 25).map((item) => item.japaneseWord), FEATURES.kanji && tab === 'words');
  const filteredTopics = topics.filter((item) => item.name.toLocaleLowerCase().includes(term.toLocaleLowerCase()));
  const filteredBooks = books.filter((item) => `${item.title} ${item.description ?? ''}`.toLocaleLowerCase().includes(term.toLocaleLowerCase()));
  const directoryItems = tab === 'topics' ? filteredTopics : tab === 'books' ? filteredBooks : authors;
  const count = tab === 'topics' ? filteredTopics.length : tab === 'books' ? filteredBooks.length : total;

  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground />
    <View style={[styles.search, searchFocused && styles.searchFocused]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Qidirish" onPress={submitSearch} style={styles.searchIcon}><Ionicons name="search-outline" size={23} color={colors.secondary} /></Pressable>
      <TextInput accessibilityLabel="Lug‘atdan qidirish" value={query} onChangeText={setQuery} onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)} placeholder={FEATURES.kanji ? 'So‘z, romaji, ma’no yoki kanji' : 'So‘z, romaji yoki ma’no'} placeholderTextColor={colors.muted} selectionColor={colors.primary} autoCorrect={false} autoCapitalize="none" maxLength={SEARCH_QUERY_MAX_LENGTH} style={styles.searchInput} clearButtonMode="while-editing" returnKeyType="search" onSubmitEditing={submitSearch} />
    </View>
    <View style={styles.tabsRow}>{tabs.map((item) => <Pressable key={item.id} accessibilityRole="tab" accessibilityState={{ selected: tab === item.id }} onPress={() => selectTab(item.id)} style={[styles.tab, tab === item.id && styles.activeTab]}><Text style={[styles.tabText, tab === item.id && styles.activeTabText]}>{item.label}</Text></Pressable>)}</View>
    <Text style={styles.subtitle}>{tab === 'words' ? `${total.toLocaleString()} ta so‘z` : tab === 'kanji' ? 'N5–N1 kanjilari' : tab === 'users' ? 'Ulashilgan materiallar' : `${count} ta ${tab === 'books' ? 'kitob' : 'mavzu'}`}</Text>
    {error ? <View style={styles.error}><Notice message={error} /></View> : null}
    {tab === 'kanji' ? <KanjiSearchResults term={term} /> : loading ? <CenterState title="Yuklanmoqda" busy /> : tab === 'words' ? <FlatList data={words} keyExtractor={(item) => item.id} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} initialNumToRender={12} maxToRenderPerBatch={12} windowSize={7}
      ListHeaderComponent={!term ? <Text style={styles.sectionHeading}>Namuna so‘zlar</Text> : <KanjiSearchStrip items={searchKanji} onAll={() => selectTab('kanji')} />}
      renderItem={({ item }) => <Pressable onPress={() => router.push({ pathname: '/word/[id]', params: { id: item.id } })} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}><View style={styles.rowMain}><Text style={styles.japanese}>{item.japaneseWord}</Text><Text style={styles.reading}>{item.hiragana}</Text><Text style={styles.detail}>{item.meaning}</Text></View><Pressable accessibilityLabel={item.isSaved ? 'So‘zni saqlanganlardan olish' : 'So‘zni saqlash'} onPress={() => void toggleWord(item)} style={styles.bookmark}><Ionicons name={item.isSaved ? 'bookmark' : 'bookmark-outline'} size={21} color={item.isSaved ? colors.primary : colors.muted} /></Pressable></Pressable>}
      ListEmptyComponent={<CenterState title="So‘z topilmadi" detail="Boshqa so‘zni qidirib ko‘ring." icon="search-outline" />}
      ListFooterComponent={more ? <ActivityIndicator color={colors.primary} style={{ margin: 18 }} /> : null}
      onEndReachedThreshold={0.4} onEndReached={() => { if (!more && page < pages) void load(page + 1, true); }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.primary} />} /> :
      <ScrollView contentContainerStyle={styles.list} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.primary} />}>
        {!term ? <Text style={styles.sectionHeading}>{tab === 'topics' ? 'Namuna mavzular' : tab === 'books' ? 'Namuna kitoblar' : 'Mualliflar'}</Text> : null}
        {directoryItems.length === 0 ? <CenterState title="Natija topilmadi" detail={term ? 'Boshqa nom bilan qidirib ko‘ring.' : 'Hozircha material yo‘q.'} icon="search-outline" /> : null}
        {tab === 'topics' ? filteredTopics.map((topic) => <Pressable key={topic.id} onPress={() => router.push({ pathname: '/topic/[id]', params: { id: topic.id, name: topic.name } })} style={styles.row}><View style={styles.rowIcon}><Ionicons name="layers-outline" size={22} color={colors.primary} /></View><View style={styles.rowMain}><Text style={styles.rowTitle}>{topic.name}</Text><Text style={styles.detail}>{topic._count?.wordTopics ?? 0} ta so‘z{topic.isSaved ? ' · Saqlangan' : ''}</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>) : null}
        {tab === 'books' ? filteredBooks.map((book) => <Pressable key={book.id} onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id } })} style={styles.row}><View style={[styles.rowIcon, { backgroundColor: themeColor(colors, '#3B301F') }]}><Ionicons name="book-outline" size={22} color={colors.accent} /></View><View style={styles.rowMain}><Text style={styles.rowTitle}>{book.title}</Text><Text numberOfLines={2} style={styles.detail}>{book._count?.topics ?? 0} ta mavzu{book.description ? ` · ${book.description}` : ''}</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>) : null}
        {tab === 'users' ? authors.map((author) => <Pressable key={author.id} onPress={() => router.push({ pathname: '/community-user/[username]', params: { username: author.username } })} style={styles.row}><View style={styles.avatar}><ProfileAvatar username={author.username} avatarUrl={author.avatarUrl} textStyle={styles.avatarText} /></View><View style={styles.rowMain}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={[styles.rowTitle, { flexShrink: 1 }]} numberOfLines={1}>{author.username}</Text>{FEATURES.premium && author.isPremium ? <PremiumIcon size={16} /> : null}</View><Text style={styles.detail}>{author.publicTopics} mavzu · {author.publicBooks} kitob{author.saves ? ` · ${author.saves} saqlash` : ''}</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>) : null}
        {page < pages ? <Pressable disabled={more} onPress={() => void load(page + 1, true)} style={styles.more}><Text style={styles.moreText}>{more ? 'Yuklanmoqda...' : 'Yana ko‘rsatish'}</Text></Pressable> : null}
      </ScrollView>}
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, subtitle: { color: colors.muted, fontSize: 13, marginHorizontal: 20, marginBottom: 14 },
  tabsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginHorizontal: 20, marginBottom: 12 }, tab: { minHeight: 32, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 11, paddingVertical: 6, borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.surface }, activeTab: { backgroundColor: colors.primary, borderColor: colors.primary, shadowColor: colors.primary, shadowOpacity: 0.2, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6, elevation: 2 }, tabText: { color: colors.secondary, fontSize: 11, fontWeight: '800' }, activeTabText: { color: colors.onPrimary },
  search: { height: 48, marginHorizontal: 20, marginTop: 20, marginBottom: 14, paddingRight: 12, borderWidth: 1, borderColor: 'transparent', backgroundColor: colors.surfaceSoft, borderRadius: 24, flexDirection: 'row', alignItems: 'center' }, searchFocused: { borderColor: colors.primary }, searchIcon: { width: 42, height: 48, alignItems: 'center', justifyContent: 'center' }, searchInput: { flex: 1, minWidth: 0, height: '100%', paddingVertical: 0, color: colors.text, fontSize: 16, fontWeight: '500', fontFamily: Platform.OS === 'web' ? 'system-ui' : undefined, outlineWidth: 0 }, error: { marginHorizontal: 20, marginBottom: 12 }, list: { paddingHorizontal: 20, paddingBottom: 120, flexGrow: 1, gap: 9 }, sectionHeading: { color: colors.text, fontSize: 15, fontWeight: '800', marginBottom: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.small, padding: 12, minHeight: 70 }, rowMain: { flex: 1 }, japanese: { color: colors.text, fontSize: 20, fontWeight: '800' }, reading: { color: colors.primary, fontSize: 12, marginTop: 2 }, detail: { color: colors.secondary, fontSize: 12, marginTop: 5, lineHeight: 18 }, rowTitle: { color: colors.text, fontSize: 15, fontWeight: '800' }, bookmark: { padding: 11 }, rowIcon: { width: 45, height: 45, borderRadius: 12, backgroundColor: themeColor(colors, '#3C2421'), alignItems: 'center', justifyContent: 'center' }, avatar: { width: 45, height: 45, borderRadius: 23, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }, avatarText: { color: colors.onPrimary, fontSize: 18, fontWeight: '900' }, more: { alignSelf: 'center', padding: 15 }, moreText: { color: colors.primary, fontWeight: '800' },
});
