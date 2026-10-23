import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  db: {
    $queryRaw: vi.fn(),
    courseStaff: { findUnique: vi.fn(), upsert: vi.fn() },
    courseLesson: { findFirst: vi.fn(), updateMany: vi.fn(), update: vi.fn(), findUniqueOrThrow: vi.fn(), count: vi.fn(), create: vi.fn() },
    courseChapter: { create: vi.fn() },
    course: { findUniqueOrThrow: vi.fn(), update: vi.fn(), upsert: vi.fn() },
    courseAudit: { create: vi.fn() },
    courseEnrollment: { findUnique: vi.fn() },
    courseLessonProgress: { findUnique: vi.fn(), upsert: vi.fn() },
    user: { findUnique: vi.fn() },
    topic: { findMany: vi.fn() },
    courseMediaAsset: { findMany: vi.fn() },
    courseLessonRevision: { upsert: vi.fn() },
  },
  transaction: vi.fn(),
}));
vi.mock('../lib/prisma', () => ({ default: { ...mocks.db, $transaction: mocks.transaction } }));
import { initializeN5, manualUnlock, releaseCourse, reviewLesson, saveDraft, submitLesson, updateWordGate } from './service';
import { contentHash, emptyLessonContent } from './content';

describe('course service security and publication', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockImplementation(callback => callback(mocks.db));
    mocks.db.$queryRaw.mockResolvedValue([]);
    mocks.db.courseStaff.findUnique.mockResolvedValue({ courseId: 'course', userId: 'worker', role: 'OPERATOR' });
  });
  it('denies editing when membership belongs to no requested course', async () => {
    mocks.db.courseStaff.findUnique.mockResolvedValue(null);
    await expect(saveDraft('worker', 'other-course', 'lesson', 1, emptyLessonContent(1))).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.db.courseStaff.findUnique).toHaveBeenCalledWith({ where: { courseId_userId: { courseId: 'other-course', userId: 'worker' } } });
    expect(mocks.db.courseLesson.updateMany).not.toHaveBeenCalled();
  });
  it('rejects stale editor saves rather than overwriting another worker', async () => {
    mocks.db.courseLesson.updateMany.mockResolvedValue({ count: 0 });
    await expect(saveDraft('worker', 'course', 'lesson', 3, emptyLessonContent(1))).rejects.toMatchObject({ statusCode: 409 });
    expect(mocks.db.courseAudit.create).not.toHaveBeenCalled();
  });
  it('saving edits invalidates approval while keeping published content and progress', async () => {
    // The current draft is archived as a revision before it is replaced.
    mocks.db.courseLesson.findFirst.mockResolvedValue({ id: 'lesson', courseId: 'course', draftVersion: 3, draft: emptyLessonContent(1), reviewState: 'APPROVED', lastEditorId: 'worker' });
    mocks.db.courseLesson.updateMany.mockResolvedValue({ count: 1 });
    mocks.db.courseLesson.findUniqueOrThrow.mockResolvedValue({ draftVersion: 4 });
    await saveDraft('worker', 'course', 'lesson', 3, emptyLessonContent(1));
    const data = mocks.db.courseLesson.updateMany.mock.calls[0][0].data;
    expect(data).toMatchObject({ reviewState: 'DRAFT', approvedHash: null, draftVersion: { increment: 1 } });
    expect(data).not.toHaveProperty('published');
    expect(mocks.db.courseLessonProgress.upsert).not.toHaveBeenCalled();
  });
  it('allows the optional level2 switch for worker and audits its previous value', async () => {
    mocks.db.course.findUniqueOrThrow.mockResolvedValue({ requireWordLevel2: false });
    await updateWordGate('worker', 'course', true, 'O‘quv dasturi talabi');
    expect(mocks.db.courseAudit.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'WORD_GATE', details: { previous: false, enabled: true } }) }));
  });
  it('prevents operators from reviewing or publishing their own course', async () => {
    await expect(reviewLesson('worker', 'course', 'lesson', 1, true, 'Tayyor')).rejects.toMatchObject({ statusCode: 403 });
    await expect(releaseCourse('worker', 'course', 0, 'Ommaga chiqarish')).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.db.courseLesson.update).not.toHaveBeenCalled();
  });
  it('does not submit incomplete material for review', async () => {
    mocks.db.courseLesson.findFirst.mockResolvedValue({ draft: emptyLessonContent(1), reviewState: 'DRAFT' });
    await expect(submitLesson('worker', 'course', 'lesson', 1)).rejects.toMatchObject({ statusCode: 422 });
    expect(mocks.db.courseLesson.update).not.toHaveBeenCalled();
  });
  it('prevents a reviewer from approving their own edits', async () => {
    mocks.db.courseStaff.findUnique.mockResolvedValue({ role: 'REVIEWER' });
    mocks.db.courseLesson.findFirst.mockResolvedValue({ lastEditorId: 'reviewer', draft: emptyLessonContent(1) });
    await expect(reviewLesson('reviewer', 'course', 'lesson', 1, true, 'Tayyor')).rejects.toMatchObject({ statusCode: 403 });
  });
  it('preflights every lesson before changing any published content', async () => {
    mocks.db.courseStaff.findUnique.mockResolvedValue({ role: 'REVIEWER' });
    const draft = emptyLessonContent(1);
    for (const section of Object.values(draft.sections)) section.videoAssetId = 'video';
    draft.topicIds = ['topic']; draft.exam.questions = [{ id: 'q', stem: 'Savol', explanation: '', choices: ['a', 'b', 'c', 'd'].map((id, i) => ({ id, text: id, correct: i === 0 })) }];
    mocks.db.course.findUniqueOrThrow.mockResolvedValue({ slug: 'n5', releaseVersion: 0, archivedAt: null, chapters: Array(5).fill({}), lessons: Array.from({ length: 25 }, (_, i) => ({ id: `l${i}`, position: i + 1, draft, draftVersion: 1, reviewState: i === 24 ? 'DRAFT' : 'APPROVED', approvedHash: contentHash(draft) })) });
    mocks.db.topic.findMany.mockResolvedValue([{ id: 'topic', wordTopics: ['a', 'b', 'c', 'd'].map(wordId => ({ wordId })) }]);
    mocks.db.courseMediaAsset.findMany.mockImplementation(({ where }) => Promise.resolve(where.id.in.map((id: string) => ({ id }))));
    await expect(releaseCourse('reviewer', 'course', 0, 'Ommaga chiqarish')).rejects.toMatchObject({ statusCode: 422 });
    expect(mocks.db.courseLesson.update).not.toHaveBeenCalled();
    expect(mocks.db.course.update).not.toHaveBeenCalled();
  });
  it('records worker manual access without writing 100% or modifying SRS', async () => {
    mocks.db.courseLesson.findFirst.mockResolvedValue({ id: 'lesson' });
    mocks.db.courseEnrollment.findUnique.mockResolvedValue({ startsAt: new Date(0), expiresAt: new Date('2099-01-01'), revokedAt: null });
    mocks.db.courseLessonProgress.findUnique.mockResolvedValue(null);
    await manualUnlock('worker', 'course', 'lesson', 'student', 'Texnik yordam uchun ochildi');
    const data = mocks.db.courseLessonProgress.upsert.mock.calls[0][0].create;
    expect(data).toMatchObject({ lessonId: 'lesson', userId: 'student' });
    expect(data).not.toHaveProperty('examAt'); expect(data).not.toHaveProperty('vocabularyAt');
    expect(mocks.db.courseAudit.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ actorId: 'worker', reason: 'Texnik yordam uchun ochildi' }) }));
  });
  it('initializes exactly 5 chapters and 25 lessons, and never resets existing drafts', async () => {
    mocks.db.user.findUnique.mockResolvedValue({ role: 'ADMIN' });
    mocks.db.course.upsert.mockResolvedValue({ id: 'course', slug: 'n5' });
    mocks.db.courseLesson.count.mockResolvedValueOnce(0).mockResolvedValueOnce(25);
    mocks.db.courseChapter.create.mockImplementation(({ data }) => Promise.resolve({ id: `chapter${data.position}` }));
    expect(await initializeN5('owner')).toMatchObject({ chapters: 5, lessons: 25 });
    expect(mocks.db.courseChapter.create).toHaveBeenCalledTimes(5);
    expect(mocks.db.courseLesson.create).toHaveBeenCalledTimes(25);
    await initializeN5('owner');
    expect(mocks.db.courseLesson.create).toHaveBeenCalledTimes(25);
    expect(mocks.db.courseLesson.update).not.toHaveBeenCalled();
  });
});
