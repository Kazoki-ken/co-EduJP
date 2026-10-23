import { describe, expect, it } from 'vitest';
import { weekBounds } from './week';

describe('league weeks in Tashkent time', () => {
  it('starts on Monday 00:00 Tashkent (Sunday 19:00 UTC)', () => {
    const { start, end } = weekBounds(new Date('2026-10-21T10:00:00Z')); // Wednesday
    expect(start.toISOString()).toBe('2026-10-18T19:00:00.000Z');
    expect(end.toISOString()).toBe('2026-10-25T18:59:59.999Z');
  });

  it('counts Monday 02:00 Tashkent toward the new week, not the old one', () => {
    // Sunday 21:00 UTC is already Monday 02:00 in Tashkent.
    expect(weekBounds(new Date('2026-10-25T21:00:00Z')).start.toISOString()).toBe('2026-10-25T19:00:00.000Z');
    // Sunday 18:59 UTC is still Sunday 23:59 in Tashkent.
    expect(weekBounds(new Date('2026-10-25T18:59:00Z')).start.toISOString()).toBe('2026-10-18T19:00:00.000Z');
  });
});
