import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../components/app-background';
import { BackHeader } from '../components/back-header';
import { Notice } from '../components/ui';
import { aiApi, type AiMe } from '../lib/ai';
import { companionsApi, type AiCompanions } from '../lib/companions';
import { useTheme, type ThemeColors } from '../lib/theme';

export default function CompanionSettingsScreen() {
  const { colors, styles } = useTheme(createStyles);
  const [data, setData] = useState<AiCompanions | null>(null);
  const [me, setMe] = useState<AiMe | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    companionsApi.me().then(setData).catch(e => setError(e instanceof Error ? e.message : 'Yuklanmadi.'));
    // The shared token budget is optional here; the picker works without it.
    aiApi.me().then(setMe).catch(() => {});
  }, []);

  async function choose(id: string) {
    if (!data || saving || id === data.characterId) return;
    const previous = data.characterId;
    setData({ ...data, characterId: id }); setSaving(id); setError('');
    try { setData(await companionsApi.chooseCharacter(id)); }
    catch (e) { setData(d => d && { ...d, characterId: previous }); setError(e instanceof Error ? e.message : 'Saqlanmadi.'); }
    finally { setSaving(null); }
  }
  const tokenShare = me && me.tokenLimit > 0 ? Math.min(1, me.usage.tokensUsed / me.tokenLimit) : null;

  return <SafeAreaView edges={['top']} style={styles.root}><AppBackground /><BackHeader title="Xarakter" />
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.heading}>AI qanday gaplashsin?</Text>
      <Text style={styles.detail}>Tanlangan xarakter barcha mavzularda ishlaydi: mavzu — nima haqida, xarakter — qanday ohangda.</Text>
      {error ? <Notice message={error} /> : null}
      {!data ? <View style={styles.center}><ActivityIndicator color={colors.primary} /></View> : data.characters.length === 0 ? <Text style={styles.detail}>Hozircha xarakterlar sozlanmagan.</Text> : <View accessibilityRole="radiogroup" style={styles.list}>
        {data.characters.map(character => {
          const selected = character.id === data.characterId;
          return <Pressable key={character.id} accessibilityRole="radio" accessibilityState={{ checked: selected, busy: saving === character.id }} accessibilityLabel={`${character.name}. ${character.description}`} onPress={() => void choose(character.id)} style={({ pressed }) => [styles.option, selected && { borderColor: character.color, backgroundColor: `${character.color}14` }, pressed && styles.pressed]}>
            <View style={[styles.avatar, { backgroundColor: `${character.color}26` }]}><Text style={[styles.avatarText, { color: character.color }]}>{character.name.slice(0, 1)}</Text></View>
            <View style={{ flex: 1, gap: 2 }}><Text style={styles.name}>{character.name}</Text>{character.description ? <Text style={styles.description}>{character.description}</Text> : null}</View>
            {saving === character.id ? <ActivityIndicator color={character.color} /> : <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={selected ? character.color : colors.border} />}
          </Pressable>;
        })}
      </View>}

      {tokenShare !== null && me ? <View style={styles.usage}>
        <View style={styles.usageRow}><Text style={styles.usageLabel}>AI token sarfi</Text><Text style={styles.usageValue}>{me.usage.tokensUsed.toLocaleString()} / {me.tokenLimit.toLocaleString()}</Text></View>
        <View style={styles.track}><View style={[styles.fill, { width: `${tokenShare * 100}%`, backgroundColor: tokenShare >= 0.9 ? colors.danger : colors.primary }]} /></View>
        <Text style={styles.hint}>Limit Sensei AI va barcha suhbatdoshlar uchun umumiy.</Text>
      </View> : null}

      <Pressable onPress={() => router.push('/ai-terms')}><Text style={styles.link}>AI shartlari va maxfiylik</Text></Pressable>
    </ScrollView>
  </SafeAreaView>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: 18, paddingBottom: 40, gap: 14, width: '100%', maxWidth: 640, alignSelf: 'center' },
  center: { paddingVertical: 40, alignItems: 'center' },
  heading: { color: colors.text, fontSize: 26, lineHeight: 32, fontWeight: '900' },
  detail: { color: colors.secondary, fontSize: 14, lineHeight: 21 },
  list: { gap: 10, marginTop: 4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14, borderRadius: 20, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  pressed: { opacity: 0.88 },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 20, fontWeight: '900' },
  name: { color: colors.text, fontSize: 16, fontWeight: '800' },
  description: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  usage: { gap: 8, padding: 15, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, marginTop: 6 },
  usageRow: { flexDirection: 'row', justifyContent: 'space-between' },
  usageLabel: { color: colors.secondary, fontSize: 13, fontWeight: '700' },
  usageValue: { color: colors.muted, fontSize: 12 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.surfaceSoft },
  fill: { height: 6, borderRadius: 3 },
  hint: { color: colors.muted, fontSize: 11 },
  link: { color: colors.accent, textDecorationLine: 'underline', fontSize: 13, paddingVertical: 9, textAlign: 'center' },
});
