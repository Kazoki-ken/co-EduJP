import prisma from '../lib/prisma';

/**
 * "Tekin davr" — the free launch period of the 1.0.3 app release.
 *
 * While the `free_launch` site configuration is on, the features that used to
 * be Premium-only (Blok jumboq, JLPT, card images, profile pictures and covers,
 * sharing) are open to every account. The numeric free limits (topics, words per
 * topic, saved words, daily TTS) and the AI gate are NOT lifted by this switch:
 * they keep their own settings.
 *
 * The 1.0.3 app hides every Premium screen, so the switch must stay on for as
 * long as that version is in use; turning it off sends learners into limits
 * the app has no way to explain. The flag lives in the database (admin panel →
 * Sozlamalar) so it can be flipped without a deploy.
 */
export const FREE_LAUNCH_KEY = 'free_launch';

const TRUTHY = new Set(['1', 'on', 'true', 'yes', 'ha', 'enabled']);

/** Values the admin panel may store for "on". */
export const isFreeLaunchValueOn = (value: string | undefined | null): boolean =>
  !!value && TRUTHY.has(value.trim().toLowerCase());

// The flag changes by hand; a few seconds of staleness saves a query per gate.
const CACHE_TTL_MS = 5_000;
let cache: { on: boolean; readAt: number } | null = null;

export const isFreeLaunch = async (): Promise<boolean> => {
  if (cache && Date.now() - cache.readAt < CACHE_TTL_MS) return cache.on;
  try {
    const row = await prisma.siteConfiguration.findUnique({ where: { key: FREE_LAUNCH_KEY } });
    const on = isFreeLaunchValueOn(row?.value);
    cache = { on, readAt: Date.now() };
    return on;
  } catch {
    // A database hiccup keeps the last known answer, or the paid behaviour.
    return cache?.on ?? false;
  }
};

/** Called by the admin config writer so a toggle takes effect immediately. */
export const invalidateFreeLaunchCache = (): void => {
  cache = null;
};

/** Premium-only features are open to a paying user, or to everyone in the free period. */
export const premiumFeaturesOpen = async (isPremium: boolean): Promise<boolean> =>
  isPremium || isFreeLaunch();
