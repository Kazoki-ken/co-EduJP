import prisma from '../lib/prisma';

const DAY = 24 * 60 * 60 * 1000;

/**
 * The home screen's "Haftalik faollik" and "Bugungi reja" numbers.
 *
 * `timezoneOffset` is the client's `Date#getTimezoneOffset()` (minutes), so
 * days are the learner's own calendar days, not UTC ones.
 *
 * - `week`: this calendar week, Monday to Sunday. A day is active when a game
 *   was completed in it. Completed sessions are kept for 30 days by the
 *   cleanup job, which covers a week.
 * - `reviewedToday`: words and kanji reviewed today that are no longer due.
 *   A wrong answer puts a card back into the queue in 10 minutes, so counting
 *   only cards that left the queue keeps the home ring from counting one card
 *   twice (once as done, once as due).
 */
export const getWeeklyActivity = async (userId: string, timezoneOffset: number, now = new Date()) => {
  const shift = timezoneOffset * 60 * 1000;
  const localDay = (date: Date) => Math.floor((date.getTime() - shift) / DAY);
  const dayStart = (day: number) => new Date(day * DAY + shift);

  const today = localDay(now);
  // Day 0 of the Unix epoch was a Thursday: index 3 in a Monday-first week.
  const todayIndex = (today + 3) % 7;
  const weekStartDay = today - todayIndex;

  const [sessions, words, kanji] = await Promise.all([
    prisma.gameSession.findMany({
      where: { userId, completed: true, createdAt: { gte: dayStart(weekStartDay) } },
      select: { createdAt: true },
    }),
    prisma.userWordProgress.count({
      where: { userId, lastReviewedAt: { gte: dayStart(today) }, nextReviewDate: { gt: now } },
    }),
    prisma.userKanjiProgress.count({
      where: { userId, lastReviewedAt: { gte: dayStart(today) }, nextReviewDate: { gt: now } },
    }),
  ]);

  const activeDays = new Set(sessions.map((session) => localDay(session.createdAt)));
  const week = Array.from({ length: 7 }, (_, index) => {
    const day = weekStartDay + index;
    return { date: new Date(day * DAY).toISOString().slice(0, 10), active: activeDays.has(day) };
  });

  return {
    week,
    todayIndex,
    activeDays: week.filter((day) => day.active).length,
    reviewedToday: { words, kanji },
  };
};
