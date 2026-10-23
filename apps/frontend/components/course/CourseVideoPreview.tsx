'use client';

import HlsPlayer, { Events } from 'hls.js';
import { useEffect, useRef, useState } from 'react';
import api, { errorMessage } from '@/lib/api';
import styles from './CourseWorkspace.module.css';

type Lease = { url: string; expiresAt: string; watermark: string };
export function CourseVideoPreview({ courseId, assetId }: { courseId: string; assetId: string }) {
  const [lease, setLease] = useState<Lease | null>(null), [error, setError] = useState('');
  const video = useRef<HTMLVideoElement>(null), position = useRef(0), resume = useRef(false), currentLease = useRef<Lease | null>(null);
  useEffect(() => {
    let alive = true;
    const renew = async () => {
      try {
        const { data } = await api.post<Lease>(`/courses/staff/${courseId}/media/${assetId}/preview`);
        if (alive) { resume.current = !!video.current && !video.current.paused; position.current = video.current?.currentTime ?? position.current; currentLease.current = data; setLease(data); setError(''); }
      } catch (cause) { if (alive) setError(errorMessage(cause)); }
    };
    void renew(); const interval = setInterval(() => { if (!document.hidden && (!currentLease.current || Date.parse(currentLease.current.expiresAt) - Date.now() < 120_000)) void renew(); }, 30_000);
    return () => { alive = false; clearInterval(interval); };
  }, [courseId, assetId]);
  useEffect(() => {
    const element = video.current;
    if (!element || !lease) return;
    if (element.canPlayType('application/vnd.apple.mpegurl')) { element.src = lease.url; return () => { element.pause(); element.removeAttribute('src'); element.load(); }; }
    // hls.js exposes this API as a static class method in its declarations.
    // eslint-disable-next-line import/no-named-as-default-member
    if (!HlsPlayer.isSupported()) { setError('Brauzer HLS videoni ocholmaydi. Safari yoki yangi Chrome versiyasini sinang.'); return; }
    const hls = new HlsPlayer({ enableWorker: true, backBufferLength: 30 });
    hls.loadSource(lease.url); hls.attachMedia(element);
    hls.on(Events.ERROR, (_event, data) => { if (data.fatal) setError('Video yuklanmadi. Internet va video tayyorligini tekshiring.'); });
    return () => { hls.destroy(); };
  }, [lease]);
  return <div className={styles.block}>
    <strong>Video ko‘rinishini tekshirish</strong>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {!lease && !error && <p>Yopiq video ruxsati olinmoqda…</p>}
    <div style={{ position: 'relative', background: '#15221b', borderRadius: 16, overflow: 'hidden' }}>
      <video ref={video} controls controlsList="nodownload noremoteplayback" disablePictureInPicture playsInline style={{ width: '100%', maxHeight: 380 }} onContextMenu={event => event.preventDefault()} onLoadedMetadata={() => { if (video.current) { video.current.currentTime = position.current; if (resume.current) { resume.current = false; void video.current.play().catch(() => {}); } } }} />
      <span style={{ position: 'absolute', top: 12, right: 12, pointerEvents: 'none', padding: 5, color: '#fffc', background: '#1119', fontSize: 10, borderRadius: 5 }}>{lease?.watermark}</span>
    </div>
    <p>Striming preview faqat kurs xodimiga ochiladi; ruxsat 10 daqiqada yangilanadi.</p>
  </div>;
}
