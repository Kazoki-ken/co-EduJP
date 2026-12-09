import * as XLSX from 'xlsx';
import type { z } from 'zod';
import { wordDataProblems, wordDataSchema, type WordData } from './words';

/**
 * The word table (CSV or Excel) shared by «Ommaviy yuklash» and «Yangi
 * so‘zlar»: one row per word, the columns of the admin's CSV template. The
 * «Yangi so‘zlar» file adds `id` (which waiting word the row fills) and
 * `video_context` (the video lines the word comes from, read only). No
 * database here, so the offline checker (scripts/check-word-file.ts) uses the
 * very same rules as the server.
 */

export const WORD_COLUMNS = [
  'japanese_word', 'hiragana', 'meaning', 'part_of_speech', 'jlpt_level', 'frequency', 'pitch_accent',
  'te_form', 'ta_form', 'nai_form', 'masu_form', 'example_sentence', 'example_translation',
  'synonyms', 'antonyms', 'nuance', 'kanji_info', 'additional_examples', 'compounds', 'topic_name',
] as const;
export const CANDIDATE_COLUMNS = ['id', ...WORD_COLUMNS, 'video_context'] as const;

export type WordRow = { row: number; cells: Record<string, string> };

/** «Japanese Word», "japanese_word", ﻿japanese_word → japanese_word */
const key = (header: string) => header.replace(/^﻿/, '').trim().replace(/^["']|["']$/g, '').toLowerCase().replace(/\s+/g, '_');

/** CSV (UTF-8, with or without BOM), .xlsx or .xls → rows by column name; row = line number in the file. */
export function readWordTable(buffer: Buffer): WordRow[] {
  const clean = buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf ? buffer.subarray(3) : buffer;
  const book = XLSX.read(clean, { type: 'buffer', codepage: 65001 });
  const sheet = book.Sheets[book.SheetNames[0] ?? ''];
  if (!sheet) return [];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: false });
  return raw.map((r, i) => ({
    row: i + 2,
    cells: Object.fromEntries(Object.entries(r).map(([k, v]) => [key(k), String(v ?? '').trim()])),
  })).filter(r => Object.values(r.cells).some(Boolean));
}

const list = (v: string) => v.split(/[,、，]/).map(s => s.trim()).filter(Boolean);

/** One row → a dictionary card, or the reasons it is not one (Uzbek, by column). */
export function rowToCard(cells: Record<string, string>): { card: WordData | null; errors: string[]; problems: string[] } {
  const errors: string[] = [];
  const json = (column: string) => {
    const v = cells[column] ?? '';
    if (!v) return [];
    try {
      const parsed: unknown = JSON.parse(v);
      if (!Array.isArray(parsed)) { errors.push(`${column}: JSON massiv ([...]) bo‘lsin.`); return []; }
      return parsed;
    } catch {
      errors.push(`${column}: JSON xato — qo‘shtirnoq va qavslarni tekshiring.`);
      return [];
    }
  };
  const opt = (column: string) => cells[column] || null;
  const kanjiInfo = (json('kanji_info') as Record<string, unknown>[]).map(k => ({ ...k, strokes: Number(k?.strokes) }));
  const candidate = {
    japaneseWord: cells.japanese_word ?? '', hiragana: cells.hiragana ?? '', meaning: cells.meaning ?? '',
    partOfSpeech: cells.part_of_speech ?? '', jlptLevel: (cells.jlpt_level ?? '').toUpperCase(), frequency: cells.frequency ?? '',
    pitchAccent: cells.pitch_accent ?? '',
    teForm: opt('te_form'), taForm: opt('ta_form'), naiForm: opt('nai_form'), masuForm: opt('masu_form'),
    exampleSentence: cells.example_sentence ?? '', exampleTranslation: cells.example_translation ?? '',
    additionalExamples: json('additional_examples'), synonyms: list(cells.synonyms ?? ''), antonyms: list(cells.antonyms ?? ''),
    nuance: cells.nuance ?? '', compounds: json('compounds'), kanjiInfo,
    imageUrl: opt('image_url'),
  };
  const parsed = wordDataSchema.safeParse(candidate);
  if (!parsed.success) {
    for (const e of parsed.error.errors) errors.push(`${columnOf(e.path)}: ${uzbekIssue(e)}`);
    return { card: null, errors, problems: [] };
  }
  return { card: errors.length ? null : parsed.data, errors, problems: wordDataProblems(parsed.data) };
}

/** zod's English messages in Uzbek; custom messages (already Uzbek) pass through. */
function uzbekIssue(e: z.ZodIssue): string {
  if (e.code === 'invalid_enum_value') return `${e.received === '' ? 'bo‘sh' : `«${String(e.received)}» bo‘lmaydi`}. Mumkin: ${e.options.join(', ')}.`;
  if (e.code === 'too_small') return e.type === 'string' ? 'bo‘sh — to‘ldiring.' : `kamida ${e.minimum}.`;
  if (e.code === 'too_big') return e.type === 'string' ? `juda uzun (ko‘pi bilan ${e.maximum} belgi).` : e.type === 'array' ? `ko‘pi bilan ${e.maximum} ta.` : `ko‘pi bilan ${e.maximum}.`;
  if (e.code === 'invalid_type') return e.received === 'undefined' || e.received === 'null' ? 'yo‘q — to‘ldiring.' : e.expected === 'number' ? 'son bo‘lsin.' : `${e.expected} bo‘lsin.`;
  if (e.code === 'invalid_string' && e.validation === 'url') return 'havola (https://…) bo‘lsin.';
  return e.message;
}

const FIELD_COLUMN: Record<string, string> = {
  japaneseWord: 'japanese_word', partOfSpeech: 'part_of_speech', jlptLevel: 'jlpt_level', pitchAccent: 'pitch_accent',
  teForm: 'te_form', taForm: 'ta_form', naiForm: 'nai_form', masuForm: 'masu_form', exampleSentence: 'example_sentence',
  exampleTranslation: 'example_translation', additionalExamples: 'additional_examples', kanjiInfo: 'kanji_info', imageUrl: 'image_url',
};
function columnOf(path: (string | number)[]): string {
  const [field, ...rest] = path;
  const column = FIELD_COLUMN[String(field)] ?? String(field);
  return rest.length ? `${column} (${rest.map(p => (typeof p === 'number' ? p + 1 : p)).join('.')})` : column;
}

/** A card (complete or not) → the cells of a row; empty fields stay empty. */
export function cardToCells(card: Partial<WordData>): Record<string, string> {
  const arr = (v: unknown) => (Array.isArray(v) && v.length ? JSON.stringify(v) : '[]');
  return {
    japanese_word: card.japaneseWord ?? '', hiragana: card.hiragana ?? '', meaning: card.meaning ?? '',
    part_of_speech: card.partOfSpeech ?? '', jlpt_level: card.jlptLevel ?? '', frequency: card.frequency ?? '', pitch_accent: card.pitchAccent ?? '',
    te_form: card.teForm ?? '', ta_form: card.taForm ?? '', nai_form: card.naiForm ?? '', masu_form: card.masuForm ?? '',
    example_sentence: card.exampleSentence ?? '', example_translation: card.exampleTranslation ?? '',
    synonyms: (card.synonyms ?? []).join(', '), antonyms: (card.antonyms ?? []).join(', '), nuance: card.nuance ?? '',
    kanji_info: arr(card.kanjiInfo), additional_examples: arr(card.additionalExamples), compounds: arr(card.compounds), topic_name: '',
  };
}

const quote = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** Rows → CSV text with a BOM, so Excel opens the Japanese correctly. */
export function toCsv(columns: readonly string[], rows: Record<string, string>[]): string {
  return '﻿' + [columns.join(','), ...rows.map(r => columns.map(c => quote(r[c] ?? '')).join(','))].join('\r\n') + '\r\n';
}
