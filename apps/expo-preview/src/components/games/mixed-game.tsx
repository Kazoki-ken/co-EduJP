import { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { GameAnswer, GameProgress, GameSession } from '../../lib/games';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { MatchGame } from './match-game';
import { QuizGame } from './quiz-game';

/** Rounds of test, match and write. Progress = finished rounds plus the share of the current one. */
export function MixedGame({ session, onComplete, onFeedback, onProgress }: { session: GameSession; onComplete: (answers: GameAnswer[]) => void; onFeedback: (correct: boolean) => void; onProgress?: (progress: GameProgress) => void }) {
  const { styles } = useTheme(createStyles);
  const [roundIndex, setRoundIndex] = useState(0);
  const answersRef = useRef<GameAnswer[]>([]);
  const correctBefore = useRef(0);
  const roundCorrect = useRef(0);
  const rounds = session.rounds ?? [];
  const round = rounds[roundIndex];
  const words = useMemo(() => (round?.wordIds ?? []).map((id) => session.words.find((word) => word.id === id)).filter((word): word is GameSession['words'][number] => !!word), [round, session.words]);
  if (!round) return <Text style={styles.error}>Mashq rejasi topilmadi.</Text>;

  function roundProgress(progress: GameProgress) {
    // Matching does not count towards the score (only test and write answers do).
    roundCorrect.current = round.kind === 'MATCH' ? 0 : progress.correct;
    const share = progress.total > 0 ? Math.min(1, progress.done / progress.total) : 0;
    onProgress?.({ done: roundIndex + share, total: rounds.length, correct: correctBefore.current + roundCorrect.current });
  }

  function finishRound(answers: GameAnswer[]) {
    answersRef.current.push(...answers.map(answer => ({ ...answer, roundIndex: roundIndex })));
    correctBefore.current += roundCorrect.current; roundCorrect.current = 0;
    if (roundIndex >= rounds.length - 1) onComplete(answersRef.current);
    else setRoundIndex(roundIndex + 1);
  }

  return <View style={styles.content}>
    {round.kind === 'MATCH'
      ? <MatchGame key={roundIndex} words={words} onProgress={roundProgress} onComplete={finishRound} onFeedback={onFeedback} />
      : <QuizGame key={roundIndex} words={words} distractorPool={session.words} mode={round.kind} onProgress={roundProgress} onComplete={finishRound} onFeedback={onFeedback} />}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({ content: { gap: 12 }, error: { color: colors.danger, textAlign: 'center' } });
