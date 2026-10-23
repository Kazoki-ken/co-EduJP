// Read-only audit reproductions: Prisma is replaced by an in-memory mock.
// These assertions document CURRENT defects; they are not desired-behaviour tests.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  db: {
    user: { findUnique: vi.fn() },
    refreshToken: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    jlptAttempt: { findFirst: vi.fn(), create: vi.fn() },
    jlptTest: { findUnique: vi.fn(), findMany: vi.fn() },
    jlptQuestion: { findMany: vi.fn(), update: vi.fn() },
    jlptChoice: { deleteMany: vi.fn() },
    jlptAttemptAnswer: { upsert: vi.fn() },
    weeklyStat: { findMany: vi.fn() },
    book: { findUnique: vi.fn() },
    savedBook: { findUnique: vi.fn(), create: vi.fn() },
    savedWord: { count: vi.fn(), createMany: vi.fn() },
    userWordProgress: { createMany: vi.fn() },
    siteConfiguration: { findMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));
vi.mock('../apps/backend/src/lib/prisma', () => ({ default: m.db }));

import { loginUser, refreshTokens, signTokens } from '../apps/backend/src/services/auth.service';
import { finishAttempt, saveAnswers } from '../apps/backend/src/services/jlpt.service';
import { getLeaderboard } from '../apps/backend/src/services/game.service';
import { updateQuestion } from '../apps/backend/src/services/jlptAdmin.service';
import { toggleSaveBook } from '../apps/backend/src/services/vocabulary.service';
import { errorHandler } from '../apps/backend/src/middleware/error.middleware';
import { z } from 'zod';

const user = { id: 'audit-user', username: 'audit-user', email: null, role: 'USER' };
const attempt = (startedAt = new Date()) => ({
  id: 'audit-attempt', userId: user.id, testId: 'audit-test', setId: null,
  status: 'IN_PROGRESS', startedAt,
});
const choices = [{ number: 1, isCorrect: false }, { number: 2, isCorrect: true }];

function finishDatabase(a: ReturnType<typeof attempt>) {
  const saved = new Map<string, any>();
  const state: any = { ...a };
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([]),
    jlptAttempt: {
      findFirst: vi.fn().mockImplementation(async () => ({ ...state })),
      update: vi.fn().mockImplementation(async ({ data }: any) => Object.assign(state, data)),
    },
    jlptQuestionGroup: { findMany: vi.fn().mockResolvedValue([
      { test: { section: 'MOJI_GOI', level: 'N5' }, questions: [{ id: 'q', points: 1, choices }] },
    ]) },
    jlptAttemptAnswer: {
      upsert: vi.fn().mockImplementation(async ({ create }: any) => {
        saved.set(create.questionId, { ...create });
        return create;
      }),
      findMany: vi.fn().mockImplementation(async () => [...saved.values()]),
    },
    profile: { update: vi.fn().mockResolvedValue({}) },
    weeklyStat: { upsert: vi.fn().mockResolvedValue({}) },
    badge: { findMany: vi.fn().mockResolvedValue([]) },
    userBadge: { findMany: vi.fn().mockResolvedValue([]) },
  };
  m.db.$transaction.mockImplementation(async (body: any) =>
    typeof body === 'function' ? body(tx) : Promise.all(body));
  return { tx, state, saved };
}

describe('EduJP backend audit safe probes', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('JWT_ACCESS_SECRET', 'audit-only-access-secret');
    vi.stubEnv('JWT_REFRESH_SECRET', 'audit-only-refresh-secret');
    vi.stubEnv('NODE_ENV', 'test');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('accepts a modern jti token after its revoked store row disappears', async () => {
    const token = signTokens(user).refreshToken;
    m.db.user.findUnique.mockResolvedValue(user);
    m.db.refreshToken.findUnique.mockResolvedValue(null);
    m.db.refreshToken.create.mockResolvedValue({});
    const result = await refreshTokens(token);
    expect(result.rotated).toBe(true);
    expect(result.accessToken).toBeTruthy();
    expect(m.db.refreshToken.create).toHaveBeenCalledOnce();
  });

  it('issues access for a just-logged-out token through generic rotation grace', async () => {
    const token = signTokens(user).refreshToken;
    m.db.user.findUnique.mockResolvedValue(user);
    m.db.refreshToken.findUnique.mockResolvedValue({
      id: 'token', revokedAt: new Date(Date.now() - 30_000),
      expiresAt: new Date(Date.now() + 86_400_000),
    });
    const result = await refreshTokens(token);
    expect(result.accessToken).toBeTruthy();
    expect(result.refreshToken).toBe(token);
    expect(result.rotated).toBe(false);
  });

  it('accepts and rewards a new final answer 24 hours after JLPT start', async () => {
    const { tx } = finishDatabase(attempt(new Date(Date.now() - 86_400_000)));
    const result = await finishAttempt(user.id, 'audit-attempt', [{ questionId: 'q', chosen: 2 }]);
    expect(result).toMatchObject({ status: 'COMPLETED', score: 1, coinsEarned: 2 });
    expect(tx.jlptAttemptAnswer.upsert).toHaveBeenCalledOnce();
    expect(m.db.jlptTest.findUnique).not.toHaveBeenCalled();
  });

  it('a stale autosave can replace final answers after the attempt is completed', async () => {
    const a = attempt();
    const { state, saved } = finishDatabase(a);
    let entered!: () => void;
    let release!: () => void;
    const arrived = new Promise<void>(resolve => { entered = resolve; });
    const pending = new Promise<void>(resolve => { release = resolve; });
    m.db.jlptAttempt.findFirst.mockResolvedValue({ ...a });
    m.db.jlptTest.findUnique.mockResolvedValue({ minutes: 25 });
    m.db.jlptQuestion.findMany.mockImplementation(async () => {
      entered(); await pending;
      return [{ id: 'q', choices }];
    });
    m.db.jlptAttemptAnswer.upsert.mockImplementation(async ({ create }: any) => {
      saved.set(create.questionId, { ...create });
      return create;
    });
    const autosave = saveAnswers(user.id, a.id, [{ questionId: 'q', chosen: 1 }]);
    await arrived;
    await finishAttempt(user.id, a.id, [{ questionId: 'q', chosen: 2 }]);
    release();
    await autosave;
    expect(state.status).toBe('COMPLETED');
    expect(state.score).toBe(1);
    expect(saved.get('q')).toMatchObject({ chosen: 1, isCorrect: false });
  });

  it('sorts leaderboard coins first even though returned score weighs XP twice', async () => {
    const rows = [
      { userId: 'coins', coinsEarned: 1, xpEarned: 0, gamesPlayed: 1 },
      { userId: 'xp', coinsEarned: 0, xpEarned: 10, gamesPlayed: 1 },
    ].map(row => ({ ...row, user: { username: row.userId, tier: 'FREE', premiumUntil: null, profile: null } }));
    m.db.weeklyStat.findMany.mockImplementation(async ({ orderBy }: any) => rows.sort((a: any, b: any) => {
      for (const order of orderBy) {
        const key = Object.keys(order)[0];
        if (a[key] !== b[key]) return b[key] - a[key];
      }
      return 0;
    }));
    const result = await getLeaderboard();
    expect(result.map(row => row.score)).toEqual([1, 20]);
    expect(result.map(row => row.rank)).toEqual([1, 2]);
  });

  it('deletes question choices before a failed question replacement', async () => {
    m.db.jlptChoice.deleteMany.mockResolvedValue({ count: 4 });
    m.db.jlptQuestion.update.mockRejectedValue(new Error('simulated DB write failure'));
    await expect(updateQuestion('q', { stem: 'x', choices: ['a', 'b'], answer: 1 })).rejects.toThrow('simulated');
    expect(m.db.jlptChoice.deleteMany).toHaveBeenCalledOnce();
    expect(m.db.$transaction).not.toHaveBeenCalled();
  });

  it('maps a validation error to 500 instead of a request error', () => {
    const parsed = z.string().cuid().safeParse('invalid-id');
    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    const response: any = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    errorHandler(parsed.error, {} as any, response, vi.fn());
    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({ error: 'Internal server error' });
  });

  it('copies a private child topic word when a different user saves its public book', async () => {
    m.db.book.findUnique.mockResolvedValue({
      id: 'public-book', authorId: 'another-user', isPublic: true,
      topics: [{ id: 'private-topic', isPublic: false, wordTopics: [{ wordId: 'private-word' }] }],
    });
    m.db.savedBook.findUnique.mockResolvedValue(null);
    m.db.savedWord.count.mockResolvedValue(0);
    m.db.user.findUnique.mockResolvedValue({ tier: 'FREE', premiumUntil: null });
    m.db.siteConfiguration.findMany.mockResolvedValue([]);
    m.db.$transaction.mockImplementation(async (items: any[]) => Promise.all(items));
    const result = await toggleSaveBook(user.id, 'public-book');
    expect(result).toMatchObject({ saved: true, savedCount: 1 });
    expect(m.db.savedWord.createMany).toHaveBeenCalledWith({
      data: [{ userId: user.id, wordId: 'private-word' }], skipDuplicates: true,
    });
  });

  it('interprets a valid digits-only username as a phone number', async () => {
    m.db.user.findUnique.mockImplementation(async ({ where }: any) =>
      where.username === '12345' ? { ...user, username: '12345' } : null);
    await expect(loginUser({ email: '12345', password: 'audit-password' }))
      .rejects.toMatchObject({ statusCode: 401 });
    expect(m.db.user.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { phone: '+12345' } }));
  });
});
