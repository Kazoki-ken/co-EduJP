import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { recordRelease, releaseSnapshotSchema } from './release-snapshot';
import { assertCourseStaff, validateReferences } from './service';

export async function listReleases(actorId: string, courseId: string) {
  await assertCourseStaff(courseId, actorId, 'edit');
  return prisma.courseRelease.findMany({ where: { courseId }, orderBy: { version: 'desc' }, select: { version: true, createdAt: true, createdById: true, restoredFrom: true }, take: 100 });
}
export async function restoreRelease(actorId: string, courseId: string, version: number, expectedRelease: number, reason: string) {
  return prisma.$transaction(async db => {
    await db.$queryRaw`SELECT "id" FROM "courses" WHERE "id" = ${courseId} FOR UPDATE`;
    await assertCourseStaff(courseId, actorId, 'publish', db);
    const course = await db.course.findUniqueOrThrow({ where: { id: courseId } });
    if (course.archivedAt || course.releaseVersion !== expectedRelease) throw createError('Kurs arxivlangan yoki release o‘zgargan.', 409);
    const source = await db.courseRelease.findUnique({ where: { courseId_version: { courseId, version } } });
    if (!source) throw createError('Nashr versiyasi topilmadi.', 404);
    const snapshot = releaseSnapshotSchema.parse(source.snapshot);
    const currentLessons = await db.courseLesson.findMany({ where: { courseId }, select: { id: true } });
    if (currentLessons.length !== snapshot.lessons.length || currentLessons.some(lesson => !snapshot.lessons.some(item => item.id === lesson.id))) throw createError('Kurs tuzilmasi o‘zgargan; bu nusxani xavfsiz tiklab bo‘lmaydi.', 409);
    for (const lesson of snapshot.lessons) await validateReferences(db, courseId, lesson.content);
    for (const lesson of snapshot.lessons) await db.courseLesson.update({ where: { id: lesson.id }, data: { published: lesson.content, publishedVersion: lesson.version } });
    for (const chapter of snapshot.chapters) await db.courseChapter.update({ where: { id: chapter.id }, data: { title: chapter.title } });
    const nextVersion = expectedRelease + 1;
    await recordRelease(db, courseId, nextVersion, actorId, snapshot, version);
    // Drafts, completion and manual/earned unlocks remain untouched.
    await db.course.update({ where: { id: courseId }, data: { title: snapshot.title, releaseVersion: nextVersion, publishedAt: new Date() } });
    await db.courseAudit.create({ data: { courseId, actorId, action: 'ROLLBACK', targetId: courseId, reason, details: { sourceVersion: version, previousVersion: expectedRelease, releaseVersion: nextVersion } } });
    return { restored: true, releaseVersion: nextVersion, restoredFrom: version };
  }, { timeout: 30_000 });
}
