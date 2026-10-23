import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  prisma: {
    book: { findUnique: vi.fn() },
    savedBook: { findUnique: vi.fn(), create: vi.fn(), delete: vi.fn() },
    savedWord: { count: vi.fn(), createMany: vi.fn() },
    userWordProgress: { createMany: vi.fn() },
  },
  assertCanSaveWords: vi.fn(),
}));

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));
vi.mock('./entitlement.service', () => ({ assertCanSaveWords: mocks.assertCanSaveWords }));
vi.mock('./learningPool.service', () => ({
  getLearningWordIds: vi.fn(),
  ensureLearningProgress: vi.fn(),
}));

import { toggleSaveBook } from './vocabulary.service';

describe('saving a book', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.savedBook.findUnique.mockResolvedValue(null);
    mocks.prisma.book.findUnique.mockResolvedValue({ authorId: null, isPublic: false });
  });

  it('is only a bookmark: no words are saved and no limit applies', async () => {
    // A 1 000-word textbook must not be refused for a free learner.
    await expect(toggleSaveBook('user-1', 'book-1')).resolves.toEqual({ saved: true });
    expect(mocks.prisma.savedBook.create).toHaveBeenCalledWith({ data: { userId: 'user-1', bookId: 'book-1' } });
    expect(mocks.assertCanSaveWords).not.toHaveBeenCalled();
    expect(mocks.prisma.savedWord.createMany).not.toHaveBeenCalled();
    expect(mocks.prisma.userWordProgress.createMany).not.toHaveBeenCalled();
  });

  it('removes the bookmark on a second tap', async () => {
    mocks.prisma.savedBook.findUnique.mockResolvedValue({ userId: 'user-1', bookId: 'book-1' });
    await expect(toggleSaveBook('user-1', 'book-1')).resolves.toEqual({ saved: false });
    expect(mocks.prisma.savedBook.delete).toHaveBeenCalled();
  });

  it('hides a private book someone else owns', async () => {
    mocks.prisma.book.findUnique.mockResolvedValue({ authorId: 'author-2', isPublic: false });
    await expect(toggleSaveBook('user-1', 'book-1')).rejects.toMatchObject({ statusCode: 404 });
  });
});
