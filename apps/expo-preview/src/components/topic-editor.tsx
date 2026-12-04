import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CardImage } from './card-image';
import { KeyboardSheet } from './keyboard-sheet';
import { PremiumIcon } from './premium-icon';
import { usePremiumSheet } from './premium-sheet';
import { CenterState, Notice, PrimaryButton } from './ui';
import { api, jsonBody } from '../lib/api';
import { pickCardImage, uploadCardImage, type CardImageAsset } from '../lib/card-images';
import { radius, useTheme, type ThemeColors } from '../lib/theme';

interface Book { id: string; title: string }
interface Entitlement { isPremium: boolean; featuresOpen?: boolean; limits: { maxWordsPerTopic: number | null } }
interface SavedTopic { id: string; name: string; description?: string | null; bookId?: string | null; isPublic: boolean }
interface SavedWord { id: string; japaneseWord: string; hiragana?: string | null; meaning: string; imageUrl?: string | null }
/**
 * `wordId` marks a card that already exists. `imageUrl` is the picture the
 * card points at on the server; `image` is a newly chosen one still to upload.
 */
interface DraftCard { id: string; wordId?: string; japaneseWord: string; hiragana: string; meaning: string; image: CardImageAsset | null; imageUrl: string | null }
type CardField = 'japaneseWord' | 'hiragana' | 'meaning';
const blankCard = (id: string): DraftCard => ({ id, japaneseWord: '', hiragana: '', meaning: '', image: null, imageUrl: null });
const hasContent = (card: DraftCard) => !!(card.japaneseWord.trim() || card.hiragana.trim() || card.meaning.trim() || card.image || card.imageUrl);
const snapshot = (draft: { name: string; description: string; bookId: string | null; isPublic: boolean; cards: DraftCard[] }) => JSON.stringify([
  draft.name, draft.description, draft.bookId, draft.isPublic,
  draft.cards.map(card => [card.wordId ?? null, card.japaneseWord, card.hiragana, card.meaning, card.imageUrl, !!card.image]),
]);

/** Creates a topic, or with a `topicId` param edits one: its details, cards and pictures in one screen. */
export default function TopicEditor() {
  const { colors, styles } = useTheme(createStyles);
  const params = useLocalSearchParams<{ bookId?: string; topicId?: string }>();
  const editId = params.topicId;
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [showDescription, setShowDescription] = useState(false);
  const [showReading, setShowReading] = useState(false);
  const [bookId, setBookId] = useState<string | null>(params.bookId ?? null);
  const [books, setBooks] = useState<Book[]>([]);
  const [entitlement, setEntitlement] = useState<Entitlement | null>(null);
  const [isPublic, setIsPublic] = useState(false);
  const [cards, setCards] = useState<DraftCard[]>(() => [blankCard('card-1'), blankCard('card-2')]);
  const [activeId, setActiveId] = useState('card-1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadingTopic, setLoadingTopic] = useState(!!editId);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const savedSnapshot = useRef('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [webKeyboardInset, setWebKeyboardInset] = useState(0);
  const nextCardId = useRef(3);
  const saving = useRef(false);
  const titleInput = useRef<TextInput>(null);
  const descriptionInput = useRef<TextInput>(null);
  const titleTop = useRef(0);
  const descriptionTop = useRef(0);
  const focusedSection = useRef<'title' | 'description' | null>(null);
  const scroll = useRef<ScrollView>(null);
  const inputs = useRef(new Map<string, TextInput>());
  const cardOffsets = useRef(new Map<string, number>());
  const cardsTop = useRef(0);
  const focused = useRef<{ id: string; field: CardField } | null>(null);
  const pendingFocus = useRef<string | null>(null);
  const activeIndex = Math.max(0, cards.findIndex(card => card.id === activeId));
  // featuresOpen: Premium, or the server's "Tekin davr" (older servers omit it).
  const imageOpen = !!entitlement && (entitlement.isPremium || !!entitlement.featuresOpen);
  const imageNeedsPremium = !!entitlement && !imageOpen;
  const { openPremium, handlePremiumError } = usePremiumSheet();
  const dirty = editId
    ? !loadingTopic && !loadError && snapshot({ name, description, bookId, isPublic, cards }) !== savedSnapshot.current
    : !!name.trim() || !!description.trim() || cards.some(hasContent);

  useEffect(() => {
    let cancelled = false;
    void api<{ data: Book[] }>('/library/books').then(result => { if (!cancelled) setBooks(result.data); }).catch(() => {});
    void api<Entitlement>('/premium/me').then(result => { if (!cancelled) setEntitlement(result); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    setLoadingTopic(true); setLoadError('');
    void Promise.all([
      api<{ data: SavedTopic[] }>('/library/topics'),
      api<{ data: SavedWord[] }>(`/library/topics/${editId}/words`),
    ]).then(([topics, words]) => {
      if (cancelled) return;
      const topic = topics.data.find(item => item.id === editId);
      if (!topic) throw new Error('Mavzu topilmadi.');
      const loaded = words.data.map((word, index): DraftCard => ({ id: `card-${index + 1}`, wordId: word.id, japaneseWord: word.japaneseWord, hiragana: word.hiragana ?? '', meaning: word.meaning, image: null, imageUrl: word.imageUrl ?? null }));
      const nextCards = loaded.length ? loaded : [blankCard('card-1')];
      const draft = { name: topic.name, description: topic.description ?? '', bookId: topic.bookId ?? null, isPublic: topic.isPublic, cards: nextCards };
      nextCardId.current = nextCards.length + 1;
      setName(draft.name); setDescription(draft.description); setShowDescription(!!draft.description); setBookId(draft.bookId); setIsPublic(draft.isPublic);
      setShowReading(loaded.some(card => card.hiragana)); setCards(nextCards); setActiveId(nextCards[0].id);
      savedSnapshot.current = snapshot(draft);
    }).catch(cause => { if (!cancelled) setLoadError(cause instanceof Error ? cause.message : 'Mavzu yuklanmadi.'); })
      .finally(() => { if (!cancelled) setLoadingTopic(false); });
    return () => { cancelled = true; };
  }, [editId, loadAttempt]);

  const scrollToFocused = useCallback(() => {
    if (focusedSection.current) {
      scroll.current?.scrollTo({ y: focusedSection.current === 'description' ? titleTop.current + descriptionTop.current - 10 : 0, animated: true });
      return;
    }
    const target = focused.current;
    if (!target) return;
    const fieldOffset = target.field === 'meaning' ? (showReading ? 160 : 100) : target.field === 'hiragana' ? 90 : 0;
    scroll.current?.scrollTo({ y: cardsTop.current + (cardOffsets.current.get(target.id) ?? 0) + fieldOffset - 10, animated: true });
  }, [showReading]);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => { setKeyboardVisible(true); scrollToFocused(); });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, [scrollToFocused]);
  useEffect(() => {
    if (Platform.OS !== 'web' || !window.visualViewport) return;
    const viewport = window.visualViewport;
    function update() {
      const inset = viewport.scale === 1 ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
      setWebKeyboardInset(inset); setKeyboardVisible(inset > 0);
    }
    update(); viewport.addEventListener('resize', update); viewport.addEventListener('scroll', update);
    return () => { viewport.removeEventListener('resize', update); viewport.removeEventListener('scroll', update); };
  }, []);
  useEffect(() => { if (webKeyboardInset) { const frame = requestAnimationFrame(scrollToFocused); return () => cancelAnimationFrame(frame); } }, [webKeyboardInset, scrollToFocused]);

  const close = useCallback(() => {
    if (saving.current) return;
    Keyboard.dismiss();
    if (dirty) setDiscardOpen(true); else router.back();
  }, [dirty]);
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; });
    return () => subscription.remove();
  }, [close]));

  function updateCard(id: string, patch: Partial<DraftCard>) { setCards(current => current.map(card => card.id === id ? { ...card, ...patch } : card)); }
  function focusCard(id: string, field: CardField) {
    setActiveId(id); focusedSection.current = null; focused.current = { id, field };
    if (keyboardVisible) requestAnimationFrame(scrollToFocused);
  }
  function focusSection(section: 'title' | 'description') {
    focused.current = null; focusedSection.current = section;
    if (keyboardVisible) requestAnimationFrame(scrollToFocused);
  }
  function dismissKeyboard() {
    Keyboard.dismiss();
    if (Platform.OS === 'web') {
      if (focusedSection.current === 'title') titleInput.current?.blur();
      else if (focusedSection.current === 'description') descriptionInput.current?.blur();
      else inputs.current.get(`${focused.current?.id}:${focused.current?.field}`)?.blur();
    }
  }
  function cardLayout(id: string, y: number) {
    cardOffsets.current.set(id, y);
    if (pendingFocus.current === id) {
      pendingFocus.current = null; focusedSection.current = null; focused.current = { id, field: 'japaneseWord' };
      inputs.current.get(`${id}:japaneseWord`)?.focus();
      requestAnimationFrame(scrollToFocused);
    } else if (keyboardVisible && focused.current?.id === id) requestAnimationFrame(scrollToFocused);
  }
  function addCard() {
    if (busy) return;
    if (cards.length >= 200) { setError('Bir mavzuga ko‘pi bilan 200 ta kartochka qo‘shish mumkin.'); return; }
    const id = `card-${nextCardId.current++}`;
    pendingFocus.current = id; setActiveId(id); setCards(current => [...current, blankCard(id)]);
  }
  function removeCard(id: string) {
    if (busy) return;
    if (cards.length === 1) {
      // The last card is cleared rather than removed, so there is always one to type into.
      const blank = blankCard(`card-${nextCardId.current++}`);
      focused.current = null; cardOffsets.current.delete(id); setActiveId(blank.id); setCards([blank]);
      return;
    }
    const remaining = cards.filter(card => card.id !== id);
    if (id === activeId) setActiveId(remaining[Math.min(activeIndex, remaining.length - 1)].id);
    if (focused.current?.id === id) focused.current = null;
    cardOffsets.current.delete(id); setCards(remaining);
  }
  async function chooseImage() {
    if (busy) return;
    setError('');
    if (!entitlement) { setError('Hisob holati yuklanmadi. Birozdan keyin yana urinib ko‘ring.'); return; }
    if (!imageOpen) { openPremium('images'); return; }
    const targetId = activeId;
    try {
      const image = await pickCardImage();
      if (image) updateCard(targetId, { image, imageUrl: null });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Rasmni tanlab bo‘lmadi. Qayta urinib ko‘ring.'); }
  }
  async function save() {
    if (saving.current) return;
    setError('');
    if (!name.trim()) { setError('Mavzu nomini kiriting.'); scroll.current?.scrollTo({ y: 0, animated: true }); titleInput.current?.focus(); return; }
    // An existing card that was emptied is an error, not a silent delete; the bin icon removes it.
    const filled = cards.filter(card => card.wordId || hasContent(card));
    const incomplete = filled.find(card => !card.japaneseWord.trim() || !card.meaning.trim());
    if (incomplete) { setError('Har bir kartochkada yaponcha so‘z va tarjima bo‘lishi kerak.'); inputs.current.get(`${incomplete.id}:${!incomplete.japaneseWord.trim() ? 'japaneseWord' : 'meaning'}`)?.focus(); scrollToFocused(); return; }
    const max = entitlement?.limits?.maxWordsPerTopic;
    if (max != null && filled.length > max) { setError(`Tarifingizda mavzuga ko‘pi bilan ${max} ta kartochka qo‘shish mumkin.`); return; }
    saving.current = true; setBusy(true); Keyboard.dismiss();
    try {
      const words = [];
      for (const card of filled) {
        let imageUrl = card.imageUrl;
        if (card.image && !imageUrl) {
          // Remembered on the card, so a retry after a failed save does not upload twice.
          imageUrl = await uploadCardImage(card.image, card.id); updateCard(card.id, { imageUrl });
        }
        words.push({ ...(card.wordId ? { id: card.wordId } : {}), japaneseWord: card.japaneseWord.trim(), hiragana: card.hiragana.trim() || null, meaning: card.meaning.trim(), imageUrl });
      }
      const details = { name: name.trim(), description: description.trim() || null, bookId, isPublic };
      if (editId) {
        await api(`/library/topics/${editId}/with-words`, { method: 'PUT', body: JSON.stringify({ ...details, words }) });
        router.back();
        return;
      }
      const topic = await api<{ id: string }>(words.length ? '/library/topics/with-words' : '/library/topics', jsonBody({ ...details, ...(words.length ? { words } : {}) }));
      router.replace({ pathname: '/my-topic/[id]', params: { id: topic.id } });
    } catch (cause) {
      if (handlePremiumError(cause, 'library')) return;
      setError(cause instanceof Error ? cause.message : 'Mavzu saqlanmadi.'); scroll.current?.scrollTo({ y: 0, animated: true });
    }
    finally { saving.current = false; setBusy(false); }
  }

  function cardField(card: DraftCard, index: number, field: CardField, label: string, placeholder: string) {
    return <View style={styles.cardField}><TextInput ref={input => { const key = `${card.id}:${field}`; if (input) inputs.current.set(key, input); else inputs.current.delete(key); }} accessibilityLabel={`${index + 1}-kartochka: ${label}`} value={card[field]} onChangeText={value => updateCard(card.id, { [field]: value })} onFocus={() => focusCard(card.id, field)} placeholder={placeholder} placeholderTextColor={colors.muted} selectionColor={colors.primary} style={[styles.cardInput, field === 'meaning' && styles.meaningInput]} maxLength={field === 'meaning' ? 500 : 100} multiline={field === 'meaning'} editable={!busy} autoCapitalize="none" autoCorrect={false} /><Text style={styles.fieldLabel}>{label}</Text></View>;
  }

  return <SafeAreaView edges={['top']} style={styles.root}>
    <Stack.Screen options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
    <KeyboardAvoidingView testID="topic-editor" behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined} style={[styles.flex, Platform.OS === 'web' && { paddingBottom: webKeyboardInset }]}>
      <View style={styles.header}><Pressable accessibilityRole="button" accessibilityLabel={editId ? 'Tahrirlashni yopish' : 'Mavzu yaratishni yopish'} disabled={busy} onPress={close} style={styles.close}><Ionicons name="close" size={25} color={colors.text} /></Pressable><Text style={styles.headerTitle} numberOfLines={1}>{editId ? 'Mavzuni tahrirlash' : 'Yangi mavzu'}</Text><View style={styles.headerActions}><Pressable accessibilityRole="button" accessibilityLabel="Mavzu sozlamalari" onPress={() => { Keyboard.dismiss(); setSettingsOpen(true); }} disabled={busy} style={styles.headerAction}><Ionicons name="settings-outline" size={24} color={colors.text} /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Mavzuni saqlash" disabled={busy} onPress={() => void save()} style={styles.headerAction}>{busy ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="checkmark" size={29} color={colors.primary} />}</Pressable></View></View>
      {loadingTopic ? <CenterState title="Mavzu yuklanmoqda" busy /> : loadError ? <CenterState title="Mavzu ochilmadi" detail={loadError} action="Qayta urinish" onAction={() => setLoadAttempt(attempt => attempt + 1)} /> : <ScrollView ref={scroll} style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} showsVerticalScrollIndicator={false}>
        {error ? <Notice message={error} /> : null}
        <View onLayout={event => { titleTop.current = event.nativeEvent.layout.y; }} style={styles.titleBlock}><TextInput ref={titleInput} accessibilityLabel="Mavzu nomi" value={name} onChangeText={setName} onFocus={() => focusSection('title')} placeholder="Mavzu yoki dars nomi" placeholderTextColor={colors.muted} maxLength={120} editable={!busy} selectionColor={colors.primary} style={styles.titleInput} /><Text style={styles.titleLabel}>Mavzu nomi</Text><View style={styles.extraActions}><Pressable accessibilityRole="button" accessibilityLabel="O‘qilish maydonini almashtirish" onPress={() => setShowReading(!showReading)} disabled={busy} style={styles.extraAction}><Ionicons name="language-outline" size={18} color={colors.primary} /><Text style={styles.extraText}>{showReading ? 'O‘qilishni yashirish' : 'O‘qilish'}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Tavsif qo‘shish" onPress={() => setShowDescription(!showDescription)} disabled={busy} style={styles.extraAction}><Ionicons name={showDescription ? 'remove' : 'add'} size={18} color={colors.primary} /><Text style={styles.extraText}>Tavsif</Text></Pressable></View>{showDescription ? <TextInput ref={descriptionInput} onLayout={event => { descriptionTop.current = event.nativeEvent.layout.y; }} accessibilityLabel="Mavzu tavsifi" value={description} onChangeText={setDescription} placeholder="Mavzu haqida qisqacha" placeholderTextColor={colors.muted} style={styles.description} maxLength={500} multiline editable={!busy} onFocus={() => focusSection('description')} /> : null}</View>
        <View onLayout={event => { cardsTop.current = event.nativeEvent.layout.y; }} style={styles.cards}>{cards.map((card, index) => <View key={card.id} testID={`editor-${card.id}`} onLayout={event => cardLayout(card.id, event.nativeEvent.layout.y)} style={[styles.card, activeId === card.id && keyboardVisible && styles.activeCard]}><View style={styles.cardHeader}><Text style={styles.cardNumber}>{index + 1}-kartochka</Text><Pressable accessibilityRole="button" accessibilityLabel={`${index + 1}-kartochkani o‘chirish`} disabled={busy || (cards.length === 1 && !hasContent(card) && !card.wordId)} onPress={() => removeCard(card.id)} style={styles.deleteCard}><Ionicons name="trash-outline" size={16} color={cards.length === 1 && !hasContent(card) && !card.wordId ? colors.border : colors.muted} /></Pressable></View>{cardField(card, index, 'japaneseWord', 'Yaponcha so‘z', '例: 猫')}{showReading ? cardField(card, index, 'hiragana', 'O‘qilishi (ixtiyoriy)', '例: ねこ') : null}{cardField(card, index, 'meaning', 'Tarjima', 'Masalan: mushuk')}{card.image || card.imageUrl ? <View style={styles.previewRow}>{card.image ? <Image source={{ uri: card.image.uri }} accessibilityLabel={`${index + 1}-kartochka rasmi`} resizeMode="contain" style={styles.preview} /> : <View style={styles.preview}><CardImage imageUrl={card.imageUrl!} label={`${index + 1}-kartochka rasmi`} /></View>}<Pressable accessibilityRole="button" accessibilityLabel={`${index + 1}-kartochka rasmini olib tashlash`} disabled={busy} onPress={() => updateCard(card.id, { image: null, imageUrl: null })} style={styles.removeImage}><Ionicons name="close" size={20} color={colors.secondary} /></Pressable></View> : null}</View>)}</View>
      </ScrollView>}
      <View style={[styles.footer, { paddingBottom: keyboardVisible ? 10 : Math.max(insets.bottom, 12) }]} testID="topic-editor-toolbar"><View style={styles.footerLeft}>{keyboardVisible ? <Pressable accessibilityRole="button" accessibilityLabel="Klaviaturani yopish" onPress={dismissKeyboard} style={styles.footerIcon}><Ionicons name="chevron-down" size={20} color={colors.secondary} /></Pressable> : null}<Text style={styles.cardCount}>{activeIndex + 1} / {cards.length}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Kartochka qo‘shish" disabled={busy} onPress={addCard} style={styles.addCard}><Ionicons name="add" size={30} color={colors.onPrimary} /></Pressable><View style={styles.footerRight}><Pressable accessibilityRole="button" accessibilityLabel="O‘qilish maydonini almashtirish" onPress={() => setShowReading(!showReading)} disabled={busy} style={styles.footerIcon}><Ionicons name="text-outline" size={22} color={showReading ? colors.primary : colors.secondary} /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Rasm qo‘shish" accessibilityHint={imageNeedsPremium ? 'Premium hisob talab qilinadi' : undefined} disabled={busy} onPress={() => void chooseImage()} style={styles.footerIcon}><Ionicons name="image-outline" size={23} color={imageNeedsPremium ? colors.accent : colors.secondary} />{imageNeedsPremium ? <View style={styles.imagePremiumBadge}><PremiumIcon size={15} /></View> : null}</Pressable></View></View>
    </KeyboardAvoidingView>
    <KeyboardSheet visible={settingsOpen} onClose={() => setSettingsOpen(false)}><View style={styles.sheet}><Text style={styles.sheetTitle}>Mavzu sozlamalari</Text><Pressable accessibilityRole="checkbox" accessibilityState={{ checked: showReading }} onPress={() => setShowReading(!showReading)} style={styles.setting}><Ionicons name={showReading ? 'checkbox' : 'square-outline'} size={23} color={colors.primary} /><Text style={styles.settingText}>Yaponcha o‘qilish maydoni</Text></Pressable><Pressable accessibilityRole="checkbox" accessibilityState={{ checked: isPublic }} onPress={() => setIsPublic(!isPublic)} style={styles.setting}><Ionicons name={isPublic ? 'checkbox' : 'square-outline'} size={23} color={colors.primary} /><View><Text style={styles.settingText}>Boshqalarga ochiq</Text><Text style={styles.settingHint}>Ulashish Premium hisobda mavjud</Text></View></Pressable><Text style={styles.settingText}>Kitobga joylash</Text><ScrollView style={styles.bookList} contentContainerStyle={styles.books} nestedScrollEnabled><Pressable onPress={() => setBookId(null)} style={[styles.book, !bookId && styles.selectedBook]}><Text style={styles.bookText}>Alohida mavzu</Text></Pressable>{books.map(book => <Pressable key={book.id} onPress={() => setBookId(book.id)} style={[styles.book, bookId === book.id && styles.selectedBook]}><Ionicons name="book-outline" size={16} color={colors.secondary} /><Text style={styles.bookText}>{book.title}</Text></Pressable>)}</ScrollView><PrimaryButton title="Tayyor" onPress={() => setSettingsOpen(false)} /></View></KeyboardSheet>
    <KeyboardSheet visible={discardOpen} onClose={() => setDiscardOpen(false)}><View style={styles.sheet}><Text style={styles.sheetTitle}>Saqlanmagan ma’lumotlar bor</Text><Text style={styles.discardText}>{editId ? 'Chiqsangiz, kiritgan o‘zgarishlaringiz saqlanmaydi.' : 'Chiqsangiz, yozgan mavzu va kartochkalaringiz saqlanmaydi.'}</Text><PrimaryButton title="Yozishni davom ettirish" onPress={() => setDiscardOpen(false)} /><Pressable accessibilityRole="button" onPress={() => { setDiscardOpen(false); router.back(); }} style={styles.discardButton}><Text style={styles.discardLabel}>Saqlamasdan chiqish</Text></Pressable></View></KeyboardSheet>
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, width: '100%', maxWidth: 640, alignSelf: 'center' }, close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }, headerTitle: { color: colors.text, fontSize: 20, fontWeight: '800', flex: 1 }, headerActions: { flexDirection: 'row', borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' }, headerAction: { width: 46, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, paddingBottom: 24 }, titleBlock: { paddingHorizontal: 4, paddingTop: 18, paddingBottom: 18 }, titleInput: { minHeight: 54, fontSize: 27, color: colors.text, borderBottomWidth: 2, borderBottomColor: colors.secondary, paddingVertical: 8 }, titleLabel: { color: colors.muted, fontSize: 13, fontWeight: '600', marginTop: 8 }, extraActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 }, extraAction: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 }, extraText: { color: colors.primary, fontWeight: '700', fontSize: 14 }, description: { color: colors.text, fontSize: 15, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, minHeight: 80, textAlignVertical: 'top', marginTop: 12 },
  cards: { gap: 14 }, card: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 18, borderWidth: 1, borderColor: colors.border, borderRadius: 18, backgroundColor: colors.surface }, activeCard: { borderColor: colors.primary }, cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, cardNumber: { color: colors.muted, fontSize: 10, fontWeight: '700' }, deleteCard: { padding: 6 }, cardField: { marginTop: 8 }, cardInput: { color: colors.text, fontSize: 23, minHeight: 48, paddingVertical: 5, borderBottomWidth: 1.5, borderBottomColor: colors.secondary }, meaningInput: { minHeight: 64, fontSize: 20, textAlignVertical: 'center' }, fieldLabel: { color: colors.muted, fontSize: 11, fontWeight: '600', marginTop: 6 }, previewRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 16, gap: 10 }, preview: { width: 110, height: 90, borderRadius: 12, backgroundColor: colors.background }, removeImage: { padding: 8 },
  footer: { borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 10 }, footerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }, footerRight: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' }, footerIcon: { width: 38, height: 44, justifyContent: 'center', alignItems: 'center' }, cardCount: { color: colors.secondary, fontSize: 12 }, addCard: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  imagePremiumBadge: { position: 'absolute', top: 1, right: 0, backgroundColor: colors.surface, borderRadius: 4, padding: 1 },
  sheet: { backgroundColor: colors.background, padding: 22, paddingBottom: 36, gap: 16, borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large }, sheetTitle: { color: colors.text, fontSize: 20, fontWeight: '800' }, setting: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }, settingText: { color: colors.text, fontSize: 14, fontWeight: '700' }, settingHint: { color: colors.muted, fontSize: 11, marginTop: 4 }, books: { gap: 8 }, bookList: { maxHeight: 170 }, book: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, backgroundColor: colors.surface }, selectedBook: { borderColor: colors.primary }, bookText: { color: colors.secondary, fontSize: 13, flexShrink: 1 }, discardText: { color: colors.secondary, lineHeight: 22 }, discardButton: { minHeight: 44, justifyContent: 'center', alignItems: 'center' }, discardLabel: { color: colors.danger, fontWeight: '700' },
});
