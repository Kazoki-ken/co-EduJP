import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../components/app-background';
import { BackHeader } from '../components/back-header';
import { Field, Notice, PrimaryButton } from '../components/ui';
import { api } from '../lib/api';
import { useTheme, type ThemeColors, themeColor } from '../lib/theme';

interface GifUser { id: string; username: string; email: string | null; profileGifEnabled: boolean }
interface UserPage { data: GifUser[]; meta: { totalPages: number; total: number } }
interface Change { id: string; enabled: boolean; note: string | null; createdAt: string; changedBy: { username: string } | null }

export default function AdminProfileGifScreen() {
  const { colors, styles } = useTheme(createStyles);
  const [search, setSearch] = useState(''), [page, setPage] = useState(1);
  const [result, setResult] = useState<UserPage | null>(null), [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<GifUser | null>(null), [history, setHistory] = useState<Change[]>([]);
  const [note, setNote] = useState(''), [error, setError] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  const scroll = useRef<ScrollView>(null), request = useRef(0), selectionRequest = useRef(0), saving = useRef(false);
  const cancelListRequest = useCallback(() => { request.current++; }, []);
  const load = useCallback(async () => {
    const id = ++request.current; setLoading(true); setError('');
    try { const data = await api<UserPage>(`/admin/users?page=${page}&limit=20&search=${encodeURIComponent(search.trim())}`); if (id === request.current) setResult(data); }
    catch (cause) { if (id === request.current) setError(cause instanceof Error ? cause.message : 'Foydalanuvchilar yuklanmadi.'); }
    finally { if (id === request.current) setLoading(false); }
  }, [page, search]);
  useEffect(() => { const timer = setTimeout(() => void load(), 300); return () => { clearTimeout(timer); cancelListRequest(); }; }, [load, cancelListRequest]);
  useEffect(() => () => { selectionRequest.current++; }, []);

  async function select(user: GifUser) {
    if (saving.current) return;
    const id = ++selectionRequest.current; setSelected(user); setNote(''); setHistory([]); setError(''); setMessage(''); scroll.current?.scrollTo({ y: 0, animated: true });
    try { const data = await api<{ data: Change[] }>(`/admin/users/${user.id}/profile-gif`); if (id === selectionRequest.current) setHistory(data.data); }
    catch (cause) { if (id === selectionRequest.current) setError(cause instanceof Error ? cause.message : 'Tarix yuklanmadi.'); }
  }
  async function save() {
    if (!selected || saving.current) return;
    saving.current = true; setBusy(true); setError('');
    try {
      const data = await api<{ user: GifUser }>(`/admin/users/${selected.id}/profile-gif`, { method: 'PUT', body: JSON.stringify({ enabled: !selected.profileGifEnabled, note: note.trim() }) });
      setMessage(`${selected.username}: GIF ruxsati ${data.user.profileGifEnabled ? 'berildi' : 'bekor qilindi'}.`);
      selectionRequest.current++; setSelected(null); setHistory([]); setNote(''); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Ruxsat saqlanmadi.'); }
    finally { saving.current = false; setBusy(false); }
  }
  return <SafeAreaView edges={['top', 'bottom']} style={styles.root}><AppBackground /><BackHeader title="GIF ruxsatlari" /><KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.intro}><Ionicons name="shield-checkmark-outline" size={24} color={colors.accent} /><Text style={styles.detail}>Faqat tanlangan hisoblarda avatar va banner uchun GIF ochiladi. Bu ruxsat Premium obunadan alohida.</Text></View>
    {error ? <Notice message={error} /> : null}{message ? <Notice tone="info" message={message} /> : null}
    <Field label="Foydalanuvchi qidirish" icon="search-outline" placeholder="Username yoki email" value={search} onChangeText={value => { setSearch(value); setPage(1); }} autoCapitalize="none" editable={!busy} />
    {selected ? <View style={styles.editor} testID="gif-permission-editor"><Text style={styles.heading}>{selected.username}</Text><Text style={styles.detail}>{selected.profileGifEnabled ? 'Ruxsat bekor qilinsa, avatari va banneridagi GIFlar olib tashlanadi. Oddiy rasmlar saqlanadi.' : 'Bu foydalanuvchiga avatar va banner uchun GIF yuklash ruxsatini berasiz.'}</Text><Field label="Izoh (ixtiyoriy)" placeholder="Masalan: o‘quv markazi nomi" value={note} onChangeText={setNote} maxLength={200} editable={!busy} /><PrimaryButton title={selected.profileGifEnabled ? 'GIF ruxsatini bekor qilish' : 'GIF ruxsatini berish'} icon={selected.profileGifEnabled ? 'close-circle-outline' : 'checkmark-circle-outline'} busy={busy} onPress={() => void save()} /><Pressable accessibilityRole="button" disabled={busy} onPress={() => { selectionRequest.current++; setSelected(null); }} style={styles.cancel}><Text style={styles.detail}>Bekor qilish</Text></Pressable>
      {history.length ? <View style={styles.history}><Text style={styles.heading}>Ruxsat tarixi</Text>{history.map(item => <View key={item.id} style={styles.historyRow}><Text style={styles.historyTitle}>{item.enabled ? 'Ruxsat berilgan' : 'Ruxsat bekor qilingan'} · {item.changedBy?.username ?? 'Admin'}</Text><Text style={styles.detail}>{new Date(item.createdAt).toLocaleDateString('uz-UZ')}{item.note ? ` · ${item.note}` : ''}</Text></View>)}</View> : null}
    </View> : null}
    {loading ? <ActivityIndicator color={colors.accent} style={styles.loading} /> : result?.data.length ? result.data.map(user => <Pressable key={user.id} accessibilityRole="button" accessibilityLabel={`${user.username} GIF ruxsatini boshqarish`} disabled={busy} onPress={() => void select(user)} style={styles.user}><View style={styles.userCopy}><Text numberOfLines={1} style={styles.heading}>{user.username}</Text>{user.email ? <Text numberOfLines={1} style={styles.detail}>{user.email}</Text> : null}</View><View style={[styles.status, user.profileGifEnabled && styles.enabled]}><Text style={[styles.statusText, user.profileGifEnabled && styles.enabledText]}>{user.profileGifEnabled ? 'GIF faol' : 'Yopiq'}</Text></View><Ionicons name="chevron-forward" size={16} color={colors.muted} /></Pressable>) : <Text style={styles.detail}>Foydalanuvchi topilmadi.</Text>}
    {error && !result ? <PrimaryButton title="Qayta urinish" onPress={() => void load()} /> : null}
    {result && result.meta.totalPages > 1 ? <View style={styles.pager}><Pressable accessibilityRole="button" accessibilityLabel="Oldingi sahifa" disabled={page <= 1 || loading || busy} onPress={() => setPage(value => value - 1)} style={styles.pageButton}><Ionicons name="chevron-back" size={20} color={page <= 1 ? colors.muted : colors.text} /></Pressable><Text style={styles.detail}>{page} / {result.meta.totalPages}</Text><Pressable accessibilityRole="button" accessibilityLabel="Keyingi sahifa" disabled={page >= result.meta.totalPages || loading || busy} onPress={() => setPage(value => value + 1)} style={styles.pageButton}><Ionicons name="chevron-forward" size={20} color={page >= result.meta.totalPages ? colors.muted : colors.text} /></Pressable></View> : null}
  </ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, flex: { flex: 1 }, content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 20, paddingTop: 10, gap: 14, paddingBottom: 30 }, intro: { flexDirection: 'row', gap: 10, alignItems: 'center' }, detail: { color: colors.muted, fontSize: 12, lineHeight: 19, flexShrink: 1 }, heading: { color: colors.text, fontSize: 15, fontWeight: '800' }, editor: { borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: themeColor(colors, '#6A512D'), padding: 16, gap: 14 }, cancel: { minHeight: 42, alignItems: 'center', justifyContent: 'center' }, user: { minHeight: 76, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 10 }, userCopy: { flex: 1, gap: 4 }, status: { borderRadius: 12, paddingHorizontal: 9, paddingVertical: 5, backgroundColor: themeColor(colors, '#302E2A') }, enabled: { backgroundColor: themeColor(colors, '#40331E') }, statusText: { color: colors.muted, fontSize: 10, fontWeight: '700' }, enabledText: { color: colors.accent }, loading: { padding: 30 }, history: { gap: 10, paddingTop: 6 }, historyRow: { gap: 3 }, historyTitle: { color: colors.secondary, fontSize: 11, fontWeight: '700' }, pager: { flexDirection: 'row', gap: 20, alignItems: 'center', justifyContent: 'center' }, pageButton: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
});
