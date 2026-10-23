import { describe, expect, it } from 'vitest';
import { canCourseStaff, completionPercent, courseExpiry, emptyCompletion, examAttemptPolicy, examAvailable, examDayWindow, examDisconnectExpired, lessonAccess, orderedChoices, scorePasses, videoReachedCompletion, wordGate } from './policy';
import { emptyLessonContent, lessonContentSchema, publicationProblems, studentLessonContent } from './content';

describe('agreed EduJP course rules', () => {
  it('requires four real sections, and gates the exam behind the first three', () => {
    const completion = emptyCompletion();
    expect(completionPercent(completion)).toBe(0);
    completion.vocabulary = true; expect(completionPercent(completion)).toBe(25);
    completion.grammar = true; expect(completionPercent(completion)).toBe(50);
    expect(examAvailable(completion)).toBe(false);
    completion.examples = true; expect(completionPercent(completion)).toBe(75);
    expect(examAvailable(completion)).toBe(true);
    completion.exam = true; expect(completionPercent(completion)).toBe(100);
  });
  it('accepts exactly 60% mixed and 80% exam without rounding lower scores up', () => {
    expect(scorePasses(3, 5, 60)).toBe(true);
    expect(scorePasses(596, 1000, 60)).toBe(false);
    expect(scorePasses(20, 26, 80)).toBe(false);
    expect(scorePasses(21, 26, 80)).toBe(true);
    expect(scorePasses(4, 5, 80)).toBe(true);
    for (const [correct, total] of [[0, 0], [5, 4], [-1, 4], [2.4, 4]]) expect(scorePasses(correct, total, 60)).toBe(false);
  });
  it('allows seeking to 90% but rejects invalid duration and forged positions past the end', () => {
    expect(videoReachedCompletion(90, 100)).toBe(true);
    expect(videoReachedCompletion(89.9, 100)).toBe(false);
    expect(videoReachedCompletion(101, 100)).toBe(false);
    expect(videoReachedCompletion(0, 0)).toBe(false);
    expect(videoReachedCompletion(Infinity, 100)).toBe(false);
  });
  it('requires every distinct topic word; empty/partial saved sets cannot bypass level2', () => {
    const levels = new Map([['a', 2], ['b', 3]]);
    expect(wordGate(['a', 'a', 'b'], new Set(['a', 'b']), levels, true)).toMatchObject({ required: 2, ready: 2, passed: true });
    expect(wordGate(['a', 'b'], new Set(['a']), levels, true).passed).toBe(false);
    expect(wordGate([], new Set(), levels, true).passed).toBe(false);
    expect(wordGate(['a'], new Set(['a']), new Map([['a', 1]]), true).passed).toBe(false);
    expect(wordGate([], new Set(), levels, false).passed).toBe(true);
  });
  it('checks progress AND optional SRS, preserves earned access and prevents skipping prerequisites', () => {
    const complete = { vocabulary: true, grammar: true, examples: true, exam: true };
    const lessons = [
      { id: 'one', completion: complete, unlocked: false, requiredWordIds: ['a'] },
      { id: 'two', completion: emptyCompletion(), unlocked: false, requiredWordIds: ['b'] },
      { id: 'three', completion: complete, unlocked: false, requiredWordIds: ['c'] },
    ];
    expect(lessonAccess(lessons, new Set(), new Map(), true).map(item => item.unlocked)).toEqual([true, false, false]);
    expect(lessonAccess(lessons, new Set(), new Map(), false).map(item => item.unlocked)).toEqual([true, true, false]);
    lessons[1].unlocked = true;
    expect(lessonAccess(lessons, new Set(), new Map(), true).map(item => item.unlocked)).toEqual([true, true, false]);
  });
  it('uses Tashkent 10:00 boundaries including month/year changes', () => {
    expect(examDayWindow(new Date('2026-10-14T04:59:59.999Z'))).toEqual({ start: new Date('2026-10-13T05:00:00Z'), end: new Date('2026-10-14T05:00:00Z') });
    expect(examDayWindow(new Date('2026-10-14T05:00:00Z'))).toEqual({ start: new Date('2026-10-14T05:00:00Z'), end: new Date('2026-10-15T05:00:00Z') });
    expect(examDayWindow(new Date('2027-01-01T00:00:00Z')).start).toEqual(new Date('2026-12-31T05:00:00Z'));
    expect(examAttemptPolicy(new Date('2026-10-14T06:00:00Z'), 5)).toMatchObject({ allowed: false, remaining: 0, unlockAt: new Date('2026-10-15T05:00:00Z') });
    expect(examAttemptPolicy(new Date('2026-10-14T06:00:00Z'), 4).allowed).toBe(true);
  });
  it('expires disconnected exams at 15 seconds, without an unlimited resume', () => {
    const heartbeat = new Date('2026-10-14T06:00:00Z');
    expect(examDisconnectExpired(heartbeat, new Date(heartbeat.getTime() + 14999))).toBe(false);
    expect(examDisconnectExpired(heartbeat, new Date(heartbeat.getTime() + 15000))).toBe(true);
  });
  it('keeps first-attempt choices ordered and shuffles retakes without changing IDs or source', () => {
    const choices = ['a', 'b', 'c', 'd'];
    expect(orderedChoices(choices, 1)).toEqual(choices);
    const retake = orderedChoices(choices, 2, () => 0);
    expect(retake).not.toEqual(choices);
    expect([...retake].sort()).toEqual(choices);
    expect(choices).toEqual(['a', 'b', 'c', 'd']);
  });
  it('allows both staff roles trial/unlock, while review/publication are separate from worker', () => {
    for (const role of ['OPERATOR', 'REVIEWER'] as const) for (const action of ['trial', 'unlock'] as const) expect(canCourseStaff(role, action)).toBe(true);
    expect(canCourseStaff('OPERATOR', 'publish')).toBe(false);
    expect(canCourseStaff('OPERATOR', 'review')).toBe(false);
    expect(canCourseStaff('REVIEWER', 'publish')).toBe(true);
    expect(canCourseStaff('REVIEWER', 'manageStaff')).toBe(false);
    expect(canCourseStaff('OWNER', 'manageStaff')).toBe(true);
  });
  it('keeps exact course months including leap-year/end-of-month dates', () => {
    expect(courseExpiry(new Date('2026-08-31T12:00:00Z'), 6)).toEqual(new Date('2027-02-28T12:00:00Z'));
    expect(courseExpiry(new Date('2023-08-31T12:00:00Z'), 6)).toEqual(new Date('2024-02-29T12:00:00Z'));
    expect(() => courseExpiry(new Date(), 0)).toThrow();
  });
});

describe('course draft/publication boundaries', () => {
  it('allows incomplete drafts, but identifies missing mandatory publication parts', () => {
    const draft = emptyLessonContent(1);
    expect(lessonContentSchema.safeParse(draft).success).toBe(true);
    expect(publicationProblems(draft)).toHaveLength(5);
    draft.sections.vocabulary.videoAssetId = 'v'; draft.sections.grammar.videoAssetId = 'g'; draft.sections.examples.videoAssetId = 'e';
    draft.topicIds = ['topic']; draft.exam.questions = [{ id: 'q', stem: 'Savol', explanation: '', choices: ['a', 'b', 'c', 'd'].map((id, i) => ({ id, text: id, correct: i === 0 })) }];
    expect(publicationProblems(draft)).toEqual([]);
    draft.exam.questions[0].choices[1].correct = true;
    expect(lessonContentSchema.safeParse(draft).success).toBe(true);
    expect(publicationProblems(draft)).toContain('1-savol: matn, to‘rtta variant va aynan bitta to‘g‘ri javob kerak.');
  });
  it('does not leak exam questions/keys or disabled blocks in lesson metadata', () => {
    const draft = emptyLessonContent(1);
    draft.exam.questions = [{ id: 'secret-question', stem: 'secret stem', explanation: 'secret key', choices: ['a', 'b', 'c', 'd'].map((id, i) => ({ id, text: id, correct: i === 0 })) }];
    draft.sections.grammar.blocks.push({ id: 'hidden', type: 'text', enabled: false, title: 'hidden', text: 'secret block' });
    const paper = JSON.stringify(studentLessonContent(draft));
    expect(paper).not.toContain('secret'); expect(paper).not.toContain('hidden');
    expect(studentLessonContent(draft).exam.questionCount).toBe(1);
  });
});
