export const courseSections = [
  { id: 'vocabulary', title: 'Vokabulyar', subtitle: 'So‘zlar va iboralar', icon: 'book-outline' },
  { id: 'grammar', title: 'Grammatika', subtitle: 'Qoidalar va tuzilmalar', icon: 'language-outline' },
  { id: 'examples', title: 'Misollar', subtitle: 'Gaplar va amaliy qo‘llanish', icon: 'chatbubbles-outline' },
  { id: 'exam', title: 'Imtihon', subtitle: 'Dars bo‘yicha yakuniy sinov', icon: 'school-outline' },
] as const;
export type CourseSectionId = typeof courseSections[number]['id'];
export type CourseProgress = Record<string, Partial<Record<CourseSectionId, boolean>>>;
export interface CourseProgressStorage {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export function lessonPercent(progress: CourseProgress, lessonId: string) {
  return courseSections.filter(section => progress[lessonId]?.[section.id] === true).length * 25;
}
export function currentLessonIndex(progress: CourseProgress, lessonIds: readonly string[]) {
  const first = lessonIds.findIndex(id => lessonPercent(progress, id) < 100);
  return first < 0 ? lessonIds.length : first;
}
export function lessonUnlocked(progress: CourseProgress, lessonIds: readonly string[], id: string) {
  const index = lessonIds.indexOf(id);
  return index >= 0 && index <= currentLessonIndex(progress, lessonIds);
}
export function courseSummary(progress: CourseProgress, lessonIds: readonly string[]) {
  return {
    completed: lessonIds.filter(id => lessonPercent(progress, id) === 100).length,
    percent: lessonIds.length ? Math.floor(lessonIds.reduce((sum, id) => sum + lessonPercent(progress, id), 0) / lessonIds.length) : 0,
  };
}

export function courseProgressKey(userId: string) {
  if (!userId) throw new Error('Hisobga kiring.');
  const account = Array.from(userId).map(char => char.codePointAt(0)!.toString(16)).join('-');
  return `edujp.n5.progress.v1.${account}`;
}

function parse(raw: string | null, lessonIds: readonly string[]): CourseProgress {
  try {
    const value = JSON.parse(raw ?? 'null');
    if (value?.version !== 1 || !value.lessons || typeof value.lessons !== 'object') return {};
    const progress: CourseProgress = {};
    // Do not restore future lessons beyond the first incomplete lesson.
    for (const id of lessonIds) {
      progress[id] = Object.fromEntries(courseSections.map(section => [section.id, value.lessons[id]?.[section.id] === true]));
      if (lessonPercent(progress, id) !== 100) break;
    }
    return progress;
  } catch { return {}; }
}

export function createCourseProgressStore(storage: CourseProgressStorage, lessonIds: readonly string[]) {
  const operations = new Map<string, Promise<unknown>>();
  const read = async (userId: string) => parse(await storage.get(courseProgressKey(userId)), lessonIds);
  return {
    read,
    // Call after a real section-completion event, never on page open or video start.
    completeSection(userId: string, lessonId: string, sectionId: CourseSectionId) {
      const key = courseProgressKey(userId);
      const previous = operations.get(key) ?? Promise.resolve();
      const task = previous.catch(() => {}).then(async () => {
        const progress = await read(userId);
        if (!lessonUnlocked(progress, lessonIds, lessonId)) throw new Error('Bu dars qulflangan.');
        if (!courseSections.some(section => section.id === sectionId)) throw new Error('Bo‘lim topilmadi.');
        if (progress[lessonId]?.[sectionId] === true) return progress;
        const next = { ...progress, [lessonId]: { ...progress[lessonId], [sectionId]: true } };
        await storage.set(key, JSON.stringify({ version: 1, lessons: next }));
        return next;
      });
      operations.set(key, task);
      const cleanup = () => { if (operations.get(key) === task) operations.delete(key); };
      void task.then(cleanup, cleanup);
      return task;
    },
  };
}
