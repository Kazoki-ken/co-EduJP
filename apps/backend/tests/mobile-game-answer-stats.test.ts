import { describe, expect, it } from 'vitest';
import { mixedAnswerStats } from '../../expo-preview/src/lib/game-answer-stats';
import type { GameSession } from '../../expo-preview/src/lib/games';

const session: GameSession = {
  sessionId: 's', gameType: 'MIXED', expiresAt: '',
  words: [
    { id: 'match', japaneseWord: '本', hiragana: 'ほん', meaning: 'kitob' },
    { id: 'test', japaneseWord: '水', hiragana: 'みず', meaning: 'suv' },
    { id: 'write', japaneseWord: '猫', hiragana: 'ねこ', meaning: 'mushuk' },
  ],
  rounds: [
    { index: 0, kind: 'MATCH', wordIds: ['match'] },
    { index: 1, kind: 'TEST', wordIds: ['test'] },
    { index: 2, kind: 'WRITE', wordIds: ['write'] },
  ],
};

describe('mixed answer attempt statistics', () => {
  it('excludes all matching attempts and counts each recall round once', () => {
    expect(mixedAnswerStats(session, [
      { wordId: 'match', answer: 'xato', timeMs: 1, roundIndex: 0 },
      { wordId: 'match', answer: 'kitob', timeMs: 1, roundIndex: 0 },
      { wordId: 'test', answer: 'suv', timeMs: 1, roundIndex: 1 },
      { wordId: 'test', answer: 'suv', timeMs: 1, roundIndex: 1 },
      { wordId: 'write', answer: 'ねこ', timeMs: 1, roundIndex: 2 },
    ])).toEqual({ total: 2, correct: 2, wrong: 0, accuracy: 100 });
  });
  it('rejects copying the WRITE prompt and ignores unknown words', () => {
    expect(mixedAnswerStats(session, [
      { wordId: 'write', answer: 'mushuk', timeMs: 1, roundIndex: 2 },
      { wordId: 'unknown', answer: 'suv', timeMs: 1 },
    ])).toEqual({ total: 2, correct: 0, wrong: 2, accuracy: 0 });
    expect(mixedAnswerStats({ ...session, rounds: [] }, [])).toEqual({ total: 0, correct: 0, wrong: 0, accuracy: 0 });
  });
});
