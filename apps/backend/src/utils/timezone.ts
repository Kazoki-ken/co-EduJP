import type { Request } from 'express';

/** The client's `x-timezone-offset` (minutes, as `Date#getTimezoneOffset`), or 0. */
export const timezoneOffsetOf = (req: Request): number => {
  const raw = req.headers['x-timezone-offset'];
  const parsed = typeof raw === 'string' ? parseInt(raw, 10) : NaN;
  return Number.isFinite(parsed) && Math.abs(parsed) <= 14 * 60 ? parsed : 0;
};
