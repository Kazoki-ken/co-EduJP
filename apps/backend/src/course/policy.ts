import { randomInt } from 'crypto';

export const COURSE_SECTIONS = ['vocabulary', 'grammar', 'examples', 'exam'] as const;
export type CourseSection = typeof COURSE_SECTIONS[number];
export type CourseStaffRole = 'OPERATOR' | 'REVIEWER' | 'OWNER';
export type CourseAction = 'edit' | 'configure' | 'submit' | 'review' | 'publish' | 'unlock' | 'trial' | 'manageStaff';
const commonActions: CourseAction[] = ['edit', 'configure', 'submit', 'unlock', 'trial'];
export function canCourseStaff(role: CourseStaffRole, action: CourseAction): boolean {
  return role === 'OWNER' || commonActions.includes(action) || (role === 'REVIEWER' && (action === 'review' || action === 'publish'));
}

export interface LessonCompletion {
  vocabulary: boolean; grammar: boolean; examples: boolean; exam: boolean;
}
export const emptyCompletion = (): LessonCompletion => ({ vocabulary: false, grammar: false, examples: false, exam: false });
export function completionPercent(completion: LessonCompletion): number {
  return COURSE_SECTIONS.filter(section => completion[section]).length * 25;
}
export const examAvailable = (completion: LessonCompletion): boolean =>
  completion.vocabulary && completion.grammar && completion.examples;

/** Compare the exact fraction; a rounded 59.6% must never pass a 60% test. */
export function scorePasses(correct: number, total: number, threshold: 60 | 80): boolean {
  return Number.isInteger(correct) && Number.isInteger(total) && total > 0 && correct >= 0 && correct <= total && correct * 100 >= threshold * total;
}
export function videoReachedCompletion(position: number, duration: number): boolean {
  return Number.isFinite(position) && Number.isFinite(duration) && duration > 0 && position >= 0 && position <= duration && position * 100 >= duration * 90;
}

export function wordGate(requiredWordIds: string[], savedWordIds: Set<string>, levels: Map<string, number>, enabled: boolean) {
  const ids = [...new Set(requiredWordIds)];
  const ready = ids.filter(id => savedWordIds.has(id) && (levels.get(id) ?? 0) >= 2).length;
  return { enabled, required: ids.length, ready, passed: !enabled || (ids.length > 0 && ready === ids.length) };
}

export interface AccessLesson {
  id: string; completion: LessonCompletion; unlocked: boolean; requiredWordIds: string[];
}
/** Earned/manual access is sticky. Otherwise every earlier prerequisite applies. */
export function lessonAccess(lessons: AccessLesson[], saved: Set<string>, levels: Map<string, number>, requireLevel2: boolean) {
  let precedingReady = true;
  return lessons.map((lesson, index) => {
    const unlocked = lesson.unlocked || index === 0 || precedingReady;
    const gate = wordGate(lesson.requiredWordIds, saved, levels, requireLevel2);
    precedingReady = unlocked && completionPercent(lesson.completion) === 100 && gate.passed;
    return { id: lesson.id, unlocked, percent: completionPercent(lesson.completion), examAvailable: unlocked && examAvailable(lesson.completion), wordGate: gate };
  });
}

const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Uzbekistan's agreed exam day runs from 10:00 to the next 10:00 (UTC+5). */
export function examDayWindow(now: Date) {
  const local = new Date(now.getTime() + TASHKENT_OFFSET_MS);
  const startLocal = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 10);
  const startMs = startLocal - TASHKENT_OFFSET_MS - (local.getUTCHours() < 10 ? DAY_MS : 0);
  return { start: new Date(startMs), end: new Date(startMs + DAY_MS) };
}

export function examAttemptPolicy(now: Date, failedAttempts: number) {
  const window = examDayWindow(now);
  return { allowed: failedAttempts < 5, remaining: Math.max(0, 5 - failedAttempts), unlockAt: failedAttempts >= 5 ? window.end : null, ...window };
}
export const EXAM_HEARTBEAT_GRACE_MS = 15_000;
export function examDisconnectExpired(lastHeartbeatAt: Date, now: Date): boolean {
  return now.getTime() - lastHeartbeatAt.getTime() >= EXAM_HEARTBEAT_GRACE_MS;
}

export function orderedChoices<T>(choices: T[], attemptNumber: number, pick: (exclusiveMax: number) => number = randomInt): T[] {
  const result = [...choices];
  if (attemptNumber <= 1) return result;
  for (let i = result.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  if (result.length > 1 && result.every((choice, i) => choice === choices[i])) result.push(result.shift()!);
  return result;
}

/** A six-month course gets six months, including end-of-month clamping. */
export function courseExpiry(base: Date, months: number): Date {
  if (!Number.isInteger(months) || months < 1 || months > 24) throw new Error('Kurs muddati 1–24 oy bo‘lishi kerak.');
  const result = new Date(base);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const last = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, last));
  return result;
}
