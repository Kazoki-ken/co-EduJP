import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import prisma from '../lib/prisma';
import { SRS_INTERVALS } from '../services/game.service';
import { buildKanjiData } from './data';
import { readingsOf, searchKanji } from './search';
import { applySrs } from './srs';
import * as kanji from './service';

const pool = [
  { char: '休', meaning: 'dam olmoq', romaji: 'kyuu · yasumu', onyomi: 'キュウ', kunyomi: 'やす(む)', rank: 0 },
  { char: '安', meaning: 'arzon; xotirjam', romaji: 'an · yasui', onyomi: 'アン', kunyomi: 'やす(い)・やす(まる)', rank: 1 },
  { char: '山', meaning: 'tog\'', romaji: 'san · yama', onyomi: 'サン', kunyomi: 'やま', rank: 2 },
];

describe('kanji search', () => {
  it('finds a typed kanji, a reading in kana, romaji and the Uzbek meaning', () => {
    expect(searchKanji('休み', pool).map((k) => k.char)).toEqual(['休']);
    expect(searchKanji('やす', pool).map((k) => k.char)).toEqual(['休', '安']);
    expect(searchKanji('ヤマ', pool).map((k) => k.char)).toEqual(['山']);
    expect(searchKanji('yasu', pool).map((k) => k.char)).toEqual(['休', '安']);
    expect(searchKanji('tog‘', pool).map((k) => k.char)).toEqual(['山']);
    expect(searchKanji('arzon', pool).map((k) => k.char)).toEqual(['安']);
    expect(searchKanji('  ', pool)).toEqual([]);
  });
  it('turns readings into plain hiragana', () => {
    expect(readingsOf({ onyomi: 'キュウ', kunyomi: 'やす(む)・やす(まる)' })).toEqual(['きゅう', 'やすむ', 'やすまる']);
  });
});

describe('kanji SRS', () => {
  const now = new Date('2026-12-07T10:00:00Z');
  it('moves up a level after three correct answers and down on a mistake, like words', () => {
    expect(applySrs({ level: 1, xp: 1, nextReviewDate: null }, true, now)).toEqual({ level: 1, xp: 2, nextReviewDate: new Date(now.getTime() + SRS_INTERVALS[1]) });
    expect(applySrs({ level: 1, xp: 2, nextReviewDate: null }, true, now)).toEqual({ level: 2, xp: 0, nextReviewDate: new Date(now.getTime() + SRS_INTERVALS[2]) });
    expect(applySrs({ level: 5, xp: 3, nextReviewDate: null }, true, now).level).toBe(5);
    expect(applySrs({ level: 3, xp: 2, nextReviewDate: null }, false, now)).toEqual({ level: 2, xp: 0, nextReviewDate: new Date(now.getTime() + SRS_INTERVALS[1]) });
  });
});

describe('prototype conversion', () => {
  it('keeps the first category of a kanji and resolves part links like the prototype', () => {
    const out = buildKanjiData({
      LEVELS: [{ id: 'n5', name: 'N5', categories: [
        { id: 'odamlar', name: 'Odamlar', icon: '人', kanji: '人' },
        { id: 'tabiat', name: 'Tabiat', icon: '木', kanji: '木休' },
        { id: 'harakatlar', name: 'Harakatlar', icon: '行', kanji: '休' },
      ] }],
      KANJI: {
        '人': { on: 'ジン', kun: 'ひと', ro: 'jin · hito', uz: 'odam', ex: [] },
        '木': { on: 'モク', kun: 'き', ro: 'moku · ki', uz: 'daraxt', ex: [] },
        '休': { on: 'キュウ', kun: 'やす(む)', ro: 'kyuu · yasumu', uz: 'dam olmoq', parts: ['亻', '木'], ex: [['休む', 'やすむ', 'yasumu', 'dam olmoq']] },
      },
      PARTS: { '亻': 'odam (人 ning chap shakli)' },
      STROKES: {
        '人': { strokes: ['M1', 'M2'], nums: [] },
        '木': { strokes: ['M1', 'M2', 'M3', 'M4'], nums: [] },
        '休': { strokes: ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'], nums: [], comps: [['亻', '人', [0, 1]], ['木', '', [2, 3, 4, 5]]] },
      },
    });
    const yasumu = out.kanji.find((k) => k.char === '休')!;
    expect(yasumu.categoryId).toBe('n5-tabiat');
    expect(yasumu.strokeCount).toBe(6);
    expect(yasumu.parts).toEqual([
      { char: '亻', meaning: 'odam (人 ning chap shakli)', target: '人' },
      { char: '木', meaning: 'daraxt', target: '木' },
    ]);
    expect(yasumu.examples).toEqual([{ word: '休む', kana: 'やすむ', romaji: 'yasumu', meaning: 'dam olmoq' }]);
  });
});

describe('kanji learner flow (database)', () => {
  let userId = '';
  beforeAll(async () => {
    const user = await prisma.user.create({ data: { username: `kanji_test_${Date.now()}` } });
    userId = user.id;
  });
  afterAll(async () => { if (userId) await prisma.user.delete({ where: { id: userId } }); });

  it('learns a kanji after both writing exercises and then reviews it through the SRS', async () => {
    const first = await kanji.practice(userId, '休', 'guided');
    expect(first.learnedNow).toBe(false);
    expect((await kanji.detail('休', userId)).state).toBe('learning');

    const second = await kanji.practice(userId, '休', 'recall');
    expect(second.learnedNow).toBe(true);
    expect(second.progress.level).toBe(1);
    expect((await kanji.practice(userId, '休', 'recall')).learnedNow).toBe(false);

    await prisma.userKanjiProgress.update({ where: { userId_kanjiChar: { userId, kanjiChar: '休' } }, data: { nextReviewDate: new Date(Date.now() - 1000), xp: 2 } });
    expect((await kanji.summary(userId)).due).toBe(1);

    const q = await kanji.quiz(userId, 'reading', { source: 'due', limit: 10 });
    expect(q.questions.map((x) => x.char)).toEqual(['休']);
    expect(q.questions[0].options).toContain('やすむ');

    const graded = await kanji.submitQuiz(userId, 'reading', [{ char: '休', answer: 'やすむ' }]);
    expect(graded.results[0]).toMatchObject({ correct: true, oldLevel: 1, newLevel: 2 });
  });

  it('saves kanji and filters the saved list', async () => {
    await kanji.setSaved(userId, '休', true);
    await kanji.setSaved(userId, '山', true);
    await kanji.setSaved(userId, '山', true);
    const all = await kanji.savedList(userId, 'all');
    expect(all.counts).toEqual({ all: 2, due: 0, new: 1 });
    expect((await kanji.savedList(userId, 'new')).results.map((k) => k.char)).toEqual(['山']);
    await kanji.setSaved(userId, '山', false);
    expect((await kanji.savedList(userId, 'all')).counts.all).toBe(1);
  });

  it('reads levels, categories, detail and lookup from the imported catalog', async () => {
    const n5 = await kanji.levelDetail('n5');
    expect(n5.total).toBe(93);
    expect(n5.categories.length).toBe(8);
    const d = await kanji.detail('休');
    expect(d.strokes.paths).toHaveLength(6);
    expect(d.parts.map((p) => p.target)).toEqual(['人', '木']);
    expect(d.category.id).toBe('n5-harakatlar');
    expect((await kanji.lookup('夏休み')).results.map((k) => k.char)).toEqual(['夏', '休']);
    await expect(kanji.detail('x')).rejects.toThrow('Kanji topilmadi.');
  });
});

describe('Uzbek apostrophes', () => {
  it('writes o‘/g‘ with ‘ and other apostrophes with ’', async () => {
    const { uzQuotes } = await import('./data');
    expect(uzQuotes("tog'")).toBe('tog‘');
    expect(uzQuotes("ko'rmoq; yozgi ta'til")).toBe('ko‘rmoq; yozgi ta’til');
    expect(uzQuotes("O'rta, ma'no")).toBe('O‘rta, ma’no');
  });
});

describe('kanji in the shared game engine (database)', () => {
  let userId = '';
  beforeAll(async () => {
    const user = await prisma.user.create({ data: { username: `kanji_game_${Date.now()}`, profile: { create: { streak: 0 } } } });
    userId = user.id;
  });
  afterAll(async () => { if (userId) await prisma.user.delete({ where: { id: userId } }); });

  it('plays a kanji reading TEST through /games and counts it like a word game', async () => {
    const { generateSession, submitSession } = await import('../services/game.service');
    await kanji.practice(userId, '休', 'guided');
    await kanji.practice(userId, '休', 'recall');
    await kanji.setSaved(userId, '休', true);
    await kanji.setSaved(userId, '山', true);

    const session = await generateSession({ userId, gameType: 'TEST', source: 'kanji', kanjiSet: { source: 'saved', limit: 10 }, kanjiMode: 'reading' });
    expect(session).toMatchObject({ source: 'kanji', kanjiMode: 'reading' });
    const yasumu = session.words.find((w) => w.id === '休')!;
    expect(yasumu).toMatchObject({ japaneseWord: '休', hiragana: '休', meaning: 'やすむ' });
    expect((session as { distractors: unknown[] }).distractors.length).toBeGreaterThan(3);

    const result = await submitSession(userId, { sessionId: session.sessionId, answers: [
      { wordId: '休', answer: 'やすむ' },
      { wordId: '山', answer: 'かわ' },
    ] });
    expect(result).toMatchObject({ totalQuestions: 2, totalCorrect: 1, accuracy: 50 });
    const byId = new Map(result.srsUpdates.map((u) => [u.wordId, u]));
    expect(byId.get('休')).toMatchObject({ correct: true, srs: true, oldLevel: 1 });
    expect(byId.get('山')).toMatchObject({ correct: false, srs: false });
    const profile = await prisma.profile.findUnique({ where: { userId } });
    expect(profile?.dailyTestCount).toBe(1);
  });

  it('keeps FLASHCARD and MATCH as practice: no SRS change', async () => {
    const { generateSession, submitSession } = await import('../services/game.service');
    const flash = await generateSession({ userId, gameType: 'FLASHCARD', source: 'kanji', kanjiSet: { source: 'saved', limit: 10 } });
    const r = await submitSession(userId, { sessionId: flash.sessionId, answers: flash.words.map((w) => ({ wordId: w.id, answer: w.meaning })) });
    expect(r.srsUpdates.every((u) => u.srs === false)).toBe(true);
    expect(r.accuracy).toBe(100);
    await expect(generateSession({ userId, gameType: 'BLOCKS', source: 'kanji' })).rejects.toThrow();
  });
});

describe('kanji without a kun reading', () => {
  it('never treats the "—" placeholder as a reading', async () => {
    expect(readingsOf({ onyomi: 'ヒャク', kunyomi: '—' })).toEqual(['ひゃく']);
    expect(kanji.correctAnswer({ onyomi: 'ヒャク', kunyomi: '—', meaning: 'yuz' }, 'reading')).toBe('ひゃく');
    expect(kanji.correctAnswer({ onyomi: 'マン・バン', kunyomi: '—', meaning: 'o‘n ming' }, 'reading')).toBe('まん');
  });
});
