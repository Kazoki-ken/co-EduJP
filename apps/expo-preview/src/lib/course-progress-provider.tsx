import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useAuth } from './auth';
import { ApiError } from './api';
import { courseApi, type CourseMap } from './course-api';
import { FEATURES } from './features';
import type { CourseProgress } from './course-progress';
import { mapChapters, type MapChapter } from './course-model';

type ProgressContext = {
  map: CourseMap | null; chapters: MapChapter[]; progress: CourseProgress; lessonIds: string[];
  hasAccess: boolean; expiresAt: string | null; loading: boolean; error: string | null;
  retry(): void; refresh(): Promise<void>;
};
const Context = createContext<ProgressContext | null>(null);
export function CourseProgressProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth(), userId = user?.id ?? null;
  const epoch = useRef(0), owner = useRef(userId); owner.current = userId;
  const [state, setState] = useState<{ owner: string | null; map: CourseMap | null; hasAccess: boolean; expiresAt: string | null; loading: boolean; error: string | null }>({ owner: null, map: null, hasAccess: false, expiresAt: null, loading: true, error: null });
  const refresh = useCallback(async () => {
    // Hidden course (1.0.3): nothing reads the map, so don't call the course API.
    if (!userId || !FEATURES.videoLessons) return;
    const ticket = ++epoch.current;
    try {
      const catalog = await courseApi.catalog();
      const map: CourseMap = catalog.hasAccess ? await courseApi.map() : { ...catalog, lessons: catalog.lessons.map(lesson => ({ ...lesson, unlocked: false, examAvailable: false, percent: 0, completion: { vocabulary: false, grammar: false, examples: false, exam: false }, wordGate: { enabled: catalog.requireWordLevel2, required: 0, ready: 0, passed: false } })) };
      if (ticket === epoch.current && owner.current === userId) setState({ owner: userId, map, hasAccess: catalog.hasAccess, expiresAt: catalog.expiresAt, loading: false, error: null });
    } catch (err) {
      if (ticket !== epoch.current || owner.current !== userId) return;
      const error = err instanceof Error ? err.message : 'Darslarni yuklab bo‘lmadi.';
      setState(previous => ({ ...previous, owner: userId, loading: false, error, ...(err instanceof ApiError && [401, 403, 404, 503].includes(err.status) ? { map: null, hasAccess: false } : {}) }));
    }
  }, [userId]);
  useEffect(() => {
    const invalidate = () => { epoch.current++; };
    epoch.current++; setState({ owner: userId, map: null, hasAccess: false, expiresAt: null, loading: !!userId && FEATURES.videoLessons, error: null });
    void refresh();
    const listener = AppState.addEventListener('change', next => { if (next === 'active') void refresh(); });
    return () => { invalidate(); listener.remove(); };
  }, [userId, refresh]);
  const same = state.owner === userId, map = same ? state.map : null;
  const progress = Object.fromEntries(map?.lessons.map(lesson => [lesson.id, lesson.completion]) ?? []);
  return <Context.Provider value={{ map, chapters: mapChapters(map), progress, lessonIds: map?.lessons.map(lesson => lesson.id) ?? [], hasAccess: same && state.hasAccess, expiresAt: same ? state.expiresAt : null, loading: !same || state.loading, error: same ? state.error : null, retry: () => { void refresh(); }, refresh }}>{children}</Context.Provider>;
}
export function useCourseProgress() { const value = useContext(Context); if (!value) throw new Error('CourseProgressProvider topilmadi.'); return value; }
