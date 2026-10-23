import prisma from '../lib/prisma';
import { Profile } from '@prisma/client';

/**
 * Checks if the user's streak is broken or if daily counts need resetting based on lastGameDate.
 * This is called on loginUser and getMe (profile fetch).
 *
 * Rules:
 *  - If lastGameDate is null -> streak is 0, no resets needed.
 *  - If currentLocalDay === lastGameLocalDay -> they already played today, streak preserved.
 *  - If currentLocalDay === lastGameLocalDay + 1 -> it's a new day, they haven't played yet today but played yesterday.
 *    Streak is preserved (waiting for today's task completion). If their daily counts aren't reset yet, reset them.
 *  - If currentLocalDay > lastGameLocalDay + 1 -> they missed yesterday completely. Streak resets to 0!
 *    Daily counts reset to 0.
 */
export const syncStreakAndDailyCounts = async (
  userId: string,
  timezoneOffsetMinutes: number = 0,
): Promise<Profile | null> => {
  const now = new Date();

  const profile = await prisma.profile.findUnique({
    where: { userId },
  });

  if (!profile) {
    return null;
  }

  const currentLocalDay = Math.floor(
    (now.getTime() - timezoneOffsetMinutes * 60 * 1000) / (24 * 60 * 60 * 1000)
  );

  let newStreak = profile.streak;
  let shouldResetDaily = false;
  let shouldUpdate = false;

  if (profile.lastGameDate) {
    const lastGameLocalDay = Math.floor(
      (new Date(profile.lastGameDate).getTime() - timezoneOffsetMinutes * 60 * 1000) / (24 * 60 * 60 * 1000)
    );

    if (currentLocalDay === lastGameLocalDay) {
      // Already active today, nothing to change
    } else if (currentLocalDay === lastGameLocalDay + 1) {
      // New day, consecutive streak is still active (waiting for today's game).
      // We only reset daily counts if they are not already 0.
      if (profile.dailyTestCount > 0 || profile.dailyMatchCount > 0 || profile.dailyWriteCount > 0) {
        shouldResetDaily = true;
        shouldUpdate = true;
      }
    } else {
      // Gap day — missed yesterday. Streak resets to 0!
      newStreak = 0;
      shouldResetDaily = true;
      shouldUpdate = true;
    }
  } else {
    // Never played a game — streak must be 0.
    if (profile.streak > 0) {
      newStreak = 0;
      shouldUpdate = true;
    }
    if (profile.dailyTestCount > 0 || profile.dailyMatchCount > 0 || profile.dailyWriteCount > 0) {
      shouldResetDaily = true;
      shouldUpdate = true;
    }
  }

  if (shouldUpdate) {
    return await prisma.profile.update({
      where: { userId },
      data: {
        streak: newStreak,
        lastLoginDate: now,
        ...(shouldResetDaily && {
          dailyTestCount: 0,
          dailyMatchCount: 0,
          dailyWriteCount: 0,
        }),
      },
    });
  }

  // Still update lastLoginDate on every login/profile fetch to keep it accurate
  return await prisma.profile.update({
    where: { userId },
    data: { lastLoginDate: now },
  });
};

/**
 * Backwards compatible wrapper for login services.
 */
export const updateStreakOnLogin = async (
  userId: string,
  profile: Profile | null,
  timezoneOffsetMinutes: number = 0,
): Promise<Profile> => {
  const updated = await syncStreakAndDailyCounts(userId, timezoneOffsetMinutes);
  if (!updated) {
    throw new Error('Profil topilmadi.');
  }
  return updated;
};

const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Midnight at the start of yesterday in Tashkent, as an instant. */
export const startOfYesterdayTashkent = (now: Date = new Date()): Date =>
  new Date((Math.floor((now.getTime() + TASHKENT_OFFSET_MS) / DAY_MS) - 1) * DAY_MS - TASHKENT_OFFSET_MS);

/**
 * The sync above only runs when a learner opens the app, so someone who
 * stopped coming kept "1 kun" for weeks — in the leaderboard, on their public
 * profile and on a phone that was left open in the background. This hourly
 * sweep zeroes every streak whose last game was before yesterday (Tashkent
 * time), so the stored number is right without anyone logging in.
 */
export const resetBrokenStreaks = async (now: Date = new Date()): Promise<number> => {
  const { count } = await prisma.profile.updateMany({
    where: {
      streak: { gt: 0 },
      OR: [{ lastGameDate: null }, { lastGameDate: { lt: startOfYesterdayTashkent(now) } }],
    },
    data: { streak: 0 },
  });
  return count;
};

const localDay = (date: Date, timezoneOffsetMinutes: number) =>
  Math.floor((date.getTime() - timezoneOffsetMinutes * 60 * 1000) / DAY_MS);

/**
 * The streak after studying at `now`: the same day keeps it, the next day
 * adds one, a gap starts over at 1. Games, JLPT tests and video lessons all
 * count as a study day.
 */
export const streakAfterStudy = (
  profile: { streak: number; lastGameDate: Date | null },
  now: Date,
  timezoneOffsetMinutes: number,
): { streak: number; newDay: boolean } => {
  if (!profile.lastGameDate) return { streak: 1, newDay: true };
  const today = localDay(now, timezoneOffsetMinutes);
  const last = localDay(new Date(profile.lastGameDate), timezoneOffsetMinutes);
  if (today === last) return { streak: Math.max(profile.streak, 1), newDay: false };
  if (today === last + 1) return { streak: profile.streak + 1, newDay: true };
  return { streak: 1, newDay: true };
};

/**
 * Marks today as a study day outside the games (a finished JLPT test, a
 * watched video lesson, a course exam). Never throws: a streak hiccup must not
 * fail the lesson itself.
 */
export const recordStudyDay = async (userId: string, timezoneOffsetMinutes = 0): Promise<void> => {
  try {
    const profile = await prisma.profile.findUnique({ where: { userId }, select: { streak: true, lastGameDate: true } });
    if (!profile) return;
    const now = new Date();
    const { streak, newDay } = streakAfterStudy(profile, now, timezoneOffsetMinutes);
    await prisma.profile.update({
      where: { userId },
      data: {
        streak,
        lastGameDate: now,
        // The per-day game counters belong to the previous day once a new one starts.
        ...(newDay && { dailyTestCount: 0, dailyMatchCount: 0, dailyWriteCount: 0 }),
      },
    });
  } catch (error) {
    console.error('Could not record study day:', error);
  }
};
