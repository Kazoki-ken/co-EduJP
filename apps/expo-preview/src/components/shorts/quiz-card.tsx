import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import type { ShortQuestion } from '../../lib/shorts-api';

/** One practice question after the video, checked on the phone. */
export function QuizCard({ question, dark, reduceMotion }: { question: ShortQuestion; dark: boolean; reduceMotion: boolean }) {
  const [picked, setPicked] = useState<number | null>(null);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const solved = picked === question.correctIdx;
  const text = dark ? '#F4F6EE' : '#20251A';

  function pick(index: number) {
    if (solved) return;
    setPicked(index);
    const right = index === question.correctIdx;
    if (Platform.OS !== 'web') void Haptics.notificationAsync(right ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
    if (!right && !reduceMotion) shake.set(withSequence(withTiming(-8, { duration: 50 }), withTiming(8, { duration: 50 }), withTiming(-5, { duration: 50 }), withTiming(0, { duration: 50 })));
  }

  return <Animated.View style={[styles.card, { backgroundColor: dark ? '#FFFFFF10' : '#F7F9F1', borderColor: dark ? '#FFFFFF1F' : '#E3EAD2' }, shakeStyle]}>
    <Text style={styles.eyebrow}>SAVOL</Text>
    <Text style={[styles.prompt, { color: text }]}>{question.prompt}</Text>
    <View style={styles.choices}>
      {question.choices.map((choice, index) => {
        const state = picked === null ? 'idle' : index === question.correctIdx && solved ? 'right' : index === picked ? 'wrong' : 'idle';
        return <Pressable key={index} accessibilityRole="button" accessibilityState={{ selected: picked === index }} onPress={() => pick(index)}
          style={[styles.choice, { borderColor: dark ? '#FFFFFF26' : '#DCE4CB' }, state === 'right' && styles.right, state === 'wrong' && styles.wrong]}>
          <Text style={[styles.choiceText, { color: state === 'idle' ? text : '#FFFFFF' }]}>{choice}</Text>
        </Pressable>;
      })}
    </View>
    {picked !== null ? <Text style={[styles.feedback, { color: solved ? '#7FB35A' : '#E06C5A' }]}>{solved ? 'To‘g‘ri! 🎉' : 'Yana bir bor urinib ko‘ring.'}</Text> : null}
  </Animated.View>;
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 16, marginHorizontal: 16, marginTop: 8 },
  eyebrow: { fontSize: 10, fontWeight: '900', letterSpacing: 1, color: '#9AAE47' },
  prompt: { fontSize: 16, fontWeight: '800', marginTop: 6, lineHeight: 22 },
  choices: { gap: 8, marginTop: 12 },
  choice: { borderWidth: 1, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14 },
  choiceText: { fontSize: 14, fontWeight: '700' },
  right: { backgroundColor: '#6E9A3E', borderColor: '#6E9A3E' },
  wrong: { backgroundColor: '#C9573F', borderColor: '#C9573F' },
  feedback: { fontSize: 13, fontWeight: '800', marginTop: 10 },
});
