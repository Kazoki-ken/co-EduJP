import { Redirect, router } from 'expo-router';
import type { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCourseProgress } from '../lib/course-progress-provider';
import { useTheme } from '../lib/theme';
import { BackHeader } from './back-header';
import { CenterState } from './ui';

export function CourseLessonGuard({ id, children }: { id?: string; children: ReactNode }) {
  const { map, loading, error, retry } = useCourseProgress();
  const { colors } = useTheme();
  let state: ReactNode = null;
  if (loading) state = <CenterState title="Dars yuklanmoqda" busy />;
  else if (error && !map) state = <CenterState title={error} action="Qayta urinish" onAction={retry} />;
  else if (!map?.lessons.some(lesson => lesson.id === id)) state = <CenterState title="Dars topilmadi" action="Xaritaga qaytish" onAction={() => router.replace('/(tabs)/lessons')} />;
  else if (!map.lessons.find(lesson => lesson.id === id)?.unlocked) return <Redirect href="/(tabs)/lessons" />;
  else return children;
  return <SafeAreaView style={{flex:1,backgroundColor:colors.background}}><BackHeader title="Darslar" />{state}</SafeAreaView>;
}
