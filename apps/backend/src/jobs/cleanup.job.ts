import cron from 'node-cron';
import prisma from '../lib/prisma';
import { expireLapsedPremium } from '../services/entitlement.service';
import { expireStaleCheckouts } from '../services/payment.service';
import { syncAllPlaySubscriptions } from '../services/playSubscription.service';
import { syncUserAppleSubscriptions } from '../apple/subscriptions';
import { sweepOrphanCardImages } from '../services/card-image.service';
import { pruneErrorReports } from '../services/error-report.service';
import { resetBrokenStreaks } from '../services/streak.service';

/**
 * Removes rows that are no longer usable:
 *  - refresh tokens past their expiry, and revoked tokens older than a day
 *    (the extra day keeps the rotation grace window and reuse detection honest)
 *  - expired Telegram auth sessions
 *  - completed or expired game sessions older than 30 days
 *  - flashcard pictures no word has used for a day (uploads whose card was
 *    never saved, or that a failed cleanup left behind)
 *  - error reports: resolved ones after 30 days, any after 90 days
 *
 * It also downgrades users whose premium subscription has lapsed.
 */
export const runCleanup = async (): Promise<void> => {
  const now = new Date();
  await prisma.appleAuthChallenge.deleteMany({ where: { expiresAt: { lt: now } } });
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [expiredTokens, staleRevoked, authSessions, gameSessions] = await Promise.all([
    prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.refreshToken.deleteMany({ where: { revokedAt: { lt: oneDayAgo } } }),
    prisma.authSession.deleteMany({ where: { expiresAt: { lt: oneDayAgo } } }),
    prisma.gameSession.deleteMany({ where: { createdAt: { lt: thirtyDaysAgo } } }),
  ]);

  // Bookkeeping only: effectiveTier() already reads a past date as FREE, so a
  // missed run never leaves unpaid access open — it just keeps the stored
  // column honest for admin listings.
  const downgraded = await expireLapsedPremium();
  const staleCheckouts = await expireStaleCheckouts();
  const cardImages = await sweepOrphanCardImages();
  const errorReports = await pruneErrorReports();

  console.log(
    `[Cleanup] refresh tokens: ${expiredTokens.count} expired, ${staleRevoked.count} revoked | ` +
      `auth sessions: ${authSessions.count} | game sessions: ${gameSessions.count} | ` +
      `premium expired: ${downgraded} | stale checkouts: ${staleCheckouts} | card images: ${cardImages} | ` +
      `error reports: ${errorReports.count}`,
  );
};

/** Schedules the cleanup for 03:15 UTC every day. */
export const registerCleanupJob = (): void => {
  cron.schedule('0 * * * *', async () => {
    try { await syncAllPlaySubscriptions(); }
    catch (error) { console.error('[Play Billing] Hourly sync failed:', error); }
    try { await syncUserAppleSubscriptions(); }
    catch { console.error('[App Store] Hourly sync failed'); }
    try {
      const reset = await resetBrokenStreaks();
      if (reset) console.log(`[Streak] ${reset} broken streak(s) reset to 0`);
    } catch (error) { console.error('[Streak] Hourly reset failed:', error); }
  }, { timezone: 'UTC' });
  cron.schedule(
    '15 3 * * *',
    async () => {
      try {
        await runCleanup();
      } catch (err) {
        console.error('[Cleanup] ❌ Job failed:', err);
      }
    },
    { timezone: 'UTC' },
  );

  console.log('🧹 Daily cleanup job registered (03:15 UTC)');
};
