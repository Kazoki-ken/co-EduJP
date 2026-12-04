import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  userBlock: { findMany: vi.fn(), findUnique: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
}));
vi.mock('../lib/prisma', () => ({ default: db }));

import { blockUser, blockedIdsFor, isBlockedBy, unblockUser } from './block.service';

describe('blocking learners', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('blocks by username and is idempotent', async () => {
    db.user.findUnique.mockResolvedValue({ id: 'u2', username: 'aziz' });
    await expect(blockUser('u1', 'aziz')).resolves.toEqual({ blocked: true, username: 'aziz' });
    expect(db.userBlock.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { blockerId_blockedId: { blockerId: 'u1', blockedId: 'u2' } },
      update: {},
    }));
  });

  it('refuses to block yourself or a missing user', async () => {
    db.user.findUnique.mockResolvedValueOnce({ id: 'u1', username: 'me' });
    await expect(blockUser('u1', 'me')).rejects.toThrow('O‘zingizni');
    db.user.findUnique.mockResolvedValueOnce(null);
    await expect(blockUser('u1', 'ghost')).rejects.toThrow('topilmadi');
    expect(db.userBlock.upsert).not.toHaveBeenCalled();
  });

  it('unblocks', async () => {
    db.user.findUnique.mockResolvedValue({ id: 'u2', username: 'aziz' });
    await expect(unblockUser('u1', 'aziz')).resolves.toEqual({ blocked: false, username: 'aziz' });
    expect(db.userBlock.deleteMany).toHaveBeenCalledWith({ where: { blockerId: 'u1', blockedId: 'u2' } });
  });

  it('a signed-out viewer has blocked nobody', async () => {
    expect(await blockedIdsFor(undefined)).toEqual([]);
    expect(await isBlockedBy(undefined, 'u2')).toBe(false);
    expect(db.userBlock.findMany).not.toHaveBeenCalled();
  });

  it('lists the ids the viewer blocked', async () => {
    db.userBlock.findMany.mockResolvedValue([{ blockedId: 'u2' }, { blockedId: 'u3' }]);
    expect(await blockedIdsFor('u1')).toEqual(['u2', 'u3']);
  });
});
