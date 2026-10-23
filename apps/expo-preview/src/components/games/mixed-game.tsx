import { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { GameAnswer, GameSession } from '../../lib/games';
import { useTheme, type ThemeColors } from '../../lib/theme';
import { MatchGame } from './match-game';
import { QuizGame } from './quiz-game';
import { GameProgressBar } from './game-progress-bar';

export function MixedGame({ session, onComplete, onFeedback }: { session: GameSession; onComplete: (answers: GameAnswer[]) => void; onFeedback: (correct: boolean) => void }) {
  const { styles } = useTheme(createStyles);
  const [roundIndex, setRoundIndex] = useState(0);
  const answersRef = useRef<GameAnswer[]>([]);
  const rounds = session.rounds ?? [];
  const round = rounds[roundIndex];
  const words = useMemo(() => (round?.wordIds ?? []).map((id) => session.words.find((word) => word.id === id)).filter((word): word is GameSession['words'][number] => !!word), [round, session.words]);
  if (!round) return <Text style={styles.error}>Mashq rejasi topilmadi.</Text>;

  function finishRound(answers: GameAnswer[]) {
    answersRef.current.push(...answers.map(answer => ({ ...answer, roundIndex: roundIndex })));
    if (roundIndex >= rounds.length - 1) onComplete(answersRef.current);
    else setRoundIndex(roundIndex + 1);
  }

  return <View style={styles.content}>
    <View style={styles.progressRow}><GameProgressBar completed={roundIndex} total={rounds.length} /><Text style={styles.progressLabel}>{roundIndex + 1}/{rounds.length}</Text></View>
    <Text style={styles.counter}>Aralash mashq · {roundIndex + 1}/{rounds.length}</Text>
    {round.kind === 'MATCH' ? <MatchGame key={roundIndex} words={words} showProgress={false} onComplete={finishRound} onFeedback={onFeedback} /> : <QuizGame key={roundIndex} words={words} showProgress={false} distractorPool={session.words} mode={round.kind} onComplete={finishRound} onFeedback={onFeedback} />}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({ content: { gap: 12 }, progressRow: { flexDirection: 'row', alignItems: 'center', gap: 12 }, progressLabel: { color: colors.muted, fontSize: 12, fontWeight: '700' }, counter: { color: colors.primary, textAlign: 'center', fontWeight: '800', fontSize: 14 }, error: { color: colors.danger, textAlign: 'center' } });
