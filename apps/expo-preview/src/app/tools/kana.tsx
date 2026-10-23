import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BackHeader } from '../../components/back-header';
import { Notice, Screen, Title } from '../../components/ui';
import { usePronunciation } from '../../lib/pronunciation';
import { radius, useTheme, type ThemeColors, themeColor } from '../../lib/theme';

const romaji = ['a','i','u','e','o','ka','ki','ku','ke','ko','sa','shi','su','se','so','ta','chi','tsu','te','to','na','ni','nu','ne','no','ha','hi','fu','he','ho','ma','mi','mu','me','mo','ya','','yu','','yo','ra','ri','ru','re','ro','wa','','','','wo','n'];
const hiragana = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもや　ゆ　よらりるれろわ　　　をん';
const katakana = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤ　ユ　ヨラリルレロワ　　　ヲン';

export default function KanaScreen() {
  const { styles } = useTheme(createStyles);
  const pronunciation = usePronunciation();
  const [script, setScript] = useState<'hiragana'|'katakana'>('hiragana');
  const [selected, setSelected] = useState<number | null>(null);
  const chars = Array.from(script === 'hiragana' ? hiragana : katakana);
  return <Screen><BackHeader title="Kana jadvali" /><Title subtitle="Belgini bosing va talaffuzini ko‘ring">Yapon alifbosi</Title>
    <View style={styles.switch}>{(['hiragana','katakana'] as const).map((item) => <Pressable key={item} onPress={() => { setScript(item); setSelected(null); }} style={[styles.switchButton, script === item && styles.active]}><Text style={[styles.switchText, script === item && styles.activeText]}>{item === 'hiragana' ? 'Hiragana' : 'Katakana'}</Text></Pressable>)}</View>
    {selected !== null ? <View style={styles.preview}><Text style={styles.previewKana}>{chars[selected]}</Text><Text style={styles.previewText}>{romaji[selected]}</Text></View> : null}
    {pronunciation.error ? <Notice message={pronunciation.error} /> : null}
    <View style={styles.grid}>{romaji.map((reading, index) => reading ? <Pressable key={index} onPress={() => { setSelected(index); pronunciation.speak(chars[index]); }} style={[styles.cell, selected === index && styles.selected]}><Text style={styles.kana}>{chars[index]}</Text><Text style={styles.romaji}>{reading}</Text></Pressable> : <View key={index} style={styles.empty} />)}</View>
  </Screen>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({ switch: { flexDirection: 'row', gap: 9 }, switchButton: { flex: 1, borderRadius: radius.small, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, padding: 12, alignItems: 'center' }, active: { borderColor: colors.primary, backgroundColor: themeColor(colors, '#3C2421') }, switchText: { color: colors.secondary, fontWeight: '800' }, activeText: { color: colors.primary }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: '1%' }, cell: { width: '19.2%', borderRadius: 10, borderColor: colors.border, borderWidth: 1, backgroundColor: colors.surface, alignItems: 'center', paddingVertical: 7, marginBottom: 6 }, selected: { borderColor: colors.primary, backgroundColor: themeColor(colors, '#3C2421') }, empty: { width: '19.2%' }, kana: { color: colors.text, fontSize: 24, fontWeight: '700' }, romaji: { color: colors.secondary, fontSize: 10 }, preview: { borderRadius: radius.card, backgroundColor: themeColor(colors, '#3C2421'), alignItems: 'center', paddingVertical: 10 }, previewKana: { color: colors.primary, fontSize: 42, fontWeight: '800' }, previewText: { color: colors.secondary, fontSize: 16 } });
