import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ db: {
  $queryRaw: vi.fn(), courseStaff: { findUnique: vi.fn() }, course: { findUnique: vi.fn() },
  user: { findUnique: vi.fn(), update: vi.fn() }, premiumGrant: { findUnique: vi.fn(), create: vi.fn() },
  courseEnrollment: { findUnique: vi.fn(), upsert: vi.fn() }, courseAudit: { create: vi.fn() },
}, transaction: vi.fn() }));
vi.mock('../lib/prisma', () => ({ default: { ...mocks.db, $transaction: mocks.transaction } }));
import { grantPaidCourseInTransaction, grantTrial } from './enrollment';

describe('course access bundled with EduJP Premium', () => {
  const now = new Date('2026-10-14T12:00:00Z');
  const tx = () => mocks.db as unknown as Parameters<typeof grantPaidCourseInTransaction>[0];
  beforeEach(() => {
    vi.resetAllMocks(); mocks.transaction.mockImplementation(callback => callback(mocks.db));
    mocks.db.$queryRaw.mockResolvedValue([]);
    mocks.db.course.findUnique.mockResolvedValue({ id: 'n5', archivedAt: null });
    mocks.db.user.findUnique.mockResolvedValue({ id: 'student', tier: 'FREE', premiumUntil: null });
    mocks.db.courseStaff.findUnique.mockResolvedValue({ role: 'OPERATOR' });
  });
  it('grants a six-month course and matching Premium period together', async () => {
    const result = await grantPaidCourseInTransaction(tx(), { courseId: 'n5', userId: 'student', months: 6, externalId: 'click-1', now });
    expect(result).toEqual({ duplicate: false, expiresAt: new Date('2027-04-14T12:00:00Z') });
    expect(mocks.db.user.update).toHaveBeenCalledWith({ where: { id: 'student' }, data: { tier: 'PREMIUM', premiumUntil: result.expiresAt } });
    expect(mocks.db.premiumGrant.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ source: 'CLICK', externalId: 'course-paid:n5:click-1', expiresAt: result.expiresAt }) }));
    expect(mocks.db.courseEnrollment.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ expiresAt: result.expiresAt }) }));
  });
  it('never double-extends access when the verified provider retries the same transaction', async () => {
    const expiry = new Date('2027-04-14T12:00:00Z');
    mocks.db.premiumGrant.findUnique.mockResolvedValue({ userId: 'student', expiresAt: expiry });
    expect(await grantPaidCourseInTransaction(tx(), { courseId: 'n5', userId: 'student', months: 6, externalId: 'click-1', now })).toEqual({ duplicate: true, expiresAt: expiry });
    expect(mocks.db.user.update).not.toHaveBeenCalled(); expect(mocks.db.courseEnrollment.upsert).not.toHaveBeenCalled();
  });
  it('does not shorten lifetime or a longer existing Premium period', async () => {
    mocks.db.user.findUnique.mockResolvedValue({ id: 'student', tier: 'PREMIUM', premiumUntil: null });
    await grantPaidCourseInTransaction(tx(), { courseId: 'n5', userId: 'student', months: 6, externalId: 'click-1', now });
    expect(mocks.db.user.update.mock.calls[0][0].data.premiumUntil).toBeNull();
    const future = new Date('2030-01-01T00:00:00Z');
    mocks.db.user.findUnique.mockResolvedValue({ id: 'student', tier: 'PREMIUM', premiumUntil: future });
    await grantPaidCourseInTransaction(tx(), { courseId: 'n5', userId: 'student', months: 6, externalId: 'click-2', now });
    expect(mocks.db.user.update.mock.calls[1][0].data.premiumUntil).toEqual(future);
  });
  it('renewal extends the course from its active expiry, not from today', async () => {
    mocks.db.courseEnrollment.findUnique.mockResolvedValue({ revokedAt: null, expiresAt: new Date('2027-01-14T12:00:00Z') });
    const result = await grantPaidCourseInTransaction(tx(), { courseId: 'n5', userId: 'student', months: 6, externalId: 'click-3', now });
    expect(result.expiresAt).toEqual(new Date('2027-07-14T12:00:00Z'));
  });
  it('denies a course worker from granting trial access in another course', async () => {
    mocks.db.courseStaff.findUnique.mockResolvedValue(null);
    await expect(grantTrial('worker', 'other-course', 'student', 7, 'request-id', 'Sinov uchun')).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.db.user.update).not.toHaveBeenCalled();
  });
  it('keeps repeated trial requests idempotent and rejects invalid duration', async () => {
    mocks.db.premiumGrant.findUnique.mockResolvedValue({ userId: 'student', expiresAt: now });
    expect(await grantTrial('worker', 'n5', 'student', 7, 'request-id', 'Sinov uchun')).toEqual({ duplicate: true, expiresAt: now });
    expect(mocks.db.courseEnrollment.upsert).not.toHaveBeenCalled();
    await expect(grantTrial('worker', 'n5', 'student', 0, 'request-id', 'Sinov uchun')).rejects.toMatchObject({ statusCode: 400 });
  });
});
