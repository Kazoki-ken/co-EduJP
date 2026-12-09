import { describe, expect, it, vi } from 'vitest';
import { buildIndex, segmentLine, type DictEntry } from './segment';

// Hoisted by vitest: the splitter itself never touches the database.
vi.mock('../lib/prisma', () => ({ default: {} }));

const dict: DictEntry[] = [
  { id: 'w-atatameru', japaneseWord: '温める', hiragana: 'あたためる', meaning: 'isitmoq', teForm: '温めて', masuForm: '温めます' },
  { id: 'w-fukuro', japaneseWord: '袋', hiragana: 'ふくろ', meaning: 'paket' },
  { id: 'w-iru', japaneseWord: '要る', hiragana: 'いる', meaning: 'kerak bo‘lmoq', masuForm: '要ります' },
  { id: 'w-hima', japaneseWord: '暇[な]', hiragana: 'ひま[な]', meaning: 'bo‘sh vaqt' },
  { id: 'w-kara', japaneseWord: '～から', hiragana: '～から', meaning: '~dan' },
  { id: 'w-hai', japaneseWord: '灰', hiragana: 'はい', meaning: 'kul' },
  { id: 'w-wata', japaneseWord: '綿', hiragana: 'わた', meaning: 'paxta' },
  { id: 'w-konbini', japaneseWord: 'コンビニ', hiragana: 'こんびに', meaning: 'do‘kon' },
];
const index = buildIndex(dict);
const pieces = (jp: string) => segmentLine(jp, index).map(p => `${p.surface}:${p.kind}${p.wordId ? `=${p.wordId}` : ''}${p.formNote ? `(${p.formNote})` : ''}${p.guess ? '?' : ''}`);

describe('line splitter', () => {
  it('splits a self-introduction: particles get notes, unknown words stay for the admin', () => {
    expect(pieces('私は名前はサイドです')).toEqual(['私:unknown', 'は:note', '名前:unknown', 'は:note', 'サイド:unknown', 'です:note']);
  });
  it('finds a verb by the forms its card lists, and skips punctuation', () => {
    expect(pieces('これ、温めてください。')).toEqual(['これ:unknown', '温めて:word=w-atatameru(て-shakl)', 'ください:note']);
    expect(pieces('温めました')).toEqual(['温めました:word=w-atatameru(ました (muloyim o‘tgan zamon))']);
  });
  it('links a grammar word to its dictionary card when there is one', () => {
    expect(pieces('袋はコンビニから')).toEqual(['袋:word=w-fukuro', 'は:note', 'コンビニ:word=w-konbini', 'から:word=w-kara']);
  });
  it('reads optional parts and marks reading-only matches for checking', () => {
    expect(pieces('暇な')).toEqual(['暇な:word=w-hima']);
    expect(pieces('ふくろ')).toEqual(['ふくろ:word=w-fukuro?']);
    // Two kana are never matched by reading: わた is not 綿 here.
    expect(pieces('わたし')).toEqual(['わたし:unknown']);
  });
});

describe('line splitter on hard cases', () => {
  const more = buildIndex([...dict,
    { id: 'w-kudasai', japaneseWord: '[～を]ください', hiragana: '[～を]ください', meaning: 'Iltimos, bering' },
    { id: 'w-hairu', japaneseWord: '入ります', hiragana: 'はいります', meaning: 'kirmoq' },
  ]);
  const split = (jp: string) => segmentLine(jp, more).map(p => `${p.surface}:${p.kind}${p.wordId ? `=${p.wordId}` : ''}`);
  it('keeps a particle written in front of a card apart: を|ください', () => {
    expect(split('コーヒーをください')).toEqual(['コーヒー:unknown', 'を:note', 'ください:word=w-kudasai']);
  });
  it('does not let a reading guess swallow a particle: 袋|は|いります', () => {
    expect(split('袋はいりますか')).toEqual(['袋:word=w-fukuro', 'は:note', 'いります:unknown', 'か:note']);
  });
});
