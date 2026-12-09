import type { Prisma } from '@prisma/client';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { readingsOf, searchKanji, type SearchableKanji } from './search';
import { applySrs, firstReview } from './srs';
import type { KanjiExample, KanjiPart } from './data';

export const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const;
export type KanjiLevel = (typeof LEVELS)[number];
export const LEVEL_TITLES: Record<KanjiLevel, string> = {
  N5: 'Boshlang‘ich daraja', N4: 'Elementar daraja', N3: 'O‘rta daraja', N2: 'O‘rtadan yuqori daraja', N1: 'Yuqori daraja',
};

// ─── Catalog (static, cached in memory) ───────────────────────────────────────

interface CatalogKanji extends SearchableKanji { level: KanjiLevel; categoryId: string; order: number; strokeCount: number }
interface CatalogCategory { id: string; level: KanjiLevel; slug: string; name: string; icon: string; order: number; chars: string[] }
interface Catalog { list: CatalogKanji[]; byChar: Map<string, CatalogKanji>; categories: CatalogCategory[]; categoryById: Map<string, CatalogCategory> }

let cache: { at: number; catalog: Promise<Catalog> } | null = null;
const CACHE_MS = 10 * 60 * 1000;

/** Kanji content changes only through kanji:import, so one copy per process is enough. */
export function catalog(): Promise<Catalog> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.catalog;
  const load = (async () => {
    const [cats, rows] = await Promise.all([
      prisma.kanjiCategory.findMany({ orderBy: [{ order: 'asc' }] }),
      prisma.kanji.findMany({ select: { char: true, level: true, categoryId: true, order: true, meaning: true, romaji: true, onyomi: true, kunyomi: true, strokeCount: true } }),
    ]);
    const levelIndex = (l: string) => LEVELS.indexOf(l as KanjiLevel);
    const categories: CatalogCategory[] = cats
      .sort((a, b) => levelIndex(a.level) - levelIndex(b.level) || a.order - b.order)
      .map((c) => ({ ...c, level: c.level as KanjiLevel, chars: [] }));
    const categoryById = new Map(categories.map((c) => [c.id, c]));
    const catRank = new Map(categories.map((c, i) => [c.id, i]));
    const list = rows
      .map((r) => ({ ...r, level: r.level as KanjiLevel, rank: 0 }))
      .sort((a, b) => (catRank.get(a.categoryId)! - catRank.get(b.categoryId)!) || a.order - b.order);
    list.forEach((k, i) => { k.rank = i; categoryById.get(k.categoryId)?.chars.push(k.char); });
    return { list, byChar: new Map(list.map((k) => [k.char, k])), categories, categoryById };
  })();
  cache = { at: Date.now(), catalog: load };
  load.catch(() => { cache = null; });
  return load;
}

// ─── Learner state ────────────────────────────────────────────────────────────

export type KanjiState = 'new' | 'learning' | 'learned';
export interface KanjiBrief {
  char: string; meaning: string; romaji: string; level: KanjiLevel; categoryId: string; categoryName: string;
  state: KanjiState; srsLevel: number | null; due: boolean; saved: boolean;
}

type ProgressRow = { kanjiChar: string; level: number; xp: number; nextReviewDate: Date | null; lastReviewedAt: Date | null; guidedDone: boolean; recallDone: boolean; learnedAt: Date | null };

async function stateFor(userId: string | undefined, chars: string[] | 'all') {
  if (!userId) return { progress: new Map<string, ProgressRow>(), saved: new Set<string>() };
  const where = chars === 'all' ? { userId } : { userId, kanjiChar: { in: chars } };
  const [progress, saves] = await Promise.all([
    prisma.userKanjiProgress.findMany({ where }),
    prisma.savedKanji.findMany({ where, select: { kanjiChar: true } }),
  ]);
  return { progress: new Map(progress.map((p) => [p.kanjiChar, p])), saved: new Set(saves.map((s) => s.kanjiChar)) };
}

const stateOf = (p?: ProgressRow): KanjiState => (p?.learnedAt ? 'learned' : p && (p.guidedDone || p.recallDone) ? 'learning' : 'new');
const isDue = (p: ProgressRow | undefined, now: Date) => !!(p?.learnedAt && p.nextReviewDate && p.nextReviewDate <= now);

function brief(cat: Catalog, k: CatalogKanji, st: Awaited<ReturnType<typeof stateFor>>, now = new Date()): KanjiBrief {
  const p = st.progress.get(k.char);
  return {
    char: k.char, meaning: k.meaning, romaji: k.romaji, level: k.level, categoryId: k.categoryId,
    categoryName: cat.categoryById.get(k.categoryId)?.name ?? '',
    state: stateOf(p), srsLevel: p?.learnedAt ? p.level : null, due: isDue(p, now), saved: st.saved.has(k.char),
  };
}

const parseLevel = (level: string): KanjiLevel => {
  const l = level.toUpperCase();
  if (!(LEVELS as readonly string[]).includes(l)) throw createError('Bunday daraja yo‘q.', 404);
  return l as KanjiLevel;
};

// ─── Reads ────────────────────────────────────────────────────────────────────

export async function summary(userId?: string) {
  const cat = await catalog();
  const st = await stateFor(userId, 'all');
  const now = new Date();
  const learnedSet = new Set([...st.progress.values()].filter((p) => p.learnedAt).map((p) => p.kanjiChar));
  const levels = LEVELS.map((level) => {
    const chars = cat.list.filter((k) => k.level === level);
    return { level, title: LEVEL_TITLES[level], total: chars.length, learned: chars.filter((k) => learnedSet.has(k.char)).length,
      categories: cat.categories.filter((c) => c.level === level).length };
  });
  const todayLevel = levels.find((l) => l.learned < l.total)?.level ?? 'N1';
  const newChars = cat.list.filter((k) => k.level === todayLevel && !learnedSet.has(k.char)).slice(0, 5).map((k) => ({ char: k.char, meaning: k.meaning }));
  const due = [...st.progress.values()].filter((p) => isDue(p, now)).length;
  return {
    levels, learned: learnedSet.size, saved: st.saved.size, due,
    today: { level: todayLevel, newChars, reviewDue: due },
  };
}

export async function levelDetail(levelParam: string, userId?: string) {
  const level = parseLevel(levelParam);
  const cat = await catalog();
  const st = await stateFor(userId, cat.list.filter((k) => k.level === level).map((k) => k.char));
  const learned = (chars: string[]) => chars.filter((c) => st.progress.get(c)?.learnedAt).length;
  const categories = cat.categories.filter((c) => c.level === level).map((c) => ({
    id: c.id, name: c.name, icon: c.icon, total: c.chars.length, learned: learned(c.chars), preview: c.chars.slice(0, 8).join(''),
  }));
  const all = categories.reduce((n, c) => n + c.total, 0);
  return { level, title: LEVEL_TITLES[level], total: all, learned: categories.reduce((n, c) => n + c.learned, 0), categories };
}

export async function categoryDetail(id: string, userId?: string) {
  const cat = await catalog();
  const c = cat.categoryById.get(id);
  if (!c) throw createError('Bo‘lim topilmadi.', 404);
  const st = await stateFor(userId, c.chars);
  return {
    category: { id: c.id, level: c.level, name: c.name, icon: c.icon, total: c.chars.length },
    kanji: c.chars.map((ch) => brief(cat, cat.byChar.get(ch)!, st)),
  };
}

export async function search(q: string, limit: number, userId?: string) {
  const cat = await catalog();
  const hits = searchKanji(q, cat.list, limit) as CatalogKanji[];
  const st = await stateFor(userId, hits.map((k) => k.char));
  return { results: hits.map((k) => brief(cat, k, st)) };
}

/** Brief cards for the kanji inside a word, a sentence or a set of search results. */
export async function lookup(text: string, userId?: string) {
  const cat = await catalog();
  const chars = [...new Set([...text])].filter((c) => cat.byChar.has(c)).slice(0, 60);
  const st = await stateFor(userId, chars);
  return { results: chars.map((c) => brief(cat, cat.byChar.get(c)!, st)) };
}

export async function detail(char: string, userId?: string) {
  const cat = await catalog();
  const k = cat.byChar.get(char);
  if (!k) throw createError('Kanji topilmadi.', 404);
  const row = await prisma.kanji.findUniqueOrThrow({ where: { char } });
  const st = await stateFor(userId, [char]);
  const c = cat.categoryById.get(k.categoryId)!;
  const i = c.chars.indexOf(char);
  const p = st.progress.get(char);
  return {
    ...brief(cat, k, st),
    onyomi: row.onyomi, kunyomi: row.kunyomi, strokeCount: row.strokeCount, note: row.note,
    parts: row.parts as unknown as KanjiPart[], examples: row.examples as unknown as KanjiExample[],
    strokes: row.strokes as unknown as { paths: string[]; nums: { x: number; y: number; n: number }[]; comps: [string, string, number[]][] },
    category: { id: c.id, level: c.level, name: c.name, icon: c.icon },
    position: { index: i + 1, total: c.chars.length },
    prev: i > 0 ? c.chars[i - 1] : null,
    next: i < c.chars.length - 1 ? c.chars[i + 1] : null,
    progress: p ? { guidedDone: p.guidedDone, recallDone: p.recallDone, learnedAt: p.learnedAt, level: p.level, nextReviewDate: p.nextReviewDate } : null,
  };
}

// ─── Learner writes ───────────────────────────────────────────────────────────

const ensureKanji = async (char: string) => {
  if (!(await catalog()).byChar.has(char)) throw createError('Kanji topilmadi.', 404);
};

/** A finished writing exercise. Both exercises done → the kanji is learned and joins the review queue. */
export async function practice(userId: string, char: string, mode: 'guided' | 'recall') {
  await ensureKanji(char);
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const current = await tx.userKanjiProgress.findUnique({ where: { userId_kanjiChar: { userId, kanjiChar: char } } });
    const guidedDone = (current?.guidedDone ?? false) || mode === 'guided';
    const recallDone = (current?.recallDone ?? false) || mode === 'recall';
    const learnedNow = !current?.learnedAt && guidedDone && recallDone;
    const data = { guidedDone, recallDone, ...(learnedNow ? { ...firstReview(now), learnedAt: now } : {}) };
    const p = await tx.userKanjiProgress.upsert({
      where: { userId_kanjiChar: { userId, kanjiChar: char } },
      create: { userId, kanjiChar: char, ...data },
      update: data,
    });
    return { learnedNow, progress: { guidedDone: p.guidedDone, recallDone: p.recallDone, learnedAt: p.learnedAt, level: p.level, nextReviewDate: p.nextReviewDate } };
  });
}

export async function setSaved(userId: string, char: string, saved: boolean) {
  await ensureKanji(char);
  if (saved) await prisma.savedKanji.upsert({ where: { userId_kanjiChar: { userId, kanjiChar: char } }, create: { userId, kanjiChar: char }, update: {} });
  else await prisma.savedKanji.deleteMany({ where: { userId, kanjiChar: char } });
  return { saved };
}

export async function savedList(userId: string, filter: 'all' | 'due' | 'new') {
  const cat = await catalog();
  const saves = await prisma.savedKanji.findMany({ where: { userId }, orderBy: { savedAt: 'desc' }, select: { kanjiChar: true } });
  const chars = saves.map((s) => s.kanjiChar).filter((c) => cat.byChar.has(c));
  const st = await stateFor(userId, chars);
  const all = chars.map((c) => brief(cat, cat.byChar.get(c)!, st));
  const counts = { all: all.length, due: all.filter((k) => k.due).length, new: all.filter((k) => k.state !== 'learned').length };
  const results = all.filter((k) => filter === 'all' || (filter === 'due' && k.due) || (filter === 'new' && k.state !== 'learned'));
  return { results, counts };
}

// ─── Sets, games and quiz ─────────────────────────────────────────────────────

export interface SetQuery { source: 'saved' | 'due' | 'level' | 'category'; value?: string; limit: number }

/** The kanji a game plays with: saved ones, the ones due for review, a level or a category. */
export async function kanjiSet(userId: string, q: SetQuery) {
  const cat = await catalog();
  let chars: string[];
  if (q.source === 'saved') chars = (await prisma.savedKanji.findMany({ where: { userId }, orderBy: { savedAt: 'desc' }, select: { kanjiChar: true } })).map((s) => s.kanjiChar);
  else if (q.source === 'due') chars = (await prisma.userKanjiProgress.findMany({ where: { userId, learnedAt: { not: null }, nextReviewDate: { lte: new Date() } }, orderBy: { nextReviewDate: 'asc' }, select: { kanjiChar: true } })).map((p) => p.kanjiChar);
  else if (q.source === 'level') { const level = parseLevel(q.value ?? 'N5'); chars = cat.list.filter((k) => k.level === level).map((k) => k.char); }
  else { const c = cat.categoryById.get(q.value ?? ''); if (!c) throw createError('Bo‘lim topilmadi.', 404); chars = c.chars; }
  chars = chars.filter((c) => cat.byChar.has(c));
  // Level and category sets: weakest first (new, then lowest SRS level), keep course order otherwise.
  const st = await stateFor(userId, chars);
  if (q.source === 'level' || q.source === 'category') {
    const weight = (c: string) => { const p = st.progress.get(c); return p?.learnedAt ? p.level : p ? 0.5 : 0; };
    chars = [...chars].sort((a, b) => weight(a) - weight(b));
  }
  const results = chars.slice(0, q.limit).map((c) => {
    const k = cat.byChar.get(c)!;
    return { ...brief(cat, k, st), onyomi: k.onyomi, kunyomi: k.kunyomi };
  });
  return { results };
}

export type QuizType = 'reading' | 'meaning';
/** The answer a quiz expects: the first kun reading (else the first on reading) in hiragana, or the first meaning. */
export function correctAnswer(k: Pick<SearchableKanji, 'onyomi' | 'kunyomi' | 'meaning'>, type: QuizType): string {
  if (type === 'meaning') return k.meaning.split(/[;,]/)[0].trim();
  const kun = readingsOf({ onyomi: '', kunyomi: k.kunyomi });
  return kun[0] ?? readingsOf({ onyomi: k.onyomi, kunyomi: '' })[0] ?? '';
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export async function quiz(userId: string, type: QuizType, q: SetQuery) {
  const cat = await catalog();
  const { results } = await kanjiSet(userId, q);
  const questions = results.map((r) => {
    const k = cat.byChar.get(r.char)!;
    const answer = correctAnswer(k, type);
    // Distractors from the same level first, so the choice is not given away by difficulty.
    const others = shuffle(cat.list.filter((o) => o.char !== k.char && o.level === k.level))
      .map((o) => correctAnswer(o, type)).filter((a) => a && a !== answer);
    const options = shuffle([answer, ...[...new Set(others)].slice(0, 3)]);
    return { char: k.char, meaning: k.meaning, prompt: type === 'reading' ? k.char : k.char, options };
  }).filter((x) => x.options.length >= 2);
  return { type, questions };
}

/** Grades quiz answers and moves learned kanji through the SRS exactly like words. */
export async function submitQuiz(userId: string, type: QuizType, answers: { char: string; answer: string }[]) {
  const cat = await catalog();
  const now = new Date();
  const chars = answers.map((a) => a.char).filter((c) => cat.byChar.has(c));
  const st = await stateFor(userId, chars);
  const results = [] as { char: string; correct: boolean; correctAnswer: string; oldLevel: number | null; newLevel: number | null }[];
  const writes: Prisma.PrismaPromise<unknown>[] = [];
  for (const a of answers) {
    const k = cat.byChar.get(a.char);
    if (!k) continue;
    const expected = correctAnswer(k, type);
    const correct = a.answer.trim() === expected;
    const p = st.progress.get(a.char);
    if (p?.learnedAt) {
      const next = applySrs({ level: p.level, xp: p.xp, nextReviewDate: p.nextReviewDate }, correct, now);
      writes.push(prisma.userKanjiProgress.update({ where: { userId_kanjiChar: { userId, kanjiChar: a.char } }, data: { ...next, lastReviewedAt: now } }));
      results.push({ char: a.char, correct, correctAnswer: expected, oldLevel: p.level, newLevel: next.level });
    } else {
      // Not learned yet: practice only, the writing exercises decide when it joins the SRS.
      results.push({ char: a.char, correct, correctAnswer: expected, oldLevel: null, newLevel: null });
    }
  }
  if (writes.length) await prisma.$transaction(writes);
  return { results, correct: results.filter((r) => r.correct).length, total: results.length };
}
