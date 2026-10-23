import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../lib/api';
import type { LessonDetail, StudySection } from '../lib/course-api';
import { chapterAppearance } from '../lib/course-model';
import { useCourseProgress } from '../lib/course-progress-provider';
import { useTheme } from '../lib/theme';
import { BackHeader } from './back-header';
import { CourseVideoPlayer } from './course-video-player';
import { CourseAsset } from './course-asset';
import { Notice, PrimaryButton } from './ui';

type Topic = { id: string; name: string; isSaved: boolean; book?: { title: string } };
export function CourseSectionDetail({ lesson, section, percent }: { lesson: LessonDetail; section: StudySection; percent: number }) {
  const { colors, mode } = useTheme(), { map, refresh } = useCourseProgress();
  const chapter = chapterAppearance(lesson.position), content = lesson.content.sections[section];
  const [topics,setTopics]=useState<Topic[]>([]), [busy,setBusy]=useState(''), [error,setError]=useState('');
  useEffect(()=>{let alive=true;if(section==='vocabulary')api<Topic[]>('/topics').then(items=>{if(alive)setTopics(items.filter(topic=>lesson.content.topicIds.includes(topic.id)));}).catch(()=>{});return()=>{alive=false;};},[section,lesson.content.topicIds]);
  const saveTopic=async(topic:Topic)=>{
    if(topic.isSaved||busy)return;setBusy(topic.id);setError('');
    try{const result=await api<{saved:boolean}>(`/topics/${topic.id}/save`,{method:'POST'});setTopics(items=>items.map(item=>item.id===topic.id?{...item,isSaved:result.saved}:item));void refresh();}
    catch(err){setError(err instanceof Error?err.message:'Mavzu saqlanmadi.');}finally{setBusy('');}
  };
  return <SafeAreaView edges={['top','bottom']} style={{flex:1,backgroundColor:colors.background}}>
    <BackHeader title={content.title}/>
    <ScrollView testID="course-section-lessons" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={[styles.eyebrow,{color:mode==='dark'?chapter.color:chapter.shade}]}>{String(lesson.position).padStart(2,'0')}-DARS · {map?.chapters.find(item=>item.id===lesson.chapterId)?.title.toUpperCase()}</Text>
      <Text style={[styles.title,{color:colors.text}]}>{lesson.content.title}</Text>
      <View style={styles.subtitleRow}><Text style={{flex:1,color:colors.muted,fontSize:13}}>{content.title}</Text><Text style={{color:chapter.color,fontSize:12,fontWeight:'800'}}>{percent}% tugallangan</Text></View>
      <CourseVideoPlayer lessonId={lesson.id} section={section}/>
      {content.description?<Text style={[styles.description,{color:colors.secondary}]}>{content.description}</Text>:null}
      {content.blocks.filter(block=>block.enabled).map(block=><View key={block.id} style={[styles.block,{backgroundColor:colors.surface,borderColor:colors.border}]}>{block.type==='text'?<>{block.title?<Text style={[styles.blockTitle,{color:colors.text}]}>{block.title}</Text>:null}<Text style={[styles.blockText,{color:colors.secondary}]}>{block.text}</Text></>:<CourseAsset lessonId={lesson.id} assetId={block.assetId} kind={block.type==='pdf'?'PDF':'IMAGE'} title={block.title}/>}</View>)}
      {section==='vocabulary'&&<View style={{gap:10,marginTop:20}}><Text style={[styles.blockTitle,{color:colors.text}]}>Dars mavzulari</Text>{error?<Notice message={error}/>:null}{lesson.content.topicIds.map((id,index)=>{const topic=topics.find(item=>item.id===id);return <View key={id} style={[styles.block,{backgroundColor:colors.surface,borderColor:colors.border}]}><Text style={[styles.blockTitle,{color:colors.text}]}>{topic?.name??`${index+1}-mavzu`}</Text>{topic?.book?.title?<Text style={{color:colors.muted,fontSize:12}}>{topic.book.title}</Text>:null}<View style={styles.topicActions}><Pressable onPress={()=>router.push({pathname:'/topic/[id]',params:{id,name:topic?.name}})}><Text style={{color:chapter.shade,fontWeight:'800'}}>Mavzuni ko‘rish →</Text></Pressable>{topic&&<Pressable disabled={!!busy||topic.isSaved} onPress={()=>void saveTopic(topic)}><Text style={{color:chapter.color,fontWeight:'800'}}>{busy===id?'Saqlanmoqda…':topic.isSaved?'✓ Saqlangan':'Mavzuni saqlash'}</Text></Pressable>}</View></View>;})}<Text style={[styles.description,{color:colors.muted}]}>So‘zlarni saqlang va Aralashmada kamida 60% to‘plang. Vokabulyar bo‘limi shundan keyin tugallanadi.</Text><PrimaryButton title="Dars Aralashmasini boshlash" icon="play" onPress={()=>router.push({pathname:'/game/[type]',params:{type:'MIXED',courseLessonId:lesson.id}})}/></View>}
      <Pressable accessibilityRole="button" onPress={()=>router.canGoBack()?router.back():router.replace({pathname:'/video-lesson/[id]',params:{id:lesson.id}})} style={[styles.primary,{backgroundColor:chapter.color,borderBottomColor:chapter.shade}]}><Ionicons name="grid-outline" color="#FFFFFF" size={20}/><Text style={styles.primaryText}>Dars bo‘limlariga qaytish</Text></Pressable>
    </ScrollView>
  </SafeAreaView>;
}
const styles=StyleSheet.create({content:{padding:20,paddingBottom:30,width:'100%',maxWidth:560,alignSelf:'center'},eyebrow:{fontSize:10,fontWeight:'900',letterSpacing:1},title:{fontSize:28,fontWeight:'900',marginTop:10},subtitleRow:{flexDirection:'row',gap:10,alignItems:'center',marginTop:10,marginBottom:20},description:{fontSize:13,lineHeight:22,marginVertical:10},block:{padding:16,borderRadius:18,borderWidth:1,marginVertical:8,gap:8},blockTitle:{fontSize:16,fontWeight:'800'},blockText:{fontSize:14,lineHeight:24},topicActions:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:14,marginTop:8},primary:{minHeight:55,borderRadius:18,marginTop:20,borderBottomWidth:4,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,paddingHorizontal:14},primaryText:{color:'#FFFFFF',fontSize:14,fontWeight:'900'}});