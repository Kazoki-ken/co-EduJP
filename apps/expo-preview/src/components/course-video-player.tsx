import Ionicons from '@expo/vector-icons/Ionicons';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import * as ScreenCapture from 'expo-screen-capture';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Image, Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { courseApi, courseVideoPoster, type Playback, type StudySection } from '../lib/course-api';
import { useCourseProgress } from '../lib/course-progress-provider';
import { CenterState } from './ui';

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
// Expo exposes playback rate through a mutable native SharedObject setter.
function changePlaybackRate(player: VideoPlayer, value: number) { player.playbackRate = value; }
function ActivePlayer({ initial, lessonId, section }: { initial: Playback; lessonId: string; section: StudySection }) {
  const player = useVideoPlayer({ uri: initial.url, headers: initial.headers, contentType: 'hls', useCaching: false }, video => {
    video.timeUpdateEventInterval = 0.5; video.staysActiveInBackground = false; video.allowsExternalPlayback = false; video.loop = false;
  });
  const { refresh } = useCourseProgress();
  const { width, height } = useWindowDimensions();
  const [position, setPosition] = useState(initial.position), [playing, setPlaying] = useState(false), [speed, setSpeed] = useState(1);
  const [full, setFull] = useState(false), [error, setError] = useState(''), [ready, setReady] = useState(false);
  const [firstFrame, setFirstFrame] = useState(false), [posterFailed, setPosterFailed] = useState(false);
  const [frame, setFrame] = useState({ width: 0, height: 0 }), [mark, setMark] = useState({ x: 12, y: 16 });
  const lease = useRef(initial), currentPosition = useRef(initial.position), achieved = useRef(false), saving = useRef(false);
  const renewing = useRef(false);
  const velocity = useRef({ x: 1.2, y: .8 }), alive = useRef(true), restoring = useRef(true);
  useEffect(() => {
    alive.current = true;
    const time = player.addListener('timeUpdate', value => { currentPosition.current = value.currentTime; setPosition(value.currentTime); });
    const play = player.addListener('playingChange', value => setPlaying(value.isPlaying));
    const status = player.addListener('statusChange', value => {
      if (value.status === 'readyToPlay') { setReady(true); setError(''); if (restoring.current) { restoring.current = false; player.currentTime = currentPosition.current; } }
      if (value.error) setError('Video yuklanmadi. Internetni tekshiring.');
    });
    return () => { alive.current = false; time.remove(); play.remove(); status.remove(); };
  }, [player]);
  const save = useCallback(async () => {
    if (saving.current || !ready) return; saving.current = true;
    try {
      const result = await courseApi.progress(lease.current.lease, Math.min(currentPosition.current, lease.current.duration));
      if (result.completed && !achieved.current) { achieved.current = true; void refresh(); }
    } catch (err) { if (alive.current) setError(err instanceof Error ? err.message : 'Video holati saqlanmadi.'); }
    finally { saving.current = false; }
  }, [ready, refresh]);
  useEffect(() => { const timer = setInterval(() => { void save(); }, 5000); return () => clearInterval(timer); }, [save]);
  const renew = useCallback(async () => {
    if (renewing.current || (Platform.OS !== 'web' && AppState.currentState !== 'active') || Date.parse(lease.current.expiresAt) - Date.now() > 120_000) return;
    renewing.current = true;
    try {
      const next = await courseApi.playback(lessonId, section);
      if (!alive.current) return;
      const wasPlaying = player.playing, saved = currentPosition.current;
      lease.current = next; restoring.current = true; currentPosition.current = saved;
      await player.replaceAsync({ uri: next.url, headers: next.headers, contentType: 'hls', useCaching: false });
      if (alive.current) { player.seekBy(saved - player.currentTime); changePlaybackRate(player, speed); if (wasPlaying) player.play(); }
    } catch (err) { if (alive.current) setError(err instanceof Error ? err.message : 'Video ruxsati yangilanmadi.'); }
    finally { renewing.current = false; }
  }, [lessonId, section, player, speed]);
  useEffect(() => { const timer = setInterval(() => { void renew(); }, 30_000); return () => clearInterval(timer); }, [renew]);
  useFocusEffect(useCallback(() => {
    const protection = `course-video-${lessonId}-${section}`;
    if (Platform.OS !== 'web') void ScreenCapture.preventScreenCaptureAsync(protection).catch(() => setError('Ekran himoyasini yoqib bo‘lmadi. Ilovani yangilang.'));
    const subscription = AppState.addEventListener('change', state => { if (state !== 'active') { player.pause(); void save(); } else void renew(); });
    const blur = () => { player.pause(); void save(); };
    if (Platform.OS === 'web') globalThis.addEventListener('blur', blur);
    return () => { subscription.remove(); if (Platform.OS === 'web') globalThis.removeEventListener('blur', blur); else void ScreenCapture.allowScreenCaptureAsync(protection).catch(() => {}); player.pause(); void save(); };
  }, [lessonId, section, player, save, renew]));
  useEffect(() => {
    const timer = setInterval(() => setMark(previous => {
      const xmax = Math.max(12, frame.width - 185), ymax = Math.max(16, frame.height - 70);
      let x = previous.x + velocity.current.x, y = previous.y + velocity.current.y;
      if (x < 8 || x > xmax) { velocity.current.x *= -1; x = Math.max(8, Math.min(x, xmax)); }
      if (y < 8 || y > ymax) { velocity.current.y *= -1; y = Math.max(8, Math.min(y, ymax)); }
      return { x, y };
    }), 50); return () => clearInterval(timer);
  }, [frame.width, frame.height]);
  const seek = (seconds: number) => { const next = Math.max(0, Math.min(seconds, initial.duration)); player.seekBy(next - player.currentTime); currentPosition.current = next; setPosition(next); void save(); };
  const view = <View style={[styles.player, full ? { width, flex: 1 } : { height: 223 }]} onLayout={event => setFrame(event.nativeEvent.layout)}>
    <VideoView player={player} style={StyleSheet.absoluteFill} nativeControls={false} fullscreenOptions={{ enable: false }} allowsPictureInPicture={false} contentFit="contain" surfaceType="textureView" onFirstFrameRender={() => setFirstFrame(true)} />
    {!firstFrame && !posterFailed && <View pointerEvents="none" style={StyleSheet.absoluteFill}><Image accessibilityLabel="Videoning boshlang‘ich rasmi" source={{ uri: courseVideoPoster(lease.current), headers: lease.current.headers }} resizeMode="contain" style={StyleSheet.absoluteFill} onError={() => setPosterFailed(true)} /></View>}
    <Text pointerEvents="none" numberOfLines={2} style={[styles.watermark,{left:mark.x,top:mark.y}]}>{initial.watermark}</Text>
    <View style={styles.controls}>
      <Pressable accessibilityRole="adjustable" accessibilityLabel="Video vaqtini tanlash" accessibilityValue={{min:0,max:Math.round(initial.duration),now:Math.round(position)}} onPress={event => { if (frame.width) seek(event.nativeEvent.locationX / Math.max(1, frame.width - 24) * initial.duration); }} style={styles.seek}><View style={[styles.seekFill,{width:`${Math.min(100,position/initial.duration*100)}%`}]} /></Pressable>
      <View style={styles.buttons}>
        <Pressable accessibilityLabel={playing?'To‘xtatish':'Ijro etish'} onPress={() => { if (playing) { player.pause(); void save(); } else player.play(); }}><Ionicons name={playing?'pause':'play'} color="white" size={25}/></Pressable>
        <Pressable accessibilityLabel="10 soniya orqaga" onPress={() => seek(position-10)}><Ionicons name="play-back" color="white" size={22}/></Pressable>
        <Pressable accessibilityLabel="10 soniya oldinga" onPress={() => seek(position+10)}><Ionicons name="play-forward" color="white" size={22}/></Pressable>
        <Text style={styles.time}>{clock(position)} / {clock(initial.duration)}</Text>
        <Pressable accessibilityLabel="Video tezligi" onPress={() => { const rates=[.75,1,1.25,1.5,2], next=rates[(rates.indexOf(speed)+1)%rates.length]; setSpeed(next); changePlaybackRate(player,next); }}><Text style={styles.rate}>{speed}×</Text></Pressable>
        <Pressable accessibilityLabel={full?'To‘liq ekrandan chiqish':'To‘liq ekran'} onPress={() => setFull(!full)}><Ionicons name={full?'contract':'expand'} color="white" size={23}/></Pressable>
      </View>
    </View>
  </View>;
  return <View><Modal visible={full} animationType="fade" presentationStyle="fullScreen" onRequestClose={() => setFull(false)} supportedOrientations={['portrait','landscape']}><View style={{flex:1,backgroundColor:'#000',paddingTop:height>width?36:0}}>{full?view:null}</View></Modal>{!full?view:<View style={{height:223,backgroundColor:'#111',borderRadius:24}}/>}{error && <Text style={styles.error}>{error}</Text>}</View>;
}
export function CourseVideoPlayer({ lessonId, section }: { lessonId: string; section: StudySection }) {
  const [source, setSource] = useState<Playback | null>(null), [error, setError] = useState(''), [revision,setRevision]=useState(0);
  useEffect(() => { let alive=true; setSource(null); setError(''); courseApi.playback(lessonId,section).then(value=>{if(alive)setSource(value);}).catch(err=>{if(alive)setError(err instanceof Error?err.message:'Video yuklanmadi.');}); return()=>{alive=false;}; },[lessonId,section,revision]);
  return source?<ActivePlayer key={`${lessonId}-${section}-${revision}`} initial={source} lessonId={lessonId} section={section}/>:<View style={styles.empty}>{error ? <CenterState title={error} action="Qayta urinish" onAction={()=>setRevision(value=>value+1)}/> : null}</View>;
}
const styles=StyleSheet.create({player:{backgroundColor:'#141C11',borderRadius:24,overflow:'hidden',marginBottom:16},watermark:{position:'absolute',maxWidth:180,fontSize:9,fontWeight:'800',color:'#FFFFFF90',backgroundColor:'#11111133',padding:5,borderRadius:6},controls:{position:'absolute',left:0,right:0,bottom:0,padding:12,backgroundColor:'#111111B0'},seek:{height:9,borderRadius:9,backgroundColor:'#FFFFFF40',overflow:'hidden',marginBottom:10},seekFill:{height:'100%',backgroundColor:'#B3CC76'},buttons:{flexDirection:'row',alignItems:'center',gap:12},time:{flex:1,color:'white',fontSize:10},rate:{color:'white',fontSize:12,fontWeight:'800'},error:{color:'#B95E3D',fontSize:12,lineHeight:18,marginBottom:15},empty:{height:223,backgroundColor:'#E9EFDF',borderRadius:24,marginBottom:16}});
