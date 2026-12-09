import { describe, expect, it, vi } from 'vitest';
import { wordDataProblems, wordDataSchema } from './words';

// Hoisted by vitest: the rules under test never touch the database.
vi.mock('../lib/prisma', () => ({ default: {} }));

const card = (over: Record<string, unknown> = {}) => ({
  japaneseWord: '温める', hiragana: 'あたためる', meaning: 'isitmoq', partOfSpeech: "fe'l", jlptLevel: 'N4', frequency: 'Top 2000', pitchAccent: '④',
  teForm: '温めて', taForm: '温めた', naiForm: '温めない', masuForm: '温めます',
  exampleSentence: 'お弁当を温めてください（おべんとうをあたためてください）', exampleTranslation: 'Tushlikni isitib bering.',
  nuance: 'Ovqat yoki xonani iliq qilish.',
  kanjiInfo: [{ kanji: '温', meaning: 'iliq', kunReading: 'あたた', onReading: 'オン', strokes: 12 }],
  ...over,
});

describe('video word cards', () => {
  it('accepts a complete card with every lesson-style field', () => {
    const parsed = wordDataSchema.parse(card());
    expect(wordDataProblems(parsed)).toEqual([]);
    expect(parsed.additionalExamples).toEqual([]);
  });
  it('refuses unknown parts of speech, frequency and pitch marks', () => {
    expect(wordDataSchema.safeParse(card({ partOfSpeech: 'verb' })).success).toBe(false);
    expect(wordDataSchema.safeParse(card({ frequency: 'ko‘p' })).success).toBe(false);
    expect(wordDataSchema.safeParse(card({ pitchAccent: '9' })).success).toBe(false);
  });
  it('needs readings in examples, all four verb forms and kanji that belong to the word', () => {
    const parsed = wordDataSchema.parse(card({
      exampleSentence: 'お弁当を温めてください', naiForm: null,
      additionalExamples: [{ sentence: '部屋を温める', translation: 'Xonani isitmoq.' }],
      kanjiInfo: [{ kanji: '暖', meaning: 'iliq', kunReading: 'あたた', onReading: 'ダン', strokes: 13 }],
    }));
    const problems = wordDataProblems(parsed).join('\n');
    expect(problems).toMatch(/Asosiy misolda o‘qilishi/);
    expect(problems).toMatch(/1-qo‘shimcha misolda/);
    expect(problems).toMatch(/4 ta shakli/);
    expect(problems).toMatch(/«暖» kanjisi so‘zda yo‘q/);
  });
  it('does not ask a noun for verb forms', () => {
    const parsed = wordDataSchema.parse(card({ japaneseWord: '袋', hiragana: 'ふくろ', partOfSpeech: 'ot', teForm: null, taForm: null, naiForm: null, masuForm: null,
      exampleSentence: '袋はいりますか（ふくろはいりますか）', kanjiInfo: [{ kanji: '袋', meaning: 'xalta', kunReading: 'ふくろ', onReading: 'タイ', strokes: 11 }] }));
    expect(wordDataProblems(parsed)).toEqual([]);
  });
  it('wants readings in kana, never romaji, and a kanji analysis for a kanji word', () => {
    const parsed = wordDataSchema.parse(card({
      kanjiInfo: [{ kanji: '温', meaning: 'iliq', kunReading: 'ta', onReading: 'shoku', strokes: 12 }],
      compounds: [{ word: '温度', hiragana: 'おんdo', meaning: 'harorat' }],
    }));
    const problems = wordDataProblems(parsed).join('\n');
    expect(problems).toMatch(/«温» o‘qilishlari kanada/);
    expect(problems).toMatch(/«温度» birikmasining o‘qilishi/);
    expect(wordDataProblems(wordDataSchema.parse(card({ kanjiInfo: [] })))).toContain('So‘zda kanji bor, lekin kanji tahlili (kanji_info) yo‘q.');
  });
});
