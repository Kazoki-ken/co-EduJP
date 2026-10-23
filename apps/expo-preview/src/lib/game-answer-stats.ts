import { isAnswerCorrect } from './answer-check';
import type { GameAnswer, GameSession } from './games';

/** One score per TEST/WRITE round; matching is an unscored practice activity. */
export function mixedAnswerStats(session: GameSession, answers: GameAnswer[]) {
  const words = new Map(session.words.map(word => [word.id, word]));
  const rounds = (session.rounds ?? []).filter(round => round.kind !== 'MATCH');
  const total = rounds.length;
  let correct = 0;
  for (const round of rounds) {
    const word = words.get(round.wordIds[0]);
    const answer = answers.find(answer => answer.roundIndex === round.index && answer.wordId === word?.id);
    if (word && answer && isAnswerCorrect(word, answer.answer, round.kind === 'WRITE' ? 'toJapanese' : 'toMeaning')) correct++;
  }
  return { total, correct, wrong: total - correct, accuracy: total ? Math.round(correct / total * 100) : 0 };
}
