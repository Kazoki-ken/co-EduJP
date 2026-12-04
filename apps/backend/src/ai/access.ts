import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { effectiveTier, getLimits } from '../services/entitlement.service';
import type { AiConfig } from './config';

/**
 * Who may talk to the AI (Sensei and topic companions): admins, Premium users,
 * and free users while the free tier has a daily AI allowance. The admin panel
 * setting «Bepul — kunlik AI xabar» decides it: 0 keeps AI Premium-only, a
 * number opens it with that many replies a day (counted by consumeChatQuota),
 * empty/"cheksiz" opens it without a cap.
 */
async function aiAllowed(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, tier: true, premiumUntil: true } });
  if (!user) return false;
  if (user.role === 'ADMIN' || effectiveTier(user) !== 'FREE') return true;
  return (await getLimits('FREE')).dailyAiMessages !== 0;
}

/** Throws unless AI is on and this learner may use it; returns their AI profile, created on first use. */
export async function requirePremiumAi(userId: string, config: AiConfig, premiumMessage = 'Sensei AI Premium bilan ochiladi.') {
  if (!config.enabled) throw createError('AI hozircha administrator tomonidan o‘chirilgan.', 503);
  if (!(await aiAllowed(userId))) throw createError(premiumMessage, 402);
  return prisma.aiProfile.upsert({ where: { userId }, create: { userId }, update: {} });
}

export async function hasPremiumAi(userId: string) {
  return aiAllowed(userId);
}
