import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  prisma: { $transaction: vi.fn() },
  bcrypt: { hash: vi.fn(), compare: vi.fn() },
}));

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));
vi.mock('bcryptjs', () => ({ default: mocks.bcrypt }));

import { changePasswordService, setPasswordService } from './auth.service';

describe('password security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.bcrypt.hash.mockResolvedValue('new-password-hash');
  });

  const transaction = (passwordHash: string | null) => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      user: {
        findUnique: vi.fn().mockResolvedValue({ passwordHash }),
        update: vi.fn().mockResolvedValue({
          id: 'user-1',
          username: 'student',
          email: 'student@example.com',
        }),
      },
      refreshToken: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
    };
    mocks.prisma.$transaction.mockImplementation(
      (callback: (database: typeof tx) => unknown) => callback(tx),
    );
    return tx;
  };

  it('allows first password creation only when the account has no password', async () => {
    const tx = transaction(null);

    const user = await setPasswordService('user-1', 'new-password', 'current-refresh');

    expect(user).toMatchObject({ id: 'user-1', hasPassword: true });
    expect(tx.user.update).toHaveBeenCalledTimes(1);
    expect(tx.refreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        revokedAt: null,
        tokenHash: { not: expect.any(String) },
      },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('refuses to overwrite an existing password through set-password', async () => {
    const tx = transaction('existing-hash');

    await expect(setPasswordService('user-1', 'new-password')).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.refreshToken.updateMany).not.toHaveBeenCalled();
    expect(mocks.bcrypt.hash).not.toHaveBeenCalled();
  });

  it('checks the current password and revokes other sessions when changing it', async () => {
    const tx = transaction('existing-hash');
    mocks.bcrypt.compare
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    const user = await changePasswordService(
      'user-1',
      'current-password',
      'new-password',
      'current-refresh',
    );

    expect(mocks.bcrypt.compare).toHaveBeenNthCalledWith(1, 'current-password', 'existing-hash');
    expect(mocks.bcrypt.compare).toHaveBeenNthCalledWith(2, 'new-password', 'existing-hash');
    expect(tx.user.update).toHaveBeenCalledWith(expect.objectContaining({
      data: { passwordHash: 'new-password-hash' },
    }));
    expect(tx.refreshToken.updateMany).toHaveBeenCalledTimes(1);
    expect(user).toMatchObject({ hasPassword: true });
  });

  it('does not change anything when the current password is wrong', async () => {
    const tx = transaction('existing-hash');
    mocks.bcrypt.compare.mockResolvedValueOnce(false);

    await expect(
      changePasswordService('user-1', 'wrong-password', 'new-password'),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.refreshToken.updateMany).not.toHaveBeenCalled();
    expect(mocks.bcrypt.hash).not.toHaveBeenCalled();
  });
});
