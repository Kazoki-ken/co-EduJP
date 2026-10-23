import { Prisma } from '@prisma/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  verify: vi.fn(),
  entitlements: vi.fn(),
  prisma: {
    user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    refreshToken: { create: vi.fn() },
  },
}));
vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));
vi.mock('./googleIdentity.service', () => ({ verifyGoogleIdentity: mocks.verify }));
vi.mock('./streak.service', () => ({ updateStreakOnLogin: vi.fn(), syncStreakAndDailyCounts: vi.fn() }));
vi.mock('./entitlement.service', () => ({ getEntitlements: mocks.entitlements }));
import { getMe, googleAuth, setUsernameService } from './auth.service';

const identity = { googleId: '12345678google-1', email: 'student@gmail.com', canLinkByEmail: true };
const user = {
  id: 'user-1', username: 'student', email: identity.email, googleId: identity.googleId,
  googleProfilePending: false, passwordHash: null, role: 'USER', profile: null,
};

describe('Google account creation and linking', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('JWT_ACCESS_SECRET', 'test-access-secret');
    vi.stubEnv('JWT_REFRESH_SECRET', 'test-refresh-secret');
    mocks.verify.mockResolvedValue(identity);
    mocks.entitlements.mockResolvedValue({ tier: 'FREE' });
    mocks.prisma.user.findUnique.mockResolvedValue(null);
    mocks.prisma.user.create.mockImplementation(async ({ data }) => ({ ...user, ...data, profile: null }));
  });
  afterEach(() => vi.unstubAllEnvs());

  it('creates a pending profile with a random placeholder unrelated to the Google ID prefix', async () => {
    const first = await googleAuth('token');
    const second = await googleAuth('token');
    expect(first).toMatchObject({ isNewUser: true, needsUsername: true, user: { googleProfilePending: true } });
    expect(first.user.username).toMatch(/^user_[a-f0-9]{20}$/);
    expect(first.user.username).not.toBe(second.user.username);
  });
  it('resumes profile setup for an existing Google identity', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ ...user, googleProfilePending: true });
    expect(await googleAuth('token')).toMatchObject({ isNewUser: false, needsUsername: true });
    expect(mocks.prisma.user.findUnique).toHaveBeenCalledTimes(1);
  });
  it('rejects linking by a third-party email before issuing tokens', async () => {
    mocks.verify.mockResolvedValue({ ...identity, canLinkByEmail: false });
    mocks.prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...user, googleId: null });
    await expect(googleAuth('token')).rejects.toMatchObject({ statusCode: 409 });
    expect(mocks.prisma.user.updateMany).not.toHaveBeenCalled();
    expect(mocks.prisma.refreshToken.create).not.toHaveBeenCalled();
  });
  it('rejects an email already bound to another Google identity', async () => {
    mocks.prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...user, googleId: 'other-google' });
    await expect(googleAuth('token')).rejects.toMatchObject({ statusCode: 409 });
  });
  it('accepts the same identity linked between the subject and email lookups', async () => {
    mocks.prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(user);
    expect(await googleAuth('token')).toMatchObject({ isNewUser: false, needsUsername: false });
    expect(mocks.prisma.user.updateMany).not.toHaveBeenCalled();
  });
  it('links an authoritative email only while the Google ID is still empty', async () => {
    mocks.prisma.user.findUnique.mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...user, googleId: null }).mockResolvedValueOnce(user);
    await googleAuth('token');
    expect(mocks.prisma.user.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: user.id, googleId: null } }));
  });
  it('does not log into an account linked concurrently to another Google ID', async () => {
    mocks.prisma.user.findUnique.mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...user, googleId: null }).mockResolvedValueOnce({ ...user, googleId: 'other-google' });
    await expect(googleAuth('token')).rejects.toMatchObject({ statusCode: 409 });
    expect(mocks.prisma.refreshToken.create).not.toHaveBeenCalled();
  });
  it('retries a random username collision', async () => {
    mocks.prisma.user.create.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('collision', { code: 'P2002', clientVersion: '5.22.0' }));
    expect(await googleAuth('token')).toMatchObject({ isNewUser: true });
    expect(mocks.prisma.user.create).toHaveBeenCalledTimes(2);
  });
  it('reuses the account created by a concurrent login instead of creating a duplicate', async () => {
    mocks.prisma.user.create.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('collision', { code: 'P2002', clientVersion: '5.22.0' }));
    mocks.prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null).mockResolvedValueOnce(user);
    expect(await googleAuth('token')).toMatchObject({ isNewUser: false });
    expect(mocks.prisma.user.create).toHaveBeenCalledTimes(1);
  });
  it('returns the persistent profile state when a session is restored', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ ...user, googleProfilePending: true });
    expect(await getMe(user.id)).toMatchObject({ googleProfilePending: true });
    expect(mocks.prisma.user.findUnique).toHaveBeenCalledWith(expect.objectContaining({ select: expect.objectContaining({ googleProfilePending: true }) }));
  });
  it('clears the pending flag only after a username is saved', async () => {
    mocks.prisma.user.update.mockResolvedValue(user);
    await setUsernameService(user.id, 'student');
    expect(mocks.prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({ data: { username: 'student', googleProfilePending: false } }));
  });
});
