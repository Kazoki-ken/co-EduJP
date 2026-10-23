import { randomUUID } from 'crypto';
import { unlink, writeFile, mkdtemp, rmdir } from 'fs/promises';
import { tmpdir } from 'os';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import express from 'express';
import type { Server } from 'http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { emptyLessonContent } from './content';

const url = process.env.COURSE_TEST_DATABASE_URL;
describe.skipIf(!url)('course platform on isolated PostgreSQL', () => {
  let db: PrismaClient;
  let service: typeof import('./service');
  let sessions: typeof import('../services/single-session.service');
  let enrollment: typeof import('./enrollment');
  let releases: typeof import('./releases');
  let exam: typeof import('./exam');
  let mixed: typeof import('./mixed');
  let server: Server; let httpBase: string;
  const tag = `course_it_${randomUUID().replace(/-/g, '')}`;
  const ids = Object.fromEntries(['owner', 'worker', 'reviewer', 'student', 'session'].map(role => [role, `${tag}_${role}`]));
  let courseId: string; let lessons: { id: string; position: number; draftVersion: number }[];
  let studentToken: string; let workerToken: string;
  let topicId: string; const wordIds = Array.from({ length: 4 }, (_, i) => `${tag}_word_${i}`);
  let assets: string[];
  const identity = (role: string) => ({ id: ids[role], username: `${tag}_${role}`, email: `${tag}_${role}@example.invalid`, role: role === 'owner' ? 'ADMIN' : 'USER' });
  async function request(path: string, token?: string, method = 'GET', body?: unknown) {
    const response = await fetch(`${httpBase}/api/courses${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: response.status, body: await response.json() as any };
  }
  beforeAll(async () => {
    const parsed = new URL(url!);
    if (!['127.0.0.1', 'localhost'].includes(parsed.hostname) || parsed.port !== '5439' || !parsed.pathname.startsWith('/course_system_')) throw new Error('Only the explicitly isolated localhost course test database is allowed.');
    db = new PrismaClient({ datasources: { db: { url } } });
    vi.resetModules(); vi.doMock('../lib/prisma', () => ({ default: db }));
    vi.stubEnv('JWT_ACCESS_SECRET', 'isolated-course-test-access'); vi.stubEnv('JWT_REFRESH_SECRET', 'isolated-course-test-refresh');
    vi.stubEnv('AUTH_SINGLE_SESSION_ENABLED', 'true'); vi.stubEnv('COURSES_ENABLED', 'true');
    service = await import('./service'); sessions = await import('../services/single-session.service');
    enrollment = await import('./enrollment'); releases = await import('./releases');
    exam = await import('./exam');
    mixed = await import('./mixed');
    await db.user.createMany({ data: Object.keys(ids).map(role => identity(role) as any) });
    await db.profile.create({ data: { userId: ids.student } });
    const seeded = await service.initializeN5(ids.owner); courseId = seeded.courseId;
    // The test database has a single N5; only this run's own user/data is cleaned.
    await service.assignStaff(ids.owner, courseId, ids.worker, 'OPERATOR', 'Integration worker');
    await service.assignStaff(ids.owner, courseId, ids.reviewer, 'REVIEWER', 'Integration reviewer');
    lessons = await db.courseLesson.findMany({ where: { courseId }, orderBy: { position: 'asc' }, select: { id: true, position: true, draftVersion: true } });
    studentToken = (await sessions.issueSingleSession(identity('student'))).accessToken;
    workerToken = (await sessions.issueSingleSession(identity('worker'))).accessToken;
    const app = express(); app.use(express.json());
    app.use('/api/courses', (await import('./routes')).default); app.use((await import('../middleware/error.middleware')).errorHandler);
    server = app.listen(0, '127.0.0.1');
    await new Promise<void>(resolve => server.once('listening', resolve));
    httpBase = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const topic = await db.topic.create({ data: { id: `${tag}_topic`, name: 'Official integration topic', authorId: null } }); topicId = topic.id;
    await db.word.createMany({ data: wordIds.map((id, i) => ({ id, japaneseWord: `ことば${i}`, meaning: `Meaning ${i}` })) });
    await db.wordTopic.createMany({ data: wordIds.map(wordId => ({ wordId, topicId })) });
    assets = [];
    for (const section of ['vocab', 'grammar', 'examples']) assets.push((await db.courseMediaAsset.create({ data: { courseId, kind: 'VIDEO', provider: 'TEST_FIXTURE', providerId: `${tag}_${section}`, status: 'READY', durationSeconds: 120 } })).id);
  }, 90_000); // Cold Windows transforms can exceed 30 s while EAS dependencies resolve.
  afterAll(async () => {
    if (server) await new Promise<void>(resolve => server.close(() => resolve()));
    if (db) {
      if (courseId) {
        await db.courseNotification.deleteMany({ where: { courseId } });
        await db.courseReminderPreference.deleteMany({ where: { courseId } });
        await db.courseMixedSession.deleteMany({ where: { lesson: { courseId } } });
        await db.courseExamAttempt.deleteMany({ where: { lesson: { courseId } } });
        await db.courseLessonProgress.deleteMany({ where: { lesson: { courseId } } });
        await db.courseLessonRevision.deleteMany({ where: { courseId } });
        await db.courseRelease.deleteMany({ where: { courseId } }); await db.courseAudit.deleteMany({ where: { courseId } });
        await db.courseEnrollment.deleteMany({ where: { courseId } }); await db.courseStaff.deleteMany({ where: { courseId } });
        await db.courseLesson.deleteMany({ where: { courseId } }); await db.courseChapter.deleteMany({ where: { courseId } });
        await db.courseMediaAsset.deleteMany({ where: { courseId } }); await db.course.delete({ where: { id: courseId } });
      }
      await db.user.deleteMany({ where: { id: { in: Object.values(ids) } } });
      await db.topic.deleteMany({ where: { id: `${tag}_topic` } }); await db.word.deleteMany({ where: { id: { in: [...wordIds, `${tag}_outside`] } } });
      await db.$disconnect();
    }
    vi.unstubAllEnvs();
  });
  it('initializes 5×5 and enforces authentication on real HTTP', async () => {
    expect(lessons).toHaveLength(25); expect(await db.courseChapter.count({ where: { courseId } })).toBe(5);
    expect((await request('/staff/courses')).status).toBe(401);
    expect((await request('/staff/courses', studentToken)).body.courses).toEqual([]);
    expect((await request(`/staff/${courseId}/lessons/${lessons[0].id}`, studentToken)).status).toBe(403);
    expect((await request('/n5/map', studentToken)).status).toBe(404);
  });
  it('restricts real billing HTTP to the owner and rejects unsafe or stale snapshots', async () => {
    const directory=await mkdtemp(path.join(tmpdir(),'edujp-budget-')),file=path.join(directory,'status.json');
    const previous=process.env.COURSE_BILLING_STATUS_FILE;vi.stubEnv('COURSE_BILLING_STATUS_FILE',file);
    const ownerToken=(await sessions.issueSingleSession(identity('owner'))).accessToken;
    const now=new Date().toISOString();
    const value={version:1,status:'READY',source:'BUNNY_ACCOUNT',period:now.slice(0,7),checkedAt:now,attemptedAt:now,stale:false,chargesUSD:1.25,couponUsageUSD:0,balanceUSD:20,couponBalanceUSD:null,billingEnabled:true,alerts:[]};
    try{
      await writeFile(file,JSON.stringify(value));
      expect((await request('/staff/billing')).status).toBe(401);
      expect((await request('/staff/billing',workerToken)).status).toBe(403);
      expect((await request('/staff/billing',studentToken)).status).toBe(403);
      expect((await request('/staff/billing',ownerToken)).body).toMatchObject({status:'READY',chargesUSD:1.25,stale:false});
      await writeFile(file,JSON.stringify({...value,checkedAt:new Date(Date.now()-13*60_000).toISOString()}));
      expect((await request('/staff/billing',ownerToken)).body).toMatchObject({chargesUSD:1.25,stale:true});
      await writeFile(file,JSON.stringify({...value,SavedPaymentMethods:[{Token:'private'}]}));
      const unsafe=await request('/staff/billing',ownerToken);expect(unsafe.body.status).toBe('UNAVAILABLE');expect(JSON.stringify(unsafe.body)).not.toContain('private');
    }finally{
      if(previous===undefined)delete process.env.COURSE_BILLING_STATUS_FILE;else process.env.COURSE_BILLING_STATUS_FILE=previous;
      await unlink(file);await rmdir(directory);
    }
  });
  it('serializes concurrent draft saves and rejects stale content', async () => {
    const results = await Promise.allSettled([1, 2].map(i => service.saveDraft(ids.worker, courseId, lessons[0].id, 1, { ...emptyLessonContent(1), title: `Edit ${i}` })));
    expect(results.filter(item => item.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter(item => item.status === 'rejected')).toHaveLength(1);
  });
  it('archives every saved draft and restores an old version without altering the published lesson', async () => {
    const id = lessons[0].id;
    const first = await service.listDraftRevisions(ids.worker, courseId, id);
    expect(first.revisions.map(item => item.version)).toEqual([1]);
    const current = await db.courseLesson.findUniqueOrThrow({ where: { id } });
    const restored = await service.restoreDraft(ids.worker, courseId, id, 1, current.draftVersion, 'Accidental edit rollback');
    expect((restored.draft as any).title).toBe('1-dars');
    expect(restored.draftVersion).toBe(current.draftVersion + 1);
    expect(restored.published).toBeNull();
    expect((await service.listDraftRevisions(ids.worker, courseId, id)).revisions.map(item => item.version)).toEqual([current.draftVersion, 1]);
    await expect(service.restoreDraft(ids.worker, courseId, id, 1, current.draftVersion, 'Stale rollback')).rejects.toMatchObject({ statusCode: 409 });
  });
  it('assigns batch videos atomically and rejects stale versions, duplicate targets and students', async () => {
    const first = await db.courseLesson.findUniqueOrThrow({ where: { id: lessons[0].id } });
    const second = await db.courseLesson.findUniqueOrThrow({ where: { id: lessons[1].id } });
    const assignments = [{ lessonId: first.id, expectedVersion: first.draftVersion, section: 'grammar' as const, assetId: assets[1] }, { lessonId: second.id, expectedVersion: second.draftVersion, section: 'examples' as const, assetId: assets[2] }];
    await expect(service.assignVideoAssets(ids.student, courseId, assignments, 'Invalid student assignment')).rejects.toMatchObject({ statusCode: 403 });
    await expect(service.assignVideoAssets(ids.worker, courseId, [assignments[0], assignments[0]], 'Duplicate target')).rejects.toMatchObject({ statusCode: 400 });
    await expect(service.assignVideoAssets(ids.worker, courseId, [assignments[0], { ...assignments[1], expectedVersion: second.draftVersion + 1 }], 'Stale batch should rollback')).rejects.toMatchObject({ statusCode: 409 });
    expect((await db.courseLesson.findUniqueOrThrow({ where: { id: first.id } })).draftVersion).toBe(first.draftVersion);
    expect((await service.assignVideoAssets(ids.worker, courseId, assignments, 'Map upload queue to lessons')).lessons).toHaveLength(2);
    const saved = await db.courseLesson.findUniqueOrThrow({ where: { id: first.id } });
    expect((saved.draft as any).sections.grammar.videoAssetId).toBe(assets[1]);
    expect(saved.draftVersion).toBe(first.draftVersion + 1); expect(saved.published).toBeNull();
  });
  it('prepares the whole course, validates references and prevents partial release', async () => {
    for (const lesson of lessons) {
      const current = await db.courseLesson.findUniqueOrThrow({ where: { id: lesson.id } });
      const content = emptyLessonContent(lesson.position);
      Object.values(content.sections).forEach((section, i) => { section.videoAssetId = assets[i]; }); content.topicIds = [topicId];
      content.exam.questions = [{ id: `${tag}_q_${lesson.position}`, stem: 'Private exam prompt', explanation: 'Private answer explanation', choices: ['a', 'b', 'c', 'd'].map((id, i) => ({ id, text: `Choice ${id}`, correct: i === 0 })) }];
      const saved = await service.saveDraft(ids.worker, courseId, lesson.id, current.draftVersion, content);
      await service.submitLesson(ids.worker, courseId, lesson.id, saved.draftVersion);
      if (lesson.position !== 25) await service.reviewLesson(ids.reviewer, courseId, lesson.id, saved.draftVersion, true, 'Content verified');
    }
    await expect(service.releaseCourse(ids.reviewer, courseId, 0, 'Initial release')).rejects.toMatchObject({ statusCode: 422 });
    expect(await db.courseLesson.count({ where: { courseId, publishedVersion: { not: null } } })).toBe(0);
    const last = await db.courseLesson.findUniqueOrThrow({ where: { id: lessons[24].id } });
    await service.reviewLesson(ids.reviewer, courseId, last.id, last.draftVersion, true, 'Last lesson verified');
    await service.releaseCourse(ids.reviewer, courseId, 0, 'Whole N5 ready');
    expect(await db.courseRelease.count({ where: { courseId } })).toBe(1);
  }, 30_000);
  it('grants course/Premium once and keeps exam keys private over HTTP', async () => {
    const requestId = randomUUID();
    const body = { studentId: ids.student, days: 7, requestId, reason: 'Pilot course access' };
    expect((await request(`/staff/${courseId}/trial`, workerToken, 'POST', body)).status).toBe(200);
    expect((await request(`/staff/${courseId}/trial`, workerToken, 'POST', body)).body.duplicate).toBe(true);
    expect((await db.user.findUniqueOrThrow({ where: { id: ids.student } })).tier).toBe('PREMIUM');
    const map = await request('/n5/map', studentToken); expect(map.status).toBe(200);
    expect(map.body.lessons.filter((lesson: any) => lesson.unlocked)).toHaveLength(1);
    const detail = await request(`/n5/lessons/${lessons[0].id}`, studentToken);
    expect(detail.status).toBe(200); expect(JSON.stringify(detail.body)).not.toContain('Private exam prompt');
    expect((await request(`/n5/lessons/${lessons[1].id}`, studentToken)).status).toBe(403);
  });
  it('checks real saved words and optional SRS, preserving earned access', async () => {
    const now = new Date();
    await db.courseLessonProgress.update({ where: { lessonId_userId: { lessonId: lessons[0].id, userId: ids.student } }, data: { vocabularyAt: now, grammarAt: now, examplesAt: now, examAt: now } });
    await service.updateWordGate(ids.worker, courseId, true, 'Enable all-word gate');
    let map = await service.studentMap(ids.student, 'n5'); expect(map.lessons[1].unlocked).toBe(false);
    await db.savedWord.createMany({ data: wordIds.map(wordId => ({ userId: ids.student, wordId })) });
    await db.userWordProgress.createMany({ data: wordIds.map((wordId, i) => ({ userId: ids.student, wordId, level: i === 3 ? 1 : 2 })) });
    map = await service.studentMap(ids.student, 'n5'); expect(map.lessons[1].unlocked).toBe(false);
    await db.userWordProgress.update({ where: { userId_wordId: { userId: ids.student, wordId: wordIds[3] } }, data: { level: 2 } });
    map = await service.studentMap(ids.student, 'n5'); expect(map.lessons[1].unlocked).toBe(true);
    await db.userWordProgress.updateMany({ where: { userId: ids.student }, data: { level: 1 } });
    expect((await service.studentMap(ids.student, 'n5')).lessons[1].unlocked).toBe(true);
    await service.manualUnlock(ids.worker, courseId, lessons[2].id, ids.student, 'Support override');
    const progress = await db.courseLessonProgress.findUniqueOrThrow({ where: { lessonId_userId: { lessonId: lessons[2].id, userId: ids.student } } });
    expect(progress.unlockedAt).not.toBeNull(); expect(progress.examAt).toBeNull();
  });
  it('restores archived release content without clearing learner progress', async () => {
    const current = await db.courseLesson.findUniqueOrThrow({ where: { id: lessons[0].id } });
    const content = { ...(current.draft as any), title: 'Changed lesson title' };
    const saved = await service.saveDraft(ids.worker, courseId, current.id, current.draftVersion, content);
    await service.submitLesson(ids.worker, courseId, current.id, saved.draftVersion);
    await service.reviewLesson(ids.reviewer, courseId, current.id, saved.draftVersion, true, 'Changed content verified');
    await service.releaseCourse(ids.reviewer, courseId, 1, 'Second release');
    expect((await service.studentLesson(ids.student, 'n5', current.id)).content.title).toBe('Changed lesson title');
    await releases.restoreRelease(ids.reviewer, courseId, 1, 2, 'Return to original');
    expect((await service.studentLesson(ids.student, 'n5', current.id)).content.title).toBe('1-dars');
    expect((await service.studentMap(ids.student, 'n5')).lessons[0].percent).toBe(100);
    expect((await db.course.findUniqueOrThrow({ where: { id: courseId } })).releaseVersion).toBe(3);
  });
  it('new login rejects previous access/refresh without killing the new session', async () => {
    const first = await sessions.issueSingleSession(identity('session'));
    const firstSid = (jwt.decode(first.accessToken) as { sid: string }).sid;
    const second = await sessions.issueSingleSession(identity('session'));
    const secondSid = (jwt.decode(second.accessToken) as { sid: string }).sid;
    await expect(sessions.assertLoginSession(ids.session, firstSid)).rejects.toMatchObject({ code: 'SESSION_REPLACED' });
    await expect(sessions.refreshSingleSession(first.refreshToken)).rejects.toMatchObject({ statusCode: 401 });
    expect(await sessions.assertLoginSession(ids.session, secondSid)).toMatchObject({ revokedAt: null });
    await sessions.logoutSingleSession(first.refreshToken);
    expect(await sessions.assertLoginSession(ids.session, secondSid)).toMatchObject({ revokedAt: null });
    expect((await request('/staff/courses', first.accessToken)).status).toBe(401);
  });
  it('concurrent refresh retries return the usable successor token, not a revoked one', async () => {
    const first = await sessions.issueSingleSession(identity('session'));
    const [a, b] = await Promise.all([sessions.refreshSingleSession(first.refreshToken), sessions.refreshSingleSession(first.refreshToken)]);
    expect(a.refreshToken).toBe(b.refreshToken);
    const c = await sessions.refreshSingleSession(b.refreshToken); expect(c.rotated).toBe(true);
    await sessions.logoutSingleSession(c.refreshToken);
    const sid = (jwt.decode(c.accessToken) as { sid: string }).sid;
    await expect(sessions.assertLoginSession(ids.session, sid)).rejects.toMatchObject({ statusCode: 401 });
  });
  it('serializes concurrent real sign-ins to exactly one active device', async () => {
    const pairs = await Promise.all([sessions.issueSingleSession(identity('session')), sessions.issueSingleSession(identity('session'))]);
    const active = await db.loginSession.findMany({ where: { userId: ids.session, revokedAt: null } }); expect(active).toHaveLength(1);
    expect(pairs.some(pair => (jwt.decode(pair.accessToken) as { sid: string }).sid === active[0].id)).toBe(true);
  });
  const studentActor = () => ({ id: ids.student, sessionId: (jwt.decode(studentToken) as { sid: string }).sid });
  it('starts once, hides keys and grades an exam exactly once', async () => {
    const requestId = randomUUID();
    const first: any = await exam.startExam(studentActor(), 'n5', lessons[0].id, requestId);
    const same: any = await exam.startExam(studentActor(), 'n5', lessons[0].id, requestId);
    expect(first.attempt.id).toBe(same.attempt.id); expect(first.paper.questions[0].choices.map((choice: any) => choice.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(JSON.stringify(first.paper)).not.toContain('correct'); expect(JSON.stringify(first.paper)).not.toContain('explanation');
    await expect(exam.reviewExam(studentActor(), first.attempt.id)).rejects.toMatchObject({ statusCode: 403 });
    const answers = { [first.paper.questions[0].id]: 'a' };
    const results = await Promise.all([exam.finishExam(studentActor(), first.attempt.id, answers), exam.finishExam(studentActor(), first.attempt.id, answers)]);
    expect(results.every(result => result.attempt.state === 'PASSED')).toBe(true);
    expect((await exam.reviewExam(studentActor(), first.attempt.id)).questions[0].isCorrect).toBe(true);
  });
  it('rejects foreign answers and gives 0% when background interrupts', async () => {
    const now = new Date();
    await db.courseLessonProgress.update({ where: { lessonId_userId: { lessonId: lessons[1].id, userId: ids.student } }, data: { vocabularyAt: now, grammarAt: now, examplesAt: now } });
    const started: any = await exam.startExam(studentActor(), 'n5', lessons[1].id, randomUUID());
    await expect(exam.saveExamAnswers(studentActor(), started.attempt.id, { 'other-question': 'a' })).rejects.toMatchObject({ statusCode: 400 });
    await exam.saveExamAnswers(studentActor(), started.attempt.id, { [started.paper.questions[0].id]: 'a' });
    const result = await exam.interruptExam(studentActor(), started.attempt.id);
    expect(result.attempt).toMatchObject({ state: 'INTERRUPTED', correct: 0, reason: 'BACKGROUND' });
    expect((await request(`/attempts/${started.attempt.id}`, workerToken)).status).toBe(404);
  });
  it('expired heartbeat cannot revive the exam; deadline grades only already-saved answers', async () => {
    const offline: any = await exam.startExam(studentActor(), 'n5', lessons[1].id, randomUUID());
    await exam.saveExamAnswers(studentActor(), offline.attempt.id, { [offline.paper.questions[0].id]: 'a' });
    await db.courseExamAttempt.update({ where: { id: offline.attempt.id }, data: { heartbeatAt: new Date(Date.now() - 16000) } });
    expect((await exam.heartbeatExam(studentActor(), offline.attempt.id)).attempt).toMatchObject({ state: 'INTERRUPTED', reason: 'NETWORK', correct: 0 });
    const timeout: any = await exam.startExam(studentActor(), 'n5', lessons[1].id, randomUUID());
    await exam.saveExamAnswers(studentActor(), timeout.attempt.id, { [timeout.paper.questions[0].id]: 'a' });
    await db.courseExamAttempt.update({ where: { id: timeout.attempt.id }, data: { deadlineAt: new Date(Date.now() - 1000), heartbeatAt: new Date(Date.now() - 2000) } });
    const result = await exam.finishExam(studentActor(), timeout.attempt.id, { [timeout.paper.questions[0].id]: 'b' });
    expect(result.attempt).toMatchObject({ state: 'PASSED', reason: 'TIMEOUT', correct: 1 });
  });
  it('pins exam keys/content while a new course version is published', async () => {
    const started: any = await exam.startExam(studentActor(), 'n5', lessons[1].id, randomUUID());
    const current = await db.courseLesson.findUniqueOrThrow({ where: { id: lessons[1].id } });
    const content = structuredClone(current.draft) as any;
    content.exam.questions[0].choices.forEach((choice: any) => { choice.correct = choice.id === 'b'; });
    const saved = await service.saveDraft(ids.worker, courseId, current.id, current.draftVersion, content);
    await service.submitLesson(ids.worker, courseId, current.id, saved.draftVersion);
    await service.reviewLesson(ids.reviewer, courseId, current.id, saved.draftVersion, true, 'Updated answer verified');
    await service.releaseCourse(ids.reviewer, courseId, 3, 'New exam version');
    const result = await exam.finishExam(studentActor(), started.attempt.id, { [started.paper.questions[0].id]: 'a' });
    expect(result.attempt.state).toBe('PASSED');
  });
  it('limits five failures in the Tashkent window and only shuffles retake choices', async () => {
    for (let i = 0; i < 5; i++) {
      const started: any = await exam.startExam(studentActor(), 'n5', lessons[0].id, randomUUID());
      expect(started.paper.questions[0].id).toBe(`${tag}_q_1`);
      expect(started.paper.questions[0].choices.map((choice: any) => choice.id)).not.toEqual(['a', 'b', 'c', 'd']);
      const result = await exam.finishExam(studentActor(), started.attempt.id, { [started.paper.questions[0].id]: 'b' });
      expect(result.attempt.state).toBe('FAILED');
    }
    const blocked: any = await exam.startExam(studentActor(), 'n5', lessons[0].id, randomUUID());
    expect(blocked).toMatchObject({ locked: true, remaining: 0, failed: 5 }); expect(blocked.unlockAt).toBeInstanceOf(Date);
    const { examDayWindow } = await import('./policy'); const past = new Date(examDayWindow(new Date()).start.getTime() - 1000);
    await db.courseExamAttempt.updateMany({ where: { lessonId: lessons[0].id, userId: ids.student, state: 'FAILED' }, data: { finishedAt: past } });
    expect((await exam.startExam(studentActor(), 'n5', lessons[0].id, randomUUID()) as any).attempt.state).toBe('ACTIVE');
  });
  it('binds MIXED words to a lesson, grants vocab from server score and prevents generic-session reuse', async () => {
    const outside = await db.word.create({ data: { id: `${tag}_outside`, japaneseWord: 'がいぶ', meaning: 'Outside course' } });
    await db.savedWord.create({ data: { userId: ids.student, wordId: outside.id } });
    const session: any = await mixed.startCourseMixed(studentActor(), 'n5', lessons[2].id, 0);
    expect(session.words.every((word: any) => wordIds.includes(word.id))).toBe(true);
    const words = new Map(session.words.map((word: any) => [word.id, word]));
    const answers = session.rounds.filter((round: any) => round.kind !== 'MATCH').map((round: any) => { const word: any = words.get(round.wordIds[0]); return { wordId: word.id, roundIndex: round.index, answer: round.kind === 'WRITE' ? word.japaneseWord : word.meaning }; });
    const result = await mixed.finishCourseMixed(studentActor(), { sessionId: session.sessionId, answers }, 0);
    expect(result.coursePassed).toBe(true);
    expect((await service.studentMap(ids.student, 'n5')).lessons[2].completion.vocabulary).toBe(true);
    const previous = await db.courseLessonProgress.findUniqueOrThrow({ where: { lessonId_userId: { lessonId: lessons[2].id, userId: ids.student } } });
    await mixed.finishCourseMixed(studentActor(), { sessionId: session.sessionId, answers }, 0);
    expect((await db.courseLessonProgress.findUniqueOrThrow({ where: { lessonId_userId: { lessonId: lessons[2].id, userId: ids.student } } })).vocabularyAt).toEqual(previous.vocabularyAt);
    const games = await import('../services/game.service');
    const generic = await games.generateSession({ userId: ids.student, gameType: 'MIXED' });
    await expect(mixed.finishCourseMixed(studentActor(), { sessionId: generic.sessionId, answers: [] }, 0)).rejects.toMatchObject({ statusCode: 403 });
  });
  it('keeps private files scoped to accessible lessons and validates playback progress with a session lease', async () => {
    const media = await import('./media');
    vi.stubEnv('COURSE_PRIVATE_MEDIA_ROOT', `D:/loyiha/co/.tmp/course-private-it-${tag}`);
    vi.stubEnv('COURSE_PUBLIC_API_URL', httpBase + '/api');
    vi.stubEnv('COURSE_MEDIA_TOKEN_SECRET', 'isolated-media-secret-at-least-32-characters');
    vi.stubEnv('BUNNY_STREAM_CDN_HOST', 'isolated-test.b-cdn.net'); vi.stubEnv('BUNNY_STREAM_TOKEN_KEY', 'isolated-cdn-token-key');
    await expect(media.uploadPrivateFile(ids.student, courseId, 'PDF', Buffer.from('%PDF-1.7\n'))).rejects.toMatchObject({ statusCode: 403 });
    await expect(media.uploadPrivateFile(ids.worker, courseId, 'PDF', Buffer.from('plain text'))).rejects.toMatchObject({ statusCode: 400 });
    const file = await media.uploadPrivateFile(ids.worker, courseId, 'PDF', Buffer.from('%PDF-1.7\nfixture\n%%EOF'));
    const stored = await db.courseMediaAsset.findUniqueOrThrow({ where: { id: file.id } });
    try {
      await expect(media.fileAccess(studentActor(), courseId, file.id, 'LESSON', lessons[2].id)).rejects.toMatchObject({ statusCode: 403 });
      const lesson = await db.courseLesson.findUniqueOrThrow({ where: { id: lessons[2].id } });
      const content = structuredClone(lesson.published) as any;
      content.sections.grammar.blocks.push({ id: randomUUID(), type: 'pdf', title: 'PDF fixture', enabled: true, assetId: file.id });
      await db.courseLesson.update({ where: { id: lesson.id }, data: { published: content } });
      const access = await media.fileAccess(studentActor(), courseId, file.id, 'LESSON', lesson.id);
      const ticket = new URL(access.url).searchParams.get('ticket')!;
      expect((await media.resolvePrivateFile(file.id, ticket)).mime).toBe('application/pdf');
      await expect(media.resolvePrivateFile('other-asset', ticket)).rejects.toMatchObject({ statusCode: 403 });
      await db.courseMediaAsset.update({ where: { id: assets[1] }, data: { provider: 'BUNNY', providerId: '657bb740-a71b-4529-a012-528021c31a92' } });
      vi.stubEnv('BUNNY_STREAM_LIBRARY_ID', '133'); vi.stubEnv('BUNNY_STREAM_API_KEY', 'isolated-test-api-key');
      const originalFetch = globalThis.fetch;
      try {
        globalThis.fetch = (async () => new Response(JSON.stringify({ guid: '657bb740-a71b-4529-a012-528021c31a92', videoLibraryId: 133, status: 2, length: 0 }))) as typeof fetch;
        expect(await media.refreshVideoAsset(assets[1])).toMatchObject({ status: 'PROCESSING', durationSeconds: null });
        globalThis.fetch = (async () => new Response(JSON.stringify({ guid: '657bb740-a71b-4529-a012-528021c31a92', videoLibraryId: 133, status: 3, length: 120 }))) as typeof fetch;
        expect((await media.refreshVideoAsset(assets[1])).status).toBe('PROCESSING');
        expect(await media.resignVideoUpload(ids.worker, courseId, assets[1])).toMatchObject({ assetId: assets[1], endpoint: 'https://video.bunnycdn.com/tusupload' });
        globalThis.fetch = (async () => new Response(JSON.stringify({ guid: '657bb740-a71b-4529-a012-528021c31a92', videoLibraryId: 133, status: 4, length: 120 }))) as typeof fetch;
        expect((await media.refreshVideoAsset(assets[1])).status).toBe('READY');
        expect(await media.resignVideoUpload(ids.worker, courseId, assets[1])).toEqual({ assetId: assets[1], completed: true });
        await expect(media.resignVideoUpload(ids.student, courseId, assets[1])).rejects.toMatchObject({ statusCode: 403 });
      } finally { globalThis.fetch = originalFetch; }
      const staffPreview = await media.staffVideoPreview(ids.worker, courseId, assets[1]);
      expect(staffPreview.url).toContain('isolated-test.b-cdn.net');
      expect(staffPreview.watermark).toContain(ids.worker);
      await expect(media.staffVideoPreview(ids.student, courseId, assets[1])).rejects.toMatchObject({ statusCode: 403 });
      const play = await media.playback(studentActor(), 'n5', lesson.id, 'grammar');
      expect(play.headers.Referer).toBe('https://edujp.uz/');
      await expect(media.playbackProgress(studentActor(), play.lease, 121.5)).rejects.toMatchObject({ statusCode: 400 });
      expect((await media.playbackProgress(studentActor(), play.lease, 107.9)).completed).toBe(false);
      expect((await media.playbackProgress(studentActor(), play.lease, 108)).completed).toBe(true);
      expect((await service.studentMap(ids.student, 'n5')).lessons[2].completion.grammar).toBe(true);
      const replacement = await sessions.issueSingleSession(identity('student'));
      const newActor = { id: ids.student, sessionId: (jwt.decode(replacement.accessToken) as { sid: string }).sid };
      await expect(media.resolvePrivateFile(file.id, ticket)).rejects.toMatchObject({ statusCode: 401 });
      await expect(media.playbackProgress(newActor, play.lease, 108)).rejects.toMatchObject({ statusCode: 403 });
    } finally { await unlink(`${media.privateMediaRoot()}/${stored.storageKey}`).catch(() => {}); }
  });
  it('opts in to course reminders, deduplicates days/releases, checks Expo ticket and receipt', async () => {
    const push = await import('./notifications');
    vi.stubEnv('COURSE_PUSH_ENABLED', 'true');
    const currentLogin = await db.loginSession.findFirstOrThrow({ where: { userId: ids.student, revokedAt: null } });
    const actor = { id: ids.student, sessionId: currentLogin.id };
    const now = new Date(), minuteOfDay = push.localPushTime(now, 'Asia/Tashkent').minute;
    const token = 'ExpoPushToken[aaaaaaaaaaaaaaaaaaaaaa]';
    expect(await push.updateReminderPreference(actor, 'n5', { enabled: true, minuteOfDay, timeZone: 'Asia/Tashkent', expoToken: token })).toMatchObject({ enabled: true, enrolled: true });
    expect(await push.queueDailyReminders(now)).toBe(1);
    expect(await push.queueDailyReminders(now)).toBe(0);
    const releaseVersion = (await db.course.findUniqueOrThrow({ where: { id: courseId } })).releaseVersion;
    expect((await push.queueReleaseNotice(ids.owner, courseId, releaseVersion, 'New content announcement')).queued).toBe(1);
    expect((await push.queueReleaseNotice(ids.owner, courseId, releaseVersion, 'Idempotent retry announcement')).queued).toBe(0);
    const interrupted = await db.courseNotification.create({ data: { courseId, userId: ids.student, kind: 'REMINDER', dedupeKey: 'interrupted-worker', state: 'SENDING', retryAt: new Date(Date.now() - 16 * 60_000) } });
    await db.courseNotification.updateMany({ where: { courseId }, data: { retryAt: new Date(Date.now() - 60_000) } });
    await db.courseNotification.update({ where: { id: interrupted.id }, data: { retryAt: new Date(Date.now() - 16 * 60_000) } });
    const liveFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = (async (input: any, init?: any) => {
      if (String(input).includes('/push/send')) { calls++; expect(JSON.parse(init!.body)).toHaveLength(2); return new Response(JSON.stringify({ data: [{ status: 'ok', id: 'preview-ticket-1' }, { status: 'ok', id: 'preview-ticket-2' }] }), { status: 200 }); }
      if (String(input).includes('/push/getReceipts')) return new Response(JSON.stringify({ data: { 'preview-ticket-1': { status: 'ok' }, 'preview-ticket-2': { status: 'ok' } } }), { status: 200 });
      return liveFetch(input, init);
    }) as typeof fetch;
    try {
      expect(await push.deliverCourseNotifications()).toBe(2);
      expect(calls).toBe(1);
      expect((await db.courseNotification.findUniqueOrThrow({ where: { id: interrupted.id } })).state).toBe('UNKNOWN');
      await db.courseNotification.updateMany({ where: { courseId }, data: { sentAt: new Date(Date.now() - 16 * 60_000) } });
      expect(await push.checkCoursePushReceipts()).toBe(2);
      expect(await db.courseNotification.count({ where: { courseId, state: 'DELIVERED' } })).toBe(2);
    } finally { globalThis.fetch = liveFetch; }
    const replacement = await sessions.issueSingleSession(identity('student'));
    const newActor = { id: ids.student, sessionId: (jwt.decode(replacement.accessToken) as { sid: string }).sid };
    expect((await push.getReminderPreference(newActor, 'n5')).needsDeviceRegistration).toBe(true);
    expect(await push.queueDailyReminders(new Date(now.getTime() + 1000))).toBe(0);
    await push.updateReminderPreference(newActor, 'n5', { enabled: false, minuteOfDay, timeZone: 'Asia/Tashkent' });
    expect((await db.courseReminderPreference.findUniqueOrThrow({ where: { courseId_userId: { courseId, userId: ids.student } } })).expoToken).toBeNull();
  });
});
