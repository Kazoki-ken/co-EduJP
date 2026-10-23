import type { CourseLesson, CourseMap } from './course-api';
export type MapChapter = { id: string; title: string; subtitle: string; color: string; shade: string; landscape: 'sakura' | 'town' | 'mountain' | 'finish'; lessons: CourseLesson[] };
const appearances = [
  { color: '#8BA941', shade: '#5F7A29', landscape: 'sakura' },
  { color: '#DB9360', shade: '#AE6536', landscape: 'town' },
  { color: '#689CC4', shade: '#3D7198', landscape: 'mountain' },
  { color: '#D2A456', shade: '#9A7535', landscape: 'town' },
  { color: '#B291CF', shade: '#8564A2', landscape: 'finish' },
] as const;
export function mapChapters(map: CourseMap | null): MapChapter[] {
  return map?.chapters.map((chapter, index) => ({ id: chapter.id, title: chapter.title, subtitle: `${index * 5 + 1}–${index * 5 + 5}-darslar`, ...appearances[index % appearances.length], lessons: map.lessons.filter(lesson => lesson.chapterId === chapter.id) })) ?? [];
}
export const chapterAppearance = (position: number) => appearances[Math.min(4, Math.max(0, Math.floor((position - 1) / 5)))];
