import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader } from '../../components/back-header';
import { CourseLessonGuard } from '../../components/course-lesson-guard';
import { courseSections, lessonPercent } from '../../lib/course-progress';
import { useCourseProgress } from '../../lib/course-progress-provider';
import { useTheme } from '../../lib/theme';
import { chapterAppearance } from '../../lib/course-model';
import { useEffect, useState } from 'react';
import { courseApi, type LessonDetail } from '../../lib/course-api';

function LessonSections({ id }: { id: string }) {
  const { map, progress } = useCourseProgress();
  const lesson = map!.lessons.find(item => item.id === id)!;
  const index = lesson.position - 1;
  const chapter = { ...chapterAppearance(lesson.position), title: map!.chapters.find(item => item.id === lesson.chapterId)!.title };
  const [detail, setDetail] = useState<LessonDetail | null>(null);
  useEffect(() => { let alive = true; courseApi.lesson(id).then(value => { if (alive) setDetail(value); }).catch(() => {}); return () => { alive = false; }; }, [id, map?.releaseVersion]);
  const { colors, mode } = useTheme();
  const percent = lessonPercent(progress, id);
  const completed = courseSections.filter(section => progress[id]?.[section.id] === true).length;
  return <SafeAreaView edges={['top','bottom']} style={{flex:1,backgroundColor:colors.background}}>
    <BackHeader title={(index+1)+'-dars'} />
    <ScrollView testID="lesson-sections" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={[styles.eyebrow,{color:chapter.color}]}>{chapter.title.toUpperCase()}</Text>
      <Text style={[styles.title,{color:colors.text}]}>{lesson.title}</Text>
      <Text style={[styles.subtitle,{color:colors.muted}]}>{lesson.subtitle}</Text>
      <View style={[styles.summary,{backgroundColor:mode==='dark'?'#2C3A25':'#EDF4E1'}]}>
        <View style={styles.summaryRow}><View><Text style={[styles.summaryTitle,{color:colors.text}]}>Darsdagi natijangiz</Text><Text style={[styles.summaryHint,{color:colors.muted}]}>{completed} / 4 bo‘lim tugallangan</Text></View><Text testID="lesson-percent" style={[styles.percent,{color:mode==='dark'?'#CCE5A5':chapter.shade}]}>{percent}%</Text></View>
        <View style={[styles.track,{backgroundColor:mode==='dark'?'#465539':'#D6E4C4'}]}><View style={{height:'100%',width:`${percent}%`,backgroundColor:chapter.color,borderRadius:8}} /></View>
      </View>
      <Text style={[styles.sectionHeading,{color:colors.text}]}>Dars bo‘limlari</Text>
      {courseSections.map(section => {
        const done = progress[id]?.[section.id] === true;
        const exam = section.id === 'exam';
        return <View key={section.id}>
          {exam ? <View testID="lesson-exam-divider" style={[styles.divider,{backgroundColor:colors.border}]} /> : null}
          <Pressable testID={'lesson-section-'+section.id} accessibilityRole="button" accessibilityState={{ disabled: exam && !lesson.examAvailable }} disabled={exam && !lesson.examAvailable} accessibilityLabel={section.title} onPress={() => router.push({pathname:'/lesson-section/[id]/[section]',params:{id,section:section.id}})} style={({pressed})=>[styles.button,{backgroundColor:exam?(mode==='dark'?'#383224':'#FFF5DF'):colors.surface,borderColor:exam?(mode==='dark'?'#6A5933':'#E9D8AD'):colors.border,opacity:exam&&!lesson.examAvailable?.5:pressed?.8:1}]}>
            <View style={[styles.icon,{backgroundColor:exam?'#D6AE4D22':chapter.color+'20'}]}><Ionicons name={section.icon} color={exam?'#AC8839':chapter.color} size={25}/></View>
            <View style={{flex:1}}><Text style={[styles.buttonTitle,{color:colors.text}]}>{section.id === 'exam' ? detail?.content.exam.title ?? section.title : detail?.content.sections[section.id].title ?? section.title}</Text><Text style={[styles.buttonHint,{color:colors.muted}]}>{exam && !lesson.examAvailable ? 'Avval uchta bo‘limni tugating' : section.subtitle}</Text></View>
            <Text style={[styles.sectionPercent,{color:done?chapter.color:colors.muted}]}>{done?'100%':'0%'}</Text><Ionicons name="chevron-forward" size={17} color={colors.muted} />
          </Pressable>
        </View>;
      })}
      <Text style={[styles.rule,{color:colors.muted}]}>To‘rtta bo‘limni tugating — dars 100% bo‘lganda keyingi dars ochiladi.</Text>
      {lesson.wordGate.enabled && !lesson.wordGate.passed && <Text style={[styles.rule,{color:colors.muted}]}>Keyingi dars uchun barcha so‘zlarni saqlab, 2-darajaga yetkazing: {lesson.wordGate.ready} / {lesson.wordGate.required}.</Text>}
    </ScrollView>
  </SafeAreaView>;
}

export default function VideoLessonScreen() {
  const { id } = useLocalSearchParams<{id:string}>();
  return <CourseLessonGuard id={id}><LessonSections id={id} /></CourseLessonGuard>;
}
const styles = StyleSheet.create({
  content:{padding:20,paddingBottom:32,maxWidth:560,width:'100%',alignSelf:'center'},eyebrow:{fontSize:10,fontWeight:'900',letterSpacing:1},title:{fontSize:27,lineHeight:33,fontWeight:'900',marginTop:9},subtitle:{fontSize:13,lineHeight:20,marginTop:7},
  summary:{marginTop:20,padding:18,borderRadius:23},summaryRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},summaryTitle:{fontSize:14,fontWeight:'800'},summaryHint:{fontSize:11,marginTop:6},percent:{fontSize:29,fontWeight:'900'},track:{marginTop:14,height:8,borderRadius:8,overflow:'hidden'},sectionHeading:{fontSize:16,fontWeight:'900',marginTop:25,marginBottom:12},
  button:{minHeight:83,borderWidth:1,borderBottomWidth:3,borderRadius:19,padding:13,flexDirection:'row',alignItems:'center',gap:10,marginBottom:11},icon:{width:43,height:43,borderRadius:14,alignItems:'center',justifyContent:'center'},buttonTitle:{fontSize:16,fontWeight:'800'},buttonHint:{fontSize:10,lineHeight:15,marginTop:4},sectionPercent:{fontSize:12,fontWeight:'900'},divider:{height:1,marginTop:7,marginBottom:18,marginHorizontal:8},rule:{fontSize:11,lineHeight:18,textAlign:'center',marginTop:6,paddingHorizontal:12},
});
