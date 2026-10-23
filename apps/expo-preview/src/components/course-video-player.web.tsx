import HlsPlayer, { Events } from 'hls.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { courseApi, courseVideoPoster, type Playback, type StudySection } from '../lib/course-api';
import { useCourseProgress } from '../lib/course-progress-provider';

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
export function CourseVideoPlayer({ lessonId, section }: { lessonId: string; section: StudySection }) {
  const [source,setSource]=useState<Playback|null>(null), [error,setError]=useState(''), [revision,setRevision]=useState(0);
  const [position,setPosition]=useState(0),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1),[full,setFull]=useState(false),[mark,setMark]=useState({x:8,y:12});
  const video=useRef<HTMLVideoElement>(null), frame=useRef<HTMLDivElement>(null), lease=useRef<Playback|null>(null), current=useRef(0), achieved=useRef(false), busy=useRef(false), initialRestore=useRef(true), resumeAfterRenew=useRef(false);
  const velocity=useRef({x:1.2,y:.8}), alive=useRef(true), {refresh}=useCourseProgress();
  useEffect(()=>{let active=true; setError(''); courseApi.playback(lessonId,section).then(value=>{if(active){lease.current=value;current.current=value.position;initialRestore.current=true;setSource(value);}}).catch(err=>{if(active)setError(err instanceof Error?err.message:'Video yuklanmadi.');});return()=>{active=false;};},[lessonId,section,revision]);
  useEffect(()=>{
    if(!source||!video.current)return;
    const element=video.current;
    if(element.canPlayType('application/vnd.apple.mpegurl')){element.src=source.url;return()=>{element.pause();element.removeAttribute('src');element.load();};}
    // hls.js declares isSupported only as a static class method in its types.
    // eslint-disable-next-line import/no-named-as-default-member
    if(!HlsPlayer.isSupported()){setError('Brauzer video strimingni qo‘llamaydi. Ilovadan foydalaning.');return;}
    const hls=new HlsPlayer({enableWorker:true,backBufferLength:30});hls.loadSource(source.url);hls.attachMedia(element);
    hls.on(Events.ERROR,(_event,data)=>{if(data.fatal)setError('Video yuklanmadi. Internetni tekshirib qayta urining.');});
    return()=>{hls.destroy();};
  },[source]);
  const save=useCallback(async()=>{
    if(busy.current||!lease.current||!video.current||video.current.readyState<1)return;busy.current=true;
    try{const result=await courseApi.progress(lease.current.lease,Math.min(current.current,lease.current.duration));if(result.completed&&!achieved.current){achieved.current=true;void refresh();}}
    catch(err){if(alive.current)setError(err instanceof Error?err.message:'Video holati saqlanmadi.');}finally{busy.current=false;}
  },[refresh]);
  useEffect(()=>{alive.current=true;const timer=setInterval(()=>{void save();},5000);return()=>{alive.current=false;clearInterval(timer);};},[save]);
  useEffect(()=>{
    let renewing=false;
    const renew=async()=>{if(renewing||!lease.current||document.hidden||Date.parse(lease.current.expiresAt)-Date.now()>120000)return;renewing=true;
      try{const next=await courseApi.playback(lessonId,section);if(alive.current){resumeAfterRenew.current=!!video.current&&!video.current.paused;lease.current=next;initialRestore.current=true;setSource(next);}}
      catch(err){if(alive.current)setError(err instanceof Error?err.message:'Video ruxsati yangilanmadi.');}finally{renewing=false;}
    };
    const timer=setInterval(()=>{void renew();},30000);document.addEventListener('visibilitychange',renew);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',renew);};
  },[lessonId,section]);
  useFocusEffect(useCallback(()=>{
    const pause=()=>{video.current?.pause();void save();};window.addEventListener('blur',pause);const hide=()=>{if(document.hidden)pause();};document.addEventListener('visibilitychange',hide);
    return()=>{window.removeEventListener('blur',pause);document.removeEventListener('visibilitychange',hide);pause();};
  },[save]));
  useEffect(()=>{
    const timer=setInterval(()=>setMark(previous=>{
      const xmax=Math.max(8,(frame.current?.clientWidth??300)-190),ymax=Math.max(12,(frame.current?.clientHeight??223)-80);let x=previous.x+velocity.current.x,y=previous.y+velocity.current.y;
      if(x<8||x>xmax){velocity.current.x*=-1;x=Math.max(8,Math.min(x,xmax));}if(y<8||y>ymax){velocity.current.y*=-1;y=Math.max(8,Math.min(y,ymax));}return{x,y};
    }),50);return()=>clearInterval(timer);
  },[]);
  useEffect(()=>{if(!full)return;const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setFull(false);};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[full]);
  const seek=(next:number)=>{if(video.current&&source){const seconds=Math.max(0,Math.min(next,source.duration));video.current.currentTime=seconds;current.current=seconds;setPosition(seconds);void save();}};
  const button:React.CSSProperties={border:0,background:'transparent',color:'#fff',fontWeight:800,fontSize:16,padding:'6px 10px',cursor:'pointer'};
  return <div style={{minHeight:223,marginBottom:16}}><div ref={frame} style={{position:full?'fixed':'relative',...(full?{inset:0,zIndex:10000}:{height:223,borderRadius:24}),background:'#101810',overflow:'hidden'}}>
    <video ref={video} poster={courseVideoPoster(source)} controls={false} controlsList="nodownload noremoteplayback" disablePictureInPicture playsInline preload="metadata" style={{width:'100%',height:'100%',objectFit:'contain'}} onContextMenu={event=>event.preventDefault()}
      onTimeUpdate={event=>{current.current=event.currentTarget.currentTime;setPosition(current.current);}} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onError={()=>setError('Video yuklanmadi. Qayta urining.')}
      onLoadedMetadata={()=>{setError('');if(video.current&&initialRestore.current){initialRestore.current=false;video.current.currentTime=current.current;video.current.playbackRate=speed;if(resumeAfterRenew.current){resumeAfterRenew.current=false;void video.current.play().catch(()=>setError('Video ijro etilmadi. Qayta urining.'));}}}}/>
    <span style={{position:'absolute',left:mark.x,top:mark.y,maxWidth:180,fontSize:9,color:'#ffffff88',background:'#11111133',borderRadius:5,padding:5,pointerEvents:'none'}}>{source?.watermark}</span>
    <div style={{position:'absolute',left:0,right:0,bottom:0,padding:12,background:'#111111b0'}}>
      <input aria-label="Video vaqtini tanlash" type="range" min={0} max={source?.duration??1} step={.5} value={position} onChange={event=>seek(Number(event.target.value))} style={{width:'100%',accentColor:'#a6c55e'}}/>
      <div style={{display:'flex',alignItems:'center',gap:7}}><button style={button} aria-label={playing?'To‘xtatish':'Ijro etish'} onClick={()=>{if(playing){video.current?.pause();void save();}else void video.current?.play().catch(()=>setError('Video ijro etilmadi. Qayta urining.'));}}>{playing?'❚❚':'▶'}</button><button style={button} onClick={()=>seek(position-10)}>↶</button><button style={button} onClick={()=>seek(position+10)}>↷</button><span style={{flex:1,color:'#fff',fontSize:11}}>{clock(position)} / {clock(source?.duration??0)}</span><button style={button} onClick={()=>{const rates=[.75,1,1.25,1.5,2],next=rates[(rates.indexOf(speed)+1)%rates.length];setSpeed(next);if(video.current)video.current.playbackRate=next;}}>{speed}×</button><button style={button} aria-label="To‘liq ekran" onClick={()=>setFull(value=>!value)}>{full?'✕':'⛶'}</button></div>
    </div>
  </div>{error&&<div style={{fontSize:12,color:'#ae5036',padding:8}}>{error} <button onClick={()=>setRevision(value=>value+1)}>Qayta urinish</button></div>}</div>;
}
