import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Platform, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { apiBaseUrl, authorizedToken, refreshAccessToken } from '../lib/api';
import { useTheme, type ThemeColors } from '../lib/theme';

export function CardImage({ imageUrl, label }: { imageUrl: string; label: string }) {
  const { colors, styles } = useTheme(createStyles);
  const [source, setSource] = useState<ImageSourcePropType | null>(null);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);
    setSource(null); setStatus('loading');
    async function load() {
      const base = apiBaseUrl();
      const url = new URL(imageUrl, `${base.replace(/\/api\/?$/, '')}/`);
      const privateImage = url.origin === new URL(base).origin && url.pathname.startsWith('/api/library/media/');
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Rasm manzili noto‘g‘ri.');
      if (!privateImage) { if (!cancelled) setSource({ uri: url.href }); return; }
      let token = await authorizedToken();
      if (!token || cancelled) throw new Error('Hisobga kirish kerak.');
      if (Platform.OS !== 'web') {
        setSource({ uri: url.href, headers: { Authorization: `Bearer ${token}` } });
        return;
      }
      // Browser image elements cannot send Bearer headers; use a temporary blob URL.
      const request = () => fetch(url.href, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
      let response = await request();
      if (response.status === 401) { token = await refreshAccessToken(); if (!token || cancelled) throw new Error('Hisobga kirish kerak.'); response = await request(); }
      if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw new Error('Rasm yuklanmadi.');
      const blob = await response.blob();
      if (cancelled) return;
      objectUrl = URL.createObjectURL(blob);
      setSource({ uri: objectUrl });
    }
    void load().catch(() => { if (!cancelled) setStatus('error'); }).finally(() => clearTimeout(timeout));
    return () => { cancelled = true; clearTimeout(timeout); controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [imageUrl]);

  return <View style={styles.frame} testID="topic-card-image-frame">
    {source && status !== 'error' ? <Image source={source} accessibilityLabel={label} resizeMode="contain" style={styles.image} onLoad={() => setStatus('loaded')} onError={() => setStatus('error')} testID="topic-card-image" /> : null}
    {status === 'loading' ? <View pointerEvents="none" style={styles.state}><ActivityIndicator color={colors.primary} /></View> : status === 'error' ? <View style={styles.state}><Text style={styles.error}>Rasm yuklanmadi</Text></View> : null}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  frame: { flex: 1, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.background },
  image: { width: '100%', height: '100%' },
  state: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center', padding: 8 },
  error: { color: colors.muted, fontSize: 11, textAlign: 'center' },
});
