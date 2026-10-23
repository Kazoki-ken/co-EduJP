import { describe, expect, it, vi } from 'vitest';

const { refreshTokens } = vi.hoisted(() => ({
  refreshTokens: vi.fn(async (token: string) => ({ accessToken: 'access', refreshToken: `${token}-next` })),
}));

vi.mock('../lib/prisma', () => ({ default: {} }));
vi.mock('../services/auth.service', async importOriginal => ({ ...(await importOriginal<object>()), refreshTokens }));

import { refresh } from './auth.controller';

const response = () => {
  const res: any = {};
  res.json = vi.fn(() => res);
  res.cookie = vi.fn(() => res);
  return res;
};

describe('POST /auth/refresh token source', () => {
  it('uses the token the app sent, not a stale cookie iOS kept', async () => {
    refreshTokens.mockClear();
    const res = response();
    await refresh({ cookies: { refreshToken: 'stale-cookie' }, body: { refreshToken: 'from-app' }, headers: {} } as any, res);
    expect(refreshTokens).toHaveBeenCalledWith('from-app', undefined);
    expect(res.json).toHaveBeenCalledWith({ accessToken: 'access', refreshToken: 'from-app-next' });
  });

  it('still reads the cookie for the web app, which sends no body', async () => {
    refreshTokens.mockClear();
    await refresh({ cookies: { refreshToken: 'web-cookie' }, body: undefined, headers: {} } as any, response());
    expect(refreshTokens).toHaveBeenCalledWith('web-cookie', undefined);
  });
});
