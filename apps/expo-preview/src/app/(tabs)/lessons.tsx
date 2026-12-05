import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CourseLandscape } from '../../components/course-landscape';
import { CourseMapArt, CourseMapClouds, CourseMapFinishClouds, courseMapScenes } from '../../components/course-map-art';
import type { MapChapter } from '../../lib/course-model';
import { useCourseProgress } from '../../lib/course-progress-provider';
import { CenterState } from '../../components/ui';
import { useTheme } from '../../lib/theme';

function ChapterMap({ chapter, index, width, pulse, currentId }: { chapter: MapChapter; index: number; width: number; pulse: Animated.Value; currentId?: string }) {
  const { colors, mode } = useTheme();
  const dark = mode === 'dark';
  const mapHeight = Math.max(760, width * 2);
  const entranceHeight = index === 0 ? 60 : 90;
  const artTop = index === 0 ? entranceHeight : 0;
  const artHeight = index === 0 ? mapHeight : mapHeight + entranceHeight;
  const points = courseMapScenes[index].points.map(point => ({ x: width * point.x, y: artHeight * point.y }));
  return <View testID={'course-chapter-'+index} style={[styles.chapter, { width, height: mapHeight + entranceHeight }]}>
    <View style={{ position: 'absolute', top: artTop, height: artHeight, width }}>
      <CourseMapArt index={index} dark={dark} />
    </View>
    <CourseMapClouds index={index} width={width} dark={dark}>
    <View testID={'chapter-banner-'+index} style={[styles.chapterBanner, { backgroundColor: chapter.color, borderBottomColor: chapter.shade }]}>
      <View style={styles.chapterNumber}><Text style={styles.chapterNumberText}>{String(index+1).padStart(2,'0')}</Text></View>
      <View style={{ flex: 1 }}><Text style={styles.chapterTitle}>{chapter.title}</Text><Text style={styles.chapterSub}>{chapter.subtitle}</Text></View><Ionicons name="flag" color="#FFFFFFC0" size={24} />
    </View>
    </CourseMapClouds>
    <View pointerEvents="box-none" style={{ top: artTop, height: artHeight, width, zIndex: 3 }}>
      {chapter.lessons.map((lesson, i) => {
        const overall = lesson.position - 1, percent = lesson.percent, completed = percent === 100;
        const current = lesson.id === currentId;
        const x=points[i].x, y=points[i].y, locked=!lesson.unlocked;
        const color = current || completed ? chapter.color : dark ? '#434938' : '#DCE4CB';
        return <View key={lesson.id} style={{ position: 'absolute', left: x-65, top: y-(current?38:35), width: 130, alignItems: 'center' }}>
          {index === 0 && i === 0 ? <View style={styles.startBadge}><Ionicons name="flag" color="#55752A" size={10} /><Text style={styles.startText}>START</Text></View> : null}
          {current && overall > 0 ? <View style={[styles.currentBubble, { backgroundColor: chapter.shade,left:x>width*.6?-43:Math.min(92,width-x+65-144),top:-32,width:136 }]}><Text style={styles.currentBubbleText}>DAVOM ETING</Text><View style={[styles.bubbleArrow, { borderTopColor: chapter.shade,left:x>width*.6?102:6 }]} /></View> : null}
          {current ? <Animated.View pointerEvents="none" style={[styles.nodeHalo, { borderColor: chapter.color+'50', opacity: pulse.interpolate({ inputRange:[0,1],outputRange:[0.85,0.25] }), transform:[{ scale:pulse.interpolate({inputRange:[0,1],outputRange:[1,1.2]}) }] }]} /> : null}
          <Pressable testID={'lesson-node-'+lesson.id} accessibilityRole="button" disabled={locked} accessibilityState={{disabled:locked}} accessibilityLabel={(overall+1)+'. '+lesson.title+'. '+(locked ? 'Qulflangan' : percent+' foiz tugallangan')} accessibilityHint={locked?'Oldingi darsning to‘rtta bo‘limini tugating.':'Dars bo‘limlarini ochish'} onPress={()=>{if(!locked) router.push({pathname:'/video-lesson/[id]',params:{id:lesson.id}});}} style={({pressed})=>[styles.node, { backgroundColor: color, borderBottomColor: current || completed ? chapter.shade : dark ? '#2A3024' : '#BCC7A6', transform:[{translateY:pressed?4:0}], borderBottomWidth:pressed?3:7 }, current && styles.currentNode]}>
            <View pointerEvents="none" style={styles.nodeShine} />
            {locked ? <Ionicons name="lock-closed" color={dark?'#A3B08B':'#7E8C67'} size={29}/> : <Text testID={'lesson-progress-'+lesson.id} style={{color:'#FFFFFF',fontSize:completed?21:25,fontWeight:'900'}}>{percent}%</Text>}
          </Pressable>
          <View style={{backgroundColor:dark?'#25321FED':'#FDFDF4ED',borderRadius:10,paddingHorizontal:7,paddingVertical:2,marginTop:7,alignItems:'center'}}>
            <Text numberOfLines={2} style={[styles.lessonLabel,{marginTop:0,color:current?(dark?'#C9DDA6':chapter.shade):colors.secondary,fontWeight:current?'900':'700'}]}>{lesson.title}</Text>
            {current ? <Text style={[styles.lessonTime,{color:dark?'#CBD4BD':'#71815A'}]}>{percent/25} / 4 bo‘lim</Text> : null}
          </View>
        </View>;
      })}
    </View>
  </View>;
}

export default function LessonsScreen() {
  const { colors, mode }=useTheme();
  const {map,chapters,hasAccess,loading,error,retry,refresh}=useCourseProgress();
  const summary={completed:map?.lessons.filter(lesson=>lesson.percent===100).length??0,percent:map?.lessons.length?Math.floor(map.lessons.reduce((sum,lesson)=>sum+lesson.percent,0)/map.lessons.length):0};
  const currentId=map?.lessons.find(lesson=>lesson.unlocked&&lesson.percent<100)?.id;
  useFocusEffect(useCallback(()=>{void refresh();},[refresh]));
  const {width:screenWidth}=useWindowDimensions();
  const width=Math.min(screenWidth,520);
  const pulse=useRef(new Animated.Value(0)).current;
  const scroll=useRef<ScrollView>(null);
  useFocusEffect(useCallback(()=>{
    const loop=Animated.loop(Animated.sequence([Animated.timing(pulse,{toValue:1,duration:1400,easing:Easing.inOut(Easing.quad),useNativeDriver:Platform.OS!=='web',isInteraction:false}),Animated.timing(pulse,{toValue:0,duration:1400,useNativeDriver:Platform.OS!=='web',isInteraction:false})]));
    loop.start();return()=>loop.stop();
  },[pulse]));
  const dark=mode==='dark';
  const shortsEntry=<Pressable testID="shorts-entry" accessibilityRole="button" accessibilityLabel="Video shorts: yaponcha videolar subtitr bilan" onPress={()=>router.push('/shorts')} style={styles.shortsBanner}><View style={styles.shortsIcon}><Ionicons name="film" color="#C3D383" size={22} /></View><View style={{flex:1}}><Text style={styles.shortsTitle}>Video shorts</Text><Text style={styles.shortsSub}>Qisqa videolar, furigana, so‘z kartasi va gapirish mashqi</Text></View><View style={styles.shortsNew}><Text style={styles.shortsNewText}>YANGI</Text></View><Ionicons name="chevron-forward" color="#C3D383" size={18} /></Pressable>;
  // Shorts do not depend on the course: keep the way in even when the course map is unavailable.
  if(loading || (error && !map)) return <SafeAreaView style={{flex:1,backgroundColor:colors.background}}><View style={{flex:1}}><CenterState title={error ?? 'Darslar yuklanmoqda'} busy={loading} action={error?'Qayta urinish':undefined} onAction={retry}/></View>{!loading?<View style={{paddingBottom:120,width:'100%',maxWidth:520,alignSelf:'center'}}>{shortsEntry}</View>:null}</SafeAreaView>;
  return <SafeAreaView edges={['top']} style={[styles.root,{backgroundColor:dark?'#191D17':'#FBFCF6'}]}>
    <View style={[styles.topBar,{backgroundColor:dark?'#191D17':'#FBFCF6',borderBottomColor:dark?'#343B2C':'#E7EBDD'}]}>
      <View style={styles.brandMark}><Ionicons name="play" size={16} color="#FFFFFF" /></View><Text style={[styles.pageTitle,{color:colors.text}]}>Darslar</Text>
      <View style={[styles.levelBadge,{backgroundColor:dark?'#303C22':'#E9F0D9'}]}><Text style={styles.levelText}>JLPT N5</Text><Ionicons name="chevron-down" color="#6B823A" size={12} /></View>
    </View>
    <ScrollView ref={scroll} testID="n5-course-map" showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom:120,alignItems:'center'}}>
      <View style={{width}}>
        <View style={styles.heroWrap}>
          <LinearGradient colors={dark?['#35462A','#263421']:['#E9F3D6','#F3F7E8']} style={styles.hero}>
            <View style={styles.heroCopy}><View style={styles.heroBadge}><Text style={styles.heroBadgeText}>BIR SAYOHAT. YANGI TIL.</Text></View><Text style={[styles.heroTitle,width<360&&{fontSize:26,lineHeight:30},{color:dark?'#EFF6DF':'#354C23'}]}>Yaponiyaga{'\n'}ilk qadam</Text><Text style={[styles.heroSubtitle,{color:dark?'#BFCDAC':'#728061'}]}>N5 video darslar xaritasi</Text><View style={styles.heroPills}><View style={styles.heroPill}><Ionicons name="videocam" size={12} color="#677E37" /><Text style={styles.heroPillText}>{map?.lessons.length ?? 0} dars</Text></View><View style={styles.heroPill}><Ionicons name="flag" size={12} color="#677E37" /><Text style={styles.heroPillText}>5 bosqich</Text></View></View></View>
            <View pointerEvents="none" style={styles.heroArt}><CourseLandscape width={width*0.43} height={130} /></View>
          </LinearGradient>
        </View>
        <View style={styles.journeyRow}><View><Text style={[styles.journeyTitle,{color:colors.text}]}>Sizning sayohatingiz</Text><Text style={[styles.journeyHint,{color:colors.muted}]}>Bosqichma-bosqich, o‘z sur’atingizda</Text></View><View style={styles.progressBadge}><Text testID="course-completed-count" style={styles.progressText}>{summary.completed} / {map?.lessons.length ?? 0}</Text><Text style={styles.progressHint}>TUGALLANGAN</Text></View></View>
        <View accessibilityRole="progressbar" accessibilityValue={{min:0,max:100,now:summary.percent}} style={[styles.progressTrack,{backgroundColor:dark?'#39432C':'#E4EBD7'}]}><View style={[styles.progressFill,{width:`${summary.percent}%`}]} /></View>
        <Pressable testID="n5-tariff" accessibilityRole="button" onPress={()=>router.push('/video-course')} style={[styles.passBanner,{backgroundColor:dark?'#343124':'#FFF4D6',borderColor:dark?'#695C34':'#EAD79F'}]}><View style={styles.passIcon}><Ionicons name="ticket" color="#9D7630" size={23} /></View><View style={{flex:1}}><Text style={[styles.passTitle,{color:dark?'#EAD79F':'#735724'}]}>{hasAccess ? 'N5 kursiga kirish ochiq' : 'Butun N5 sayohatini oching'}</Text><Text style={styles.passSub}>Video darslar uchun alohida tarif</Text></View><Ionicons name="chevron-forward" color="#9D7630" size={18} /></Pressable>
        {shortsEntry}
        <View style={{overflow:'hidden'}}>{chapters.map((chapter,index)=><ChapterMap key={chapter.id} chapter={chapter} index={index} width={width} pulse={pulse} currentId={currentId} />)}</View>
        <View testID="course-finish" style={styles.finish}>
          <CourseMapFinishClouds width={width} dark={dark} />
          <View style={styles.finishContent}><Ionicons name="ribbon" color="#B99A48" size={45} /><Text style={[styles.finishTitle,{color:colors.text}]}>Har bir qadam — yangi imkoniyat</Text><Text style={[styles.finishHint,{color:colors.muted}]}>Bugun N5. Ertaga yanada uzoqroq.</Text><Pressable accessibilityRole="button" onPress={()=>scroll.current?.scrollTo({y:0,animated:true})} style={styles.toTop}><Ionicons name="arrow-up" color="#6C823C" size={17}/><Text style={styles.toTopText}>Xarita boshiga</Text></Pressable></View>
        </View>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const styles=StyleSheet.create({
  root:{flex:1},topBar:{flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:20,height:62,borderBottomWidth:1},brandMark:{width:30,height:30,borderRadius:10,backgroundColor:'#8BA941',alignItems:'center',justifyContent:'center'},pageTitle:{flex:1,fontSize:22,fontWeight:'900'},levelBadge:{flexDirection:'row',gap:5,paddingHorizontal:12,paddingVertical:8,borderRadius:12},levelText:{fontSize:12,color:'#6B823A',fontWeight:'900'},
  heroWrap:{padding:16,paddingBottom:10},hero:{height:225,borderRadius:27,overflow:'hidden',borderWidth:1,borderColor:'#B9CF8D50'},heroCopy:{padding:20,zIndex:2},heroBadge:{alignSelf:'flex-start',paddingVertical:5,paddingHorizontal:7,backgroundColor:'#FFFFFF75',borderRadius:7},heroBadgeText:{fontSize:8,fontWeight:'900',letterSpacing:1,color:'#6E853E'},heroTitle:{fontSize:30,lineHeight:34,fontWeight:'900',marginTop:11},heroSubtitle:{fontSize:12,marginTop:7},heroArt:{position:'absolute',right:-5,bottom:1},heroPills:{flexDirection:'row',gap:6,marginTop:15},heroPill:{flexDirection:'row',gap:4,alignItems:'center',backgroundColor:'#FFFFFFC0',paddingHorizontal:8,paddingVertical:5,borderRadius:8},heroPillText:{color:'#677E37',fontSize:10,fontWeight:'800'},
  journeyRow:{paddingHorizontal:22,paddingTop:23,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},journeyTitle:{fontSize:18,fontWeight:'900'},journeyHint:{fontSize:11,marginTop:5},progressBadge:{alignItems:'center',gap:2},progressText:{color:'#718A38',fontSize:17,fontWeight:'900'},progressHint:{color:'#8B9877',fontSize:7,fontWeight:'800',letterSpacing:1},progressTrack:{marginHorizontal:22,marginTop:13,height:9,borderRadius:9,overflow:'hidden'},progressFill:{width:'10%',height:'100%',backgroundColor:'#9FB866',borderRadius:9},
  passBanner:{marginHorizontal:18,marginTop:18,marginBottom:8,padding:12,borderRadius:17,borderWidth:1,flexDirection:'row',alignItems:'center',gap:9},passIcon:{width:36,height:36,borderRadius:12,backgroundColor:'#EACC8735',alignItems:'center',justifyContent:'center'},passTitle:{fontSize:12,fontWeight:'800'},passSub:{fontSize:10,color:'#9B875E',marginTop:4},
  shortsBanner:{marginHorizontal:18,marginTop:4,marginBottom:8,padding:12,borderRadius:17,backgroundColor:'#1E2619',flexDirection:'row',alignItems:'center',gap:9},shortsIcon:{width:36,height:36,borderRadius:12,backgroundColor:'#C3D38326',alignItems:'center',justifyContent:'center'},shortsTitle:{fontSize:13,fontWeight:'900',color:'#F4F6EE'},shortsSub:{fontSize:10,color:'#AEB7A3',marginTop:3},shortsNew:{backgroundColor:'#C3D383',borderRadius:7,paddingHorizontal:6,paddingVertical:3},shortsNewText:{fontSize:8,fontWeight:'900',color:'#202817',letterSpacing:0.5},
  chapter:{position:'relative'},chapterBanner:{marginHorizontal:18,padding:15,borderRadius:20,borderBottomWidth:5,flexDirection:'row',alignItems:'center',gap:11},chapterNumber:{width:36,height:36,borderRadius:12,backgroundColor:'#FFFFFF24',alignItems:'center',justifyContent:'center'},chapterNumberText:{fontSize:18,fontWeight:'900',color:'#FFFFFF'},chapterTitle:{fontSize:17,fontWeight:'900',color:'#FFFFFF'},chapterSub:{fontSize:10,color:'#FFFFFFD0',marginTop:4},
  startBadge:{position:'absolute',top:-29,flexDirection:'row',alignItems:'center',gap:4,backgroundColor:'#F9FBEFED',paddingHorizontal:9,paddingVertical:5,borderRadius:9,borderWidth:1,borderColor:'#AEC87F'},startText:{fontSize:9,fontWeight:'900',letterSpacing:1,color:'#55752A'},
  node:{width:76,height:70,borderRadius:27,alignItems:'center',justifyContent:'center',overflow:'hidden',borderBottomWidth:7},currentNode:{width:84,height:76,borderRadius:29},nodeShine:{position:'absolute',top:7,left:13,width:27,height:7,borderRadius:7,backgroundColor:'#FFFFFF28',transform:[{rotate:'-18deg'}]},nodeHalo:{position:'absolute',width:101,height:92,borderWidth:7,borderRadius:35,top:-9},lessonLabel:{fontSize:11,lineHeight:15,textAlign:'center',marginTop:8,maxWidth:126},lessonTime:{fontSize:8,marginTop:3},nodeStars:{flexDirection:'row',gap:3,marginTop:4},currentBubble:{position:'absolute',top:-35,paddingVertical:7,paddingHorizontal:9,borderRadius:9,alignItems:'center',width:156},currentBubbleText:{color:'#FFFFFF',fontWeight:'900',fontSize:8,letterSpacing:0.5},bubbleArrow:{position:'absolute',bottom:-5,borderLeftWidth:6,borderRightWidth:6,borderTopWidth:6,borderLeftColor:'transparent',borderRightColor:'transparent'},sceneryText:{fontSize:9,fontWeight:'700',marginTop:4},chapterEnd:{position:'absolute',bottom:18,alignSelf:'center',flexDirection:'row',alignItems:'center',gap:7,padding:9,borderWidth:1,borderRadius:12},chapterEndText:{fontSize:9},
  finish:{position:'relative',zIndex:1,alignItems:'center',paddingVertical:35},finishContent:{zIndex:1,alignItems:'center',gap:11},finishTitle:{fontSize:16,fontWeight:'900'},finishHint:{fontSize:11},toTop:{flexDirection:'row',alignItems:'center',gap:6,padding:12},toTopText:{color:'#6C823C',fontSize:12,fontWeight:'800'},
});
