import { describe, expect, it, vi } from 'vitest';
import { CANDIDATE_COLUMNS, cardToCells, readWordTable, rowToCard, toCsv } from './word-file';

// Hoisted by vitest: the table rules never touch the database.
vi.mock('../lib/prisma', () => ({ default: {} }));

const cells = {
  id: 'cand-1', japanese_word: '停電', hiragana: 'ていでん', meaning: 'elektr o‘chishi', part_of_speech: 'ot', jlpt_level: 'n3', frequency: 'Top 5000', pitch_accent: '⓪',
  te_form: '', ta_form: '', nai_form: '', masu_form: '',
  example_sentence: '昨日、停電がありました。(きのう、ていでんがありました。)', example_translation: 'Kecha elektr o‘chdi.',
  synonyms: '', antonyms: '', nuance: 'Elektr ta’minoti to‘xtashi.',
  kanji_info: '[{"kanji":"停","meaning":"to‘xtamoq","kunReading":"-","onReading":"テイ","strokes":"11"},{"kanji":"電","meaning":"elektr","kunReading":"-","onReading":"デン","strokes":13}]',
  additional_examples: '[{"sentence":"台風で停電した。(たいふうでていでんした。)","translation":"Tayfun tufayli elektr o‘chdi."}]',
  compounds: '[]', topic_name: '', video_context: '停電です — Elektr o‘chdi',
};

describe('word table', () => {
  it('turns a filled row into a complete card (strokes as text, level in lower case)', () => {
    const { card, errors, problems } = rowToCard(cells);
    expect(errors).toEqual([]);
    expect(problems).toEqual([]);
    expect(card).toMatchObject({ jlptLevel: 'N3', kanjiInfo: [{ kanji: '停', strokes: 11 }, { kanji: '電', strokes: 13 }], synonyms: [] });
  });
  it('names the column and says what is wrong, in Uzbek', () => {
    const { card, errors } = rowToCard({ ...cells, kanji_info: '[{"kanji":"停"', frequency: 'Top 3000', nuance: '' });
    expect(card).toBeNull();
    expect(errors.join('\n')).toMatch(/kanji_info: JSON xato/);
    expect(errors.join('\n')).toMatch(/frequency: «Top 3000» bo‘lmaydi\. Mumkin: Top 100/);
    expect(errors.join('\n')).toMatch(/nuance: bo‘sh/);
  });
  it('writes a CSV Excel opens and reads it back unchanged', () => {
    const { card } = rowToCard(cells);
    const csv = toCsv(CANDIDATE_COLUMNS, [{ id: 'cand-1', ...cardToCells(card!), video_context: 'a, "b"' }]);
    expect(csv.startsWith('﻿')).toBe(true);
    const [row] = readWordTable(Buffer.from(csv, 'utf8'));
    expect(row.cells.id).toBe('cand-1');
    expect(row.cells.video_context).toBe('a, "b"');
    expect(rowToCard(row.cells).card).toEqual(card);
  });
});
