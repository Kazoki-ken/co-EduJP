import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { effectiveTier } from '../services/entitlement.service';
import type { AiConfig } from './config';

/**
 * Every AI conversation (Sensei and topic companions) is a Premium section
 * behind the global AI switch; admins may always test it. Returns the
 * learner's AI profile, created on first use.
 */
export async function requirePremiumAi(userId: string, config: AiConfig, premiumMessage = 'Sensei AI Premium bilan ochiladi.') {
  if (!config.enabled) throw createError('AI hozircha administrator tomonidan o‘chirilgan.', 503);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, tier: true, premiumUntil: true } });
  if (!user || (user.role !== 'ADMIN' && effectiveTier(user) === 'FREE')) throw createError(premiumMessage, 402);
  return prisma.aiProfile.upsert({ where: { userId }, create: { userId }, update: {} });
}

export async function hasPremiumAi(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, tier: true, premiumUntil: true } });
  return !!user && (user.role === 'ADMIN' || effectiveTier(user) !== 'FREE');
}
