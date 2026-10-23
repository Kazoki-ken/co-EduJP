import { describe, expect, it } from 'vitest';
import { scoreMixedRecall } from './mixedScoring';
import type { MixedPlan } from './mixedPlan';

const words = new Map([
  ['a', { japaneseWord: '本', hiragana: 'ほん', meaning: 'kitob' }],
  ['b', { japaneseWord: '水', hiragana: 'みず', meaning: 'suv' }],
]);
const plan: MixedPlan = {
  writeWordIds: ['b'],
  rounds: [
    { index: 0, kind: 'MATCH', wordIds: ['a'] },
    { index: 1, kind: 'TEST', wordIds: ['a'] },
    { index: 2, kind: 'TEST', wordIds: ['a'] },
    { index: 3, kind: 'WRITE', wordIds: ['b'] },
  ],
};

describe('server MIXED recall scoring', () => {
  it('excludes matching mistakes, counts repeated recall rounds, and accepts kana', () => {
    const result = scoreMixedRecall(plan, [
      { wordId: 'a', answer: 'xato', roundIndex: 0 },
      { wordId: 'a', answer: 'kitob', roundIndex: 0 },
      { wordId: 'a', answer: 'kitob', roundIndex: 1 },
      { wordId: 'a', answer: 'kitob', roundIndex: 2 },
      { wordId: 'b', answer: 'みず', roundIndex: 3 },
    ], words);
    expect(result.answerStats).toEqual({ total: 3, correct: 3, wrong: 0, accuracy: 100 });
    expect(result.answeredCount).toBe(3);
    expect(result.correctByWord.get('a')).toBe(true);
    expect(result.answersByWord.get('a')).toHaveLength(2);
  });

  it('scores missing rounds as misses and never inflates duplicate submissions', () => {
    const result = scoreMixedRecall(plan, [
      { wordId: 'a', answer: 'kitob', roundIndex: 1 },
      { wordId: 'a', answer: 'kitob', roundIndex: 1 },
      { wordId: 'b', answer: 'みず', roundIndex: 2 }, // Wrong word for this round.
      { wordId: 'a', answer: 'kitob', roundIndex: 99 },
      { wordId: 'b', answer: 'suv', roundIndex: 3 }, // Copying WRITE prompt.
    ], words);
    expect(result.answerStats).toEqual({ total: 3, correct: 1, wrong: 2, accuracy: 33 });
    expect(result.answeredCount).toBe(2);
    expect(result.correctByWord.get('a')).toBe(false);
  });

  it('does not promote a corrected duplicate over the first submitted recall answer', () => {
    const result = scoreMixedRecall(plan, [
      { wordId: 'a', answer: 'xato', roundIndex: 1 },
      { wordId: 'a', answer: 'kitob', roundIndex: 1 },
    ], words);
    expect(result.totalCorrect).toBe(0);
  });

  it('never treats ambiguous untagged matching answers as recall or SRS evidence', () => {
    const result = scoreMixedRecall(plan, [
      { wordId: 'a', answer: 'kitob' },
      { wordId: 'a', answer: 'kitob' },
      { wordId: 'b', answer: 'みず' },
    ], words);
    expect(result.totalCorrect).toBe(1);
    expect(result.answersByWord.has('a')).toBe(false);
    expect(result.answersByWord.has('b')).toBe(true);
  });

  it('a matching-only plan cannot contribute questions, correctness or perfect results', () => {
    const result = scoreMixedRecall({ writeWordIds: [], rounds: [plan.rounds[0]!] }, [
      { wordId: 'a', answer: 'kitob', roundIndex: 0 },
    ], words);
    expect(result.answerStats).toEqual({ total: 0, correct: 0, wrong: 0, accuracy: 0 });
    expect(result.answersByWord.size).toBe(0);
  });
});
