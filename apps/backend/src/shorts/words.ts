import { Prisma } from '@prisma/client';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { assertCanSaveWords } from '../services/entitlement.service';
import { forgetDictionary } from './segment';

/**
 * Words in videos: saving them from a video (learners) and reviewing the new
 * words a Claude package brings (admins).
 *
 * Saving here only ever ADDS. The dictionary's POST /words/:id/save toggles,
 * so a double tap or a stale screen could silently remove a word the learner
 * saved elsewhere; a video never does that. Removing stays on the saved-words
 * screen.
 */

// ── Shared word shape (the lesson-file format, scripts/lessons/source) ─────

export const PARTS_OF_SPEECH = ['ot', "fe'l", 'i-sifat', 'na-sifat', 'ravish', 'olmosh', 'ibora', "qo'shimcha", 'undov', "bog'lovchi", 'zarracha', 'son'] as const;
export const FREQUENCIES = ['Top 100', 'Top 500', 'Top 1000', 'Top 2000', 'Top 5000', 'Boshqa'] as const;
const PITCH = /^[⓪①②③④⑤⑥⑦]?$/;
const KANJI = /[㐀-䶿一-鿿々]/;
const WITH_READING = /[（(][^）)]+[）)]\s*$/;

const text = (max: number) => z.string().trim().min(1).max(max);
const example = z.object({ sentence: text(300), translation: text(300) });

/** Every field a dictionary card carries; the same rules as validate-lesson.cjs. */
export const wordDataSchema = z.object({
  japaneseWord: text(100),
  hiragana: text(100),
  meaning: text(500).refine(v => !v.includes('`'), 'Ma’noda ` emas, ’ yoki \' ishlating.'),
  partOfSpeech: z.enum(PARTS_OF_SPEECH),
  jlptLevel: z.enum(['N5', 'N4', 'N3', 'N2', 'N1']),
  frequency: z.enum(FREQUENCIES),
  pitchAccent: z.string().regex(PITCH, 'Urg‘u ⓪–⑦ belgilaridan biri bo‘lsin.').default(''),
  teForm: z.string().trim().max(60).optional().nullable(),
  taForm: z.string().trim().max(60).optional().nullable(),
  naiForm: z.string().trim().max(60).optional().nullable(),
  masuForm: z.string().trim().max(60).optional().nullable(),
  exampleSentence: text(300),
  exampleTranslation: text(300),
  additionalExamples: z.array(example).max(6).default([]),
  synonyms: z.array(text(60)).max(10).default([]),
  antonyms: z.array(text(60)).max(10).default([]),
  nuance: text(1500),
  compounds: z.array(z.object({ word: text(60), hiragana: text(80), meaning: text(200) })).max(10).default([]),
  kanjiInfo: z.array(z.object({ kanji: text(4), meaning: text(120), kunReading: text(60), onReading: text(60), strokes: z.number().int().min(1).max(40) })).max(12).default([]),
  imageUrl: z.string().trim().url().max(500).optional().nullable(),
});
export type WordData = z.infer<typeof wordDataSchema>;

/** Problems a card can have even when every field is filled in. */
export function wordDataProblems(w: WordData): string[] {
  const problems: string[] = [];
  const sentences = [w.exampleSentence, ...w.additionalExamples.map(e => e.sentence)];
  sentences.forEach((s, i) => {
    if (KANJI.test(s) && !WITH_READING.test(s)) problems.push(`${i === 0 ? 'Asosiy misol' : `${i}-qo‘shimcha misol`}da o‘qilishi (qavs ichida) yo‘q.`);
  });
  const verb = w.partOfSpeech === "fe'l";
  if (verb && !(w.teForm && w.taForm && w.naiForm && w.masuForm)) problems.push('Fe’lning 4 ta shakli (て, た, ない, ます) to‘liq emas.');
  for (const k of w.kanjiInfo) if (!w.japaneseWord.includes(k.kanji)) problems.push(`«${k.kanji}» kanjisi so‘zda yo‘q.`);
  // Readings are written in kana across the dictionary, never in romaji (しょくdou, "ta").
  if (LATIN.test(w.hiragana) || KANJI.test(w.hiragana)) problems.push('O‘qilishi (hiragana) faqat kanada bo‘lsin.');
  for (const k of w.kanjiInfo) {
    if (LATIN.test(k.kunReading) || LATIN.test(k.onReading)) problems.push(`«${k.kanji}» o‘qilishlari kanada bo‘lsin (kun — hiragana, on — katakana; yo‘q bo‘lsa «-»).`);
  }
  for (const c of w.compounds) if (LATIN.test(c.hiragana) || KANJI.test(c.hiragana)) problems.push(`«${c.word}» birikmasining o‘qilishi faqat kanada bo‘lsin.`);
  const wordKanji = [...new Set([...w.japaneseWord].filter(ch => KANJI.test(ch)))];
  if (wordKanji.length && !w.kanjiInfo.length) problems.push('So‘zda kanji bor, lekin kanji tahlili (kanji_info) yo‘q.');
  return problems;
}

const LATIN = /[A-Za-z]/;

const toWordColumns = (w: WordData) => ({
  japaneseWord: w.japaneseWord, hiragana: w.hiragana, meaning: w.meaning,
  partOfSpeech: w.partOfSpeech, jlptLevel: w.jlptLevel, frequency: w.frequency, pitchAccent: w.pitchAccent,
  teForm: w.teForm ?? null, taForm: w.taForm ?? null, naiForm: w.naiForm ?? null, masuForm: w.masuForm ?? null,
  exampleSentence: w.exampleSentence, exampleTranslation: w.exampleTranslation,
  additionalExamples: w.additionalExamples as Prisma.InputJsonValue,
  synonyms: w.synonyms, antonyms: w.antonyms, nuance: w.nuance,
  compounds: w.compounds as Prisma.InputJsonValue, kanjiInfo: w.kanjiInfo as Prisma.InputJsonValue,
  imageUrl: w.imageUrl ?? null,
});

// ── Learner ─────────────────────────────────────────────────────────────────

/**
 * Where each word already is for this learner: saved, inside one of their
 * topics (saved or their own), or nowhere yet. A word in a saved topic is
 * already practised, so the video must not call it "new".
 */
export async function wordStates(userId: string, wordIds: string[]) {
  const ids = [...new Set(wordIds)].slice(0, 300);
  const [saved, inTopics] = await Promise.all([
    prisma.savedWord.findMany({ where: { userId, wordId: { in: ids } }, select: { wordId: true } }),
    prisma.wordTopic.findMany({
      where: { wordId: { in: ids }, topic: { OR: [{ savedTopics: { some: { userId } } }, { authorId: userId }] } },
      select: { wordId: true, topic: { select: { name: true } } },
    }),
  ]);
  const savedSet = new Set(saved.map(s => s.wordId));
  const topicOf = new Map(inTopics.map(t => [t.wordId, t.topic.name]));
  return Object.fromEntries(ids.map(id => [id, savedSet.has(id) ? { state: 'SAVED' as const } : topicOf.has(id) ? { state: 'IN_TOPIC' as const, topic: topicOf.get(id)! } : { state: 'NEW' as const }]));
}

async function shortWords(shortId: string, range?: { from?: number; to?: number }) {
  const short = await prisma.shortVideo.findFirst({ where: { id: shortId, status: 'PUBLISHED' }, select: { id: true } });
  if (!short) throw createError('Video topilmadi.', 404);
  return prisma.shortLineWord.findMany({
    where: { wordId: { not: null }, line: { shortId, ...(range && { idx: { gte: range.from ?? 0, lte: range.to ?? 1_000_000 } }) } },
    select: { wordId: true, lineId: true },
    orderBy: [{ line: { idx: 'asc' } }, { charStart: 'asc' }],
  });
}

/** Adds the given words (first line each word appears on is remembered). */
async function addWords(userId: string, shortId: string, picks: { wordId: string; lineId: string }[]) {
  const unique = [...new Map(picks.map(p => [p.wordId, p])).values()];
  const already = new Set((await prisma.savedWord.findMany({ where: { userId, wordId: { in: unique.map(p => p.wordId) } }, select: { wordId: true } })).map(s => s.wordId));
  const adding = unique.filter(p => !already.has(p.wordId));
  if (adding.length) await assertCanSaveWords(userId, adding.length);
  await prisma.$transaction([
    prisma.savedWord.createMany({ data: adding.map(p => ({ userId, wordId: p.wordId })), skipDuplicates: true }),
    prisma.userWordProgress.createMany({ data: adding.map(p => ({ userId, wordId: p.wordId })), skipDuplicates: true }),
    prisma.shortWordSave.createMany({ data: adding.map(p => ({ userId, wordId: p.wordId, shortId, lineId: p.lineId })), skipDuplicates: true }),
  ]);
  return { added: adding.length, alreadySaved: unique.length - adding.length };
}

/** "Lug'atlarimga qo'shish" on the word card. Saving twice is harmless. */
export async function saveWordFromShort(userId: string, shortId: string, wordId: string) {
  const links = await shortWords(shortId);
  const link = links.find(l => l.wordId === wordId);
  if (!link) throw createError('Bu so‘z shu videoda yo‘q.', 404);
  const result = await addWords(userId, shortId, [{ wordId, lineId: link.lineId }]);
  return { saved: true, added: result.added === 1 };
}

/** "Hammasini qo'shish" — the whole video, or a part of a long one (lines from..to). */
export async function saveAllFromShort(userId: string, shortId: string, range: { from?: number; to?: number }) {
  const links = await shortWords(shortId, range);
  return addWords(userId, shortId, links.map(l => ({ wordId: l.wordId!, lineId: l.lineId })));
}

// ── Admin: new words waiting for review ────────────────────────────────────

export async function candidateList(query: { status: string; page: number; limit: number }) {
  const where = { status: query.status };
  const [rows, total] = await Promise.all([
    prisma.wordCandidate.findMany({
      where, orderBy: { createdAt: 'asc' }, skip: (query.page - 1) * query.limit, take: query.limit,
      include: { short: { select: { id: true, title: true } }, _count: { select: { links: true } } },
    }),
    prisma.wordCandidate.count({ where }),
  ]);
  return { items: rows.map(({ _count, ...c }) => ({ ...c, uses: _count.links })), total, page: query.page };
}

export async function candidateGet(id: string) {
  const c = await prisma.wordCandidate.findUnique({
    where: { id },
    include: { short: { select: { id: true, title: true } }, links: { select: { line: { select: { idx: true, jp: true, short: { select: { id: true, title: true } } } } } } },
  });
  if (!c) throw createError('So‘z nomzodi topilmadi.', 404);
  const data = wordDataSchema.safeParse(c.data);
  // Official cards with the same spelling or reading: the admin may link instead.
  const similar = await prisma.word.findMany({
    where: { isUserCreated: false, OR: [{ japaneseWord: c.japaneseWord }, { hiragana: c.hiragana }] },
    select: { id: true, japaneseWord: true, hiragana: true, meaning: true }, take: 10,
  });
  return { ...c, problems: data.success ? wordDataProblems(data.data) : data.error.errors.map(e => `${e.path.join('.')}: ${e.message}`), similar };
}

export async function candidateUpdate(id: string, data: WordData) {
  const c = await prisma.wordCandidate.findUnique({ where: { id }, select: { status: true } });
  if (!c) throw createError('So‘z nomzodi topilmadi.', 404);
  if (c.status !== 'PENDING') throw createError('Bu so‘z allaqachon ko‘rib chiqilgan.', 409);
  await prisma.wordCandidate.update({ where: { id }, data: { japaneseWord: data.japaneseWord, hiragana: data.hiragana, meaning: data.meaning, data: data as Prisma.InputJsonValue } });
  return candidateGet(id);
}

/**
 * Approve: the card goes into the dictionary (or, with linkWordId, the videos
 * point at an existing card instead) and every video line that used the
 * candidate now points at the real word.
 */
export async function candidateApprove(adminId: string, id: string, linkWordId?: string) {
  const c = await prisma.wordCandidate.findUnique({ where: { id } });
  if (!c) throw createError('So‘z nomzodi topilmadi.', 404);
  if (c.status !== 'PENDING') throw createError('Bu so‘z allaqachon ko‘rib chiqilgan.', 409);
  let data: WordData | null = null;
  if (!linkWordId) {
    const parsed = wordDataSchema.safeParse(c.data);
    if (!parsed.success) throw createError(`Kartada xato bor: ${parsed.error.errors[0]?.path.join('.')} — ${parsed.error.errors[0]?.message}`, 400);
    const problems = wordDataProblems(parsed.data);
    if (problems.length) throw createError(problems[0], 400);
    data = parsed.data;
  } else {
    const target = await prisma.word.findFirst({ where: { id: linkWordId, isUserCreated: false }, select: { id: true } });
    if (!target) throw createError('Bog‘lanadigan so‘z lug‘atda topilmadi.', 404);
  }
  const wordId = await prisma.$transaction(async tx => {
    // Claim the candidate first, so two admins approving at once cannot both create a card.
    const claimed = await tx.wordCandidate.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'APPROVED', reviewedAt: new Date() } });
    if (!claimed.count) throw createError('Bu so‘z allaqachon ko‘rib chiqilgan.', 409);
    const target = linkWordId ?? (await tx.word.create({ data: { ...toWordColumns(data!), authorId: adminId, isUserCreated: false } })).id;
    await tx.shortLineWord.updateMany({ where: { candidateId: id }, data: { wordId: target, candidateId: null } });
    await tx.wordCandidate.update({ where: { id }, data: { wordId: target } });
    return target;
  });
  forgetDictionary();
  return { approved: true, wordId };
}

/**
 * «Yangi so‘z» right in the video editor: a word the dictionary lacks (私,
 * 名前) becomes a candidate with what the admin knows now; the rest of the
 * card is filled in «Yangi so‘zlar» before approval. An official card or a
 * waiting candidate with the same spelling and reading is reused instead.
 */
export const quickCandidateSchema = z.object({
  japaneseWord: text(100),
  hiragana: text(100),
  meaning: text(500),
  partOfSpeech: z.enum(PARTS_OF_SPEECH).default('ot'),
  jlptLevel: z.enum(['N5', 'N4', 'N3', 'N2', 'N1']).default('N5'),
  shortId: z.string().min(1).max(64).optional().nullable(),
});

export async function quickCandidate(input: z.infer<typeof quickCandidateSchema>) {
  const label = (w: { japaneseWord: string; meaning: string }) => `${w.japaneseWord} — ${w.meaning}`;
  const word = await prisma.word.findFirst({
    where: { isUserCreated: false, japaneseWord: input.japaneseWord, OR: [{ hiragana: input.hiragana }, { hiragana: null }] },
    select: { id: true, japaneseWord: true, meaning: true },
  });
  if (word) return { kind: 'WORD' as const, id: word.id, label: label(word), existed: true };
  const waiting = await prisma.wordCandidate.findFirst({
    where: { status: 'PENDING', japaneseWord: input.japaneseWord, hiragana: input.hiragana },
    select: { id: true, japaneseWord: true, meaning: true },
  });
  if (waiting) return { kind: 'CANDIDATE' as const, id: waiting.id, label: label(waiting), existed: true };
  const shortId = input.shortId && (await prisma.shortVideo.findUnique({ where: { id: input.shortId }, select: { id: true } }))?.id;
  const { shortId: _ignored, ...card } = input;
  const created = await prisma.wordCandidate.create({
    data: {
      japaneseWord: input.japaneseWord, hiragana: input.hiragana, meaning: input.meaning, shortId: shortId || null,
      data: { ...card, frequency: 'Boshqa', pitchAccent: '' } as Prisma.InputJsonValue,
    },
    select: { id: true, japaneseWord: true, meaning: true },
  });
  return { kind: 'CANDIDATE' as const, id: created.id, label: label(created), existed: false };
}

/** Reject: the word stays in the subtitles as plain text, no longer tappable. */
export async function candidateReject(id: string) {
  const c = await prisma.wordCandidate.findUnique({ where: { id }, select: { status: true } });
  if (!c) throw createError('So‘z nomzodi topilmadi.', 404);
  if (c.status !== 'PENDING') throw createError('Bu so‘z allaqachon ko‘rib chiqilgan.', 409);
  await prisma.$transaction(async tx => {
    const claimed = await tx.wordCandidate.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'REJECTED', reviewedAt: new Date() } });
    if (!claimed.count) throw createError('Bu so‘z allaqachon ko‘rib chiqilgan.', 409);
    await tx.shortLineWord.deleteMany({ where: { candidateId: id } });
  });
  return { rejected: true };
}

// ── Admin: the waiting words as a table, and the filled table back ────────

/**
 * «CSV yuklab olish» in «Yangi so‘zlar»: every waiting word as a row of the
 * word table, with what is known so far and the video lines it comes from,
 * so the cards can be filled outside (the soz-kartalari skill) and uploaded.
 */
export async function candidateExport() {
  const { CANDIDATE_COLUMNS, cardToCells, toCsv } = await import('./word-file');
  const rows = await prisma.wordCandidate.findMany({
    where: { status: 'PENDING' }, orderBy: { createdAt: 'asc' },
    include: { links: { take: 3, select: { line: { select: { jp: true, uz: true, short: { select: { title: true } } } } } } },
  });
  return toCsv(CANDIDATE_COLUMNS, rows.map(c => ({
    id: c.id,
    ...cardToCells({ ...(c.data as Partial<WordData>), japaneseWord: c.japaneseWord, hiragana: c.hiragana, meaning: c.meaning }),
    video_context: c.links.map(l => `${l.line.jp} — ${l.line.uz} («${l.line.short.title}»)`).join(' | '),
  })));
}

export type ImportReport = {
  updated: number; approved: number;
  rows: { row: number; word: string; status: 'APPROVED' | 'SAVED' | 'ERROR'; messages: string[] }[];
};

/**
 * * «To‘ldirilgan faylni yuklash»: each row fills its waiting word (by `id`, else
 * by spelling + reading). A row with an error changes nothing; a card that is
 * still incomplete is saved and stays waiting. With `approve`, every complete
 * card goes straight into the dictionary and its videos link to it.
 */
export async function candidateImport(adminId: string, buffer: Buffer, approve: boolean): Promise<ImportReport> {
  const { readWordTable, rowToCard } = await import('./word-file');
  let table;
  try { table = readWordTable(buffer); } catch { throw createError('Fayl o‘qilmadi: CSV (UTF-8) yoki Excel bo‘lsin.', 400); }
  if (!table.length) throw createError('Faylda so‘z qatori yo‘q.', 400);
  if (table.length > 500) throw createError('Bir faylda ko‘pi bilan 500 ta so‘z.', 400);
  const pending = await prisma.wordCandidate.findMany({ where: { status: 'PENDING' }, select: { id: true, japaneseWord: true, hiragana: true } });
  const byId = new Map(pending.map(c => [c.id, c]));
  const seen = new Set<string>();
  const report: ImportReport = { updated: 0, approved: 0, rows: [] };
  for (const { row, cells } of table) {
    const word = cells.japanese_word || cells.id || '—';
    // By id; else by spelling + reading, so a file made on another copy of the
    // database (local → server) still finds its words.
    const target = (cells.id && byId.get(cells.id)) || pending.find(c => c.japaneseWord === cells.japanese_word && c.hiragana === cells.hiragana);
    if (!target) {
      report.rows.push({ row, word, status: 'ERROR', messages: ['Kutayotgan so‘zlar ichida bu so‘z yo‘q (allaqachon tasdiqlangan, rad etilgan yoki yozilishi/o‘qilishi boshqacha). Oddiy so‘zlarni «Ommaviy yuklash» orqali yuklang.'] });
      continue;
    }
    if (seen.has(target.id)) { report.rows.push({ row, word, status: 'ERROR', messages: ['Shu so‘z faylda ikkinchi marta kelgan.'] }); continue; }
    seen.add(target.id);
    const { card, errors, problems } = rowToCard(cells);
    if (!card) { report.rows.push({ row, word, status: 'ERROR', messages: errors }); continue; }
    await prisma.wordCandidate.update({ where: { id: target.id }, data: { japaneseWord: card.japaneseWord, hiragana: card.hiragana, meaning: card.meaning, data: card as Prisma.InputJsonValue } });
    report.updated++;
    if (approve && !problems.length) {
      try {
        await candidateApprove(adminId, target.id);
        report.approved++;
        report.rows.push({ row, word, status: 'APPROVED', messages: [] });
      } catch (e) {
        report.rows.push({ row, word, status: 'SAVED', messages: [(e as Error).message] });
      }
    } else {
      report.rows.push({ row, word, status: 'SAVED', messages: problems });
    }
  }
  return report;
}
