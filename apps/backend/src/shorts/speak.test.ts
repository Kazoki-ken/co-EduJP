import { describe, expect, it, vi } from 'vitest';
import { heardMarks, speakHeardSchema, speakTip, speechScore, toLineReading } from './speak';

// Hoisted by vitest: these checks never touch the database.
vi.mock('../lib/prisma', () => ({ default: {} }));

const line = { jp: 'これ、温めてください', kana: 'これ、あたためてください' };

describe('speaking score', () => {
  it('is 100 for the line said right, in kana or katakana', () => {
    expect(speechScore('これあたためてください', line)).toBe(100);
    expect(speechScore('コレ、アタタメテクダサイ', line)).toBe(100);
  });
  it('drops with missing syllables and is 0 for silence', () => {
    const partial = speechScore('これあたたてくださ', line);
    expect(partial).toBeGreaterThan(60);
    expect(partial).toBeLessThan(100);
    expect(speechScore('', line)).toBe(0);
  });
  it('marks which kana were heard; punctuation counts as heard', () => {
    const marks = heardMarks('これ、あたためて', 'これあたたて');
    expect(marks).toEqual([true, true, true, true, true, true, false, true]);
  });
  it('reads kanji the recognizer wrote with the line\'s own furigana', () => {
    const furigana = [{ text: 'これ、' }, { text: '温', reading: 'あたた' }, { text: 'めてください' }];
    expect(toLineReading('これ温めてください', furigana)).toBe('これあたためてください');
    expect(heardMarks(line.kana, toLineReading('これ温めてください', furigana)).every(Boolean)).toBe(true);
  });
  it('names the syllables that were not heard in the tip', () => {
    const marks = heardMarks(line.kana, 'これあたたてくださ');
    expect(speakTip(line.kana, marks, 70, 'これあたたてくださ')).toMatch(/«め».*«い»/);
    expect(speakTip(line.kana, [], 0, '')).toMatch(/eshitilmadi/);
  });
  it('accepts only a line index and the heard text', () => {
    expect(speakHeardSchema.safeParse({ lineIdx: 0, heard: 'これ' }).success).toBe(true);
    expect(speakHeardSchema.safeParse({ lineIdx: 0, heard: 'これ', score: 100 }).success).toBe(false);
  });
});
