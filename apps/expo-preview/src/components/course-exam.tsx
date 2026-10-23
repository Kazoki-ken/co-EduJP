import { randomUUID } from 'expo-crypto';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { courseApi, type ExamInfo, type ExamQuestion, type ExamReview, type ExamState } from '../lib/course-api';
import { useCourseProgress } from '../lib/course-progress-provider';
import { useTheme } from '../lib/theme';
import { BackHeader } from './back-header';
import { CourseAsset } from './course-asset';
import { Card, CenterState, Notice, PrimaryButton } from './ui';

export const secondsLeft = (deadline: string, offset: number) => Math.max(0, Math.ceil((Date.parse(deadline) - Date.now() - offset) / 1000));
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export function CourseExam({ lessonId }: { lessonId: string }) {
  const { colors } = useTheme(), { refresh } = useCourseProgress();
  const [info,setInfo]=useState<ExamInfo|null>(null),[state,setState]=useState<ExamState|null>(null),[review,setReview]=useState<ExamReview|null>(null);
  const [answers,setAnswers]=useState<Record<string,string|null>>({}),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [remaining,setRemaining]=useState(0),[offline,setOffline]=useState(false),[confirm,setConfirm]=useState(false),[revision,setRevision]=useState(0),[unlockSeconds,setUnlockSeconds]=useState(0);
  const paper=state?.paper,attempt=state?.attempt,active=attempt?.state==='ACTIVE'&&!offline;
  const current=useRef(state); current.current=state;
  const answerRef=useRef(answers);answerRef.current=answers;
  const alive=useRef(true),offset=useRef(0),lastAck=useRef(Date.now()),queue=useRef<Promise<unknown>>(Promise.resolve()),heartbeatBusy=useRef(false),finishing=useRef(false),requestId=useRef<string|null>(null);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(()=>{let alive=true;setInfo(null);courseApi.examInfo(lessonId).then(value=>{if(alive){setInfo(value);offset.current=Date.parse(value.serverNow)-Date.now();}}).catch(err=>{if(alive)setError(err instanceof Error?err.message:'Imtihon yuklanmadi.');});return()=>{alive=false;};},[lessonId,revision]);
  const accept=useCallback((next:ExamState)=>{
    if(!alive.current)return;
    if(current.current?.attempt && current.current.attempt.state !== 'ACTIVE' && next.attempt?.state === 'ACTIVE' && current.current.attempt.id === next.attempt.id) return;
    if(next.attempt){offset.current=Date.parse(next.attempt.serverNow)-Date.now();lastAck.current=Date.now();setState(previous=>({...previous,...next}));current.current={...current.current,...next};
      if(next.attempt.state!=='ACTIVE'){setOffline(false);void refresh();}
    }
    if(next.locked){setInfo(previous=>previous?{...previous,...next,available:previous.available,allowed:false}:previous);setState(next);}
  },[refresh]);
  useEffect(()=>{
    if(!attempt||attempt.state==='ACTIVE')return;
    let alive=true;courseApi.review(attempt.id).then(value=>{if(alive)setReview(value);}).catch(err=>{if(alive)setError(err instanceof Error?err.message:'Natija sharhi yuklanmadi.');});return()=>{alive=false;};
  },[attempt?.id,attempt?.state,attempt]);
  const finish=useCallback(async()=>{
    const value=current.current?.attempt;if(!value||value.state!=='ACTIVE'||finishing.current)return;
    finishing.current=true;setBusy(true);setConfirm(false);setError('');
    try{await queue.current.catch(()=>{});accept(await courseApi.finish(value.id,answerRef.current));}
    catch(err){if(alive.current)setError(err instanceof Error?err.message:'Natijani yuborib bo‘lmadi.');}
    finally{finishing.current=false;if(alive.current)setBusy(false);}
  },[accept]);
  useEffect(()=>{
    if(!active||!attempt)return;
    const tick=()=>{
      const left=secondsLeft(attempt.deadlineAt,offset.current);setRemaining(left);
      if(!left){void finish();return;}
      if(Date.now()-lastAck.current>=15000){setOffline(true);setError('Internet aloqasi 15 soniya uzildi. Urinish to‘xtatildi; ulanish qaytgach natijani tekshiring.');void courseApi.interrupt(attempt.id).then(accept).catch(()=>{});}
    };
    tick();const timer=setInterval(tick,500);return()=>clearInterval(timer);
  },[active,attempt,finish,accept]);
  useEffect(()=>{
    if(!active||!attempt)return;
    const beat=async()=>{if(heartbeatBusy.current)return;heartbeatBusy.current=true;try{accept(await courseApi.heartbeat(attempt.id));}catch{if(alive.current)setError('Internet aloqasi tekshirilmoqda. 15 soniyadan keyin urinish yakunlanadi.');}finally{heartbeatBusy.current=false;}};
    const timer=setInterval(()=>{void beat();},4000);return()=>clearInterval(timer);
  },[active,attempt?.id,accept,attempt]);
  useFocusEffect(useCallback(()=>{
    const stop=()=>{
      const value=current.current?.attempt;if(value?.state!=='ACTIVE')return;
      setOffline(true);void courseApi.interrupt(value.id).then(accept).catch(()=>{});
    };
    const listener=AppState.addEventListener('change',value=>{if(value!=='active')stop();});
    const visibility=()=>{if(document.hidden)stop();};
    if(Platform.OS==='web'){globalThis.addEventListener('blur',stop);document.addEventListener('visibilitychange',visibility);}
    return()=>{listener.remove();if(Platform.OS==='web'){globalThis.removeEventListener('blur',stop);document.removeEventListener('visibilitychange',visibility);}stop();};
  },[accept]));
  useEffect(()=>{
    if(!info?.unlockAt)return;
    const tick=()=>setUnlockSeconds(secondsLeft(info.unlockAt!,offset.current));tick();const timer=setInterval(tick,1000);return()=>clearInterval(timer);
  },[info?.unlockAt]);
  const start=async()=>{
    if(busy)return;setBusy(true);setError('');setReview(null);setOffline(false);setIndex(0);setConfirm(false);
    requestId.current??=randomUUID();
    try{const next=await courseApi.startExam(lessonId,requestId.current);accept(next);if(next.attempt){setAnswers(next.answers??{});answerRef.current=next.answers??{};}if(next.attempt?.state!=='ACTIVE')requestId.current=null;}
    catch(err){setError(err instanceof Error?err.message:'Imtihon boshlanmadi.');}finally{setBusy(false);}
  };
  const choose=(questionId:string,choiceId:string)=>{
    if(!active||busy||confirm)return;
    const next={...answerRef.current,[questionId]:choiceId};answerRef.current=next;setAnswers(next);
    const id=attempt!.id;
    queue.current=queue.current.catch(()=>{}).then(async()=>{if(current.current?.attempt?.state!=='ACTIVE'||finishing.current)return;try{accept(await courseApi.answers(id,next));}catch{if(alive.current)setError('Javob serverga saqlanmadi. Internet aloqasini tekshiring.');}});
  };
  const question=paper?.questions[index];
  return <SafeAreaView edges={['top','bottom']} style={{flex:1,backgroundColor:colors.background}}><BackHeader title={info?.title??'Imtihon'}/>
    <ScrollView testID="course-exam" contentContainerStyle={styles.content}>
      {error?<Notice message={error}/>:null}
      {!attempt?<>
        {!info?<CenterState title="Imtihon yuklanmoqda" busy={!error} action={error?'Qayta urinish':undefined} onAction={()=>setRevision(value=>value+1)}/>:<>
          <Text style={[styles.title,{color:colors.text}]}>{info.lessonTitle}</Text><Card><Text style={[styles.rule,{color:colors.secondary}]}>{info.questionCount} savol · {info.minutes} daqiqa{ '\n' }O‘tish: 80% · Bugun qolgan urinishlar: {info.remaining}</Text><Text style={[styles.rule,{color:colors.secondary}]}>Ilovadan chiqish yoki boshqa oynaga o‘tish 0% natija beradi. Internet 15 soniya uzilsa urinish yakunlanadi. Javob va izohlar tugagach ko‘rsatiladi.</Text></Card>
          {!info.available?<Notice message="Avval Vokabulyar, Grammatika va Misollarni tugating."/>:!info.allowed?<Card><Text style={[styles.title,{color:colors.text}]}>Bugungi urinishlar tugadi</Text><Text style={[styles.rule,{color:colors.secondary}]}>Qayta ochilishiga: {clock(unlockSeconds)}. Ungacha darsni takrorlang.</Text><PrimaryButton title="Holatni yangilash" onPress={()=>setRevision(value=>value+1)}/><PrimaryButton title="Darsni takrorlash" onPress={()=>router.replace({pathname:'/video-lesson/[id]',params:{id:lessonId}})}/></Card>:<PrimaryButton title="Imtihonni boshlash" icon="play" busy={busy} onPress={()=>void start()}/>}</>}
      </>:attempt.state==='ACTIVE'?offline?<Card><Text style={[styles.title,{color:colors.text}]}>Urinish to‘xtatildi</Text><Text style={[styles.rule,{color:colors.secondary}]}>Internet qaytgach serverdagi yakuniy natijani oching.</Text><PrimaryButton title="Natijani tekshirish" busy={busy} onPress={()=>{setBusy(true);courseApi.exam(attempt.id).then(next=>{if(next.attempt?.state==='ACTIVE')return courseApi.interrupt(attempt.id).then(accept);accept(next);}).catch(err=>setError(err instanceof Error?err.message:'Natija yuklanmadi.')).finally(()=>setBusy(false));}}/></Card>:<>
        <View style={styles.bar}><Text style={{color:colors.secondary,fontWeight:'800'}}>{index+1} / {paper?.questions.length??0} savol</Text><Text style={{color:remaining<300?colors.danger:colors.primary,fontWeight:'900',fontSize:22}}>{clock(remaining)}</Text></View>
        {question&&<QuestionCard lessonId={lessonId} attemptId={attempt.id} question={question} selected={answers[question.id]} choose={choice=>choose(question.id,choice)} disabled={busy||confirm}/>}
        <View style={styles.navigation}><Pressable disabled={index===0||busy} onPress={()=>setIndex(value=>value-1)}><Text style={{color:colors.primary,fontWeight:'800'}}>← Oldingi</Text></Pressable><Pressable disabled={index===(paper?.questions.length??1)-1||busy} onPress={()=>setIndex(value=>value+1)}><Text style={{color:colors.primary,fontWeight:'800'}}>Keyingi →</Text></Pressable></View>
        <View style={styles.grid}>{paper?.questions.map((item,i)=><Pressable key={item.id} disabled={busy} onPress={()=>setIndex(i)} style={[styles.number,{backgroundColor:i===index?colors.primary:answers[item.id]?colors.success+'25':colors.surface,borderColor:colors.border}]}><Text style={{color:i===index?colors.onPrimary:colors.text,fontWeight:'800'}}>{i+1}</Text></Pressable>)}</View>
        {confirm?<Card><Text style={[styles.rule,{color:colors.text}]}>{Object.keys(answers).length} / {paper?.questions.length??0} savolga javob berildi. Imtihonni yakunlash:</Text><PrimaryButton title="Yakunlash va natijani ko‘rish" busy={busy} onPress={()=>void finish()}/><Pressable onPress={()=>setConfirm(false)} style={{padding:15}}><Text style={{color:colors.primary,textAlign:'center'}}>Davom etish</Text></Pressable></Card>:<PrimaryButton title="Imtihonni yakunlash" busy={busy} onPress={()=>setConfirm(true)}/>}
      </>:<>
        <View style={styles.result}><Text style={[styles.title,{color:attempt.passed?colors.success:colors.danger}]}>{attempt.passed?'Imtihondan o‘tdingiz':'Imtihon yakunlandi'}</Text><Text style={[styles.score,{color:colors.primary}]}>{attempt.percent}%</Text><Text style={[styles.rule,{color:colors.secondary}]}>{attempt.correct??0} / {attempt.total??0} to‘g‘ri{attempt.reason==='BACKGROUND'?' · Ilovadan chiqildi':attempt.reason==='NETWORK'?' · Internet uzildi':attempt.reason==='TIMEOUT'?' · Vaqt tugadi':''}</Text></View>
        {!review?<CenterState title="Javoblar sharhi yuklanmoqda" busy={!error} action={error?'Qayta urinish':undefined} onAction={()=>courseApi.review(attempt.id).then(setReview).catch(err=>setError(err.message))}/>:review.questions.map((item,i)=><View key={item.id} style={{marginBottom:18}}><Text style={{color:item.isCorrect?colors.success:colors.danger,fontWeight:'800',marginBottom:8}}>{i+1}-savol · {item.isCorrect?'To‘g‘ri':'Noto‘g‘ri'}</Text><QuestionCard lessonId={lessonId} attemptId={attempt.id} question={item} selected={item.chosen} correct={item.correctChoiceId} disabled choose={()=>{}}/>{item.explanation?<Text style={[styles.rule,{color:colors.secondary}]}>Izoh: {item.explanation}</Text>:null}{item.transcript?<Text style={[styles.rule,{color:colors.secondary}]}>{item.transcript}</Text>:null}</View>)}
        <PrimaryButton title="Dars bo‘limlariga qaytish" onPress={()=>router.replace({pathname:'/video-lesson/[id]',params:{id:lessonId}})}/>
        {!attempt.passed&&<Pressable onPress={()=>{setState(null);current.current=null;requestId.current=null;setReview(null);setRevision(value=>value+1);}} style={{padding:18}}><Text style={{color:colors.primary,textAlign:'center',fontWeight:'800'}}>Qayta urinish shartlarini ko‘rish</Text></Pressable>}
      </>}
    </ScrollView></SafeAreaView>;
}
function QuestionCard({ question, lessonId, attemptId, selected, correct, disabled, choose }: { question: ExamQuestion; lessonId:string;attemptId:string;selected?:string|null;correct?:string;disabled:boolean;choose(choice:string):void }) {
  const {colors}=useTheme();
  return <View style={[styles.question,{backgroundColor:colors.surface,borderColor:colors.border}]}>
    {question.instruction?<Text style={[styles.rule,{color:colors.secondary}]}>{question.instruction}</Text>:null}{question.instructionUz?<Text style={[styles.rule,{color:colors.muted}]}>{question.instructionUz}</Text>:null}
    {question.passage?<View style={{backgroundColor:colors.surfaceSoft,padding:16,borderRadius:14}}><Text style={{fontSize:18,lineHeight:30,color:colors.text}}>{question.passage}</Text></View>:null}
    {question.imageAssetId?<CourseAsset key={question.imageAssetId} lessonId={lessonId} attemptId={attemptId} assetId={question.imageAssetId} kind="IMAGE"/>:null}
    {question.audioAssetId?<CourseAsset key={question.audioAssetId} lessonId={lessonId} attemptId={attemptId} assetId={question.audioAssetId} kind="AUDIO"/>:null}
    <Text style={{fontSize:20,lineHeight:32,color:colors.text,fontWeight:'700'}}>{question.stem}</Text>{question.focus?<Text style={{color:colors.primary,textDecorationLine:'underline',fontWeight:'800'}}>{question.focus}</Text>:null}
    {question.choices.map((choice,i)=>{const chosen=choice.id===selected,right=choice.id===correct;return <Pressable key={choice.id} disabled={disabled} onPress={()=>choose(choice.id)} style={[styles.choice,{borderColor:right?colors.success:chosen?correct?colors.danger:colors.primary:colors.border,backgroundColor:right?colors.success+'15':chosen?colors.primary+'20':colors.background}]}><Text style={{color:colors.muted,fontWeight:'800'}}>{i+1}</Text><Text style={{color:colors.text,fontSize:17,lineHeight:25,flex:1}}>{choice.text}</Text>{right?<Text style={{color:colors.success}}>✓</Text>:chosen?<Text style={{color:colors.primary}}>●</Text>:null}</Pressable>;})}
  </View>;
}
const styles=StyleSheet.create({content:{padding:20,paddingBottom:35,width:'100%',maxWidth:650,alignSelf:'center',gap:16},title:{fontSize:23,lineHeight:30,fontWeight:'900'},rule:{fontSize:13,lineHeight:22,marginVertical:7},bar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},question:{padding:17,borderRadius:22,borderWidth:1,gap:12},choice:{padding:15,borderWidth:1.5,borderRadius:15,flexDirection:'row',alignItems:'center',gap:12},navigation:{flexDirection:'row',justifyContent:'space-between',paddingVertical:12},grid:{flexDirection:'row',flexWrap:'wrap',gap:7},number:{width:37,height:38,borderRadius:10,borderWidth:1,alignItems:'center',justifyContent:'center'},result:{alignItems:'center',paddingVertical:20,gap:8},score:{fontSize:54,fontWeight:'900'}});
