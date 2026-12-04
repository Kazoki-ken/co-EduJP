import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { GrantSource, Prisma, Tier } from '@prisma/client';
import { isFreeLaunch, premiumFeaturesOpen } from './free-launch.service';

/**
 * What a user is allowed to do, and how much of it they have used today.
 *
 * Every quota check in the app goes through this module. Two rules keep it
 * honest:
 *
 *   1. The tier is read from the database on each check, never from the JWT.
 *      A token minted before an upgrade (or before an expiry) would otherwise
 *      keep granting the old tier for its whole 15-minute life.
 *   2. Limits are read from SiteConfiguration with the constants below as
 *      fallbacks, so pricing and quotas can be tuned from the admin panel
 *      without a deploy.
 */

// ─── Limit shape ──────────────────────────────────────────────────────────────

export interface TierLimits {
  /** Game sessions per day. `null` = unlimited. */
  dailyGames: number | null;
  /** AI chat messages per day. `null` = unlimited. */
  dailyAiMessages: number | null;
  /** Topics the user may own in their personal library. `null` = unlimited. */
  maxTopics: number | null;
  /** Words allowed inside one of their topics. `null` = unlimited. */
  maxWordsPerTopic: number | null;
  /**
   * Total saved (SRS) words. `null` = unlimited.
   *
   * A soft ceiling: high enough that a casual learner never meets it, low
   * enough that someone building a serious deck does. Saving is what feeds the
   * review queue, so this is set generously on purpose — the point is not to
   * ration studying.
   */
  maxSavedWords: number | null;
  /** Pronunciation (TTS) plays per day. `null` = unlimited. */
  dailyTts: number | null;
  /** Whether they may publish a book or topic for other learners. */
  canShare: boolean;
}

/**
 * Defaults, used when the matching SiteConfiguration row is absent.
 *
 * SRS review is deliberately absent from this table: the review flow is the
 * product's core loop and is never rationed. A learner who cannot finish
 * today's review loses their streak and does not come back — that costs more
 * than the subscription is worth.
 */
export const DEFAULT_LIMITS: Record<Tier, TierLimits> = {
  // Learning games are free and unlimited; the arcade games are gated by plan
  // instead (game-access.service.ts). Sensei AI is Premium-only (ai/service.ts).
  FREE: {
    dailyGames: null,
    dailyAiMessages: 0,
    maxTopics: 3,
    maxWordsPerTopic: 50,
    maxSavedWords: 500,
    dailyTts: 50,
    canShare: false,
  },
  PREMIUM: {
    dailyGames: null,
    dailyAiMessages: 100,
    maxTopics: 30,
    maxWordsPerTopic: 200,
    maxSavedWords: null,
    dailyTts: null,
    canShare: true,
  },
};

/** SiteConfiguration keys, one per tier/limit pair. */
const configKey = (tier: Tier, limit: keyof TierLimits): string =>
  `limit_${tier.toLowerCase()}_${limit}`;

/**
 * Parses a stored config value.
 *
 * An empty string or the literal "unlimited" means no cap, which is how an
 * admin expresses "unlimited" in a text field. A value that is not a number is
 * ignored rather than treated as 0, so a typo cannot lock everyone out.
 */
const parseNumeric = (raw: string | undefined, fallback: number | null): number | null => {
  if (raw === undefined) return fallback;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === '' || trimmed === 'unlimited' || trimmed === 'cheksiz') return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return Math.floor(parsed);
};

const parseBool = (raw: string | undefined, fallback: boolean): boolean => {
  if (raw === undefined) return fallback;
  const trimmed = raw.trim().toLowerCase();
  if (['true', '1', 'yes', 'ha'].includes(trimmed)) return true;
  if (['false', '0', 'no', "yo'q", 'yoq'].includes(trimmed)) return false;
  return fallback;
};

/** Reads the effective limits for a tier, config overriding the defaults. */
export const getLimits = async (tier: Tier): Promise<TierLimits> => {
  const defaults = DEFAULT_LIMITS[tier];

  let overrides = new Map<string, string>();
  try {
    const rows = await prisma.siteConfiguration.findMany({
      where: { key: { startsWith: `limit_${tier.toLowerCase()}_` } },
    });
    overrides = new Map(rows.map((r) => [r.key, r.value]));
  } catch {
    // Config lookup failed — the defaults above are a safe answer.
    return defaults;
  }

  const get = (limit: keyof TierLimits) => overrides.get(configKey(tier, limit));

  return {
    dailyGames: parseNumeric(get('dailyGames'), defaults.dailyGames),
    dailyAiMessages: parseNumeric(get('dailyAiMessages'), defaults.dailyAiMessages),
    maxTopics: parseNumeric(get('maxTopics'), defaults.maxTopics),
    maxWordsPerTopic: parseNumeric(get('maxWordsPerTopic'), defaults.maxWordsPerTopic),
    maxSavedWords: parseNumeric(get('maxSavedWords'), defaults.maxSavedWords),
    dailyTts: parseNumeric(get('dailyTts'), defaults.dailyTts),
    // Sharing is one of the features "Tekin davr" opens to the free tier.
    canShare: parseBool(get('canShare'), defaults.canShare) || (tier === 'FREE' && await isFreeLaunch()),
  };
};

// ─── Effective tier ───────────────────────────────────────────────────────────

/**
 * The tier a user actually holds right now.
 *
 * A lapsed `premiumUntil` reads as FREE immediately, without waiting for the
 * nightly downgrade job — the cron only tidies the stored column so admin
 * listings stay truthful.
 */
export const effectiveTier = (user: {
  tier: Tier;
  premiumUntil: Date | null;
}): Tier => {
  if (user.tier === 'FREE') return 'FREE';
  if (user.premiumUntil === null) return user.tier; // lifetime
  return user.premiumUntil > new Date() ? user.tier : 'FREE';
};

// ─── Daily rollover ───────────────────────────────────────────────────────────

/**
 * The local calendar day, as a whole number, for a UTC instant.
 *
 * `timezoneOffsetMinutes` is what `Date.prototype.getTimezoneOffset()` returns
 * on the client (minutes WEST of UTC, so Tashkent is -300) and arrives on the
 * `x-timezone-offset` header. Same convention as streak.service.
 */
const localDay = (at: Date, timezoneOffsetMinutes: number): number =>
  Math.floor((at.getTime() - timezoneOffsetMinutes * 60 * 1000) / (24 * 60 * 60 * 1000));

/**
 * Browser offsets are hints until a profile stores one. Keep them inside the
 * real-world UTC-14..UTC+14 range; a forged extreme value must not move the
 * quota calendar by weeks.
 */
export const normalizeTimezoneOffset = (value: number): number =>
  Number.isInteger(value) && value >= -840 && value <= 840 ? value : 0;

/** True when the stored quota counters belong to an earlier local day. */
const quotaIsStale = (
  quotaDate: Date | null,
  timezoneOffsetMinutes: number,
  now = new Date(),
): boolean => {
  if (!quotaDate) return true;
  return localDay(quotaDate, timezoneOffsetMinutes) < localDay(now, timezoneOffsetMinutes);
};

/**
 * A timezone change is safe only while both offsets still name the same
 * calendar day. This lets a learner travel without letting a forged header
 * manufacture an early quota reset.
 */
export const quotaTimezoneFor = (
  storedOffset: number | null,
  requestedOffset: number,
  now = new Date(),
): number => {
  const requested = normalizeTimezoneOffset(requestedOffset);
  if (storedOffset === null) return requested;

  const stored = normalizeTimezoneOffset(storedOffset);
  return localDay(now, stored) === localDay(now, requested) ? requested : stored;
};

export interface Entitlements {
  tier: Tier;
  /** null when the grant is lifetime or the user is on the free tier. */
  premiumUntil: Date | null;
  isPremium: boolean;
  /**
   * Premium-only features (Blok jumboq, JLPT, card images, profile pictures)
   * are usable: a paying user, or anyone during "Tekin davr" (free-launch.service).
   */
  featuresOpen: boolean;
  limits: TierLimits;
  /** Trusted offset used to decide when this quota day rolls over. */
  quotaTimezoneOffset: number;
  usage: {
    gamesToday: number;
    aiMessagesToday: number;
    ttsToday: number;
    topics: number;
    savedWords: number;
  };
}

/**
 * Full entitlement snapshot — tier, limits and today's usage.
 *
 * Stale counters are reported as zero rather than written back, so a plain read
 * never mutates. The reset is persisted by the consume* helpers below, at the
 * moment the allowance is actually spent.
 */
export const getEntitlements = async (
  userId: string,
  timezoneOffsetMinutes = 0,
): Promise<Entitlements> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      tier: true,
      premiumUntil: true,
      profile: {
        select: {
          dailyGameCount: true,
          dailyAiCount: true,
          dailyTtsCount: true,
          quotaDate: true,
          quotaTimezoneOffset: true,
        },
      },
      _count: { select: { topics: true, savedWords: true } },
    },
  });

  if (!user) throw createError('Foydalanuvchi topilmadi.', 404);

  const tier = effectiveTier(user);
  const limits = await getLimits(tier);
  const quotaTimezoneOffset = quotaTimezoneFor(
    user.profile?.quotaTimezoneOffset ?? null,
    timezoneOffsetMinutes,
  );
  const stale = quotaIsStale(user.profile?.quotaDate ?? null, quotaTimezoneOffset);

  return {
    tier,
    premiumUntil: tier === 'FREE' ? null : user.premiumUntil,
    isPremium: tier !== 'FREE',
    featuresOpen: await premiumFeaturesOpen(tier !== 'FREE'),
    limits,
    quotaTimezoneOffset,
    usage: {
      gamesToday: stale ? 0 : (user.profile?.dailyGameCount ?? 0),
      aiMessagesToday: stale ? 0 : (user.profile?.dailyAiCount ?? 0),
      ttsToday: stale ? 0 : (user.profile?.dailyTtsCount ?? 0),
      topics: user._count.topics,
      savedWords: user._count.savedWords,
    },
  };
};

// ─── Quota guards ─────────────────────────────────────────────────────────────

/**
 * HTTP 402 Payment Required is used for every quota rejection.
 *
 * It is distinct from the 403 an unauthorised action returns, so the frontend
 * can tell "you may not do this at all" apart from "you have used up today's
 * free allowance" and show the upgrade screen only for the latter.
 */
export const QUOTA_STATUS = 402;

const quotaError = (message: string) => createError(message, QUOTA_STATUS);

/**
 * The Premium upsell appended to a limit message. The 1.0.3 app has no Premium
 * to offer, so during "Tekin davr" a limit only says when it renews.
 */
const premiumTip = async (premiumText: string, freeText = ''): Promise<string> =>
  (await isFreeLaunch()) ? freeText : premiumText;

/**
 * Checks a daily allowance and spends one unit of it in a single write.
 *
 * Counting on *use* rather than on completion is deliberate: a game is
 * generated first and submitted later, and only the generate step is
 * guaranteed to happen — a client that never submits would otherwise get
 * unlimited free sessions.
 *
 * The rollover happens here too, so the counters correct themselves the first
 * time they are touched on a new local day, with no cron involved.
 */
type QuotaTransaction = Pick<
  Prisma.TransactionClient,
  'user' | 'profile' | '$queryRaw'
>;

const consumeDaily = async (
  db: QuotaTransaction,
  userId: string,
  field: 'dailyGameCount' | 'dailyAiCount' | 'dailyTtsCount',
  limit: number | null,
  timezoneOffsetMinutes: number,
  onExceeded: (limit: number) => never,
): Promise<void> => {
  // The lock is held until the caller's transaction commits. Concurrent quota
  // spends for one learner therefore cannot observe the same old counter.
  await db.$queryRaw`
    SELECT "id"
    FROM "profiles"
    WHERE "user_id" = ${userId}
    FOR UPDATE
  `;

  const profile = await db.profile.findUnique({
    where: { userId },
    select: {
      dailyGameCount: true,
      dailyAiCount: true,
      dailyTtsCount: true,
      quotaDate: true,
      quotaTimezoneOffset: true,
    },
  });
  if (!profile) throw createError('Profil topilmadi.', 404);

  const now = new Date();
  const quotaTimezoneOffset = quotaTimezoneFor(
    profile.quotaTimezoneOffset,
    timezoneOffsetMinutes,
    now,
  );
  const stale = quotaIsStale(profile.quotaDate, quotaTimezoneOffset, now);
  const used = stale ? 0 : profile[field];

  if (limit !== null && used >= limit) onExceeded(limit);

  await db.profile.update({
    where: { userId },
    data: stale
      ? {
          // First activity of a new day — reset every counter together so they
          // always describe the same day.
          quotaDate: now,
          quotaTimezoneOffset,
          dailyGameCount: field === 'dailyGameCount' ? 1 : 0,
          dailyAiCount: field === 'dailyAiCount' ? 1 : 0,
          dailyTtsCount: field === 'dailyTtsCount' ? 1 : 0,
        }
      : {
          [field]: { increment: 1 },
          ...(profile.quotaTimezoneOffset !== quotaTimezoneOffset && {
            quotaTimezoneOffset,
          }),
        },
  });
};

const consumeWithTransaction = async (
  transaction: QuotaTransaction | undefined,
  action: (db: QuotaTransaction) => Promise<void>,
): Promise<void> => {
  if (transaction) return action(transaction);
  await prisma.$transaction((tx) => action(tx));
};

/**
 * Spends one game from today's allowance, or rejects with 402.
 *
 * Called when a session is generated, not when it is submitted.
 */
export const consumeGameQuota = async (
  userId: string,
  timezoneOffsetMinutes = 0,
  transaction?: QuotaTransaction,
): Promise<void> => {
  await consumeWithTransaction(transaction, async (db) => {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { tier: true, premiumUntil: true },
    });
    if (!user) throw createError('Foydalanuvchi topilmadi.', 404);

    const limits = await getLimits(effectiveTier(user));
    const gameTip = await premiumTip("Ertaga yangilanadi yoki Premium bilan cheksiz o'ynang. ", 'Ertaga yangilanadi. ');
    await consumeDaily(
      db,
      userId,
      'dailyGameCount',
      limits.dailyGames,
      timezoneOffsetMinutes,
      (n) => {
        throw quotaError(
          `Bugungi bepul o'yin limiti tugadi (${n} ta). ` +
            gameTip +
            'Takrorlash (SRS) esa har doim cheksiz.',
        );
      },
    );
  });
};

/** Spends one AI message from today's allowance, or rejects with 402. */
export const consumeChatQuota = async (
  userId: string,
  timezoneOffsetMinutes = 0,
  transaction?: QuotaTransaction,
): Promise<void> => {
  await consumeWithTransaction(transaction, async (db) => {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { tier: true, premiumUntil: true },
    });
    if (!user) throw createError('Foydalanuvchi topilmadi.', 404);

    const limits = await getLimits(effectiveTier(user));
    const aiTip = await premiumTip("Ertaga yangilanadi yoki Premiumga o'ting.", 'Ertaga yangilanadi.');
    await consumeDaily(
      db,
      userId,
      'dailyAiCount',
      limits.dailyAiMessages,
      timezoneOffsetMinutes,
      (n) => {
        throw quotaError(
          `Bugungi AI suhbat limiti tugadi (${n} ta xabar). ` +
            aiTip,
        );
      },
    );
  });
};

/**
 * Spends one pronunciation play, or rejects with 402.
 *
 * Anonymous listeners are not counted at all — the dictionary is public and the
 * IP rate limiter already covers it. Only signed-in accounts have a tier.
 */
export const consumeTtsQuota = async (
  userId: string,
  timezoneOffsetMinutes = 0,
): Promise<void> => {
  await consumeWithTransaction(undefined, async (db) => {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { tier: true, premiumUntil: true },
    });
    if (!user) throw createError('Foydalanuvchi topilmadi.', 404);

    const limits = await getLimits(effectiveTier(user));
    const ttsTip = await premiumTip('Ertaga yangilanadi yoki Premium bilan cheksiz eshiting.', 'Ertaga yangilanadi.');
    await consumeDaily(
      db,
      userId,
      'dailyTtsCount',
      limits.dailyTts,
      timezoneOffsetMinutes,
      (n) => {
        throw quotaError(
          `Bugungi talaffuz limiti tugadi (${n} ta). ` +
            ttsTip,
        );
      },
    );
  });
};

/** Tier limits without loading unrelated daily counters or content counts. */
const limitsForUser = async (userId: string): Promise<TierLimits> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { tier: true, premiumUntil: true },
  });
  if (!user) throw createError('Foydalanuvchi topilmadi.', 404);
  return getLimits(effectiveTier(user));
};

/**
 * Throws when saving one more word would pass the tier's ceiling.
 *
 * `adding` is how many words the action would save at once — saving a whole
 * topic can add dozens, and checking one at a time would let a batch slip past
 * the limit.
 */
export const assertCanSaveWords = async (userId: string, adding = 1): Promise<void> => {
  const [limits, savedWords] = await Promise.all([
    limitsForUser(userId),
    prisma.savedWord.count({ where: { userId } }),
  ]);
  if (limits.maxSavedWords === null) return;

  if (savedWords + adding > limits.maxSavedWords) {
    const room = Math.max(0, limits.maxSavedWords - savedWords);
    const premium = await getLimits('PREMIUM');
    throw quotaError(
      `Saqlangan so'zlar chegarasi (${limits.maxSavedWords} ta) to'ldi` +
        (adding > 1 ? ` — buning uchun yana ${adding} ta joy kerak, ${room} ta bo'sh.` : '.') +
        await premiumTip(premium.maxSavedWords === null
          ? " Premium bilan cheksiz so'z saqlaysiz."
          : ` Premium bilan ${premium.maxSavedWords} tagacha so'z saqlaysiz.`),
    );
  }
};

/** Throws when creating one more topic would exceed the tier's allowance. */
export const assertCanCreateTopic = async (userId: string): Promise<void> => {
  const [limits, topics] = await Promise.all([
    limitsForUser(userId),
    prisma.topic.count({ where: { authorId: userId } }),
  ]);
  if (limits.maxTopics === null) return;

  if (topics >= limits.maxTopics) {
    const premium = await getLimits('PREMIUM');
    throw quotaError(
      `Mavzular soni chegarasiga yetdingiz (${limits.maxTopics} ta). ` +
        await premiumTip(premium.maxTopics === null ? 'Premium bilan cheksiz mavzu yaratasiz.' : `Premium bilan ${premium.maxTopics} tagacha mavzu yaratasiz.`),
    );
  }
};

/** Throws when a topic is already at its tier's word ceiling. */
export const assertCanAddWord = async (userId: string, topicId: string): Promise<void> => {
  const limits = await limitsForUser(userId);
  if (limits.maxWordsPerTopic === null) return;

  const count = await prisma.wordTopic.count({ where: { topicId } });
  if (count >= limits.maxWordsPerTopic) {
    const premium = await getLimits('PREMIUM');
    throw quotaError(
      `Bu mavzuda so'zlar chegarasiga yetdingiz (${limits.maxWordsPerTopic} ta). ` +
        await premiumTip(premium.maxWordsPerTopic === null ? 'Premium bilan mavzuga cheksiz so‘z sig‘adi.' : `Premium bilan mavzuga ${premium.maxWordsPerTopic} tagacha so‘z sig‘adi.`),
    );
  }
};

/** Throws when a free user tries to publish a book or topic. */
export const assertCanShare = async (userId: string): Promise<void> => {
  const limits = await limitsForUser(userId);
  if (!limits.canShare) {
    throw quotaError(
      "Materialni ommaga ochish Premium imkoniyati. Yopiq mavzular bepul va cheksiz.",
    );
  }
};

// ─── Granting ─────────────────────────────────────────────────────────────────

export interface GrantOptions {
  userId: string;
  /** Whole months to add. Omit (or 0) for a lifetime grant. */
  months?: number;
  /** Defaults to ADMIN. Typed from the schema so a new source cannot be missed. */
  source?: GrantSource;
  amount?: number | null;
  externalId?: string | null;
  note?: string | null;
  grantedById?: string | null;
}

/**
 * Gives a user premium and writes the matching ledger row.
 *
 * Renewals extend from whichever is later — the current expiry or now — so
 * paying again a week early adds a month rather than throwing one away. A
 * lifetime grant clears the expiry entirely and can never be shortened by a
 * later monthly one.
 */
type PremiumGrantTransaction = Pick<Prisma.TransactionClient, 'user' | 'premiumGrant'>;

/**
 * The transactional half of `grantPremium`.
 *
 * Payment approval already owns a transaction, so it calls this helper to keep
 * the user's entitlement and its ledger entry in the same atomic operation as
 * the payment state change. Other callers use `grantPremium` below.
 */
export const grantPremiumInTransaction = async (
  tx: PremiumGrantTransaction,
  opts: GrantOptions,
) => {
  const user = await tx.user.findUnique({
    where: { id: opts.userId },
    select: { id: true, tier: true, premiumUntil: true },
  });
  if (!user) throw createError('Foydalanuvchi topilmadi', 404);

  const isLifetime = !opts.months || opts.months <= 0;
  const alreadyLifetime = user.tier !== 'FREE' && user.premiumUntil === null;

  let expiresAt: Date | null = null;
  if (!isLifetime && !alreadyLifetime) {
    const now = new Date();
    const base =
      user.premiumUntil && user.premiumUntil > now ? new Date(user.premiumUntil) : now;
    base.setMonth(base.getMonth() + opts.months!);
    expiresAt = base;
  }

  const updated = await tx.user.update({
    where: { id: opts.userId },
    data: { tier: 'PREMIUM', premiumUntil: expiresAt },
    select: { id: true, username: true, tier: true, premiumUntil: true },
  });
  const grant = await tx.premiumGrant.create({
    data: {
      userId: opts.userId,
      tier: 'PREMIUM',
      expiresAt,
      source: opts.source ?? 'ADMIN',
      amount: opts.amount ?? null,
      externalId: opts.externalId ?? null,
      note: opts.note ?? null,
      grantedById: opts.grantedById ?? null,
    },
  });

  return { user: updated, grant };
};

export const grantPremium = async (opts: GrantOptions) =>
  prisma.$transaction((tx) => grantPremiumInTransaction(tx, opts));

/** Drops a user back to FREE and marks their open grants revoked. */
export const revokePremium = async (userId: string) => {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) throw createError('Foydalanuvchi topilmadi', 404);

  const [updated] = await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { tier: 'FREE', premiumUntil: null },
      select: { id: true, username: true, tier: true, premiumUntil: true },
    }),
    prisma.premiumGrant.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  return updated;
};

/** The grant history for one user, newest first. */
export const listGrants = async (userId: string) =>
  prisma.premiumGrant.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: { grantedBy: { select: { id: true, username: true } } },
  });

/**
 * Moves everyone whose subscription has lapsed back to FREE.
 *
 * Purely bookkeeping — `effectiveTier` already treats a past date as free, so
 * a missed run never hands out unpaid access.
 */
export const expireLapsedPremium = async (): Promise<number> => {
  const { count } = await prisma.user.updateMany({
    where: { tier: { not: 'FREE' }, premiumUntil: { not: null, lt: new Date() } },
    data: { tier: 'FREE', premiumUntil: null },
  });
  return count;
};
