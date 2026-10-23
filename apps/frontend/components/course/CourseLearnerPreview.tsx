'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, FlaskConical, Loader2, Play, RotateCcw, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import api, { errorMessage } from '@/lib/api';
import { CourseStaffLogin } from './CourseStaffLogin';
import styles from './CourseLearnerPreview.module.css';

type Course = { id: string; title: string };
type Bootstrap = { accessToken: string; refreshToken: string; user: { id: string }; lessonCount: number; excluded: { position: number; reason: string }[]; expiresAt: string; appUrl: string };
export function CourseLearnerPreview() {
  const { user, isLoading } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]), [courseId, setCourseId] = useState('');
  const [bootstrap, setBootstrap] = useState<Bootstrap | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false), [epoch, setEpoch] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (!user?.id) return;
    let alive = true;
    api.get<{ courses: Course[] }>('/courses/staff/courses').then(({ data }) => {
      if (!alive) return;
      setCourses(data.courses);
      const requested = new URLSearchParams(window.location.search).get('courseId');
      setCourseId(data.courses.find(course => course.id === requested)?.id ?? data.courses[0]?.id ?? '');
    }).catch(cause => { if (alive) setError(errorMessage(cause)); });
    return () => { alive = false; };
  }, [user?.id]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow || event.data?.type !== 'EDUJP_PREVIEW_READY' || !bootstrap) return;
      frame.current.contentWindow?.postMessage({ type: 'EDUJP_PREVIEW_START', accessToken: bootstrap.accessToken, refreshToken: bootstrap.refreshToken, user: bootstrap.user }, window.location.origin);
      setLoaded(true);
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [bootstrap]);
  useEffect(() => {
    if (!bootstrap) return;
    const close = () => { void fetch('/api/course-preview/session', { method: 'DELETE', headers: { Authorization: `Bearer ${bootstrap.refreshToken}` }, keepalive: true }).catch(() => {}); };
    window.addEventListener('pagehide', close);
    return () => window.removeEventListener('pagehide', close);
  }, [bootstrap]);
  async function close() {
    if (!bootstrap || busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/course-preview/session', { method: 'DELETE', headers: { Authorization: `Bearer ${bootstrap.refreshToken}` } });
      if (!response.ok && response.status !== 401) throw new Error('Sinovni tozalab bo‘lmadi. Qayta urinib ko‘ring.');
      setBootstrap(null); setLoaded(false);
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }
  async function start() {
    if (busy || !courseId) return;
    setBusy(true); setError(''); setLoaded(false); setBootstrap(null);
    try {
      const { data } = await api.post<Bootstrap>(`/course-preview/start/${courseId}`, {}, { timeout: 90_000 });
      setEpoch(value => value + 1); setBootstrap(data);
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }
  if (isLoading) return <div className={styles.loading}>Panel yuklanmoqda…</div>;
  if (!user) return <CourseStaffLogin mode="operator" />;
  return <div className={styles.page}>
    <header className={styles.header}><Link href="/course-workspace/operator"><ArrowLeft size={17} />Admin paneli</Link><span><FlaskConical size={17} />O‘quvchi rejimida sinash</span><Link href="/course-workspace/reviewer">Tekshiruvchi paneli →</Link></header>
    <div className={styles.content}>
      <aside className={styles.controls}>
        <span className={styles.badge}><ShieldCheck size={15} />FAQAT KURS ADMINLARI UCHUN</span>
        <h1>Ilovadagi darsni sinab ko‘ring</h1>
        <p>Bu oynada Expo ilovasining o‘z ekranlari ishlaydi. Xarita, video, lug‘at mashqi, foizlar va imtihonni o‘quvchi kabi sinaysiz.</p>
        <label>Kurs<select aria-label="Sinov kursi" value={courseId} disabled={busy} onChange={event => { setCourseId(event.target.value); setBootstrap(null); }}><option value="">Kursni tanlang</option>{courses.map(course => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
        <button className={styles.primary} disabled={busy || !courseId} onClick={() => void start()}>{busy ? <><Loader2 size={17} className={styles.spin} />Sinov tayyorlanmoqda…</> : bootstrap ? <><RotateCcw size={17} />Yangidan sinash</> : <><Play size={17} />Sinovni boshlash</>}</button>
        {bootstrap && <button className={styles.primary} disabled={busy} onClick={() => void close()}>Sinovni yopish va natijalarni tozalash</button>}
        {error && <div className={styles.error} role="alert">{error}</div>}
        <div className={styles.note}><strong>Alohida sinov muhiti</strong><p>Bu yerda ishlagan natijalar, tangalar, lug‘at va imtihonlar alohida bazaga yoziladi. Haqiqiy foydalanuvchilarga kurs nashr qilinmaydi va ularning natijalari o‘zgarmaydi.</p></div>
        <div className={styles.note}><strong>Natijalar saqlab borilmaydi</strong><p>Yangidan boshlashda avvalgi natijalar o‘chadi. Sinovni yopishda ma’lumotlar tozalanadi. Oyna kutilmaganda yopilsa, qolgan sinov ma’lumotlari ko‘pi bilan 2 soat 5 daqiqada avtomatik o‘chadi.</p></div>
        {bootstrap && <div className={styles.note}><strong>{bootstrap.lessonCount} ta dars sinovga tayyor</strong><p>To‘liq tayyor qoralamalar sinov xaritasiga olindi. 25 ta darsni tugatish yoki kursni nashr qilish talab etilmaydi.</p>{bootstrap.excluded.length > 0 && <details><summary>{bootstrap.excluded.length} ta dars hali tayyor emas</summary>{bootstrap.excluded.map(lesson => <p key={lesson.position}><b>{lesson.position}-dars:</b> {lesson.reason}</p>)}</details>}<p>Har yangi sinov 0% dan boshlanadi. Asosiy panelda materialni o‘zgartirgach, «Yangidan sinash»ni bosing.</p></div>}
      </aside>
      <section className={styles.deviceArea} aria-label="Expo ilovasi sinovi">
        <div className={styles.device}>
          {bootstrap ? <><iframe key={epoch} ref={frame} src={bootstrap.appUrl} title="KitsuGO Expo darslarini o‘quvchi rejimida sinash" allow="autoplay; fullscreen" className={styles.frame} />{!loaded && <div className={styles.overlay}><Loader2 className={styles.spin} /><p>Expo darslari ochilmoqda…</p></div>}</> : <div className={styles.placeholder}><FlaskConical size={43} /><h2>Sinov ilovasi</h2><p>Kamida bitta tayyor dars bilan boshlashingiz mumkin.</p></div>}
        </div>
        <small>Expo web · asl dars ekranlari · faqat sinov natijalari</small>
      </section>
    </div>
  </div>;
}
