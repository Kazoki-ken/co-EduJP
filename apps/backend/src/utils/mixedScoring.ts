import { isAnswerCorrect, type GradableWord } from './answerCheck';
import type { MixedPlan } from './mixedPlan';

interface MixedAnswer {
  wordId: string;
  answer: string;
  roundIndex?: number;
}

/** Only TEST/WRITE rounds can contribute to a mixed result or SRS. */
export const scoreMixedRecall = (
  plan: MixedPlan,
  answers: MixedAnswer[],
  words: Map<string, GradableWord>,
) => {
  const rounds = plan.rounds.filter(round => round.kind !== 'MATCH');
  const roundMap = new Map(rounds.map(round => [round.index, round]));
  const matchingWords = new Set(plan.rounds.filter(round => round.kind === 'MATCH').flatMap(round => round.wordIds));
  const selected = new Map<number, MixedAnswer>();

  for (const answer of answers) {
    // Old clients omitted roundIndex. Only accept answers whose word never
    // appeared in MATCH; ambiguous matching answers must never change SRS.
    const round = answer.roundIndex === undefined
      ? matchingWords.has(answer.wordId) ? undefined : rounds.find(round => round.wordIds.includes(answer.wordId) && !selected.has(round.index))
      : roundMap.get(answer.roundIndex);
    if (!round || !round.wordIds.includes(answer.wordId) || selected.has(round.index)) continue;
    selected.set(round.index, answer);
  }

  const answersByWord = new Map<string, MixedAnswer[]>();
  const correctByWord = new Map<string, boolean>();
  let totalCorrect = 0;
  for (const round of rounds) {
    const wordId = round.wordIds[0]!;
    const word = words.get(wordId);
    const answer = selected.get(round.index);
    const correct = !!word && !!answer && isAnswerCorrect(word, answer.answer, round.kind === 'WRITE' ? 'toJapanese' : 'toMeaning');
    if (correct) totalCorrect++;
    correctByWord.set(wordId, (correctByWord.get(wordId) ?? true) && correct);
    if (answer) {
      const previous = answersByWord.get(wordId) ?? [];
      previous.push(answer);
      answersByWord.set(wordId, previous);
    }
  }

  const totalQuestions = rounds.length;
  const accuracy = totalQuestions ? Math.round(totalCorrect / totalQuestions * 100) : 0;
  return {
    totalQuestions, totalCorrect, answeredCount: selected.size, accuracy,
    answersByWord, correctByWord,
    answerStats: { total: totalQuestions, correct: totalCorrect, wrong: totalQuestions - totalCorrect, accuracy },
  };
};
