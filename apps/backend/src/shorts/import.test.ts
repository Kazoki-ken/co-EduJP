import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { clockMs, fileToInput, matchWord, rangeMs, readFile } from './import';
import type { DictEntry } from './segment';

// Hoisted by vitest: these checks never touch the database.
vi.mock('../lib/prisma', () => ({ default: {} }));

// The example the skill teaches from: it must always pass.
const example = JSON.parse(readFileSync(path.join(__dirname, '../../../../.claude/skills/video-paket/example.json'), 'utf8'));
const copy = () => JSON.parse(JSON.stringify(example));
const convert = (raw: unknown) => {
  const { file, errors } = readFile(raw);
  if (!file) return { errors, warnings: [], input: null, words: [] };
  return fileToInput(file);
};

describe('times', () => {
  it('reads clock text', () => {
    expect(clockMs('0:02.8')).toBe(2800);
    expect(clockMs('1:02:03.25')).toBe(3723250);
    expect(clockMs('12.5')).toBe(12500);
    expect(clockMs('1.5:20')).toBeNull();
    expect(rangeMs('0:01.9 - 0:02.4')).toEqual({ startMs: 1900, endMs: 2400 });
    expect(rangeMs('0:01.9 – 0:02.4')).toEqual({ startMs: 1900, endMs: 2400 });
    expect(rangeMs('0:01.9')).toBeNull();
  });
});

describe('video file', () => {
  it('turns the skill example into a video with every piece placed', () => {
    const { errors, warnings, input, words } = convert(example);
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
    expect(input).toMatchObject({ format: 'VERTICAL', difficulty: 'EASY', topic: 'DAILY', startSec: null, durationSec: 11 });
    const line = input!.lines[1];
    expect(line).toMatchObject({ startMs: 1900, endMs: 4800, jp: '私の名前はサイドです', kana: 'わたしのなまえはサイドです', shadowing: true });
    expect(line.furigana).toEqual([{ text: '私', reading: 'わたし' }, { text: 'の' }, { text: '名前', reading: 'なまえ' }, { text: 'はサイドです' }]);
    expect(line.words.map(w => [w.surface, w.charStart, w.charEnd, w.startMs])).toEqual([
      ['私', 0, 1, 1900], ['の', 1, 2, 2400], ['名前', 2, 4, 2600], ['は', 4, 5, 3200], ['サイド', 5, 8, 3600], ['です', 8, 10, 4200],
    ]);
    expect(line.words[1].note).toMatch(/qaratqich/);
    expect(line.words[4].note).toBe('ism — Said');
    expect(input!.lines[2].words[2]).toMatchObject({ surface: '来ました', formNote: 'ました — muloyim o‘tgan zamon' });
    expect(words.map(w => `${w.word}|${w.reading}`)).toEqual(['こんにちは|こんにちは', '私|わたし', '名前|なまえ', '来る|くる', 'よろしくお願いします|よろしくおねがいします']);
    expect(input!.questions[2]).toEqual({ prompt: 'U qayerdan kelgan?', choices: ['O‘zbekistondan', 'Yaponiyadan', 'Koreyadan'], correctIdx: 0, lineIdx: 2 });
  });

  it('takes a clip of a longer video', () => {
    const raw = copy();
    raw.video.clip = '0:00 - 0:12';
    raw.video.format = 'video';
    expect(convert(raw).input).toMatchObject({ format: 'WIDE', startSec: 0, endSec: 12, durationSec: 12 });
  });

  it('refuses an old package and leftover keys, naming the place', () => {
    expect(readFile({ ...copy(), version: 1 }).errors.join('\n')).toMatch(/2-versiyada/);
    const raw = copy();
    raw.vocabulary = [];
    raw.lines[1].words[0].wordId = 'x';
    const errors = readFile(raw).errors.join('\n');
    expect(errors).toMatch(/vocabulary/);
    expect(errors).toMatch(/2-gap, 1-bo‘lak/);
  });

  it('needs one kind per piece', () => {
    const raw = copy();
    raw.lines[1].words[1] = { text: 'の', grammar: true, note: 'x' };
    raw.lines[1].words[0] = { text: '私', word: '私' };
    const errors = readFile(raw).errors.join('\n');
    expect(errors).toMatch(/faqat bittasi/);
    expect(errors).toMatch(/reading birga/);
  });

  it('reports pieces out of order, uncovered words and unknown grammar', () => {
    const raw = copy();
    raw.lines[1].words.splice(1, 1); // の is not a piece any more
    raw.lines[2].words[1] = { text: 'まで', grammar: true }; // the line says から
    raw.lines[3].words = [{ text: 'よろしく', note: 'iltimos' }];
    raw.lines[0].words = [{ text: 'こんにちは', grammar: true }];
    const errors = convert(raw).errors.join('\n');
    expect(errors).toMatch(/2-gap: «の» hech qaysi bo‘lakka kirmagan/);
    expect(errors).toMatch(/3-gap, 2-bo‘lak «まで»: gapda bunday yozuv yo‘q/);
    expect(errors).toMatch(/3-gap: «から» hech qaysi/);
    expect(errors).toMatch(/4-gap: «お願いします» hech qaysi/);
    expect(errors).toMatch(/1-gap, 1-bo‘lak «こんにちは»: tayyor grammatik izoh yo‘q/);
  });

  it('names a piece written out of order', () => {
    const raw = copy();
    raw.lines[1].words = [raw.lines[1].words[2], raw.lines[1].words[0], ...raw.lines[1].words.slice(3)];
    expect(convert(raw).errors.join('\n')).toMatch(/2-gap, 2-bo‘lak «私»: tartibi noto‘g‘ri/);
  });

  it('checks readings, word times and answers', () => {
    const raw = copy();
    raw.lines[2].jp = 'ウズベキスタンから来ました';
    raw.lines[1].words[0].time = '0:01.0 - 0:02.4';
    raw.questions[0].answer = 'ota';
    const errors = convert(raw).errors.join('\n');
    expect(errors).toMatch(/3-gap: o‘qilishi yozilmagan kanji: 来/);
    expect(errors).toMatch(/«私» vaqti gap vaqtidan/);
    expect(errors).toMatch(/1-savol: javob/);
  });
});

describe('matching words to the dictionary', () => {
  const dict: DictEntry[] = [
    { id: 'w-watashi', japaneseWord: '私', hiragana: 'わたし', meaning: 'men' },
    { id: 'w-hima', japaneseWord: '暇[な]', hiragana: 'ひま[な]', meaning: 'bo‘sh' },
    { id: 'w-konbini', japaneseWord: 'コンビニ', hiragana: 'コンビニ', meaning: 'do‘kon' },
    { id: 'w-doko', japaneseWord: '何処', hiragana: 'どこ', meaning: 'qayerda' },
    { id: 'w-kyou', japaneseWord: '今日', hiragana: 'きょう', meaning: 'bugun' },
    { id: 'w-hashi1', japaneseWord: '橋', hiragana: 'はし', meaning: 'ko‘prik' },
    { id: 'w-hashi2', japaneseWord: '箸', hiragana: 'はし', meaning: 'cho‘p' },
    { id: 'w-kara', japaneseWord: '～から', hiragana: '～から', meaning: '~dan' },
  ];
  const id = (word: string, reading: string) => matchWord(dict, word, reading)?.entry.id ?? null;
  it('links the same word, reading the dictionary notation and katakana', () => {
    expect(id('私', 'わたし')).toBe('w-watashi');
    expect(id('暇', 'ひま')).toBe('w-hima');
    expect(id('コンビニ', 'こんびに')).toBe('w-konbini');
    expect(id('から', 'から')).toBe('w-kara');
  });
  it('links a word written in kana to the one card read that way, never a guess between two', () => {
    expect(matchWord(dict, 'どこ', 'どこ')).toMatchObject({ how: 'reading', entry: { id: 'w-doko' } });
    expect(id('はし', 'はし')).toBeNull();
  });
  it('treats another reading of the same spelling as a new word', () => {
    expect(id('今日', 'こんにち')).toBeNull();
  });
});
