import type { GameType } from '@prisma/client';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { effectiveTier } from './entitlement.service';

/**
 * The learning games (flashcards, test, match, write, mixed) are free and
 * unlimited for everyone. The arcade games are Premium; Kosmik is additionally
 * still being tested, so only admins may open it for now.
 */
const PREMIUM_GAMES: readonly GameType[] = ['BLOCKS', 'SHOOTER'];

export async function assertGameAccess(userId: string, gameType: GameType): Promise<void> {
  if (!PREMIUM_GAMES.includes(gameType)) return;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, tier: true, premiumUntil: true },
  });
  if (user?.role === 'ADMIN') return;
  if (gameType === 'SHOOTER') throw createError('Kosmik hozircha yopiq. O‘yin sinov bosqichida.', 403);
  if (!user || effectiveTier(user) === 'FREE') throw createError('Blok jumboq Premium bilan ochiladi.', 402);
}
