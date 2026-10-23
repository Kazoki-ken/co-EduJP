import { describe, expect, it } from 'vitest';
import { romajiSearchVariants, romajiToHiragana, toKatakana } from './romaji';

describe('romajiToHiragana', () => {
  it.each([
    ['taberu', 'たべる'],
    ['mizu', 'みず'],
    ['nihongo', 'にほんご'],
    ['konnichiwa', 'こんにちわ'],
    ["kon'ya", 'こんや'],
    ['konya', 'こにゃ'],
    ['gakkou', 'がっこう'],
    ['matcha', 'まっちゃ'],
    ['shimbun', 'しんぶん'],
    ['toukyou', 'とうきょう'],
    ['kyou', 'きょう'],
    ['jisho', 'じしょ'],
    ['tsukue', 'つくえ'],
    ['sensei', 'せんせい'],
    ['hon', 'ほん'],
    ['si', 'し'],
    ['tu', 'つ'],
    ['Tabe Ru', 'たべる'],
  ])('%s → %s', (romaji, kana) => {
    expect(romajiToHiragana(romaji)).toBe(kana);
  });

  it.each(['kitob', 'suv', 'olma', 'uy', '', '水', 'abc1'])('%s is not romaji', (text) => {
    expect(romajiToHiragana(text)).toBeNull();
  });
});

describe('romajiSearchVariants', () => {
  it('offers hiragana, katakana and the loanword spelling', () => {
    expect(romajiSearchVariants('koohii')).toEqual(['こおひい', 'コオヒイ', 'コーヒー']);
  });

  it('offers nothing for an Uzbek word', () => {
    expect(romajiSearchVariants('kitob')).toEqual([]);
  });

  it('converts hiragana to katakana', () => {
    expect(toKatakana('てれび')).toBe('テレビ');
  });
});
