/**
 * Weeks run Monday 00:00 → Sunday 23:59:59.999 in Tashkent (UTC+5, no DST),
 * the learners' own calendar. They used to run on UTC, so the new week began
 * at 05:00 on Monday in Tashkent and games played between midnight and 05:00
 * counted toward the week that had already ended.
 */
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const weekBounds = (at: Date = new Date()): { start: Date; end: Date } => {
  // Shift into Tashkent wall-clock time, find that Monday's midnight, shift back.
  const local = new Date(at.getTime() + TASHKENT_OFFSET_MS);
  const daysSinceMonday = (local.getUTCDay() + 6) % 7;
  const localMidnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const start = new Date(localMidnight - daysSinceMonday * DAY_MS - TASHKENT_OFFSET_MS);
  const end = new Date(start.getTime() + 7 * DAY_MS - 1);
  return { start, end };
};
