import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { isTappable, karaokeState, lineTimeline, type ShortLine } from '../../lib/shorts-model';
import { D, type VideoPalette } from './palette';

type Props = {
  line: ShortLine;
  /** Playback position: the unit being spoken is filled green and moves with the voice. Null = a still line. */
  positionMs: number | null;
  size?: number;
  furigana?: boolean;
  /** The word whose card is open: shown filled while the video waits. */
  selected?: number | null;
  onWord?: (index: number) => void;
  align?: 'left' | 'center';
  /** Over a bright video: a soft shadow keeps the letters readable. */
  shadow?: boolean;
  /**
   * karaoke (Shorts): words underlined, spoken ones tinted, the current one filled.
   * plain (long video, design «LongApp»): only the word being said is filled.
   */
  variant?: 'karaoke' | 'plain';
  /** Text colours: the night palette over a video (default), the screen's palette on a card. */
  palette?: VideoPalette;
};

/**
 * The spoken line (design «Shorts lentasi»): karaoke by word — spoken words
 * tinted, the one being said filled, the rest still ahead underlined.
 * Dictionary words and explained pieces (は, a name) are tap targets;
 * furigana sits above kanji only.
 */
function SubtitleTextBase({ line, positionMs, size = 26, furigana = true, selected = null, onWord, align = 'left', shadow = true, variant = 'karaoke', palette: P = D }: Props) {
  const segments = useMemo(() => lineTimeline(line), [line]);
  const hasRuby = furigana && segments.some(s => s.tokens.some(t => t.reading));
  const plain = variant === 'plain';
  const rubySize = plain ? Math.max(10, Math.round(size * 0.52)) : Math.max(10, Math.round(size * 0.42));

  return <View style={[styles.row, plain && { columnGap: 0 }, align === 'center' && { justifyContent: 'center' }]}>
    {segments.map((segment, i) => {
      const index = segment.wordIndex;
      const tappable = index !== null && isTappable(line.words[index]) && !!onWord;
      const state = selected !== null ? (index === selected ? 'current' : 'idle') : positionMs === null ? 'idle' : karaokeState(segment, positionMs);
      const filled = state === 'current' && !segment.punct;
      const textColor = filled ? P.onPrimary : P.text;
      const body = segment.tokens.map((token, t) => <View key={t} style={styles.token}>
        {hasRuby ? <Text style={[styles.ruby, { fontSize: rubySize, lineHeight: rubySize + 3, color: filled ? P.onPrimary : plain ? P.secondary : P.soft }]}>{token.reading ?? ' '}</Text> : null}
        <Text style={[styles.jp, { fontSize: size, lineHeight: Math.round(size * 1.4), color: textColor }, shadow && !filled && styles.shadow]}>{token.text}</Text>
      </View>);
      const chip = segment.punct ? null : plain ? [filled && styles.current, filled && styles.plainOn] : [
        styles.chip,
        tappable && styles.underline,
        state === 'past' && (tappable ? styles.pastWord : styles.pastText),
        filled && styles.current,
      ];
      if (!tappable) return <View key={i} style={[styles.group, chip]}>{body}</View>;
      const entry = line.words[index!];
      return <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${entry.surface} so‘zi`} accessibilityHint="So‘z kartasini ochadi, video to‘xtaydi" hitSlop={4}
        onPress={() => onWord?.(index!)} style={({ pressed }) => [styles.group, chip, pressed && { opacity: 0.7 }]}>{body}</Pressable>;
    })}
  </View>;
}

export const SubtitleText = memo(SubtitleTextBase);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', rowGap: 2, columnGap: 4 },
  group: { flexDirection: 'row', alignItems: 'flex-end' },
  chip: { paddingHorizontal: 4, borderRadius: 6, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  underline: { borderBottomColor: D.primary },
  // The lit word gets its padding from the space around it, so the line does not move.
  plainOn: { paddingHorizontal: 3, marginHorizontal: -3, borderRadius: 4, borderBottomWidth: 0 },
  pastWord: { backgroundColor: 'rgba(154,174,71,0.28)' },
  pastText: { backgroundColor: 'rgba(154,174,71,0.14)' },
  current: { backgroundColor: D.primary, borderBottomColor: D.primary },
  token: { alignItems: 'center' },
  ruby: { fontWeight: '500' },
  jp: { fontWeight: '700' },
  shadow: { textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
});
