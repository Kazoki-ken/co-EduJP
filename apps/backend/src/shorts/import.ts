import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { kanaFromMarked, kanjiWithoutReading, parseMarked } from './marked';
import { MAX_QUESTIONS, parseYoutubeId, shortInputProblems, shortInputSchema, toCategory, type ShortInput } from './policy';
import { dictionary, GRAMMAR_NOTES, spellings, type DictEntry } from './segment';
import { adminGet, lineWordData, metaData, prepare, questionsCreate } from './service';

/**
 * The video file (version 2) Claude writes from a YouTube link and its
 * transcript (.claude/skills/video-paket), uploaded on «Darslar → Video
 * fayli». Written for people: times as 0:02.8, furigana inline (来[き]),
 * pieces in the order they are said, answers as text.
 *
 * The file never names database ids. The server does the matching: every
 * `word` + `reading` found in the dictionary is linked; one that is missing
 * goes to «Yangi so‘zlar» as a candidate (reused if another video already
 * brought it) and links itself to every video once the admin approves it.
 * The video is always written as a DRAFT; only the admin publishes it.
 * Uploading the same video again replaces the draft (a published video only
 * after the admin confirms).
 */

// ── Times: «0:02.8», «1:02:03.25», «12.5» ──────────────────────────────────

/** Clock text → ms, or null. */
export function clockMs(text: string): number | null {
  const parts = text.trim().split(':');
  if (parts.length > 3 || parts.some(p => !/^\d+(\.\d{1,3})?$/.test(p))) return null;
  const nums = parts.map(Number);
  if (parts.slice(0, -1).some(p => p.includes('.'))) return null;
  const seconds = nums.reduce((total, n) => total * 60 + n, 0);
  return Math.round(seconds * 1000);
}

/** «0:01.9 - 0:02.4» → { startMs, endMs }, or null. */
export function rangeMs(text: string): { startMs: number; endMs: number } | null {
  const m = /^\s*([\d:.]+)\s*[-–—]\s*([\d:.]+)\s*$/.exec(text);
  if (!m) return null;
  const startMs = clockMs(m[1]), endMs = clockMs(m[2]);
  return startMs === null || endMs === null ? null : { startMs, endMs };
}

const range = z.string().trim().max(40).refine(v => rangeMs(v) !== null, 'Vaqt «0:02.8 - 0:06.2» ko‘rinishida bo‘lsin.');

// ── The file ───────────────────────────────────────────────────────────────

const pieceSchema = z.object({
  /** As written in the line, in order: 来ました */
  text: z.string().min(1).max(40),
  /** Dictionary form and its reading: 来る + くる */
  word: z.string().trim().min(1).max(100).optional(),
  reading: z.string().trim().min(1).max(100).optional(),
  /** Short Uzbek meaning: used only if the word is new to the dictionary. */
  meaning: z.string().trim().min(1).max(500).optional(),
  /** How the line bends the word: «ました — muloyim o‘tgan zamon» */
  form: z.string().trim().min(1).max(60).optional(),
  /** は, の, です…: the server's ready Uzbek note */
  grammar: z.literal(true).optional(),
  /** Own explanation: a name, a place */
  note: z.string().trim().min(1).max(300).optional(),
  /** When it is said: «0:01.9 - 0:02.4» */
  time: range.optional(),
}).strict()
  .refine(p => [p.word !== undefined, p.grammar === true, p.note !== undefined].filter(Boolean).length === 1, 'Bo‘lakda faqat bittasi bo‘lsin: word (lug‘at so‘zi), grammar: true yoki note.')
  .refine(p => (p.word === undefined) === (p.reading === undefined), 'word bilan reading birga yozilsin.')
  .refine(p => p.word !== undefined || (p.meaning === undefined && p.form === undefined), 'meaning va form faqat lug‘at so‘zida (word) bo‘ladi.');
export type FilePiece = z.infer<typeof pieceSchema>;

const fileLineSchema = z.object({
  time: range,
  /** Japanese with readings: 私[わたし]の名前[なまえ]はサイドです */
  jp: z.string().trim().min(1).max(300),
  romaji: z.string().trim().min(1).max(400).optional(),
  uz: z.string().trim().min(1).max(400),
  /** Grammar point of the line, shown on the word card */
  grammar: z.string().trim().min(1).max(300).optional(),
  words: z.array(pieceSchema).min(1).max(40),
}).strict();

const FORMATS: Record<string, 'VERTICAL' | 'WIDE'> = { short: 'VERTICAL', shorts: 'VERTICAL', vertical: 'VERTICAL', video: 'WIDE', podkast: 'WIDE', podcast: 'WIDE', wide: 'WIDE' };
const DIFFICULTY: Record<string, 'EASY' | 'MEDIUM' | 'HARD'> = { oson: 'EASY', easy: 'EASY', ortacha: 'MEDIUM', medium: 'MEDIUM', qiyin: 'HARD', hard: 'HARD' };
const plainKey = (v: string) => v.trim().toLowerCase().replace(/[‘’'`ʻʼ]/g, '');

export const packageSchema = z.object({
  version: z.literal(2, { errorMap: () => ({ message: 'Fayl 2-versiyada bo‘lsin ("version": 2). Eski paketni Claude Code’da qayta yozdiring.' }) }),
  video: z.object({
    youtube: z.string().trim().min(1).max(300).refine(v => parseYoutubeId(v) !== null, 'YouTube havolasi noto‘g‘ri.'),
    title: z.string().trim().min(1).max(160),
    format: z.string().refine(v => FORMATS[plainKey(v)] !== undefined, 'format: short yoki video.'),
    difficulty: z.string().refine(v => DIFFICULTY[plainKey(v)] !== undefined, 'difficulty: oson, o‘rtacha yoki qiyin.'),
    category: z.string().trim().max(40).nullable().optional(),
    /** Part of a longer video: «1:20 - 2:05» (line times stay the video's own) */
    clip: range.nullable().optional(),
  }).strict(),
  lines: z.array(fileLineSchema).min(1).max(2000),
  questions: z.array(z.object({
    question: z.string().trim().min(1).max(300),
    options: z.array(z.string().trim().min(1).max(160)).min(2).max(6),
    answer: z.string().trim().min(1).max(160),
    /** 1-based line the question is about; its clip plays above the options */
    line: z.number().int().min(1).nullable().optional(),
  }).strict()).max(MAX_QUESTIONS).default([]),
}).strict();
export type VideoFile = z.infer<typeof packageSchema>;

/** Zod's path → «3-gap, 2-bo‘lak (text)» so the admin finds the place. */
export function where(path: (string | number)[]): string {
  const out: string[] = [];
  for (let i = 0; i < path.length; i++) {
    const key = path[i], next = path[i + 1];
    if (key === 'lines' && typeof next === 'number') { out.push(`${next + 1}-gap`); i++; }
    else if (key === 'words' && typeof next === 'number') { out.push(`${next + 1}-bo‘lak`); i++; }
    else if (key === 'questions' && typeof next === 'number') { out.push(`${next + 1}-savol`); i++; }
    else out.push(String(key));
  }
  return out.join(', ');
}

/** Parses the uploaded JSON; on failure, every problem with its place. */
export function readFile(raw: unknown): { file: VideoFile | null; errors: string[] } {
  const parsed = packageSchema.safeParse(raw);
  if (parsed.success) return { file: parsed.data, errors: [] };
  return { file: null, errors: parsed.error.errors.slice(0, 40).map(e => `${where(e.path) || 'Fayl'}: ${e.message}`) };
}

// ── File → video input ─────────────────────────────────────────────────────

const PUNCT = /[\s、。，．,.!！?？「」『』（）()・…~〜～"'“”‘’\-–—♪]/;

export type WordRef = { key: string; word: string; reading: string; meaning: string | null; lines: number[] };
export const wordKey = (word: string, reading: string) => `${word}|${reading}`;
type Target = { wordId?: string | null; candidateId?: string | null };

/**
 * Everything that needs no database: times, furigana, where each piece sits
 * (pieces must cover the line), grammar notes, questions. `target` says where
 * each dictionary word points; the default is a placeholder for the checks.
 */
export function fileToInput(file: VideoFile, target: (key: string) => Target = key => ({ candidateId: `key:${key}` })) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const words = new Map<string, WordRef>();
  let timedPieces = 0, grammarPieces = 0, notePieces = 0;

  const lines = file.lines.map((line, i) => {
    const n = i + 1;
    const time = rangeMs(line.time)!;
    const { jp, furigana } = parseMarked(line.jp);
    const kana = kanaFromMarked(line.jp);
    const bare = kanjiWithoutReading(line.jp);
    if (bare.length) errors.push(`${n}-gap: o‘qilishi yozilmagan kanji: ${bare.join(', ')} (masalan 来[き]).`);
    if (!line.romaji) warnings.push(`${n}-gap: romaji yo‘q.`);

    const chars = [...jp];
    let cursor = 0;
    const pieces = line.words.flatMap((piece, k) => {
      const label = `${n}-gap, ${k + 1}-bo‘lak «${piece.text}»`;
      // The next place the piece is written, from where the last one ended:
      // letters skipped on the way are reported below as not covered.
      const length = [...piece.text].length;
      let at = cursor;
      while (at + length <= chars.length && chars.slice(at, at + length).join('') !== piece.text) at++;
      if (at + length > chars.length) {
        const earlier = jp.includes(piece.text);
        errors.push(`${label}: ${earlier ? 'tartibi noto‘g‘ri — bo‘laklar gapdagi tartibda yozilsin' : 'gapda bunday yozuv yo‘q'}.`);
        return [];
      }
      cursor = at;
      const charStart = cursor;
      cursor += length;
      const span = piece.time ? rangeMs(piece.time)! : null;
      if (span) timedPieces++;
      let note: string | null = null;
      let link: Target = {};
      if (piece.grammar) {
        note = GRAMMAR_NOTES[piece.text] ?? null;
        if (!note) errors.push(`${label}: tayyor grammatik izoh yo‘q — "grammar": true o‘rniga "note" yozing.`);
        grammarPieces++;
      } else if (piece.note) {
        note = piece.note;
        notePieces++;
      } else {
        const key = wordKey(piece.word!, piece.reading!);
        const ref = words.get(key) ?? { key, word: piece.word!, reading: piece.reading!, meaning: null, lines: [] };
        ref.meaning ??= piece.meaning ?? null;
        if (!ref.lines.includes(n)) ref.lines.push(n);
        words.set(key, ref);
        link = target(key);
      }
      return [{
        surface: piece.text, charStart, charEnd: cursor, formNote: piece.form ?? null, note,
        startMs: span?.startMs ?? null, endMs: span?.endMs ?? null,
        wordId: link.wordId ?? null, candidateId: link.candidateId ?? null,
      }];
    });
    // Every letter belongs to a piece, so the learner can tap any word of the line.
    const gaps = chars.filter((ch, at) => !PUNCT.test(ch) && !pieces.some(p => at >= p.charStart && at < p.charEnd)).join('');
    if (gaps) errors.push(`${n}-gap: «${gaps}» hech qaysi bo‘lakka kirmagan — gapdagi har bir so‘z bo‘lak bo‘lsin.`);

    return {
      startMs: time.startMs, endMs: time.endMs, jp, kana: kana || jp, romaji: line.romaji ?? null, uz: line.uz,
      furigana, grammar: line.grammar ?? null, shadowing: true, words: pieces,
    };
  });

  const questions = file.questions.map((q, i) => {
    const correctIdx = q.options.indexOf(q.answer);
    if (correctIdx < 0) errors.push(`${i + 1}-savol: javob («${q.answer}») variantlar ichida yo‘q.`);
    if (new Set(q.options).size !== q.options.length) errors.push(`${i + 1}-savol: bir xil variant ikki marta yozilgan.`);
    if (q.line != null && q.line > file.lines.length) errors.push(`${i + 1}-savol: ${q.line}-gap yo‘q.`);
    return { prompt: q.question, choices: q.options, correctIdx: Math.max(0, correctIdx), lineIdx: q.line != null ? q.line - 1 : null };
  });

  const clip = file.video.clip ? rangeMs(file.video.clip)! : null;
  const lastEnd = lines.reduce((max, l) => Math.max(max, l.endMs), 0);
  const startSec = clip ? Math.floor(clip.startMs / 1000) : null;
  const endSec = clip ? Math.ceil(clip.endMs / 1000) : null;
  const category = file.video.category?.trim() ? toCategory(file.video.category) : null;
  if (file.video.category?.trim() && !category) warnings.push(`Bo‘lim «${file.video.category}» tanilmadi — video bo‘limsiz qoladi (anime, musiqa, ovqat, sayohat, kundalik).`);
  if (!file.questions.length) warnings.push('Savol yo‘q.');

  const parsed = shortInputSchema.safeParse({
    provider: 'YOUTUBE', source: file.video.youtube, format: FORMATS[plainKey(file.video.format)], title: file.video.title,
    difficulty: DIFFICULTY[plainKey(file.video.difficulty)], topic: category, startSec, endSec,
    // YouTube does not say the length here; the editor's player corrects it when the video is opened.
    durationSec: clip ? Math.max(1, (endSec ?? 0) - (startSec ?? 0)) : Math.ceil(lastEnd / 1000),
    channelName: null, thumbnailUrl: null, lines, questions,
  });
  if (!parsed.success) {
    errors.push(...parsed.error.errors.slice(0, 20).map(e => `${where(e.path)}: ${e.message}`));
    return { input: null, externalId: parseYoutubeId(file.video.youtube), words: [...words.values()], errors, warnings, counts: { timedPieces, grammarPieces, notePieces } };
  }
  const input: ShortInput = parsed.data;
  const { externalId, problems } = shortInputProblems({ ...input, durationSec: 0 });
  if (clip && clip.endMs <= clip.startMs) errors.push('clip: tugashi boshlanishidan keyin bo‘lsin.');
  errors.push(...problems);
  return { input, externalId, words: [...words.values()], errors, warnings, counts: { timedPieces, grammarPieces, notePieces } };
}

// ── Matching words to the dictionary ───────────────────────────────────────

const toHiragana = (v: string) => v.normalize('NFKC').replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
const KANA_ONLY = /^[ぁ-ゖァ-ヺー]+$/;

export type Match = { entry: DictEntry; how: 'exact' | 'spelling' | 'reading' };

/**
 * The official card for a word + reading, or null. Tried in order: the same
 * spelling and reading; the same after the dictionary's notation is read
 * (暇[な], ～から, katakana readings); the spelling alone when only one card
 * has it and its reading is empty; for a word written in kana, the one card
 * read that way (どこ → 何処).
 */
export function matchWord(entries: DictEntry[], word: string, reading: string): Match | null {
  const read = (e: DictEntry) => e.hiragana ?? e.japaneseWord;
  const exact = entries.find(e => e.japaneseWord === word && read(e) === reading);
  if (exact) return { entry: exact, how: 'exact' };
  const r = toHiragana(reading);
  const sameSpelling = entries.filter(e => spellings(e.japaneseWord).includes(word));
  const spelled = sameSpelling.find(e => spellings(read(e)).map(toHiragana).includes(r));
  if (spelled) return { entry: spelled, how: 'spelling' };
  if (sameSpelling.length === 1 && !sameSpelling[0].hiragana) return { entry: sameSpelling[0], how: 'spelling' };
  if (KANA_ONLY.test(word)) {
    const byReading = entries.filter(e => spellings(read(e)).map(toHiragana).includes(r));
    if (byReading.length === 1) return { entry: byReading[0], how: 'reading' };
  }
  return null;
}

type Resolved = { kind: 'WORD'; id: string; label: string; how: Match['how'] } | { kind: 'WAITING'; id: string; label: string } | { kind: 'NEW'; label: string };

/** Read-only: what the upload would do. */
export async function planFile(raw: unknown) {
  const { file, errors: shapeErrors } = readFile(raw);
  const none = { video: null, existing: null, summary: null, words: [], resolved: new Map<string, Resolved>() };
  if (!file) return { ready: false, errors: shapeErrors, warnings: [] as string[], ...none };
  const { input, externalId, words, errors, warnings, counts } = fileToInput(file);
  if (!input) return { ready: false, errors, warnings, ...none };

  const { entries } = await dictionary();
  const pending = words.length ? await prisma.wordCandidate.findMany({
    where: { status: 'PENDING', japaneseWord: { in: words.map(w => w.word) } },
    select: { id: true, japaneseWord: true, hiragana: true, meaning: true }, orderBy: { createdAt: 'asc' },
  }) : [];
  const resolved = new Map<string, Resolved>();
  for (const w of words) {
    const match = matchWord(entries, w.word, w.reading);
    if (match) {
      resolved.set(w.key, { kind: 'WORD', id: match.entry.id, how: match.how, label: `${match.entry.japaneseWord}${match.entry.hiragana && match.entry.hiragana !== match.entry.japaneseWord ? ` (${match.entry.hiragana})` : ''} — ${match.entry.meaning}` });
      if (match.how === 'reading') warnings.push(`«${w.word}» lug‘atdagi «${match.entry.japaneseWord}» (${match.entry.hiragana}) ga o‘qilishi bo‘yicha ulandi — to‘g‘riligini tekshiring.`);
      continue;
    }
    const waiting = pending.find(c => c.japaneseWord === w.word && toHiragana(c.hiragana) === toHiragana(w.reading));
    if (waiting) { resolved.set(w.key, { kind: 'WAITING', id: waiting.id, label: `${waiting.japaneseWord} — ${waiting.meaning}` }); continue; }
    resolved.set(w.key, { kind: 'NEW', label: `${w.word} (${w.reading})${w.meaning ? ` — ${w.meaning}` : ''}` });
    if (!w.meaning) warnings.push(`«${w.word}» lug‘atda yo‘q va qisqa ma’nosi (meaning) yozilmagan — «Yangi so‘zlar»da ma’nosiz turadi.`);
    const other = entries.filter(e => spellings(e.japaneseWord).includes(w.word));
    if (other.length) warnings.push(`«${w.word} (${w.reading})» lug‘atda boshqa o‘qilish bilan bor: ${other.map(e => `${e.japaneseWord} (${e.hiragana ?? e.japaneseWord})`).join(', ')}. Bir xil so‘z bo‘lsa, «Yangi so‘zlar»da «Bog‘lash»ni bosing.`);
  }

  const existing = externalId ? await prisma.shortVideo.findFirst({
    where: { provider: 'YOUTUBE', externalId, startSec: input.startSec ?? null },
    select: { id: true, title: true, status: true },
  }) : null;
  const count = (kind: Resolved['kind']) => [...resolved.values()].filter(r => r.kind === kind).length;
  return {
    ready: errors.length === 0,
    errors, warnings,
    video: { youtubeId: externalId, title: input.title, format: input.format, difficulty: input.difficulty, category: input.topic ?? null, startSec: input.startSec ?? null, endSec: input.endSec ?? null },
    existing,
    summary: {
      lines: input.lines.length,
      pieces: input.lines.reduce((sum, l) => sum + l.words.length, 0),
      dictionaryWords: words.length, linked: count('WORD'), waiting: count('WAITING'), newWords: count('NEW'),
      grammar: counts.grammarPieces, notes: counts.notePieces, timed: counts.timedPieces, questions: input.questions.length,
    },
    words: words.map(w => ({ word: w.word, reading: w.reading, meaning: w.meaning, lines: w.lines, ...resolved.get(w.key)! })),
    /** Internal: used by apply. */
    resolved,
  };
}

/** Plan without the internal map, for the admin page. */
export async function planForAdmin(raw: unknown) {
  const { resolved: _internal, ...plan } = await planFile(raw);
  return plan;
}

export const applySchema = z.object({ file: z.unknown(), replacePublished: z.boolean().default(false) });

/**
 * Writes the video as a DRAFT (or replaces the draft of the same video).
 * Replacing a published video needs `replacePublished`; it stays published
 * unless it now has words waiting for approval, then it goes back to draft.
 */
export async function applyFile(adminId: string, raw: unknown, replacePublished: boolean) {
  const plan = await planFile(raw);
  if (!plan.ready || !plan.summary) throw createError(plan.errors.slice(0, 3).join(' ') || 'Faylda xato bor.', 400);
  if (plan.existing?.status === 'PUBLISHED' && !replacePublished) {
    throw createError(`«${plan.existing.title}» allaqachon nashr qilingan. Almashtirishni tasdiqlang.`, 409);
  }

  const { file } = readFile(raw);
  const fresh = new Map<string, { id: string; word: string; reading: string; meaning: string }>();
  const refs = new Map(plan.words.map(w => [wordKey(w.word, w.reading), w]));
  for (const [key, r] of plan.resolved) {
    if (r.kind !== 'NEW') continue;
    const w = refs.get(key)!;
    fresh.set(key, { id: randomUUID(), word: w.word, reading: w.reading, meaning: w.meaning ?? '' });
  }
  const target = (key: string): Target => {
    const r = plan.resolved.get(key)!;
    return r.kind === 'WORD' ? { wordId: r.id } : r.kind === 'WAITING' ? { candidateId: r.id } : { candidateId: fresh.get(key)!.id };
  };
  const input = fileToInput(file!, target).input!;
  // prepare() re-checks linked cards, waiting candidates, duplicates and YouTube; new candidates do not exist yet.
  const freshIds = new Set([...fresh.values()].map(f => f.id));
  const resolvedMeta = await prepare({
    ...input,
    lines: input.lines.map(l => ({ ...l, words: l.words.map(w => (w.candidateId && freshIds.has(w.candidateId) ? { ...w, candidateId: null } : w)) })),
  }, plan.existing?.id);
  const waitingWords = input.lines.some(l => l.words.some(w => w.candidateId));

  const shortId = await prisma.$transaction(async tx => {
    let id = plan.existing?.id;
    if (id) {
      await tx.shortLine.deleteMany({ where: { shortId: id } });
      await tx.shortQuestion.deleteMany({ where: { shortId: id } });
      await tx.shortVideo.update({
        where: { id },
        data: {
          ...metaData(input, resolvedMeta), checkedAt: new Date(),
          ...(plan.existing!.status === 'PUBLISHED' && waitingWords && { status: 'DRAFT' }),
          questions: { create: questionsCreate(input) },
        },
      });
    } else {
      id = (await tx.shortVideo.create({
        data: { ...metaData(input, resolvedMeta), createdById: adminId, checkedAt: new Date(), questions: { create: questionsCreate(input) } },
        select: { id: true },
      })).id;
    }
    if (fresh.size) {
      await tx.wordCandidate.createMany({
        data: [...fresh.values()].map(f => ({
          id: f.id, japaneseWord: f.word, hiragana: f.reading, meaning: f.meaning, shortId: id!,
          data: { japaneseWord: f.word, hiragana: f.reading, meaning: f.meaning } as Prisma.InputJsonValue,
        })),
      });
    }
    const lines = input.lines.map((line, idx) => ({ id: randomUUID(), idx, line }));
    await tx.shortLine.createMany({
      data: lines.map(({ id: lineId, idx, line }) => ({
        id: lineId, shortId: id!, idx, startMs: line.startMs, endMs: line.endMs, jp: line.jp, kana: line.kana, romaji: line.romaji ?? null, uz: line.uz,
        furigana: line.furigana?.length ? line.furigana : Prisma.DbNull, grammar: line.grammar ?? null, shadowing: line.shadowing,
      })),
    });
    const pieces = lines.flatMap(({ id: lineId, line }) => line.words.map(w => ({ lineId, ...lineWordData(w) })));
    if (pieces.length) await tx.shortLineWord.createMany({ data: pieces });
    // Words an earlier upload of this video brought, that nothing uses any more.
    if (plan.existing) await tx.wordCandidate.deleteMany({ where: { shortId: id, status: 'PENDING', links: { none: {} } } });
    return id!;
  }, { timeout: 60_000 });

  const short = await adminGet(shortId);
  return {
    shortId, action: plan.existing ? 'UPDATED' : 'CREATED', status: short.status,
    created: { lines: input.lines.length, pieces: plan.summary!.pieces, linked: plan.summary!.linked, newWords: fresh.size, waiting: plan.summary!.waiting },
  };
}
