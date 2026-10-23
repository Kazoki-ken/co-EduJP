import cron from 'node-cron';
import { weekBounds } from '../utils/week';
import prisma from '../lib/prisma';
import { League, Prisma } from '@prisma/client';

export const LEAGUE_ORDER: League[] = [
  'BRONZE',
  'SILVER',
  'GOLD',
  'PLATINUM',
  'DIAMOND',
];

/** Tiny groups do not have enough people for a meaningful top/bottom 20%. */
export const MIN_LEAGUE_SIZE = 5;

const leagueIndex = (league: League) => LEAGUE_ORDER.indexOf(league);
const promoteLeague = (league: League): League =>
  LEAGUE_ORDER[Math.min(leagueIndex(league) + 1, LEAGUE_ORDER.length - 1)]!;
const demoteLeague = (league: League): League =>
  LEAGUE_ORDER[Math.max(leagueIndex(league) - 1, 0)]!;

export interface LeagueMember {
  userId: string;
  league: League;
  score: number;
}

export interface LeagueDecision extends LeagueMember {
  nextLeague: League;
  result: 'PROMOTED' | 'DEMOTED' | 'STAYED';
}

interface LeagueDetail {
  users: number;
  promoted: number;
  demoted: number;
  topScore: number;
  bottomScore: number;
}

/**
 * Returns the exact previous calendar week and the current week, in Tashkent
 * time (see utils/week). A delayed Tuesday/Wednesday run still processes
 * Monday through Sunday.
 */
export const getLeagueWeekBounds = (at = new Date()) => {
  const { start: currentStart, end: currentEnd } = weekBounds(at);
  const previousStart = new Date(currentStart.getTime() - 7 * 24 * 60 * 60 * 1000);
  const previousEnd = new Date(currentStart.getTime() - 1);

  return { previousStart, previousEnd, currentStart, currentEnd };
};

/**
 * Avoids choosing an arbitrary user when the promotion boundary splits a tie.
 * Users with a strictly higher score still move.
 */
const untiedTop = (sorted: LeagueMember[], count: number): Set<string> => {
  if (count <= 0) return new Set();
  const selected = sorted.slice(0, count);
  const outside = sorted[count];
  const boundary = selected[selected.length - 1];
  if (!outside || !boundary || outside.score !== boundary.score) {
    return new Set(selected.map((member) => member.userId));
  }
  return new Set(
    selected
      .filter((member) => member.score !== boundary.score)
      .map((member) => member.userId),
  );
};

/** Same tie rule for the lower boundary. */
const untiedBottom = (sorted: LeagueMember[], count: number): Set<string> => {
  if (count <= 0) return new Set();
  const start = sorted.length - count;
  const selected = sorted.slice(start);
  const outside = sorted[start - 1];
  const boundary = selected[0];
  if (!outside || !boundary || outside.score !== boundary.score) {
    return new Set(selected.map((member) => member.userId));
  }
  return new Set(
    selected
      .filter((member) => member.score !== boundary.score)
      .map((member) => member.userId),
  );
};

/**
 * Pure snapshot calculation. Every input user produces exactly one decision
 * based on their league at the start of the job.
 */
export const buildLeagueDecisions = (members: LeagueMember[]) => {
  const decisions: LeagueDecision[] = [];
  const details = {} as Record<League, LeagueDetail>;

  for (const league of LEAGUE_ORDER) {
    const sorted = members
      .filter((member) => member.league === league)
      .sort((a, b) => b.score - a.score || a.userId.localeCompare(b.userId));

    const moveCount =
      sorted.length >= MIN_LEAGUE_SIZE
        ? Math.max(1, Math.floor(sorted.length * 0.2))
        : 0;
    const promoted =
      league === 'DIAMOND' ? new Set<string>() : untiedTop(sorted, moveCount);
    const demoted =
      league === 'BRONZE' ? new Set<string>() : untiedBottom(sorted, moveCount);

    for (const member of sorted) {
      if (promoted.has(member.userId)) {
        decisions.push({
          ...member,
          nextLeague: promoteLeague(league),
          result: 'PROMOTED',
        });
      } else if (demoted.has(member.userId)) {
        decisions.push({
          ...member,
          nextLeague: demoteLeague(league),
          result: 'DEMOTED',
        });
      } else {
        decisions.push({ ...member, nextLeague: league, result: 'STAYED' });
      }
    }

    details[league] = {
      users: sorted.length,
      promoted: promoted.size,
      demoted: demoted.size,
      topScore: sorted[0]?.score ?? 0,
      bottomScore: sorted[sorted.length - 1]?.score ?? 0,
    };
  }

  return {
    decisions,
    details,
    promotions: decisions.filter((item) => item.result === 'PROMOTED').length,
    demotions: decisions.filter((item) => item.result === 'DEMOTED').length,
  };
};

const isDuplicateWeek = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/**
 * Takes one immutable league snapshot, computes one decision per user, then
 * writes every move and the idempotency log in one transaction.
 */
export const processLeagueReset = async (at = new Date()): Promise<void> => {
  const { previousStart, previousEnd, currentStart, currentEnd } =
    getLeagueWeekBounds(at);

  console.log(
    `[LeagueReset] Processing week ${previousStart.toISOString()} → ${previousEnd.toISOString()}`,
  );

  const alreadyProcessed = await prisma.leagueLog.findFirst({
    where: { weekStart: previousStart },
  });
  if (alreadyProcessed) {
    console.log('[LeagueReset] Already processed this week — skipping.');
    return;
  }

  const profiles = await prisma.profile.findMany({
    select: { userId: true, league: true },
  });
  const weeklyStats = await prisma.weeklyStat.findMany({
    where: {
      startDate: previousStart,
      userId: { in: profiles.map((profile) => profile.userId) },
    },
    select: { userId: true, coinsEarned: true, xpEarned: true },
  });

  const scoreMap = new Map<string, number>();
  for (const stat of weeklyStats) {
    scoreMap.set(
      stat.userId,
      (scoreMap.get(stat.userId) ?? 0) + stat.coinsEarned + stat.xpEarned * 2,
    );
  }
  const snapshot: LeagueMember[] = profiles.map((profile) => ({
    userId: profile.userId,
    league: profile.league,
    score: scoreMap.get(profile.userId) ?? 0,
  }));
  const outcome = buildLeagueDecisions(snapshot);

  try {
    await prisma.$transaction(async (tx) => {
      // The unique weekStart claim prevents two server instances from applying
      // the same reset. Any later error rolls this claim and all moves back.
      await tx.leagueLog.create({
        data: {
          weekStart: previousStart,
          promotionsCount: outcome.promotions,
          demotionsCount: outcome.demotions,
          detailsJson: outcome.details as unknown as Prisma.InputJsonValue,
        },
      });

      for (const league of LEAGUE_ORDER) {
        const promoted = outcome.decisions
          .filter((item) => item.league === league && item.result === 'PROMOTED')
          .map((item) => item.userId);
        const demoted = outcome.decisions
          .filter((item) => item.league === league && item.result === 'DEMOTED')
          .map((item) => item.userId);

        if (promoted.length > 0) {
          await tx.profile.updateMany({
            where: { userId: { in: promoted }, league },
            data: { league: promoteLeague(league) },
          });
        }
        if (demoted.length > 0) {
          await tx.profile.updateMany({
            where: { userId: { in: demoted }, league },
            data: { league: demoteLeague(league) },
          });
        }
      }

      const [allUsers, existingCurrentWeek] = await Promise.all([
        tx.user.findMany({ select: { id: true } }),
        tx.weeklyStat.findMany({
          where: { startDate: currentStart },
          select: { userId: true },
        }),
      ]);
      const existingIds = new Set(existingCurrentWeek.map((stat) => stat.userId));
      const missing = allUsers.filter((user) => !existingIds.has(user.id));
      if (missing.length > 0) {
        await tx.weeklyStat.createMany({
          data: missing.map((user) => ({
            userId: user.id,
            startDate: currentStart,
            endDate: currentEnd,
          })),
          skipDuplicates: true,
        });
      }
    });
  } catch (error) {
    if (isDuplicateWeek(error)) {
      console.log('[LeagueReset] Another instance already processed this week — skipping.');
      return;
    }
    throw error;
  }

  for (const league of LEAGUE_ORDER) {
    const detail = outcome.details[league];
    console.log(
      `[LeagueReset] ${league}: ${detail.users} users | ↑${detail.promoted} promoted | ↓${detail.demoted} demoted`,
    );
  }
  console.log(
    `[LeagueReset] Done. Total promotions: ${outcome.promotions}, demotions: ${outcome.demotions}`,
  );
};

/** Schedules the reset every Monday at 00:00 UTC. */
export const registerLeagueResetJob = (): void => {
  cron.schedule(
    '0 0 * * 1',
    async () => {
      try {
        await processLeagueReset();
      } catch (error) {
        console.error('[LeagueReset] Job failed:', error);
      }
    },
    { timezone: 'Asia/Tashkent' },
  );
  console.log('Weekly league reset job registered (every Monday 00:00 Tashkent)');
};
