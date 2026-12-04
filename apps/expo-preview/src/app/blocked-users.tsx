import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../components/app-background';
import { BackHeader } from '../components/back-header';
import { ProfileAvatar } from '../components/profile-avatar';
import { CenterState, Notice } from '../components/ui';
import { blockApi } from '../lib/blocks';
import { radius, useTheme, type ThemeColors } from '../lib/theme';

type Blocked = Awaited<ReturnType<typeof blockApi.list>>[number];

/** Profil → Bloklanganlar: the learners I blocked, each with an unblock button. */
export default function BlockedUsersScreen() {
  const { colors, styles } = useTheme(createStyles);
  const [items, setItems] = useState<Blocked[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError('');
    try { setItems(await blockApi.list()); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Ro‘yxat yuklanmadi.'); setItems(current => current ?? []); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function unblock(username: string) {
    if (busy) return;
    setBusy(username); setError('');
    try { await blockApi.unblock(username); setItems(current => current?.filter(item => item.username !== username) ?? null); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Blokdan chiqarib bo‘lmadi.'); }
    finally { setBusy(null); }
  }

  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground /><BackHeader title="Bloklanganlar" />
    {items === null ? <CenterState title="Yuklanmoqda" busy /> : <ScrollView contentContainerStyle={styles.content}>
      {error ? <Notice message={error} /> : null}
      <Text style={styles.hint}>Bloklangan foydalanuvchilarning profili, mavzulari, kitoblari va reytingdagi qatori sizga ko‘rinmaydi. Ularga xabar berilmaydi.</Text>
      {items.length === 0 ? <View style={styles.empty}><Ionicons name="happy-outline" size={30} color={colors.muted} /><Text style={styles.hint}>Siz hech kimni bloklamagansiz.</Text></View>
        : items.map(item => <View key={item.id} style={styles.row} testID={`blocked-${item.username}`}>
          <View style={styles.avatar}><ProfileAvatar username={item.username} avatarUrl={item.avatarUrl} textStyle={styles.avatarText} /></View>
          <Text style={styles.name} numberOfLines={1}>@{item.username}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`@${item.username}ni blokdan chiqarish`} disabled={!!busy} onPress={() => void unblock(item.username)} style={({ pressed }) => [styles.unblock, (pressed || busy === item.username) && { opacity: 0.6 }]}>
            <Text style={styles.unblockText}>{busy === item.username ? '…' : 'Blokdan chiqarish'}</Text>
          </Pressable>
        </View>)}
    </ScrollView>}
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 36, gap: 10, width: '100%', maxWidth: 560, alignSelf: 'center' },
  hint: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  avatar: { width: 40, height: 40, borderRadius: 20, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  avatarText: { color: colors.text, fontWeight: '800' },
  name: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '700' },
  unblock: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.primary },
  unblockText: { color: colors.primary, fontSize: 12, fontWeight: '800' },
});
