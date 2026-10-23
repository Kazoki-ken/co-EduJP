/**
 * Shared machinery for the N5 question generator.
 *
 * The generator writes nothing to the database directly. It produces one JSON
 * file per test, and a separate step imports the files that passed every
 * check — so a bad batch can be thrown away by deleting files, and the same
 * paper can be re-imported without re-paying for generation.
 */
import { JlptQuestionType } from '@prisma/client';

// ─── Gemini ───────────────────────────────────────────────────────────────────

/**
 * Writes the questions.
 *
 * A "lite" tier on purpose. The first version of this script reached for
 * gemini-3.5-flash, which is roughly ten times the price per output token and
 * spent most of those tokens thinking — it wrote a competent paper and emptied
 * a $6 balance doing it. Writing an N5 question is not a reasoning problem:
 * the constraints are in the prompt, and everything the model could get wrong
 * is checked afterwards anyway.
 */
export const GEN_MODEL = process.env.JLPT_GEN_MODEL || 'gemini-3.1-flash-lite';

/**
 * Answers them again from scratch, without seeing the key. A different model
 * on purpose: asking the author to mark its own paper catches almost nothing.
 */
export const CHECK_MODEL = process.env.JLPT_CHECK_MODEL || 'gemini-2.5-flash-lite';

/**
 * Published price per million tokens, for the running cost estimate.
 *
 * Approximate, and only as current as this table — the point is to notice a
 * run heading for real money while it is still running, not to reconcile an
 * invoice.
 */
const PRICES: Record<string, { in: number; out: number }> = {
  'gemini-2.5-flash-lite': { in: 0.1, out: 0.4 },
  'gemini-3.1-flash-lite': { in: 0.25, out: 1.5 },
  'gemini-3.5-flash-lite': { in: 0.3, out: 2.5 },
  'gemini-3.5-flash': { in: 0.5, out: 4.0 },
  'gemini-3.6-flash': { in: 0.5, out: 4.0 },
};

/** What this process has spent so far, per model. */
export const usage = new Map<string, { calls: number; in: number; out: number }>();

const record = (model: string, inTok: number, outTok: number) => {
  const u = usage.get(model) ?? { calls: 0, in: 0, out: 0 };
  u.calls++;
  u.in += inTok;
  u.out += outTok;
  usage.set(model, u);
};

export const spentSoFar = () => {
  let usd = 0;
  let calls = 0;
  for (const [model, u] of usage) {
    const p = PRICES[model] ?? { in: 0.5, out: 4.0 };
    usd += (u.in / 1e6) * p.in + (u.out / 1e6) * p.out;
    calls += u.calls;
  }
  return { usd, calls };
};

export const usageReport = () => {
  const rows = [...usage.entries()].map(([model, u]) => {
    const p = PRICES[model] ?? { in: 0.5, out: 4.0 };
    const usd = (u.in / 1e6) * p.in + (u.out / 1e6) * p.out;
    return `  ${model.padEnd(24)} ${String(u.calls).padStart(4)} soʻrov  ` +
      `${(u.in / 1000).toFixed(0)}k kirish  ${(u.out / 1000).toFixed(0)}k chiqish  $${usd.toFixed(3)}`;
  });
  return `${rows.join('\n')}\n  ${'JAMI'.padEnd(24)} ${String(spentSoFar().calls).padStart(4)} soʻrov` +
    `${' '.repeat(28)}$${spentSoFar().usd.toFixed(3)}`;
};

const API = 'https://generativelanguage.googleapis.com/v1beta/models';

/** A call that has not answered in two minutes is not going to. */
const TIMEOUT_MS = 120_000;

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Caps how many calls this process has in flight.
 *
 * A paper's four もんだい are written at the same time, and three sections run
 * as three processes — without a cap that is a dozen simultaneous requests,
 * which the API answers with "high demand" and long backoffs, making the whole
 * batch slower than if it had asked for less.
 */
const MAX_IN_FLIGHT = Number(process.env.JLPT_CONCURRENCY ?? 2);

let inFlight = 0;
const waiting: (() => void)[] = [];

const acquire = async () => {
  if (inFlight < MAX_IN_FLIGHT) return void inFlight++;
  await new Promise<void>((resolve) => waiting.push(resolve));
  inFlight++;
};

const release = () => {
  inFlight--;
  waiting.shift()?.();
};

/**
 * One JSON-mode call, with retries.
 *
 * Overload and rate-limit responses are the common failure here, not bad
 * output, so the backoff is generous and 429/5xx are retried rather than
 * surfaced.
 */
export const askJson = async <T>(
  model: string,
  prompt: string,
  opts: { maxTokens?: number; temperature?: number; attempts?: number } = {},
): Promise<T> => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY .env faylda topilmadi');

  const attempts = opts.attempts ?? 4;
  let lastErr = '';

  // Not every model accepts a thinking budget, and the ones that reject it do
  // so with a 400 that no amount of retrying will fix. Rather than fail the
  // run, drop the field and carry on without it — noisier bills beat no papers.
  let sendThinkingConfig = true;

  for (let i = 0; i < attempts; i++) {
    // A request that never answers would stall the whole run — there is no one
    // watching a batch of forty-five papers to notice it hanging.
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
    await acquire();

    // How long to wait before the next attempt. Set inside the guarded block,
    // slept through outside it — a slot held during a backoff is a slot the
    // other もんだい could have been using.
    let backoff = 0;

    try {
      const res = await fetch(`${API}/${model}:generateContent?key=${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: abort.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            maxOutputTokens: opts.maxTokens ?? 16000,
            temperature: opts.temperature ?? 1,
            // Thinking is billed as output but never appears in the answer, so
            // it is invisible on the way to a large bill. A model asked to
            // deliberate over 「パンを 食べます」 spends thousands of hidden
            // tokens agreeing with itself. Off.
            ...(sendThinkingConfig ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          },
        }),
      });

      const json: any = await res.json();

      // Recorded before anything can go wrong below: a reply that fails to
      // parse was still billed, and a cost estimate that only counts successes
      // is the kind that lets a run quietly overspend.
      const m = json.usageMetadata;
      if (m) record(model, m.promptTokenCount ?? 0, (m.candidatesTokenCount ?? 0) + (m.thoughtsTokenCount ?? 0));

      if (json.error) {
        lastErr = json.error.message ?? 'nomaʼlum xato';

        if (sendThinkingConfig && /thinking/i.test(lastErr)) {
          sendThinkingConfig = false;
          console.warn(`  ⚠ ${model} thinkingConfig ni qabul qilmadi — usiz davom etadi (narx oshadi)`);
          backoff = 0;
        } else {
          // Overload and quota errors clear up on their own; anything else will
          // not, so fail fast rather than burning four attempts on it.
          const retryable = res.status === 429 || res.status >= 500;
          if (!retryable) throw new Error(lastErr);
          backoff = 4000 * (i + 1);
        }
      } else {
        const cand = json.candidates?.[0];
        const text = cand?.content?.parts?.map((p: any) => p.text).join('') ?? '';

        if (cand?.finishReason === 'MAX_TOKENS') {
          lastErr = 'javob token chegarasiga yetdi';
          backoff = 1000;
        } else if (!text.trim()) {
          lastErr = 'boʻsh javob';
          backoff = 2000;
        } else {
          return JSON.parse(text) as T;
        }
      }
    } catch (e: any) {
      lastErr = e.name === 'AbortError' ? `javob ${TIMEOUT_MS / 1000}s ichida kelmadi` : (e.message ?? String(e));
      backoff = 3000 * (i + 1);
    } finally {
      clearTimeout(timer);
      release();
    }

    if (i === attempts - 1) break;
    await sleep(backoff);
  }

  throw new Error(`${model}: ${lastErr}`);
};

// ─── N5 kanji whitelist ───────────────────────────────────────────────────────

/**
 * The kanji an N5 learner is expected to read.
 *
 * Built by asking three models for the official list and keeping everything at
 * least one of them named, then widened with the kanji the transcribed
 * official sample paper actually uses. It is a drift alarm, not a syllabus: a
 * question reaching for 議 or 経 is a sign the model wandered up to N3, and
 * that is what this catches. Being slightly generous is deliberate — a list
 * that is too tight rejects good questions.
 */
const N5_KANJI_SOURCE =
    '一二三四五六七八九十百千万円口目耳手足人子女男父母先生学校友本日月火水木金土' +
    '山川天気雨空花国会社車駅電店名語何前後上下中外右左東西南北時分半週年今毎間午' +
    '食飲買見聞書読話出入立休行来帰大小高安新古長多少白道' +
    // Named by only one of the three lists, but uncontroversially N5.
    '田開閉方勉強朝昼夜夕魚赤青黒言' +
  // Present in the official N5 sample paper we already transcribed.
  '曜元明親切辞便利質問階';

export const N5_KANJI = new Set(N5_KANJI_SOURCE.split(''));

/**
 * The same kanji as an ordered list, so papers can be handed disjoint slices
 * of it.
 *
 * Left to itself on a theme like "school", the model tests 先生, 学校 and 本 in
 * もんだい1, then tests the same three again in もんだい2 and もんだい3 — the
 * もんだい are written in parallel and cannot see each other. Dealing each one a
 * slice of this list fixes that, and has the side benefit of spreading the
 * whole N5 kanji set across the fifteen papers instead of orbiting the handful
 * the model reaches for first.
 */
/**
 * Shuffled once, with a fixed seed.
 *
 * The list is written in teaching order, which front-loads the numerals: a
 * paper handed the first twelve entries gets 一二三…千 and has to build a whole
 * もんだい out of counters, which reads terribly and pushes the model into
 * inventing readings. Shuffling deals each paper a mixed hand instead. The seed
 * is fixed so paper 5 is dealt the same kanji on every run.
 */
export const N5_KANJI_LIST = (() => {
  const out = N5_KANJI_SOURCE.split('');
  let s = 20260816;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
})();

/** `count` kanji starting at `offset`, wrapping around the end of the list. */
export const kanjiSlice = (offset: number, count: number): string[] => {
  const L = N5_KANJI_LIST.length;
  return Array.from({ length: count }, (_, i) => N5_KANJI_LIST[(offset + i) % L]);
};

const KANJI_RE = /[一-鿿]/g;

/** Kanji in `text` that an N5 learner would not be expected to know. */
export const offLevelKanji = (text: string): string[] => {
  const hits = text.match(KANJI_RE) ?? [];
  return [...new Set(hits.filter((c) => !N5_KANJI.has(c)))];
};

const KANA_ONLY = /^[぀-ゟ゠-ヿー\s・ー]+$/;
export const isKanaOnly = (s: string) => KANA_ONLY.test(s);

/**
 * Tidies a line on its way to the database.
 *
 * The model sometimes wraps a whole field in Japanese quote marks — 「Aの クラス」
 * as an option, 「（メモが あります。）」 as the opening of a passage — because the
 * examples it was shown were quoted. The quotes are the model quoting, not part
 * of what the paper prints, so a pair wrapping the entire string comes off.
 * Quotes around part of a line are left alone: those are real dialogue.
 */
export const clean = (s: string): string => {
  let out = (s ?? '').trim();
  while (/^「[^「」]*」$/.test(out)) out = out.slice(1, -1).trim();
  return out;
};

/** Rough "is this Uzbek Latin text" check for the explanation field. */
export const looksUzbek = (s: string) => /[a-zA-Z]/.test(s) && s.trim().length >= 8;

// ─── Paper shape ──────────────────────────────────────────────────────────────

export type Q = {
  stem: string;
  focus?: string;
  choices: string[];
  /** 1-based index into `choices`. */
  answer: number;
  why: string;
  /**
   * Word-order items only, and not stored in the database.
   *
   * Kept so the item can be checked the way it was built. Asking a model to
   * re-solve a printed ★ question means asking it to count blanks, which it
   * does badly; asking it to order four fragments into a sentence is something
   * it does well. The check uses this, then compares the fragment that lands
   * on the star.
   */
  order?: {
    prefix: string;
    suffix: string;
    /** Scrambled, exactly as shown to the learner. */
    parts: string[];
    /** 1-based indexes into `parts`, in correct sentence order. */
    correctOrder: number[];
    /** Which of the four blanks carries the ★. */
    starSlot: number;
  };
};

export type Group = {
  n: number;
  type: JlptQuestionType;
  instruction: string;
  instructionUz: string;
  passage?: string;
  questions: Q[];
};

export type Paper = {
  section: 'MOJI_GOI' | 'BUNPOU' | 'DOKKAI';
  number: number;
  title: string;
  minutes: number;
  theme: string;
  groups: Group[];
};

/** Themes give each of the fifteen papers its own centre of gravity. */
export const THEMES = [
  'kundalik hayot: uyqu, ovqat, uy yumushlari',
  'maktab va o‘qish: dars, kitob, sinf, o‘qituvchi',
  'oila va do‘stlar: qarindoshlar, tug‘ilgan kun, mehmon',
  'do‘kon va xarid: narx, pul, meva-sabzavot, kiyim',
  'transport va yo‘l: poyezd, avtobus, bekat, yo‘nalish',
  'ob-havo va fasllar: yomg‘ir, qor, issiq, sovuq',
  'ish va idora: kompaniya, yig‘ilish, telefon, xat',
  'salomatlik: kasalxona, shifokor, dori, dam olish',
  'sayohat va dam olish: mehmonxona, foto, tog‘, dengiz',
  'shahar va joylashuv: bank, pochta, kutubxona, park',
  'ovqat va restoran: menyu, ichimlik, ta’m, buyurtma',
  'vaqt va reja: soat, hafta kunlari, uchrashuv, kechikish',
  'sport va sevimli mashg‘ulot: futbol, musiqa, suzish, kino',
  'uy va buyumlar: xona, deraza, stol, kalit, elektr',
  'ob’ektlar va tabiat: hayvonlar, gullar, daryo, osmon',
];
