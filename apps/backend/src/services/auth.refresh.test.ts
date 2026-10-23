import { beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';

const mocks = vi.hoisted(() => ({
  prisma: {
    user: { findUnique: vi.fn() },
    refreshToken: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  },
}));

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));

import { refreshTokens, revokeRefreshToken } from './auth.service';

const user = { id: 'user-1', email: 'a@example.com', username: 'student', role: 'USER' };

describe('refresh token store', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.JWT_ACCESS_SECRET = 'access-secret-for-tests';
    process.env.JWT_REFRESH_SECRET = 'refresh-secret-for-tests';
    mocks.prisma.user.findUnique.mockResolvedValue(user);
  });

  const token = () => jwt.sign({ id: user.id }, process.env.JWT_REFRESH_SECRET!, { expiresIn: '7d' });

  it('rejects a signed token that has no row (never issued, or purged after revocation)', async () => {
    mocks.prisma.refreshToken.findUnique.mockResolvedValue(null);

    await expect(refreshTokens(token())).rejects.toMatchObject({ statusCode: 401 });
    expect(mocks.prisma.refreshToken.create).not.toHaveBeenCalled();
  });

  it('dates a logout before the rotation grace window', async () => {
    await revokeRefreshToken(token());

    const revokedAt: Date = mocks.prisma.refreshToken.updateMany.mock.calls[0][0].data.revokedAt;
    expect(Date.now() - revokedAt.getTime()).toBeGreaterThan(60_000);
  });

  it('does not hand a fresh access token to a logged-out refresh token', async () => {
    mocks.prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'row-1', userId: user.id, expiresAt: new Date(Date.now() + 86_400_000),
      revokedAt: new Date(Date.now() - 61_000), // as written by logout
    });

    await expect(refreshTokens(token())).rejects.toMatchObject({ statusCode: 401 });
  });
});
