import { describe, expect, it } from 'vitest';
import { replyParts, speechParts } from './service';

describe('replyParts', () => {
  const reply = 'こんにちは！今日は何を勉強しましたか？ Bugun nima o‘rgandingiz?';
  it('voices the whole reply in one request by default, so there are no gaps', () => {
    expect(replyParts({ speechMode: 'whole' }, reply)).toEqual([reply]);
  });
  it('splits into sentences only when that mode is chosen', () => {
    expect(replyParts({ speechMode: 'sentences' }, reply)).toEqual(['こんにちは！', '今日は何を勉強しましたか？', 'Bugun nima o‘rgandingiz?']);
  });
});

describe('speechParts', () => {
  it('splits a Japanese reply into its sentences', () => {
    expect(speechParts('こんにちは！今日は愛について話しましょうか。あなたの大切な人は誰ですか？'))
      .toEqual(['こんにちは！', '今日は愛について話しましょうか。', 'あなたの大切な人は誰ですか？']);
  });
  it('keeps a very short bit with the sentence before it', () => {
    expect(speechParts('ラーメンが好きです。はい。どうですか？')).toEqual(['ラーメンが好きです。 はい。', 'どうですか？']);
  });
  it('never makes more than four parts', () => {
    const parts = speechParts('一つ目の文です。二つ目の文です。三つ目の文です。四つ目の文です。五つ目の文です。');
    expect(parts).toHaveLength(4);
    expect(parts[3]).toBe('四つ目の文です。 五つ目の文です。');
  });
  it('splits Uzbek on Latin punctuation and keeps text without any', () => {
    expect(speechParts('Salom! Bugun nima haqida gaplashamiz?')).toEqual(['Salom!', 'Bugun nima haqida gaplashamiz?']);
    expect(speechParts('barakalla')).toEqual(['barakalla']);
  });
});
