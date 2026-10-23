import { Redirect, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { BackHeader } from '../../../components/back-header';
import { CourseLessonGuard } from '../../../components/course-lesson-guard';
import { CourseSectionDetail } from '../../../components/course-section-detail';
import { CourseExam } from '../../../components/course-exam';
import { CenterState } from '../../../components/ui';
import { courseApi, type LessonDetail } from '../../../lib/course-api';
import { useCourseProgress } from '../../../lib/course-progress-provider';
import { useTheme } from '../../../lib/theme';

function SectionLessons({ id, sectionId }: { id: string; sectionId: string }) {
  const { map, refresh } = useCourseProgress(), { colors } = useTheme();
  const [lesson,setLesson]=useState<LessonDetail|null>(null),[error,setError]=useState(''),[revision,setRevision]=useState(0);
  useFocusEffect(useCallback(()=>{void refresh();},[refresh]));
  useEffect(()=>{let alive=true;setError('');courseApi.lesson(id).then(value=>{if(alive)setLesson(value);}).catch(err=>{if(alive)setError(err instanceof Error?err.message:'Dars yuklanmadi.');});return()=>{alive=false;};},[id,map?.releaseVersion,revision]);
  if(!['vocabulary','grammar','examples','exam'].includes(sectionId))return <Redirect href={{pathname:'/video-lesson/[id]',params:{id}}}/>;
  if(!lesson)return <View style={{flex:1,backgroundColor:colors.background}}><BackHeader title="Dars"/><CenterState title={error||'Dars yuklanmoqda'} busy={!error} action={error?'Qayta urinish':undefined} onAction={()=>setRevision(value=>value+1)}/></View>;
  if(sectionId==='exam')return <CourseExam lessonId={id}/>;
  const section=sectionId as 'vocabulary'|'grammar'|'examples';
  return <CourseSectionDetail lesson={lesson} section={section} percent={map?.lessons.find(item=>item.id===id)?.completion[section]?100:0}/>;
}
export default function LessonSectionScreen() {
  const { id, section } = useLocalSearchParams<{ id: string; section: string }>();
  return <CourseLessonGuard id={id}><SectionLessons key={`${id}-${section}`} id={id} sectionId={section}/></CourseLessonGuard>;
}