import { Prisma, type CourseLessonProgress } from '@prisma/client';
import prisma from '../lib/prisma';
import { createError } from '../middleware/error.middleware';
import { contentHash, emptyLessonContent, lessonContentSchema, publicationProblems, studentLessonContent, type LessonContent } from './content';
import { canCourseStaff, lessonAccess, type CourseAction, type LessonCompletion } from './policy';
import { recordRelease } from './release-snapshot';

type DB = Prisma.TransactionClient;
export async function assertCourseStaff(courseId: string, userId: string, action: CourseAction, db: DB = prisma) {
  const access = await db.courseStaff.findUnique({ where: { courseId_userId: { courseId, userId } } });
  if (!access || !canCourseStaff(access.role, action)) throw createError('Bu kurs amali uchun vakolatingiz yo‘q.', 403);
  return access;
}
async function lockCourse(db: DB, courseId: string) {
  await db.$queryRaw`SELECT "id" FROM "courses" WHERE "id" = ${courseId} FOR UPDATE`;
}
async function audit(db: DB, courseId: string, actorId: string, action: string, targetId: string, reason: string, details: Prisma.InputJsonValue = {}) {
  await db.courseAudit.create({ data: { courseId, actorId, action, targetId, reason, details } });
}
export async function initializeN5(ownerId: string) {
  return prisma.$transaction(async db => {
    const owner = await db.user.findUnique({ where: { id: ownerId }, select: { role: true } });
    if (owner?.role !== 'ADMIN') throw createError('Kurs egasi mavjud KitsuGO admini bo‘lishi kerak.', 403);
    const course = await db.course.upsert({ where: { slug: 'n5' }, create: { slug: 'n5', title: 'N5 darslari', requireWordLevel2: false }, update: {} });
    await lockCourse(db, course.id);
    // Running initialization again never overwrites content, staff, or progress.
    const count = await db.courseLesson.count({ where: { courseId: course.id } });
    if (count === 0) {
      for (let chapter = 1; chapter <= 5; chapter++) {
        const item = await db.courseChapter.create({ data: { courseId: course.id, position: chapter, title: `${chapter}-bosqich` } });
        for (let offset = 1; offset <= 5; offset++) {
          const position = (chapter - 1) * 5 + offset;
          await db.courseLesson.create({ data: { courseId: course.id, chapterId: item.id, position, draft: emptyLessonContent(position) } });
        }
      }
    } else if (count !== 25) throw createError('Mavjud N5 tuzilmasi 25 dars emas. Kontentni o‘chirmasdan alohida moslash kerak.', 409);
    await db.courseStaff.upsert({ where: { courseId_userId: { courseId: course.id, userId: ownerId } }, create: { courseId: course.id, userId: ownerId, role: 'OWNER' }, update: { role: 'OWNER' } });
    return { courseId: course.id, slug: course.slug, chapters: 5, lessons: 25 };
  });
}

export async function listStaffCourses(userId: string) {
  const entries = await prisma.courseStaff.findMany({ where: { userId }, include: { course: { include: { chapters: { orderBy: { position: 'asc' } }, lessons: { orderBy: { position: 'asc' } } } } } });
  return Promise.all(entries.map(async ({ role, course }) => {
    const media = await prisma.courseMediaAsset.findMany({ where: { courseId: course.id, kind: 'VIDEO' }, select: { id: true, status: true } });
    const statuses = new Map(media.map(asset => [asset.id, asset.status]));
    return { id: course.id, slug: course.slug, title: course.title, role, requireWordLevel2: course.requireWordLevel2, releaseVersion: course.releaseVersion, publishedAt: course.publishedAt, chapters: course.chapters, lessons: course.lessons.map(lesson => {
      const content = lessonContentSchema.parse(lesson.draft);
      const videos = Object.values(content.sections).map(section => section.videoAssetId ? statuses.get(section.videoAssetId) ?? 'MISSING' : 'MISSING');
      return { id: lesson.id, chapterId: lesson.chapterId, position: lesson.position, title: content.title, draftVersion: lesson.draftVersion, reviewState: lesson.reviewState, publishedVersion: lesson.publishedVersion, updatedAt: lesson.updatedAt, readiness: { videos, topics: content.topicIds.length, questions: content.exam.questions.length } };
    }) };
  }));
}
export async function staffLesson(userId: string, courseId: string, lessonId: string) {
  await assertCourseStaff(courseId, userId, 'edit');
  const lesson = await prisma.courseLesson.findFirst({ where: { id: lessonId, courseId } });
  if (!lesson) throw createError('Dars topilmadi.', 404);
  const history = await prisma.courseAudit.findMany({ where: { courseId, targetId: lessonId }, orderBy: { createdAt: 'desc' }, take: 30, select: { action: true, reason: true, createdAt: true, actorId: true } });
  return { ...lesson, history };
}
async function archiveDraft(db: DB, lesson: { id: string; courseId: string; draftVersion: number; draft: Prisma.JsonValue; reviewState: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'RETURNED'; lastEditorId: string | null }) {
  await db.courseLessonRevision.upsert({
    where: { lessonId_version: { lessonId: lesson.id, version: lesson.draftVersion } },
    create: { courseId: lesson.courseId, lessonId: lesson.id, version: lesson.draftVersion, content: lesson.draft as Prisma.InputJsonValue, reviewState: lesson.reviewState, editorId: lesson.lastEditorId },
    update: {},
  });
}
export async function listDraftRevisions(actorId: string, courseId: string, lessonId: string) {
  await assertCourseStaff(courseId, actorId, 'edit');
  const current = await prisma.courseLesson.findFirst({ where: { id: lessonId, courseId }, select: { draftVersion: true, reviewState: true, updatedAt: true } });
  if (!current) throw createError('Dars topilmadi.', 404);
  const revisions = await prisma.courseLessonRevision.findMany({ where: { courseId, lessonId }, orderBy: { version: 'desc' }, take: 100, select: { version: true, reviewState: true, editorId: true, createdAt: true } });
  return { current, revisions };
}
export async function restoreDraft(actorId: string, courseId: string, lessonId: string, version: number, expectedVersion: number, reason: string) {
  return prisma.$transaction(async db => {
    await lockCourse(db, courseId); await assertCourseStaff(courseId, actorId, 'edit', db);
    const current = await db.courseLesson.findFirst({ where: { id: lessonId, courseId, draftVersion: expectedVersion } });
    if (!current) throw createError('Qoralama boshqa oynada yangilangan. Sahifani qayta oching.', 409);
    const previous = await db.courseLessonRevision.findUnique({ where: { lessonId_version: { lessonId, version } } });
    if (!previous || previous.courseId !== courseId) throw createError('Saqlangan qoralama versiyasi topilmadi.', 404);
    lessonContentSchema.parse(previous.content);
    await archiveDraft(db, current);
    const restored = await db.courseLesson.update({ where: { id: lessonId }, data: { draft: previous.content as Prisma.InputJsonValue, draftVersion: { increment: 1 }, reviewState: 'DRAFT', approvedHash: null, lastEditorId: actorId } });
    await audit(db, courseId, actorId, 'RESTORE_DRAFT', lessonId, reason, { fromVersion: expectedVersion, restoredVersion: version, newVersion: restored.draftVersion });
    return restored;
  });
}
export async function saveDraft(userId: string, courseId: string, lessonId: string, expectedVersion: number, input: unknown) {
  const content = lessonContentSchema.parse(input);
  return prisma.$transaction(async db => {
    await lockCourse(db, courseId); await assertCourseStaff(courseId, userId, 'edit', db);
    const current = await db.courseLesson.findFirst({ where: { id: lessonId, courseId, draftVersion: expectedVersion } });
    if (!current) throw createError('Dars boshqa oynada yangilangan. Yangi nusxani oching; yozganingizni yo‘qotmang.', 409);
    await archiveDraft(db, current);
    const result = await db.courseLesson.updateMany({ where: { id: lessonId, courseId, draftVersion: expectedVersion }, data: { draft: content, draftVersion: { increment: 1 }, reviewState: 'DRAFT', approvedHash: null, lastEditorId: userId } });
    if (!result.count) throw createError('Dars boshqa oynada yangilangan. Yangi nusxani oching; yozganingizni yo‘qotmang.', 409);
    await audit(db, courseId, userId, 'SAVE_DRAFT', lessonId, 'Dars qoralamasi yangilandi.', { previousVersion: expectedVersion });
    return db.courseLesson.findUniqueOrThrow({ where: { id: lessonId } });
  });
}

export async function assignVideoAssets(actorId: string, courseId: string, assignments: { lessonId: string; expectedVersion: number; section: 'vocabulary' | 'grammar' | 'examples'; assetId: string }[], reason: string) {
  const unique = new Set(assignments.map(item => `${item.lessonId}:${item.section}`));
  if (!assignments.length || assignments.length > 75 || unique.size !== assignments.length) throw createError('Har dars bo‘limiga bitta video tanlang; limit 75.', 400);
  return prisma.$transaction(async db => {
    await lockCourse(db, courseId); await assertCourseStaff(courseId, actorId, 'edit', db);
    const assetIds = [...new Set(assignments.map(item => item.assetId))];
    const assets = await db.courseMediaAsset.count({ where: { id: { in: assetIds }, courseId, kind: 'VIDEO', status: { not: 'FAILED' } } });
    if (assets !== assetIds.length) throw createError('Video shu kursga tegishli emas yoki qayta ishlashda xato bor.', 422);
    const updated = [];
    for (const lessonId of new Set(assignments.map(item => item.lessonId))) {
      const rows = assignments.filter(item => item.lessonId === lessonId);
      const lesson = await db.courseLesson.findFirst({ where: { id: lessonId, courseId } });
      if (!lesson || rows.some(item => item.expectedVersion !== lesson.draftVersion)) throw createError('Dars boshqa oynada yangilangan. Ro‘yxatni yangilab qayta biriktiring.', 409);
      const content = lessonContentSchema.parse(lesson.draft);
      rows.forEach(item => { content.sections[item.section].videoAssetId = item.assetId; });
      await archiveDraft(db, lesson);
      const next = await db.courseLesson.update({ where: { id: lesson.id }, data: { draft: content, draftVersion: { increment: 1 }, reviewState: 'DRAFT', approvedHash: null, lastEditorId: actorId }, select: { id: true, draftVersion: true } });
      await audit(db, courseId, actorId, 'ASSIGN_VIDEOS', lesson.id, reason, { previousVersion: lesson.draftVersion, sections: rows.map(item => item.section), assetIds: rows.map(item => item.assetId) });
      updated.push(next);
    }
    return { lessons: updated };
  });
}

export async function validateReferences(db: DB, courseId: string, content: LessonContent) {
  const problems = publicationProblems(content);
  if (problems.length) throw createError(problems.join(' '), 422);
  const topics = await db.topic.findMany({ where: { id: { in: content.topicIds }, OR: [{ authorId: null }, { isPublic: true, author: { role: 'ADMIN' } }] }, select: { id: true, wordTopics: { select: { wordId: true } } } });
  if (topics.length !== content.topicIds.length) throw createError('Faqat ochiq, KitsuGO admini joylagan mavzularni biriktiring.', 422);
  if (new Set(topics.flatMap(topic => topic.wordTopics.map(word => word.wordId))).size < 4) throw createError('Aralashma uchun kamida 4 ta noyob so‘z kerak.', 422);
  const videoIds = [...new Set(Object.values(content.sections).map(section => section.videoAssetId!))];
  const videos = await db.courseMediaAsset.findMany({ where: { id: { in: videoIds }, courseId, kind: 'VIDEO', status: 'READY', durationSeconds: { gt: 0 } } });
  if (videos.length !== videoIds.length) throw createError('Uchala video ham shu kursga tegishli va tayyor bo‘lishi kerak.', 422);
  const blocks = Object.values(content.sections).flatMap(section => section.blocks).filter(block => block.type !== 'text' && block.enabled);
  const assetIds = [...new Set(blocks.map(block => 'assetId' in block ? block.assetId : ''))];
  const questionAssets = content.exam.questions.flatMap(question => [
    ...(question.imageAssetId ? [{ id: question.imageAssetId, kind: 'IMAGE' }] : []),
    ...(question.audioAssetId ? [{ id: question.audioAssetId, kind: 'AUDIO' }] : []),
  ]);
  assetIds.push(...questionAssets.map(asset => asset.id));
  const assets = await db.courseMediaAsset.findMany({ where: { id: { in: assetIds }, courseId, status: 'READY' } });
  for (const block of blocks) {
    if (!('assetId' in block) || !assets.some(asset => asset.id === block.assetId && asset.kind === (block.type === 'pdf' ? 'PDF' : 'IMAGE'))) throw createError('Qo‘shimcha fayl shu kursga tegishli, mos turda va tayyor bo‘lishi kerak.', 422);
  }
  for (const reference of questionAssets) if (!assets.some(asset => asset.id === reference.id && asset.kind === reference.kind)) throw createError('Savol fayli shu kursga tegishli, mos turda va tayyor bo‘lishi kerak.', 422);
}
export async function submitLesson(userId: string, courseId: string, lessonId: string, expectedVersion: number) {
  return prisma.$transaction(async db => {
    await lockCourse(db, courseId); await assertCourseStaff(courseId, userId, 'submit', db);
    const lesson = await db.courseLesson.findFirst({ where: { id: lessonId, courseId, draftVersion: expectedVersion } });
    if (!lesson) throw createError('Dars versiyasi o‘zgargan.', 409);
    if (!['DRAFT', 'RETURNED'].includes(lesson.reviewState)) throw createError('Bu dars allaqachon tekshiruvga yuborilgan.', 409);
    await validateReferences(db, courseId, lessonContentSchema.parse(lesson.draft));
    await db.courseLesson.update({ where: { id: lessonId }, data: { reviewState: 'SUBMITTED', approvedHash: null } });
    await audit(db, courseId, userId, 'SUBMIT', lessonId, 'Tekshiruvga yuborildi.', { version: expectedVersion });
    return { submitted: true };
  });
}
export async function reviewLesson(userId: string, courseId: string, lessonId: string, expectedVersion: number, approve: boolean, reason: string) {
  return prisma.$transaction(async db => {
    await lockCourse(db, courseId); const access = await assertCourseStaff(courseId, userId, 'review', db);
    const lesson = await db.courseLesson.findFirst({ where: { id: lessonId, courseId, draftVersion: expectedVersion, reviewState: 'SUBMITTED' } });
    if (!lesson) throw createError('Tekshiruvdagi darsning versiyasi o‘zgargan.', 409);
    if (approve && lesson.lastEditorId === userId && access.role !== 'OWNER') throw createError('O‘zingiz tahrirlagan qoralamani boshqa tekshiruvchi tasdiqlasin.', 403);
    const content = lessonContentSchema.parse(lesson.draft);
    if (approve) await validateReferences(db, courseId, content);
    await db.courseLesson.update({ where: { id: lessonId }, data: { reviewState: approve ? 'APPROVED' : 'RETURNED', approvedHash: approve ? contentHash(content) : null } });
    await audit(db, courseId, userId, approve ? 'APPROVE' : 'RETURN', lessonId, reason, { version: expectedVersion });
    return { approved: approve };
  });
}
export async function releaseCourse(userId: string, courseId: string, expectedRelease: number, reason: string) {
  return prisma.$transaction(async db => {
    await lockCourse(db, courseId); await assertCourseStaff(courseId, userId, 'publish', db);
    const course = await db.course.findUniqueOrThrow({ where: { id: courseId }, include: { chapters: true, lessons: { orderBy: { position: 'asc' } } } });
    if (course.archivedAt || course.releaseVersion !== expectedRelease) throw createError('Kurs arxivlangan yoki boshqa release chiqarilgan.', 409);
    if (!course.lessons.length || (course.slug === 'n5' && (course.lessons.length !== 25 || course.chapters.length !== 5))) throw createError('N5 uchun 5 bosqich va 25 dars to‘liq tayyor bo‘lishi kerak.', 422);
    for (const lesson of course.lessons) {
      const content = lessonContentSchema.parse(lesson.draft);
      if (lesson.reviewState !== 'APPROVED' || lesson.approvedHash !== contentHash(content)) throw createError(`${lesson.position}-darsning joriy nusxasi tasdiqlanmagan.`, 422);
      await validateReferences(db, courseId, content);
    }
    await recordRelease(db, courseId, expectedRelease + 1, userId, { title: course.title, chapters: course.chapters.map(chapter => ({ id: chapter.id, title: chapter.title, position: chapter.position })), lessons: course.lessons.map(lesson => ({ id: lesson.id, chapterId: lesson.chapterId, position: lesson.position, version: lesson.draftVersion, content: lessonContentSchema.parse(lesson.draft) })) });
    for (const lesson of course.lessons) await db.courseLesson.update({ where: { id: lesson.id }, data: { published: lesson.draft as Prisma.InputJsonValue, publishedVersion: lesson.draftVersion } });
    await db.course.update({ where: { id: courseId }, data: { publishedAt: new Date(), releaseVersion: { increment: 1 } } });
    await audit(db, courseId, userId, 'RELEASE', courseId, reason, { releaseVersion: expectedRelease + 1 });
    return { released: true, releaseVersion: expectedRelease + 1 };
  }, { timeout: 30_000 });
}
export async function updateWordGate(userId: string, courseId: string, enabled: boolean, reason: string) {
  return prisma.$transaction(async db => {
    await lockCourse(db, courseId); await assertCourseStaff(courseId, userId, 'configure', db);
    const previous = await db.course.findUniqueOrThrow({ where: { id: courseId } });
    await db.course.update({ where: { id: courseId }, data: { requireWordLevel2: enabled } });
    await audit(db, courseId, userId, 'WORD_GATE', courseId, reason, { previous: previous.requireWordLevel2, enabled });
    return { requireWordLevel2: enabled };
  });
}
export async function assignStaff(userId: string, courseId: string, targetUserId: string, role: 'OPERATOR' | 'REVIEWER', reason: string) {
  return prisma.$transaction(async db => {
    await lockCourse(db, courseId); await assertCourseStaff(courseId, userId, 'manageStaff', db);
    const previous = await db.courseStaff.findUnique({ where: { courseId_userId: { courseId, userId: targetUserId } } });
    if (previous?.role === 'OWNER') throw createError('Kurs egasining vakolatini bu amal bilan almashtirib bo‘lmaydi.', 403);
    if (!await db.user.findUnique({ where: { id: targetUserId }, select: { id: true } })) throw createError('Foydalanuvchi topilmadi.', 404);
    const access = await db.courseStaff.upsert({ where: { courseId_userId: { courseId, userId: targetUserId } }, create: { courseId, userId: targetUserId, role }, update: { role } });
    await audit(db, courseId, userId, 'STAFF', targetUserId, reason, { previous: previous?.role ?? null, role });
    return access;
  });
}

export async function lookupCourseUser(actorId: string, courseId: string, username: string) {
  await assertCourseStaff(courseId, actorId, 'trial');
  const user = await prisma.user.findUnique({ where: { username }, select: { id: true, username: true } });
  if (!user) throw createError('Bu login bilan foydalanuvchi topilmadi.', 404);
  const enrollment = await prisma.courseEnrollment.findUnique({ where: { courseId_userId: { courseId, userId: user.id } }, select: { expiresAt: true, revokedAt: true } });
  return { ...user, enrollment };
}
export async function listCourseStaff(actorId: string, courseId: string) {
  await assertCourseStaff(courseId, actorId, 'manageStaff');
  return prisma.courseStaff.findMany({ where: { courseId }, include: { user: { select: { username: true } } }, orderBy: { createdAt: 'asc' } });
}
export async function removeCourseStaff(actorId: string, courseId: string, userId: string, reason: string) {
  return prisma.$transaction(async db => {
    await lockCourse(db, courseId); await assertCourseStaff(courseId, actorId, 'manageStaff', db);
    const target = await db.courseStaff.findUnique({ where: { courseId_userId: { courseId, userId } } });
    if (target?.role === 'OWNER') throw createError('Kurs egasining vakolatini olib tashlab bo‘lmaydi.', 403);
    await db.courseStaff.deleteMany({ where: { courseId, userId } });
    await audit(db, courseId, actorId, 'REMOVE_STAFF', userId, reason, { previous: target?.role ?? null });
    return { removed: true };
  });
}

export const completionFromProgress = (row?: CourseLessonProgress): LessonCompletion => ({ vocabulary: !!row?.vocabularyAt, grammar: !!row?.grammarAt, examples: !!row?.examplesAt, exam: !!row?.examAt });
export async function courseCatalog(userId: string, slug: string) {
  const course = await prisma.course.findUnique({ where: { slug }, include: { chapters: { orderBy: { position: 'asc' } }, lessons: { orderBy: { position: 'asc' } } } });
  if (!course || !course.publishedAt || course.archivedAt) throw createError('Kurs hali nashr qilinmagan.', 404);
  const enrollment = await prisma.courseEnrollment.findUnique({ where: { courseId_userId: { courseId: course.id, userId } } });
  const now = new Date(), hasAccess = !!enrollment && !enrollment.revokedAt && enrollment.startsAt <= now && enrollment.expiresAt > now;
  return { id: course.id, slug, title: course.title, hasAccess, expiresAt: hasAccess ? enrollment!.expiresAt : null, requireWordLevel2: course.requireWordLevel2, releaseVersion: course.releaseVersion,
    chapters: course.chapters.map(({ id, title, position }) => ({ id, title, position })),
    lessons: course.lessons.map(lesson => { const content = lessonContentSchema.parse(lesson.published); return { id: lesson.id, title: content.title, subtitle: content.subtitle, chapterId: lesson.chapterId, position: lesson.position }; }),
  };
}
async function activeCourse(userId: string, slug: string) {
  const course = await prisma.course.findUnique({ where: { slug }, include: { chapters: { orderBy: { position: 'asc' } }, lessons: { orderBy: { position: 'asc' } } } });
  if (!course || !course.publishedAt || course.archivedAt) throw createError('Kurs hali nashr qilinmagan.', 404);
  const now = new Date();
  const enrollment = await prisma.courseEnrollment.findUnique({ where: { courseId_userId: { courseId: course.id, userId } } });
  if (!enrollment || enrollment.revokedAt || enrollment.startsAt > now || enrollment.expiresAt <= now) throw createError('Kursga faol kirish huquqi kerak.', 403);
  return course;
}
export async function studentMap(userId: string, slug: string) {
  const course = await activeCourse(userId, slug);
  const contents = course.lessons.map(lesson => lessonContentSchema.parse(lesson.published));
  const topics = await prisma.topic.findMany({ where: { id: { in: [...new Set(contents.flatMap(content => content.topicIds))] } }, select: { id: true, wordTopics: { select: { wordId: true } } } });
  const wordsByTopic = new Map(topics.map(topic => [topic.id, topic.wordTopics.map(item => item.wordId)]));
  const required = [...new Set(topics.flatMap(topic => topic.wordTopics.map(item => item.wordId)))];
  const [progress, saved, wordProgress] = await Promise.all([
    prisma.courseLessonProgress.findMany({ where: { userId, lessonId: { in: course.lessons.map(lesson => lesson.id) } } }),
    prisma.savedWord.findMany({ where: { userId, wordId: { in: required } }, select: { wordId: true } }),
    prisma.userWordProgress.findMany({ where: { userId, wordId: { in: required } }, select: { wordId: true, level: true } }),
  ]);
  const byLesson = new Map(progress.map(row => [row.lessonId, row]));
  const access = lessonAccess(course.lessons.map((lesson, i) => ({ id: lesson.id, completion: completionFromProgress(byLesson.get(lesson.id)), unlocked: !!byLesson.get(lesson.id)?.unlockedAt, requiredWordIds: contents[i].topicIds.flatMap(id => wordsByTopic.get(id) ?? []) })), new Set(saved.map(word => word.wordId)), new Map(wordProgress.map(word => [word.wordId, word.level])), course.requireWordLevel2);
  // Preserve legitimately earned access; later topic/SRS changes cannot relock it.
  for (const item of access.filter(item => item.unlocked && !byLesson.get(item.id)?.unlockedAt)) {
    await prisma.courseLessonProgress.upsert({ where: { lessonId_userId: { lessonId: item.id, userId } }, create: { lessonId: item.id, userId, unlockedAt: new Date() }, update: { unlockedAt: new Date() } });
  }
  return { id: course.id, slug, title: course.title, releaseVersion: course.releaseVersion, requireWordLevel2: course.requireWordLevel2, chapters: course.chapters, lessons: course.lessons.map((lesson, i) => ({ ...access[i], position: lesson.position, chapterId: lesson.chapterId, title: contents[i].title, subtitle: contents[i].subtitle, completion: completionFromProgress(byLesson.get(lesson.id)) })) };
}
export async function studentLesson(userId: string, slug: string, lessonId: string) {
  const map = await studentMap(userId, slug);
  const access = map.lessons.find(lesson => lesson.id === lessonId);
  if (!access || !access.unlocked) throw createError('Dars qulflangan.', 403);
  const lesson = await prisma.courseLesson.findFirstOrThrow({ where: { id: lessonId, courseId: map.id } });
  return { ...access, courseId: map.id, version: lesson.publishedVersion!, content: studentLessonContent(lessonContentSchema.parse(lesson.published)) };
}
export async function manualUnlock(userId: string, courseId: string, lessonId: string, studentId: string, reason: string) {
  return prisma.$transaction(async db => {
    await lockCourse(db, courseId); await assertCourseStaff(courseId, userId, 'unlock', db);
    if (!await db.courseLesson.findFirst({ where: { id: lessonId, courseId } })) throw createError('Dars topilmadi.', 404);
    const enrollment = await db.courseEnrollment.findUnique({ where: { courseId_userId: { courseId, userId: studentId } } });
    if (!enrollment || enrollment.revokedAt || enrollment.startsAt > new Date() || enrollment.expiresAt <= new Date()) throw createError('O‘quvchining bu kursga faol huquqi yo‘q.', 403);
    const previous = await db.courseLessonProgress.findUnique({ where: { lessonId_userId: { lessonId, userId: studentId } } });
    if (!previous?.unlockedAt) await db.courseLessonProgress.upsert({ where: { lessonId_userId: { lessonId, userId: studentId } }, create: { lessonId, userId: studentId, unlockedAt: new Date() }, update: { unlockedAt: new Date() } });
    await audit(db, courseId, userId, 'MANUAL_UNLOCK', lessonId, reason, { studentId, wasUnlocked: !!previous?.unlockedAt });
    return { unlocked: true };
  });
}
