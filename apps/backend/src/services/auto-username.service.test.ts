import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  prisma: { user: { findUnique: vi.fn(), update: vi.fn() } },
  clean: vi.fn(),
}));
vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));
vi.mock('../lib/moderation', () => ({ assertCleanText: mocks.clean }));
import { pickAutoUsername, settlePendingUsername } from './auto-username.service';

const VALID = /^[a-z0-9_]{3,30}$/;

describe('automatic usernames', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.prisma.user.findUnique.mockResolvedValue(null);
    mocks.clean.mockResolvedValue(undefined);
  });

  it('uses the part of the email before the @', async () => {
    expect(await pickAutoUsername('kenkazoki@gmail.com')).toBe('kenkazoki');
    expect(await pickAutoUsername('John.Doe+news@ya.ru')).toBe('john_doe_news');
  });

  it('adds digits when the plain name is taken', async () => {
    mocks.prisma.user.findUnique.mockResolvedValueOnce({ id: 'someone' });
    const name = await pickAutoUsername('kenkazoki@gmail.com');
    expect(name).toMatch(/^kenkazoki_\d{3}$/);
  });

  it('falls back to kitsu with digits for short, missing or non-Latin seeds', async () => {
    for (const seed of ['ab@x.com', null, undefined, 'Алишер']) {
      const name = await pickAutoUsername(seed);
      expect(name).toMatch(/^kitsu_\d+$/);
      expect(name).toMatch(VALID);
    }
  });

  it('does not use an objectionable email as a name', async () => {
    mocks.clean.mockRejectedValueOnce(new Error('bad word'));
    expect(await pickAutoUsername('badword@gmail.com')).toMatch(/^kitsu_\d+$/);
  });

  it('keeps long names within 30 characters', async () => {
    mocks.prisma.user.findUnique.mockResolvedValueOnce({ id: 'taken' });
    const name = await pickAutoUsername(`${'a'.repeat(40)}@gmail.com`);
    expect(name).toMatch(VALID);
  });

  it('retries a name taken between the check and the update', async () => {
    mocks.prisma.user.update
      .mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('taken', { code: 'P2002', clientVersion: '5.22.0' }))
      .mockResolvedValueOnce({ username: 'kenkazoki_123' });
    expect(await settlePendingUsername('user-1', 'kenkazoki@gmail.com')).toBe('kenkazoki_123');
    expect(mocks.prisma.user.update).toHaveBeenCalledTimes(2);
    expect(mocks.prisma.user.update).toHaveBeenLastCalledWith(expect.objectContaining({
      where: { id: 'user-1' }, data: expect.objectContaining({ googleProfilePending: false }),
    }));
  });
});
