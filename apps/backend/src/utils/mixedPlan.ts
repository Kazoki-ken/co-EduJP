/**
 * Round plan for the MIXED game — the combined review mode.
 *
 * A run has up to MIXED_ROUNDS rounds and each round is randomly one of
 * TEST, MATCH or WRITE. The plan is built HERE, on the server, and derived
 * purely from the session's word list, so:
 *
 *   - the client is told what to render, but cannot choose it;
 *   - `submitSession` rebuilds the identical plan from `session.wordIds` at
 *     grading time without needing a new database column;
 *   - a word is never asked in both directions inside one run, because the
 *     pool is split into a "write" bucket and an "everything else" bucket
 *     before any round is dealt.
 *
 * That last point matters: grading merges every answer for a word, so a word
 * that appeared once as WRITE (type the Japanese) and once as TEST (pick the
 * meaning) could never be marked correct in both.
 */

// ─── Shape of a run ───────────────────────────────────────────────────────────

/** Maximum rounds; smaller saved-word pools produce shorter runs. */
export const MIXED_ROUNDS = 20;

/** Pairs dealt into a MATCH round when the pool is big enough. */
export const MATCH_ROUND_PAIRS = 4;

/** Maximum matching rounds in either an ordinary mixed run or SRS review. */
export const MAX_MATCH_ROUNDS = 3;

/** Below this a MATCH round has nothing to match, so it becomes a TEST round. */
const MIN_MATCH_PAIRS = 2;

/** How many saved words to pull for a run. Cycled if the learner has fewer. */
export const MIXED_POOL_TARGET = 20;

/** Roughly a third of the pool is reserved for WRITE rounds. */
const WRITE_BUCKET_RATIO = 1 / 3;

export type MixedRoundKind = 'TEST' | 'MATCH' | 'WRITE';

export interface MixedRound {
  /** 0-based position in the run. */
  index: number;
  kind: MixedRoundKind;
  /** One word for TEST/WRITE, several for MATCH. */
  wordIds: string[];
}

export interface MixedPlan {
  rounds: MixedRound[];
  /** Words dealt into WRITE rounds — these grade as `toJapanese`. */
  writeWordIds: string[];
}

// ─── Seeded RNG ───────────────────────────────────────────────────────────────
// Deterministic so the plan can be rebuilt at submit time. The seed is the word
// list itself, which the server already shuffled when it built the session.

const hashSeed = (value: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

/** mulberry32 — small, fast, good enough for dealing rounds. */
const seededRandom = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const shuffled = <T>(items: T[], rand: () => number): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
};

// ─── Plan construction ────────────────────────────────────────────────────────

/**
 * Builds the round plan for a session's word pool.
 *
 * Buckets are consumed with a wrapping cursor, so a short pool simply repeats
 * words across rounds. The number of rounds is capped by the saved-word pool
 * size and by MIXED_ROUNDS, so six saved words produce six rounds.
 */
export const buildMixedPlan = (wordIds: string[]): MixedPlan => {
  if (wordIds.length === 0) return { rounds: [], writeWordIds: [] };

  const rand = seededRandom(hashSeed(wordIds.join('|')));
  const pool = shuffled(wordIds, rand);

  // Split before dealing so no word can land in both direction classes.
  const writeCount =
    pool.length < 2 ? 0 : Math.max(1, Math.round(pool.length * WRITE_BUCKET_RATIO));
  const writeWords = pool.slice(0, writeCount);
  const otherWords = pool.slice(writeCount);

  const matchSize = Math.min(MATCH_ROUND_PAIRS, otherWords.length);
  const canMatch = matchSize >= MIN_MATCH_PAIRS;
  const canWrite = writeWords.length > 0;

  let writeCursor = 0;
  let otherCursor = 0;

  /** Takes `count` consecutive, distinct words from a bucket, wrapping around. */
  const take = (bucket: string[], cursor: number, count: number): [string[], number] => {
    const picked: string[] = [];
    let next = cursor;
    for (let i = 0; i < count; i++) {
      picked.push(bucket[next % bucket.length]!);
      next++;
    }
    return [picked, next % bucket.length];
  };

  const rounds: MixedRound[] = [];
  let matchRounds = 0;

  for (let index = 0; index < Math.min(MIXED_ROUNDS, wordIds.length); index++) {
    const roll = rand();
    let kind: MixedRoundKind = roll < 1 / 3 ? 'TEST' : roll < 2 / 3 ? 'MATCH' : 'WRITE';

    // Fall back to TEST when the pool cannot support the drawn kind.
    if (kind === 'MATCH' && (!canMatch || matchRounds >= MAX_MATCH_ROUNDS || rounds.at(-1)?.kind === 'MATCH')) kind = canWrite && rand() < 0.5 ? 'WRITE' : 'TEST';
    if (kind === 'WRITE' && !canWrite) kind = 'TEST';
    if (kind === 'MATCH') matchRounds++;

    if (kind === 'WRITE') {
      const [picked, next] = take(writeWords, writeCursor, 1);
      writeCursor = next;
      rounds.push({ index, kind, wordIds: picked });
      continue;
    }

    if (kind === 'MATCH') {
      // Small pools otherwise repeat the identical four-card group each time.
      const count = otherWords.length > MIN_MATCH_PAIRS ? MIN_MATCH_PAIRS + Math.floor(rand() * (matchSize - MIN_MATCH_PAIRS + 1)) : matchSize;
      let picked = shuffled(otherWords, rand).slice(0, count);
      const previous = [...rounds].reverse().find(round => round.kind === 'MATCH');
      if (previous && picked.length === previous.wordIds.length && picked.every(id => previous.wordIds.includes(id)) && otherWords.length > MIN_MATCH_PAIRS) {
        picked = shuffled(otherWords, rand).slice(0, count === MIN_MATCH_PAIRS ? Math.min(MIN_MATCH_PAIRS + 1, otherWords.length) : MIN_MATCH_PAIRS);
      }
      rounds.push({ index, kind, wordIds: picked });
      continue;
    }

    const count = 1;
    const [picked, next] = take(otherWords, otherCursor, count);
    otherCursor = next;
    rounds.push({ index, kind, wordIds: picked });
  }

  return { rounds, writeWordIds: writeWords };
};

/**
 * The distinct words a plan actually asks about.
 *
 * This — not the whole pool — is the denominator for accuracy: the session may
 * carry 40 words while a 20-round run only reaches half of them.
 */
export const askedWordIds = (plan: MixedPlan): Set<string> =>
  new Set(plan.rounds.flatMap((r) => r.wordIds));

/**
 * Every due word has one scored recall question. Optional matching warms up
 * those same words and never replaces their TEST questions.
 */
export const buildReviewPlan = (wordIds: string[]): MixedPlan => {
  if (wordIds.length === 0) return { rounds: [], writeWordIds: [] };

  const rand = seededRandom(hashSeed(`review|${wordIds.join('|')}`));
  const pool = shuffled(wordIds, rand);
  const rounds: MixedRound[] = [];
  const writeWordIds: string[] = [];
  let cursor = 0;
  let matchRounds = 0;

  while (cursor < pool.length) {
    const remaining = pool.length - cursor;
    const roll = rand();

    if (remaining >= MIN_MATCH_PAIRS && roll < 1 / 3 && matchRounds < MAX_MATCH_ROUNDS && rounds.length + remaining + 1 <= MIXED_ROUNDS) {
      const count = Math.min(MATCH_ROUND_PAIRS, remaining);
      rounds.push({
        index: rounds.length,
        kind: 'MATCH',
        wordIds: pool.slice(cursor, cursor + count),
      });
      // Matching does not update SRS: every word in it must also be recalled.
      for (const wordId of pool.slice(cursor, cursor + count)) {
        rounds.push({ index: rounds.length, kind: 'TEST', wordIds: [wordId] });
      }
      cursor += count;
      matchRounds++;
      continue;
    }

    const wordId = pool[cursor]!;
    const kind: MixedRoundKind = roll < 2 / 3 ? 'TEST' : 'WRITE';
    if (kind === 'WRITE') writeWordIds.push(wordId);
    rounds.push({ index: rounds.length, kind, wordIds: [wordId] });
    cursor++;
  }

  return { rounds, writeWordIds };
};
