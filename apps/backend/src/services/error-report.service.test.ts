import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ prisma: { errorReport: { upsert: vi.fn() } } }));
vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));

import { fingerprintOf, normaliseMessage, recordError } from './error-report.service';

describe('error reports', () => {
  beforeEach(() => vi.clearAllMocks());

  it('groups occurrences that differ only by ids and numbers', () => {
    expect(normaliseMessage('Word cmv96eoit0001x917jn49334o not found (page 3)')).toBe('Word # not found (page #)');
    const a = fingerprintOf({ source: 'WEB', platform: 'web', message: 'Loading chunk 4821 failed', stack: null });
    const b = fingerprintOf({ source: 'WEB', platform: 'web', message: 'Loading chunk 77 failed', stack: null });
    const c = fingerprintOf({ source: 'APP', platform: 'android', message: 'Loading chunk 77 failed', stack: null });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it('counts a repeat and reopens a resolved error', async () => {
    mocks.prisma.errorReport.upsert.mockResolvedValue({});
    await recordError({ source: 'SERVER', message: 'boom', location: 'GET /api/words' });
    const call = mocks.prisma.errorReport.upsert.mock.calls[0][0];
    expect(call.update).toMatchObject({ count: { increment: 1 }, resolved: false, location: 'GET /api/words' });
    expect(call.create).toMatchObject({ source: 'SERVER', message: 'boom' });
  });

  it('never throws when the database is unavailable', async () => {
    mocks.prisma.errorReport.upsert.mockRejectedValue(new Error('db down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(recordError({ source: 'WEB', message: 'x' })).resolves.toBeUndefined();
  });
});
