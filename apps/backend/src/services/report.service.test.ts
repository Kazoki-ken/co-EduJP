import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  prisma: {
    topic: { findUnique: vi.fn(), updateMany: vi.fn() },
    book: { findUnique: vi.fn(), updateMany: vi.fn() },
    user: { findUnique: vi.fn() },
    aiTurn: { findFirst: vi.fn() },
    contentReport: { findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  },
  changeProfileImage: vi.fn(),
}));

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));
vi.mock('./profile-image.service', () => ({ changeProfileImage: mocks.changeProfileImage }));

import { createReport, resolveReport } from './report.service';

describe('reporting content', () => {
  beforeEach(() => vi.clearAllMocks());

  it('files a report about another learner\'s public topic', async () => {
    mocks.prisma.topic.findUnique.mockResolvedValue({ authorId: 'author-1', isPublic: true });
    mocks.prisma.contentReport.findFirst.mockResolvedValue(null);
    mocks.prisma.contentReport.create.mockResolvedValue({ id: 'r1' });

    await expect(createReport('me', { targetType: 'TOPIC', targetId: 't1', reason: 'SPAM', details: '  reklama ' }))
      .resolves.toEqual({ id: 'r1', updated: false });
    expect(mocks.prisma.contentReport.create).toHaveBeenCalledWith(expect.objectContaining({
      data: { reporterId: 'me', targetType: 'TOPIC', targetId: 't1', reason: 'SPAM', details: 'reklama' },
    }));
  });

  it('reports a Sensei AI reply from the learner\'s own conversation, keeping its text', async () => {
    mocks.prisma.aiTurn.findFirst.mockResolvedValue({ reply: 'Baka!', session: { personaId: 'angry', adult: true } });
    mocks.prisma.contentReport.findFirst.mockResolvedValue(null);
    mocks.prisma.contentReport.create.mockResolvedValue({ id: 'r2' });

    await createReport('me', { targetType: 'AI_TURN', targetId: 'turn-1', reason: 'OFFENSIVE', details: 'qo‘pol' });
    expect(mocks.prisma.aiTurn.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'turn-1', status: 'DONE', session: { userId: 'me' } },
    }));
    expect(mocks.prisma.contentReport.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ targetType: 'AI_TURN', details: 'Sensei javobi: «[angry, 18+] Baka!»\n\nIzoh: qo‘pol' }),
    }));
  });

  it('cannot report a reply from someone else\'s conversation', async () => {
    mocks.prisma.aiTurn.findFirst.mockResolvedValue(null);
    await expect(createReport('me', { targetType: 'AI_TURN', targetId: 'turn-2', reason: 'OFFENSIVE' })).rejects.toMatchObject({ statusCode: 404 });
  });

  it('cannot see, so cannot report, a private topic', async () => {
    mocks.prisma.topic.findUnique.mockResolvedValue({ authorId: 'author-1', isPublic: false });
    await expect(createReport('me', { targetType: 'TOPIC', targetId: 't1', reason: 'SPAM' })).rejects.toMatchObject({ statusCode: 404 });
  });

  it('refuses a report about your own profile', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'me' });
    await expect(createReport('me', { targetType: 'USER', targetId: 'me', reason: 'OTHER' })).rejects.toMatchObject({ statusCode: 400 });
  });

  it('updates an open report instead of filing a duplicate', async () => {
    mocks.prisma.book.findUnique.mockResolvedValue({ authorId: 'author-1', isPublic: true });
    mocks.prisma.contentReport.findFirst.mockResolvedValue({ id: 'r1' });

    await expect(createReport('me', { targetType: 'BOOK', targetId: 'b1', reason: 'OFFENSIVE' })).resolves.toEqual({ id: 'r1', updated: true });
    expect(mocks.prisma.contentReport.create).not.toHaveBeenCalled();
  });
});

describe('resolving reports', () => {
  beforeEach(() => vi.clearAllMocks());

  it('hides a reported topic and closes every open report about it', async () => {
    mocks.prisma.contentReport.findUnique.mockResolvedValue({ id: 'r1', targetType: 'TOPIC', targetId: 't1' });

    await resolveReport('admin', 'r1', { status: 'RESOLVED', action: 'HIDE' });

    expect(mocks.prisma.topic.updateMany).toHaveBeenCalledWith({ where: { id: 't1', authorId: { not: null } }, data: { isPublic: false } });
    expect(mocks.prisma.contentReport.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { targetType: 'TOPIC', targetId: 't1', status: 'OPEN' },
    }));
  });

  it('removes a reported profile\'s photo and cover', async () => {
    mocks.prisma.contentReport.findUnique.mockResolvedValue({ id: 'r2', targetType: 'USER', targetId: 'u1' });

    await resolveReport('admin', 'r2', { status: 'RESOLVED', action: 'CLEAR_IMAGES' });

    expect(mocks.changeProfileImage).toHaveBeenCalledWith('u1', 'avatar', null);
    expect(mocks.changeProfileImage).toHaveBeenCalledWith('u1', 'cover', null);
  });

  it('dismisses just the one report when nothing is done to the content', async () => {
    mocks.prisma.contentReport.findUnique.mockResolvedValue({ id: 'r3', targetType: 'BOOK', targetId: 'b1' });

    await resolveReport('admin', 'r3', { status: 'DISMISSED', action: 'NONE' });

    expect(mocks.prisma.contentReport.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'r3' } }));
    expect(mocks.prisma.book.updateMany).not.toHaveBeenCalled();
  });
});
