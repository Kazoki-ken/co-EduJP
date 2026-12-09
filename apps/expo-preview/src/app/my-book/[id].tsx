import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../../components/back-header';
import { KeyboardSheet } from '../../components/keyboard-sheet';
import { CenterState, Notice, PrimaryButton } from '../../components/ui';
import { usePremiumSheet } from '../../components/premium-sheet';
import { api } from '../../lib/api';
import { radius, useTheme, type ThemeColors, themeColor } from '../../lib/theme';
import { FEATURES } from '../../lib/features';

interface Topic { id: string; name: string; _count: { wordTopics: number } }
interface Book { id: string; title: string; description?: string | null; isPublic: boolean }

export default function MyBookScreen() {
  const { colors, styles } = useTheme(createStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const [book, setBook] = useState<Book | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { handlePremiumError } = usePremiumSheet();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPublic, setEditPublic] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true); setError('');
    try {
      const [bookResult, topicResult] = await Promise.all([
        api<{ data: Book[] }>('/library/books'), api<{ data: Topic[] }>(`/library/topics?bookId=${id}`),
      ]);
      const selectedBook = bookResult.data.find((item) => item.id === id);
      if (!selectedBook) throw new Error('Kitob topilmadi.');
      setBook(selectedBook); setTopics(topicResult.data);
    } catch (cause) { setBook(null); setTopics([]); setError(cause instanceof Error ? cause.message : 'Kitob yuklanmadi.'); }
    finally { setLoading(false); }
  }, [id]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function saveBook() {
    if (!editTitle.trim()) { setError('Kitob nomini kiriting.'); return; }
    setBusy(true); setError('');
    try {
      await api(`/library/books/${id}`, { method: 'PATCH', body: JSON.stringify({ title: editTitle.trim(), description: editDescription.trim() || null, isPublic: editPublic }) });
      setEditing(false); await load();
    } catch (cause) { if (!handlePremiumError(cause, 'share')) setError(cause instanceof Error ? cause.message : 'Kitob saqlanmadi.'); }
    finally { setBusy(false); }
  }

  function confirmDelete() {
    Alert.alert('Kitobni o‘chirish', 'Mavzularingiz saqlanadi, faqat kitob o‘chiriladi.', [
      { text: 'Bekor qilish', style: 'cancel' },
      { text: 'O‘chirish', style: 'destructive', onPress: () => void deleteBook() },
    ]);
  }

  async function deleteBook() {
    setBusy(true); setError('');
    try { await api(`/library/books/${id}`, { method: 'DELETE' }); router.back(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Kitob o‘chirilmadi.'); }
    finally { setBusy(false); }
  }

  return <SafeAreaView edges={['top']} style={styles.root}><BackHeader title={book?.title ?? 'Kitob'} />
    {loading ? <CenterState title="Yuklanmoqda" busy /> : !book ? <CenterState title="Kitob ochilmadi" detail={error} action="Qayta urinish" onAction={() => void load()} /> : <ScrollView contentContainerStyle={styles.content}>
      {error ? <Notice message={error} /> : null}<Text style={styles.subtitle}>{book?.description || 'Siz yaratgan kitob'}</Text>
      <View style={styles.manage}><Pressable onPress={() => { setEditTitle(book?.title ?? ''); setEditDescription(book?.description ?? ''); setEditPublic(book?.isPublic ?? false); setEditing(true); }} style={styles.manageButton}><Ionicons name="create-outline" size={17} color={colors.primary} /><Text style={styles.manageText}>Tahrirlash</Text></Pressable><Pressable onPress={confirmDelete} style={styles.manageButton}><Ionicons name="trash-outline" size={17} color={colors.danger} /><Text style={[styles.manageText, { color: colors.danger }]}>O‘chirish</Text></Pressable></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Ionicons name={book?.isPublic ? 'globe-outline' : 'lock-closed-outline'} size={12} color={colors.muted} /><Text style={styles.visibility}>{book?.isPublic ? 'Boshqalarga ochiq' : 'Faqat sizga ko‘rinadi'}</Text></View>
      {topics.length > 0 ? <PrimaryButton title="Kitobni mashq qilish" icon="play" onPress={() => router.push({ pathname: '/game/[type]', params: { type: 'FLASHCARD', bookId: id, ...(book?.title ? { name: book.title } : {}) } })} /> : null}
      <View style={styles.heading}><Text style={styles.headingText}>Mavzular · {topics.length}</Text><Pressable onPress={() => router.push({ pathname: '/new-topic', params: { bookId: id } })} style={styles.add}><Ionicons name="add" size={17} color={colors.primary} /><Text style={styles.addText}>Yangi</Text></Pressable></View>
      {topics.length ? topics.map((topic) => <Pressable key={topic.id} onPress={() => router.push({ pathname: '/my-topic/[id]', params: { id: topic.id } })} style={styles.row}><View style={styles.icon}><Ionicons name="layers-outline" size={20} color={colors.primary} /></View><View style={{ flex: 1 }}><Text style={styles.title}>{topic.name}</Text><Text style={styles.detail}>{topic._count.wordTopics} ta so‘z</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></Pressable>) : <CenterState title="Mavzu yo‘q" detail="Kitobingizga birinchi mavzuni qo‘shing." action="Mavzu yaratish" onAction={() => router.push({ pathname: '/new-topic', params: { bookId: id } })} />}
    </ScrollView>}
    <KeyboardSheet visible={editing} onClose={() => setEditing(false)}><View style={styles.modal}><Text style={styles.modalTitle}>Kitobni tahrirlash</Text>{error ? <Notice message={error} /> : null}<TextInput value={editTitle} onChangeText={setEditTitle} placeholder="Kitob nomi" placeholderTextColor={colors.muted} style={styles.input} maxLength={120} /><TextInput value={editDescription} onChangeText={setEditDescription} placeholder="Tavsif" placeholderTextColor={colors.muted} style={styles.input} maxLength={500} multiline /><Pressable onPress={() => setEditPublic(!editPublic)} style={styles.visibilityToggle}><Ionicons name={editPublic ? 'checkbox' : 'square-outline'} size={22} color={colors.primary} /><View><Text style={styles.visibilityTitle}>Boshqalarga ochiq</Text><Text style={styles.visibilityHint}>{FEATURES.premium ? 'Ulashish Premium hisobda mavjud' : 'Boshqa foydalanuvchilar kitobni ko‘ra va saqlay oladi'}</Text></View></Pressable><PrimaryButton title="Saqlash" busy={busy} onPress={() => void saveBook()} /><Pressable onPress={() => setEditing(false)}><Text style={styles.cancel}>Bekor qilish</Text></Pressable></View></KeyboardSheet>
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, content: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 34, gap: 12, flexGrow: 1 }, subtitle: { color: colors.secondary, marginBottom: 12, lineHeight: 21 }, visibility: { color: colors.muted, fontSize: 12, marginBottom: 3 }, visibilityToggle: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderWidth: 1, borderColor: colors.border, borderRadius: radius.small, backgroundColor: colors.surface }, visibilityTitle: { color: colors.text, fontWeight: '800', fontSize: 13 }, visibilityHint: { color: colors.muted, fontSize: 11, marginTop: 2 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 }, headingText: { color: colors.text, fontSize: 19, fontWeight: '800' }, add: { flexDirection: 'row', gap: 5, alignItems: 'center', padding: 8 }, addText: { color: colors.primary, fontWeight: '800' }, manage: { flexDirection: 'row', gap: 10 }, manageButton: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 9, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.small }, manageText: { color: colors.primary, fontWeight: '800', fontSize: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.small, padding: 12 }, icon: { width: 42, height: 42, borderRadius: 11, backgroundColor: themeColor(colors, '#3C2421'), alignItems: 'center', justifyContent: 'center' }, title: { color: colors.text, fontWeight: '800', fontSize: 15 }, detail: { color: colors.muted, fontSize: 12, marginTop: 4 },
  modal: { backgroundColor: colors.background, borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large, padding: 22, paddingBottom: 38, gap: 18 }, modalTitle: { color: colors.text, fontSize: 20, fontWeight: '800' }, input: { borderColor: colors.border, borderWidth: 1, borderRadius: radius.small, backgroundColor: colors.surface, paddingHorizontal: 14, minHeight: 52, color: colors.text, fontSize: 16 }, cancel: { color: colors.secondary, textAlign: 'center', fontWeight: '700' },
});
