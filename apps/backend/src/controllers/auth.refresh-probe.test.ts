import { describe, expect, it, vi } from 'vitest';

vi.mock('../lib/prisma', () => ({ default: {} }));

import { refresh } from './auth.controller';

const response = () => {
  const res: any = {};
  res.json = vi.fn(() => res);
  res.cookie = vi.fn(() => res);
  return res;
};

describe('POST /auth/refresh without a refresh token', () => {
  it('answers the web app\'s page-load probe with a quiet "no session"', async () => {
    const res = response();
    await refresh({ cookies: {}, body: {}, headers: { 'x-auth-probe': '1' } } as any, res);
    expect(res.json).toHaveBeenCalledWith({ accessToken: null });
  });

  it('still rejects every other caller with 401', async () => {
    await expect(refresh({ cookies: {}, body: {}, headers: {} } as any, response()))
      .rejects.toMatchObject({ statusCode: 401 });
  });
});
