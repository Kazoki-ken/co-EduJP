import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TopicGameLinks, TopicInfo, TopicStudyCards, TopicToolbar, createTopicPageStyles } from '../../components/topic-study';
import { CenterState, Notice } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ReportSheet } from '../../components/report-sheet';
import { confirmBlock } from '../../lib/blocks';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { usePremiumSheet } from '../../components/premium-sheet';

interface SharedWord { id: string; japaneseWord: string; hiragana: string|null; meaning: string; exampleSentence: string|null; imageUrl?: string | null }
interface SharedTopic { id: string; name: string; author: { username: string }|null; words: SharedWord[] }
interface SharedProfile { topics: { id: string; isSaved: boolean }[] }

export default function CommunityTopicScreen() {
  const { styles: topicPageStyles } = useTheme(createTopicPageStyles);
  const { colors, styles } = useTheme(createStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const [topic, setTopic] = useState<SharedTopic|null>(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const { handlePremiumError } = usePremiumSheet();
  const [error, setError] = useState('');
  const [reporting, setReporting] = useState(false);
  const { user } = useAuth();
  const isOwn = !!topic?.author && topic.author.username === user?.username;
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const result = await api<SharedTopic>(`/community/topics/${id}/words`);
      setTopic(result);
      if (result.author) {
        const profile = await api<SharedProfile>(`/community/users/${encodeURIComponent(result.author.username)}`);
        setSaved(profile.topics.find((item) => item.id === id)?.isSaved ?? false);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Mavzu ochilmadi.'); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  async function toggle() {
    if (busy) return;
    setBusy(true); setError('');
    try { const result = await api<{ saved: boolean }>(`/topics/${id}/save`, { method: 'POST' }); setSaved(result.saved); }
    catch (cause) { if (!handlePremiumError(cause, 'library')) setError(cause instanceof Error ? cause.message : 'Mavzu saqlanmadi.'); }
    finally { setBusy(false); }
  }

  return <SafeAreaView edges={['top']} style={topicPageStyles.root}>
    <Stack.Screen options={{ gestureEnabled: false }} />
    <TopicToolbar actions={[
      { title: saved ? 'Saqlanganlardan olish' : 'Mavzuni saqlash', icon: saved ? 'bookmark' : 'bookmark-outline', disabled: busy || !topic, onPress: () => void toggle() },
      ...(isOwn ? [] : [{ title: 'Shikoyat qilish', icon: 'flag-outline' as const, destructive: true, separator: true, disabled: !topic, onPress: () => setReporting(true) }]),
      ...(isOwn || !topic?.author ? [] : [{ title: 'Muallifni bloklash', icon: 'ban-outline' as const, destructive: true, onPress: () => { const author = topic.author!.username; void confirmBlock(author).then(done => { if (!done) return; if (router.canGoBack()) router.back(); else router.replace('/(tabs)/dictionary'); }); } }]),
    ]} />
    <ReportSheet visible={reporting} targetType="TOPIC" targetId={id} onClose={() => setReporting(false)} />
    {loading ? <CenterState title="Yuklanmoqda" busy /> : !topic ? <CenterState title="Mavzu topilmadi" detail={error} action="Qayta urinish" onAction={() => void load()} /> : <ScrollView contentContainerStyle={topicPageStyles.content} showsVerticalScrollIndicator={false}>
      {error ? <Notice message={error} /> : null}
      <TopicStudyCards words={topic.words} topicId={id} saved={saved} onSaveRequired={() => setError('Flashcard o‘ynash uchun avval mavzuni saqlang.')} />
      <TopicInfo name={topic.name} author={topic.author?.username ?? 'Ochiq mavzu'} count={topic.words.length} onAuthor={topic.author ? () => router.push({ pathname: '/community-user/[username]', params: { username: topic.author!.username } }) : undefined} />
      <Pressable onPress={() => void toggle()} disabled={busy} style={styles.save}><Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={18} color={colors.primary} /><Text style={styles.saveText}>{busy ? 'Saqlanmoqda...' : saved ? 'Mavzu saqlangan' : 'Mavzuni saqlash'}</Text></Pressable>
      <TopicGameLinks topicId={id} count={topic.words.length} saved={saved} />
    </ScrollView>}
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({ save: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 22, padding: 14, marginTop: 20, backgroundColor: colors.surface }, saveText: { color: colors.primary, fontWeight: '800', fontSize: 13 } });
