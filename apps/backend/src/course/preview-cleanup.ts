import type { PrismaClient } from '@prisma/client';

/** Only the isolated preview database may run this destructive cleanup. */
export async function cleanupStaffPreview(db: PrismaClient, replace?: { sourceUid: string; courseId: string }) {
  const identity = await db.$queryRaw<{ database: string; role: string }[]>`SELECT current_database() AS database, current_user AS role`;
  if (identity[0]?.database !== 'edujp_course_preview' || identity[0]?.role !== 'edujp_preview') throw new Error('Preview cleanup requires the isolated database role.');
  return db.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(78432152)`;
    const sessions = await tx.loginSession.findMany({ where: { userId: { startsWith: 'preview_' } }, select: { userId: true, expiresAt: true, revokedAt: true, userAgent: true } });
    const now = Date.now();
    const ids = sessions.filter(session => {
      if (session.revokedAt || session.expiresAt.getTime() <= now) return true;
      if (!replace) return false;
      try { const binding = JSON.parse(session.userAgent ?? '{}'); return binding.sourceUid === replace.sourceUid && binding.courseId === replace.courseId; } catch { return true; }
    }).map(session => session.userId);
    // All learner-owned progress, saves, games, attempts and sessions cascade.
    const removed = await tx.user.deleteMany({ where: { id: { startsWith: 'preview_', in: ids } } });
    if (await tx.user.count() === 0) {
      await tx.courseAudit.deleteMany(); await tx.courseRelease.deleteMany();
      await tx.courseLessonRevision.deleteMany(); await tx.courseMixedSession.deleteMany();
      await tx.courseLesson.deleteMany(); await tx.courseChapter.deleteMany();
      await tx.courseMediaAsset.deleteMany(); await tx.course.deleteMany();
      await tx.wordTopic.deleteMany(); await tx.topic.deleteMany();
      await tx.word.deleteMany(); await tx.book.deleteMany();
    }
    return removed.count;
  }, { timeout: 60_000 });
}
