import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { lineTokens, type LineToken, type ShortLine } from '../../lib/shorts-model';

export type SubtitleOptions = { furigana: boolean; romaji: boolean; translation: boolean };
type Props = {
  line: ShortLine; active: boolean; options: SubtitleOptions; dark: boolean; reduceMotion: boolean; large?: boolean;
  onPress: () => void; onWord: (index: number) => void;
};

/** Tokens grouped by word, so a whole word is one tap target. */
function groups(tokens: LineToken[]) {
  const result: { wordIndex: number | null; tokens: LineToken[] }[] = [];
  for (const token of tokens) {
    const last = result[result.length - 1];
    if (last && last.wordIndex !== null && last.wordIndex === token.wordIndex) last.tokens.push(token);
    else result.push({ wordIndex: token.wordIndex, tokens: [token] });
  }
  return result;
}

function SubtitleLineBase({ line, active, options, dark, reduceMotion, large = false, onPress, onWord }: Props) {
  const tokenGroups = useMemo(() => groups(lineTokens(line)), [line]);
  const palette = dark
    ? { text: '#F4F6EE', dim: '#9AA392', ruby: '#C9D79A', card: '#FFFFFF14', word: '#C3D383' }
    : { text: '#20251A', dim: '#6B7280', ruby: '#6E853E', card: '#EEF4DF', word: '#586625' };
  const highlight = useAnimatedStyle(() => ({
    backgroundColor: withTiming(active ? palette.card : '#00000000', { duration: reduceMotion ? 0 : 150 }),
    opacity: withTiming(active ? 1 : 0.62, { duration: reduceMotion ? 0 : 150 }),
  }), [active, dark, reduceMotion]);
  const size = large ? 22 : 18;

  // Word and line tap targets are siblings, never nested (nested buttons are
  // invalid on the web and swallow taps on Android).
  return <Animated.View style={[styles.card, highlight]}>
    <View style={styles.row}>
      {tokenGroups.map((group, g) => {
        const body = group.tokens.map((token, t) => <View key={t} style={styles.token}>
          {options.furigana ? <Text style={[styles.ruby, { color: palette.ruby }]}>{token.reading ?? ' '}</Text> : null}
          <Text style={[styles.jp, { color: palette.text, fontSize: size, lineHeight: size + 6 }, group.wordIndex !== null && { color: palette.word, textDecorationLine: 'underline', textDecorationStyle: 'dotted' }]}>{token.text}</Text>
        </View>);
        return group.wordIndex === null
          ? <Pressable key={g} accessible={false} onPress={onPress} style={styles.group}>{body}</Pressable>
          : <Pressable key={g} accessibilityRole="button" accessibilityLabel={`${line.words[group.wordIndex].surface} so‘zi`} hitSlop={4} onPress={() => onWord(group.wordIndex!)} style={({ pressed }) => [styles.group, pressed && { opacity: 0.6 }]}>{body}</Pressable>;
      })}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={`${line.jp}. ${line.uz}`} accessibilityHint="Videoni shu gapdan boshlash" onPress={onPress}>
      {options.romaji && line.romaji ? <Text style={[styles.romaji, { color: palette.dim }]}>{line.romaji}</Text> : null}
      {options.translation ? <Text style={[styles.uz, { color: dark ? '#D9DED2' : '#374151' }]}>{line.uz}</Text> : <Text style={[styles.uz, { color: palette.dim }]}>▶ shu joydan</Text>}
    </Pressable>
  </Animated.View>;
}

export const SubtitleLine = memo(SubtitleLineBase);

const styles = StyleSheet.create({
  card: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' },
  group: { flexDirection: 'row', alignItems: 'flex-end' },
  token: { alignItems: 'center' },
  ruby: { fontSize: 10, lineHeight: 13, fontWeight: '700' },
  jp: { fontWeight: '800' },
  romaji: { fontSize: 12, marginTop: 3, fontStyle: 'italic' },
  uz: { fontSize: 13, lineHeight: 19, marginTop: 4 },
});
