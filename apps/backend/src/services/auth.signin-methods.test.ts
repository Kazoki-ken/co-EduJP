import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  prisma: {
    user: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), delete: vi.fn() },
    authSession: { deleteMany: vi.fn(), create: vi.fn() },
  },
  revokeApple: vi.fn(),
  removeImage: vi.fn(),
}));

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));
vi.mock('../apple/identity', () => ({
  verifyAppleIdentity: vi.fn(), exchangeAppleCode: vi.fn(), revokeAppleIdentity: mocks.revokeApple,
}));
vi.mock('./profile-image.service', () => ({ removeOwnedProfileImage: mocks.removeImage }));

import { loginUser, startPhoneResetService } from './auth.service';
import { deleteOwnAccount } from '../apple/auth';

describe('sign-in methods', () => {
  beforeEach(() => vi.clearAllMocks());

  it('refuses an email address as a login', async () => {
    await expect(loginUser({ email: 'someone@example.com', password: 'secret123' }))
      .rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('starts a password reset only for a number that has an account', async () => {
    mocks.prisma.user.findUnique.mockResolvedValueOnce(null);
    await expect(startPhoneResetService('+998 90 123 45 67')).rejects.toMatchObject({ statusCode: 404 });

    mocks.prisma.user.findUnique.mockResolvedValueOnce({ id: 'user-1' });
    mocks.prisma.authSession.create.mockImplementation(async ({ data }: any) => data);
    const session = await startPhoneResetService('+998 90 123 45 67');
    expect(session).toMatchObject({ phone: '+998901234567', purpose: 'RESET' });
  });
});

describe('deleting your own account', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.user.delete.mockResolvedValue({ avatarUrl: null, coverUrl: null });
  });

  it('needs the typed phrase, in any apostrophe style', async () => {
    mocks.prisma.user.findUniqueOrThrow.mockResolvedValue({ id: 'user-1', role: 'USER', appleIdentity: null });

    await expect(deleteOwnAccount('user-1', 'student')).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.prisma.user.delete).not.toHaveBeenCalled();

    await deleteOwnAccount('user-1', ' O‘chirishga  roziman ');
    expect(mocks.prisma.user.delete).toHaveBeenCalledWith({ where: { id: 'user-1' } });
  });

  it('does not let an admin delete themselves', async () => {
    mocks.prisma.user.findUniqueOrThrow.mockResolvedValue({ id: 'admin-1', role: 'ADMIN', appleIdentity: null });

    await expect(deleteOwnAccount('admin-1', "o'chirishga roziman")).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.prisma.user.delete).not.toHaveBeenCalled();
  });

  it('revokes Sign in with Apple, and still deletes if Apple does not answer', async () => {
    mocks.prisma.user.findUniqueOrThrow.mockResolvedValue({
      id: 'user-1', role: 'USER', appleIdentity: { subject: 'apple-1', refreshTokenEncrypted: 'enc' },
    });
    mocks.revokeApple.mockRejectedValue(new Error('timeout'));

    await deleteOwnAccount('user-1', "o'chirishga roziman");

    expect(mocks.revokeApple).toHaveBeenCalledWith('enc');
    expect(mocks.prisma.user.delete).toHaveBeenCalled();
  });
});
