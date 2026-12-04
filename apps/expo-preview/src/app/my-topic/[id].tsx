import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CardImage } from '../../components/card-image';
import { KeyboardSheet } from '../../components/keyboard-sheet';
import { PremiumIcon } from '../../components/premium-icon';
import { TopicGameLinks, TopicInfo, TopicManagement, TopicStudyCards, TopicToolbar, createTopicPageStyles } from '../../components/topic-study';
import { CenterState, Notice, PrimaryButton } from '../../components/ui';
import { usePremiumSheet } from '../../components/premium-sheet';
import { premiumFeaturesOpen } from '../../lib/premium';
import { api, jsonBody } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { pickCardImage, uploadCardImage, type CardImageAsset } from '../../lib/card-images';
import { radius, useTheme, type ThemeColors, themeColor } from '../../lib/theme';

interface Topic { id: string; name: string; isPublic: boolean; description?: string | null }
interface Word { id: string; japaneseWord: string; hiragana?: string | null; meaning: string; imageUrl?: string | null }

export default function MyTopicScreen() {
  const { styles: topicPageStyles } = useTheme(createTopicPageStyles);
  const { colors, styles } = useTheme(createStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [words, setWords] = useState<Word[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [japaneseWord, setJapaneseWord] = useState('');
  const [hiragana, setHiragana] = useState('');
  const [meaning, setMeaning] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [newImage, setNewImage] = useState<CardImageAsset | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editingWord, setEditingWord] = useState<Word | null>(null);
  const [editJapanese, setEditJapanese] = useState('');
  const [editHiragana, setEditHiragana] = useState('');
  const [editMeaning, setEditMeaning] = useState('');
  const [editImage, setEditImage] = useState<CardImageAsset | null>(null);
  const [editImageRemoved, setEditImageRemoved] = useState(false);
  const loaded = useRef(false);
  // Card images and sharing: Premium, or free during the server's "Tekin davr".
  const isPremium = premiumFeaturesOpen(user);
  const { openPremium, handlePremiumError } = usePremiumSheet();

  // Coming back from the full editor reloads quietly, without the loading screen.
  const load = useCallback(async (quiet = false) => {
    if (!id) return;
    if (!quiet) setLoading(true);
    setError('');
    try {
      const [topicResult, wordResult] = await Promise.all([
        api<{ data: Topic[] }>('/library/topics'), api<{ data: Word[] }>(`/library/topics/${id}/words`),
      ]);
      const selectedTopic = topicResult.data.find((item) => item.id === id);
      if (!selectedTopic) throw new Error('Mavzu topilmadi.');
      setTopic(selectedTopic); setWords(wordResult.data);
    } catch (cause) { setTopic(null); setWords([]); setError(cause instanceof Error ? cause.message : 'Mavzu yuklanmadi.'); }
    finally { setLoading(false); loaded.current = true; }
  }, [id]);
  useFocusEffect(useCallback(() => { void load(loaded.current); }, [load]));
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  async function createWord() {
    if (!japaneseWord.trim() || !meaning.trim()) { setError('Yaponcha so‘z va ma’nosini kiriting.'); return; }
    setBusy(true); setError('');
    try {
      const imageUrl = newImage ? await uploadCardImage(newImage) : null;
      await api(`/library/topics/${id}/words`, jsonBody({ japaneseWord: japaneseWord.trim(), hiragana: hiragana.trim() || null, meaning: meaning.trim(), imageUrl }));
      setOpen(false); setJapaneseWord(''); setHiragana(''); setMeaning(''); setNewImage(null); await load(true);
    } catch (cause) { if (!handlePremiumError(cause, 'library')) setError(cause instanceof Error ? cause.message : 'So‘z qo‘shilmadi.'); }
    finally { setBusy(false); }
  }

  async function chooseImage(apply: (image: CardImageAsset) => void) {
    setError('');
    if (!isPremium) { openPremium('images'); return; }
    try { const image = await pickCardImage(); if (image) apply(image); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Rasmni tanlab bo‘lmadi.'); }
  }

  function confirmDeleteTopic() {
    setDeleteOpen(true);
  }

  async function toggleVisibility() {
    if (!topic || busy) return;
    if (!topic.isPublic && !isPremium) { openPremium('share'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      await api(`/library/topics/${id}`, { method: 'PATCH', body: JSON.stringify({ isPublic: !topic.isPublic }) });
      setTopic({ ...topic, isPublic: !topic.isPublic });
      setMessage(topic.isPublic ? 'Mavzu yopiq qilindi.' : 'Mavzu odamlarga ochildi.');
    } catch (cause) { if (!handlePremiumError(cause, 'share')) setError(cause instanceof Error ? cause.message : 'Mavzu ochilmadi.'); }
    finally { setBusy(false); }
  }

  async function copyLink() {
    setError(''); setMessage('');
    if (!topic?.isPublic) { setMessage('Link orqali ulashish uchun mavzuni avval ochiq qiling.'); return; }
    try { const copied = await Clipboard.setStringAsync(`https://edujp.uz/dictionary/topics/${id}`); if (!copied) throw new Error('Havolani nusxalab bo‘lmadi.'); setMessage('Mavzu havolasi nusxalandi.'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Havolani nusxalab bo‘lmadi.'); }
  }

  async function deleteTopic() {
    setBusy(true); setError('');
    try { await api(`/library/topics/${id}`, { method: 'DELETE' }); setDeleteOpen(false); router.back(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Mavzu o‘chirilmadi.'); }
    finally { setBusy(false); }
  }

  function openWordEditor(word: Word) {
    setEditingWord(word); setEditJapanese(word.japaneseWord); setEditHiragana(word.hiragana ?? ''); setEditMeaning(word.meaning); setEditImage(null); setEditImageRemoved(false);
  }

  async function saveWord() {
    if (!editingWord || !editJapanese.trim() || !editMeaning.trim()) { setError('Yaponcha so‘z va ma’nosini kiriting.'); return; }
    setBusy(true); setError('');
    try {
      const imageUrl = editImage ? await uploadCardImage(editImage) : null;
      await api(`/library/words/${editingWord.id}`, { method: 'PATCH', body: JSON.stringify({ japaneseWord: editJapanese.trim(), hiragana: editHiragana.trim() || null, meaning: editMeaning.trim(), ...(editImage || editImageRemoved ? { imageUrl } : {}) }) });
      setEditingWord(null); await load(true);
    } catch (cause) { if (!handlePremiumError(cause, 'images')) setError(cause instanceof Error ? cause.message : 'So‘z saqlanmadi.'); }
    finally { setBusy(false); }
  }

  function confirmDeleteWord(word: Word) {
    setEditingWord(null);
    Alert.alert('So‘zni o‘chirish', `“${word.japaneseWord}” so‘zini o‘chirasizmi?`, [
      { text: 'Bekor qilish', style: 'cancel' },
      { text: 'O‘chirish', style: 'destructive', onPress: () => void deleteWord(word.id) },
    ]);
  }

  async function deleteWord(wordId: string) {
    setBusy(true); setError('');
    try { await api(`/library/words/${wordId}`, { method: 'DELETE' }); await load(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'So‘z o‘chirilmadi.'); }
    finally { setBusy(false); }
  }

  return <SafeAreaView edges={['top']} style={topicPageStyles.root}>
    <Stack.Screen options={{ gestureEnabled: false }} />
    <TopicToolbar actions={[
      { title: 'Tahrirlash', icon: 'pencil-outline', disabled: !topic || busy, onPress: () => router.push({ pathname: '/edit-topic', params: { topicId: id } }) },
      { title: topic?.isPublic ? 'Yopiq qilish' : 'Odamlarga ochish', icon: topic?.isPublic ? 'lock-closed-outline' : 'globe-outline', premium: !topic?.isPublic && !isPremium, disabled: !topic || busy, onPress: () => void toggleVisibility() },
      { title: 'Linkni nusxalash', icon: 'share-social-outline', disabled: !topic || busy, onPress: () => void copyLink() },
      { title: 'O‘chirish', icon: 'trash-outline', destructive: true, separator: true, disabled: !topic || busy, onPress: confirmDeleteTopic },
    ]} />
    {loading ? <CenterState title="Yuklanmoqda" busy /> : !topic ? <CenterState title="Mavzu ochilmadi" detail={error} action="Qayta urinish" onAction={() => void load()} /> : <ScrollView contentContainerStyle={topicPageStyles.content} showsVerticalScrollIndicator={false}>
      {error ? <Notice message={error} /> : null}
      {message ? <Pressable accessibilityRole="button" accessibilityLabel="Xabarni yopish" onPress={() => setMessage('')} style={styles.feedback}><Text accessibilityLiveRegion="polite" style={styles.feedbackText}>{message}</Text></Pressable> : null}
      <TopicStudyCards words={words} topicId={id} editable />
      <TopicInfo name={topic.name} author={user?.username ?? 'Siz'} count={words.length} description={topic.description} onAuthor={() => router.push('/profile')} />
      <TopicGameLinks topicId={id} count={words.length} />
      <TopicManagement>
        <PrimaryButton title="So‘z qo‘shish" icon="add" onPress={() => setOpen(true)} />
        <Text style={styles.visibility}>{topic.isPublic ? 'Boshqalarga ochiq' : 'Faqat sizga ko‘rinadi'}</Text>
        {words.map((word) => <View key={word.id} style={styles.row}><Pressable onPress={() => router.push({ pathname: '/word/[id]', params: { id: word.id } })} style={{ flex: 1 }}><Text style={styles.japanese}>{word.japaneseWord}</Text>{word.hiragana ? <Text style={styles.reading}>{word.hiragana}</Text> : null}<Text style={styles.meaning}>{word.meaning}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="So‘zni tahrirlash" onPress={() => openWordEditor(word)} style={styles.editWordButton}><Ionicons name="create-outline" size={20} color={colors.primary} /></Pressable></View>)}
      </TopicManagement>
    </ScrollView>}
    <KeyboardSheet visible={deleteOpen} onClose={() => { if (!busy) setDeleteOpen(false); }}><View style={styles.modal}><Text style={styles.modalTitle}>Mavzuni o‘chirish</Text><Text style={styles.meaning}>Mavzu va faqat unga tegishli shaxsiy so‘zlar o‘chiriladi.</Text>{error ? <Notice message={error} /> : null}<PrimaryButton title="O‘chirishni tasdiqlash" busy={busy} onPress={() => void deleteTopic()} /><Pressable disabled={busy} onPress={() => setDeleteOpen(false)}><Text style={styles.cancel}>Bekor qilish</Text></Pressable></View></KeyboardSheet>
    <KeyboardSheet visible={open} onClose={() => setOpen(false)}><View style={styles.modal}><Text style={styles.modalTitle}>Yangi so‘z</Text>{error ? <Notice message={error} /> : null}<TextInput value={japaneseWord} onChangeText={setJapaneseWord} placeholder="Yaponcha so‘z" placeholderTextColor={colors.muted} style={styles.input} autoFocus /><TextInput value={hiragana} onChangeText={setHiragana} placeholder="O‘qilishi (ixtiyoriy)" placeholderTextColor={colors.muted} style={styles.input} /><TextInput value={meaning} onChangeText={setMeaning} placeholder="O‘zbekcha ma’nosi" placeholderTextColor={colors.muted} style={styles.input} /><SheetImage image={newImage} premium={isPremium} busy={busy} onPick={() => void chooseImage(setNewImage)} onRemove={() => setNewImage(null)} /><PrimaryButton title="Qo‘shish" busy={busy} onPress={() => void createWord()} /><Pressable onPress={() => { setOpen(false); setNewImage(null); }}><Text style={styles.cancel}>Bekor qilish</Text></Pressable></View></KeyboardSheet>
    <KeyboardSheet visible={!!editingWord} onClose={() => setEditingWord(null)}><View style={styles.modal}><Text style={styles.modalTitle}>So‘zni tahrirlash</Text>{error ? <Notice message={error} /> : null}<TextInput value={editJapanese} onChangeText={setEditJapanese} placeholder="Yaponcha so‘z" placeholderTextColor={colors.muted} style={styles.input} maxLength={100} /><TextInput value={editHiragana} onChangeText={setEditHiragana} placeholder="O‘qilishi" placeholderTextColor={colors.muted} style={styles.input} maxLength={100} /><TextInput value={editMeaning} onChangeText={setEditMeaning} placeholder="Ma’nosi" placeholderTextColor={colors.muted} style={styles.input} maxLength={500} /><SheetImage image={editImage} imageUrl={editImageRemoved ? null : editingWord?.imageUrl} premium={isPremium} busy={busy} onPick={() => void chooseImage((image) => { setEditImage(image); setEditImageRemoved(false); })} onRemove={() => { setEditImage(null); setEditImageRemoved(true); }} /><PrimaryButton title="Saqlash" busy={busy} onPress={() => void saveWord()} /><Pressable onPress={() => editingWord && confirmDeleteWord(editingWord)}><Text style={[styles.cancel, { color: colors.danger }]}>So‘zni o‘chirish</Text></Pressable><Pressable onPress={() => setEditingWord(null)}><Text style={styles.cancel}>Bekor qilish</Text></Pressable></View></KeyboardSheet>
  </SafeAreaView>;
}

/** Picture row in the add/edit word sheets: the new choice, else the saved one, else a pick button. */
function SheetImage({ image, imageUrl, premium, busy, onPick, onRemove }: { image: CardImageAsset | null; imageUrl?: string | null; premium: boolean; busy: boolean; onPick: () => void; onRemove: () => void }) {
  const { colors, styles } = useTheme(createStyles);
  const shown = !!image || !!imageUrl;
  return <View style={styles.imageRow}>
    {shown ? <View style={styles.imagePreview}>{image ? <Image source={{ uri: image.uri }} accessibilityLabel="Kartochka rasmi" resizeMode="contain" style={styles.imageFill} /> : <CardImage imageUrl={imageUrl!} label="Kartochka rasmi" />}</View> : null}
    <Pressable accessibilityRole="button" accessibilityLabel={shown ? 'Rasmni almashtirish' : 'Rasm qo‘shish'} accessibilityHint={premium ? undefined : 'Premium hisob talab qilinadi'} disabled={busy} onPress={onPick} style={styles.imageAction}><Ionicons name="image-outline" size={19} color={premium ? colors.primary : colors.accent} /><Text style={[styles.imageActionText, !premium && { color: colors.accent }]}>{shown ? 'Almashtirish' : 'Rasm qo‘shish'}</Text>{premium ? null : <PremiumIcon size={15} />}</Pressable>
    {shown ? <Pressable accessibilityRole="button" accessibilityLabel="Rasmni olib tashlash" disabled={busy} onPress={onRemove} style={styles.imageAction}><Ionicons name="close" size={19} color={colors.danger} /></Pressable> : null}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  imageRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }, imagePreview: { width: 96, height: 72, borderRadius: radius.small, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, imageFill: { width: '100%', height: '100%' }, imageAction: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 8 }, imageActionText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  feedback: { backgroundColor: themeColor(colors, '#321B17'), borderWidth: 1, borderColor: themeColor(colors, '#5C2A23'), borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 16 }, feedbackText: { color: colors.text, fontSize: 13, fontWeight: '700', lineHeight: 19 },
  visibility: { color: colors.muted, fontSize: 12, marginBottom: 3 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.small, padding: 15 }, japanese: { color: colors.text, fontSize: 19, fontWeight: '800' }, reading: { color: colors.primary, fontSize: 12, marginTop: 3 }, meaning: { color: colors.secondary, fontSize: 13, marginTop: 5 }, editWordButton: { padding: 10 },
  modal: { backgroundColor: colors.background, borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large, padding: 22, paddingBottom: 36, gap: 13 }, modalTitle: { color: colors.text, fontSize: 20, fontWeight: '800', marginBottom: 5 }, input: { minHeight: 50, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.small, paddingHorizontal: 13, color: colors.text, fontSize: 16 }, cancel: { color: colors.secondary, fontWeight: '700', textAlign: 'center', marginTop: 5 },
});
