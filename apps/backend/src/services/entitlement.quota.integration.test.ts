import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import prisma from '../lib/prisma';
import { consumeGameQuota } from './entitlement.service';

const configKey = 'limit_free_dailyGames';
const suffix = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
let userId: string;
let previousLimit: string | null = null;

// Writes users and a limit to a real database: runs only with RUN_DB_TESTS=1
// and DATABASE_URL pointing at a disposable database — never at production.
describe.skipIf(process.env.RUN_DB_TESTS !== '1')('daily quota database concurrency', () => {
  beforeAll(async () => {
    const previous = await prisma.siteConfiguration.findUnique({
      where: { key: configKey },
      select: { value: true },
    });
    previousLimit = previous?.value ?? null;
    await prisma.siteConfiguration.upsert({
      where: { key: configKey },
      create: { key: configKey, value: '3' },
      update: { value: '3' },
    });

    const user = await prisma.user.create({
      data: {
        username: `quota_${suffix}`,
        profile: { create: {} },
      },
      select: { id: true },
    });
    userId = user.id;
  });

  afterAll(async () => {
    if (userId) await prisma.user.deleteMany({ where: { id: userId } });
    if (previousLimit === null) {
      await prisma.siteConfiguration.deleteMany({ where: { key: configKey } });
    } else {
      await prisma.siteConfiguration.update({
        where: { key: configKey },
        data: { value: previousLimit },
      });
    }
  });

  it('allows exactly the configured number of simultaneous spends', async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () => consumeGameQuota(userId, -300)),
    );

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(3);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(5);

    const profile = await prisma.profile.findUniqueOrThrow({
      where: { userId },
      select: { dailyGameCount: true, quotaTimezoneOffset: true },
    });
    expect(profile).toEqual({ dailyGameCount: 3, quotaTimezoneOffset: -300 });
  });
});
