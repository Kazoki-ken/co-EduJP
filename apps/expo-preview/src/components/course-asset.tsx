import { Image } from 'expo-image';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as ScreenCapture from 'expo-screen-capture';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import WebView from 'react-native-webview';
import { courseApi } from '../lib/course-api';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { PrimaryButton } from './ui';

function PrivateAudio({ url }: { url: string }) {
  const player = useAudioPlayer({ uri: url }, { downloadFirst: false }), status = useAudioPlayerStatus(player);
  const { colors } = useTheme();
  useFocusEffect(useCallback(() => () => player.pause(), [player]));
  return <Pressable accessibilityRole="button" onPress={() => { if (status.playing) player.pause(); else { if (status.didJustFinish) void player.seekTo(0); player.play(); } }} style={{ padding: 16, backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border }}><Text style={{ color: colors.primary, fontWeight: '800' }}>{status.playing ? '❚❚ Audioni to‘xtatish' : '▶ Audioni tinglash'}</Text></Pressable>;
}
export function CourseAsset({ lessonId, attemptId, assetId, kind, title }: { lessonId: string; attemptId?: string; assetId: string; kind: 'IMAGE' | 'PDF' | 'AUDIO'; title?: string }) {
  const { colors } = useTheme(), { user } = useAuth();
  const [url, setUrl] = useState(''), [error, setError] = useState(''), [open, setOpen] = useState(false), [revision, setRevision] = useState(0);
  useEffect(() => { let alive = true; setUrl(''); setError(''); (attemptId ? courseApi.examAsset(attemptId, assetId) : courseApi.asset(lessonId, assetId)).then(value => { if (alive) setUrl(value.url); }).catch(err => { if (alive) setError(err instanceof Error ? err.message : 'Fayl ochilmadi.'); }); return () => { alive = false; }; }, [lessonId, attemptId, assetId, revision]);
  useFocusEffect(useCallback(() => {
    if (Platform.OS === 'web') return;
    const key = `course-asset-${assetId}`; void ScreenCapture.preventScreenCaptureAsync(key).catch(() => {});
    return () => { void ScreenCapture.allowScreenCaptureAsync(key).catch(() => {}); };
  }, [assetId]));
  let reader = '';
  if (kind === 'PDF' && url) {
    const base = (process.env.EXPO_PUBLIC_COURSE_READER_URL ?? 'https://edujp.uz/course-reader').split('#')[0];
    reader = `${base}#${new URLSearchParams({ source: url, user: user?.id ?? '' }).toString()}`;
  }
  return <View style={{ marginVertical: 10, gap: 8 }}>
    {title ? <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>{title}</Text> : null}
    {error ? <><Text style={{ color: colors.danger }}>{error}</Text><PrimaryButton title="Faylni qayta ochish" onPress={() => setRevision(value => value + 1)} /></> : !url ? <Text style={{ color: colors.muted }}>Fayl yuklanmoqda…</Text> : kind === 'IMAGE' ? <Image source={{ uri: url }} style={{ height: 210, width: '100%', borderRadius: 16 }} contentFit="contain" cachePolicy="none" onError={() => setError('Rasm ochilmadi. Qayta urining.')} /> : kind === 'AUDIO' ? <PrivateAudio key={url} url={url} /> : <PrimaryButton title="PDF qo‘llanmani o‘qish" icon="document-text-outline" onPress={() => { setRevision(value => value + 1); setOpen(true); }} />}
    <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}><SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><Pressable onPress={() => setOpen(false)} style={{ padding: 18 }}><Text style={{ color: colors.primary, fontWeight: '800' }}>← Darsga qaytish</Text></Pressable>{reader ? Platform.OS === 'web' ? <iframe title="Kurs PDF qo‘llanmasi" src={reader} style={{ border: 0, flex: 1, width: '100%', height: '100%' }} /> : <WebView source={{ uri: reader }} originWhitelist={[new URL(reader).origin]} setSupportMultipleWindows={false} allowsLinkPreview={false} onShouldStartLoadWithRequest={request => request.url.startsWith(new URL(reader).origin + '/course-reader') || request.url === 'about:blank'} onError={() => setError('PDF oynasi ochilmadi. Internetni tekshiring.')} /> : <Text style={{ color: colors.muted }}>PDF yuklanmoqda…</Text>}</SafeAreaView></Modal>
  </View>;
}
