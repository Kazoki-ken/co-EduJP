import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useReducedMotion } from '../../components/island-tab-bar';
import { ShortStudy } from '../../components/shorts/short-study';
import { CenterState } from '../../components/ui';
import { shortsApi, type ShortDetail } from '../../lib/shorts-api';

/** One video on its own: long (16:9) videos and shorts opened from "Saqlanganlar". */
export default function ShortScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const reduceMotion = useReducedMotion();
  const [short, setShort] = useState<ShortDetail | null>(null);
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(true);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const load = useCallback(() => {
    setError('');
    shortsApi.get(id).then(setShort).catch(cause => setError(cause instanceof Error ? cause.message : 'Video ochilmadi.'));
  }, [id]);
  useEffect(load, [load]);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  return <SafeAreaView edges={['top', 'bottom']} style={styles.root}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Orqaga" onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={22} color="#F4F6EE" /></Pressable>
      <Text style={styles.title} numberOfLines={1}>{short?.title ?? 'Video'}</Text>
    </View>
    <View style={{ flex: 1 }} onLayout={event => setBox(event.nativeEvent.layout)}>
      {short && box.height > 0 ? <ShortStudy short={short} active={focused} height={box.height} width={box.width} reduceMotion={reduceMotion} />
        : error ? <CenterState title={error} action="Qayta urinish" onAction={load} /> : null}
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0F120D' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: '#F4F6EE', fontSize: 16, fontWeight: '900' },
});
