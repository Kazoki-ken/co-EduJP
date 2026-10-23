import Ionicons from '@expo/vector-icons/Ionicons';
import { Modal, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SessionWord } from '../../lib/games';
import { themeColor, useTheme, type ThemeColors } from '../../lib/theme';
import { PrimaryButton } from '../ui';

export function WrongAnswerSheet({ visible, word, writeQuestion, onNext }: {
  visible: boolean; word: SessionWord; writeQuestion: boolean; onNext: () => void;
}) {
  const { colors, styles } = useTheme(createStyles);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  return <Modal visible={visible} transparent animationType="slide" onRequestClose={() => {}}>
    <View style={styles.overlay}>
      <View testID="wrong-answer-sheet" accessibilityViewIsModal style={[styles.sheet, { maxHeight: height - insets.top - 12 }]}>
        <View style={styles.handleArea}><View style={styles.handle} /></View>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.heading}>
            <Ionicons name="close-circle" size={28} color={colors.danger} />
            <Text accessibilityRole="header" style={styles.title}>Xato</Text>
          </View>
          <Text style={styles.label}>To‘g‘ri javob</Text>
          <View style={styles.answerCard}>
            <Text selectable style={styles.answer}>{writeQuestion ? word.japaneseWord : word.meaning}</Text>
            {writeQuestion && word.hiragana && word.hiragana !== word.japaneseWord ? <Text selectable style={styles.reading}>{word.hiragana}</Text> : null}
            <Text style={styles.translation}>{writeQuestion ? word.meaning : word.japaneseWord}</Text>
          </View>
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 18) + 16 }]}>
          <PrimaryButton title="Keyingisi" icon="arrow-forward" onPress={onNext} />
        </View>
      </View>
    </View>
  </Modal>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'transparent' },
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, shadowColor: '#000', shadowOpacity: 0.32, shadowOffset: { width: 0, height: -16 }, shadowRadius: 42, elevation: 20 },
  handleArea: { height: 32, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 44, height: 4, borderRadius: 2, backgroundColor: colors.border },
  content: { gap: 14, paddingBottom: 20 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { color: colors.danger, fontSize: 24, fontWeight: '800' },
  label: { color: colors.secondary, fontSize: 14, fontWeight: '700' },
  answerCard: { backgroundColor: themeColor(colors, '#21372A'), borderRadius: 16, padding: 18, gap: 8 },
  answer: { color: colors.success, fontSize: 25, fontWeight: '800' },
  reading: { color: colors.success, fontSize: 18 },
  translation: { color: colors.secondary, fontSize: 16 },
  footer: { paddingTop: 4 },
});
