'use client';

import { useContext, useEffect, useRef, useState } from 'react';
import { CourseMediaContext } from './CourseMedia';
import { CourseUploadInputError, courseUploadErrorMessage, uploadCourseVideo } from './courseVideoUpload';
import api from '@/lib/api';
import styles from './CourseWorkspace.module.css';

type Section = 'vocabulary' | 'grammar' | 'examples';
type Item = { id: string; file: File; state: 'WAITING' | 'UPLOADING' | 'PAUSED' | 'DONE' | 'ERROR'; percent: number; error?: string; assetId?: string; lessonId?: string; section?: Section; assigned?: boolean };
const labels = { WAITING: 'Navbatda', UPLOADING: 'Yuklanmoqda', PAUSED: 'To‘xtatilgan', DONE: 'Yuklandi · qayta ishlanmoqda', ERROR: 'Xato' };
export function CourseUploadQueue({ lessons, disabled, assigned }: { lessons: { id: string; position: number; title: string; draftVersion: number }[]; disabled: boolean; assigned(): Promise<void> }) {
  const context = useContext(CourseMediaContext)!;
  const [items, setItems] = useState<Item[]>([]), [busy, setBusy] = useState(false);
  const [assigning, setAssigning] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState('');
  const queue = useRef(items); queue.current = items;
  const running = useRef(false), alive = useRef(true), controller = useRef<AbortController | null>(null);
  useEffect(() => {
    alive.current = true;
    const warn = (event: BeforeUnloadEvent) => { if (running.current) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => { alive.current = false; controller.current?.abort(); window.removeEventListener('beforeunload', warn); };
  }, []);
  const update = (id: string, patch: Partial<Item>) => { if (alive.current) setItems(current => current.map(item => item.id === id ? { ...item, ...patch } : item)); };
  const label = (item: Item) => {
    if (item.assigned) return 'Qoralamaga biriktirilgan';
    if (item.state === 'DONE') {
      const asset = context.assets.find(asset => asset.id === item.assetId);
      if (asset?.status === 'READY') return 'Strimingga tayyor';
      if (asset?.status === 'FAILED') return 'Video qayta ishlanmadi';
    }
    return labels[item.state];
  };
  const start = async () => {
    if (running.current) return;
    running.current = true; setBusy(true);
    const aborter = new AbortController(); controller.current = aborter;
    try {
      for (const item of queue.current.filter(row => row.state !== 'DONE')) {
        if (aborter.signal.aborted) break;
        update(item.id, { state: 'UPLOADING', error: undefined });
        try {
          await uploadCourseVideo(context.courseId, item.file, aborter.signal, percent => update(item.id, { percent }), assetId => { update(item.id, { assetId }); void context.refresh().catch(() => {}); });
          update(item.id, { state: 'DONE', percent: 100 });
          await context.refresh().catch(() => {});
        } catch (error) {
          update(item.id, { state: aborter.signal.aborted ? 'PAUSED' : 'ERROR', error: aborter.signal.aborted ? undefined : courseUploadErrorMessage(error) });
        }
      }
    } finally { running.current = false; controller.current = null; if (alive.current) setBusy(false); }
  };
  const assign = async () => {
    const selected = items.filter(item => item.state === 'DONE' && item.assetId && item.lessonId && item.section && !item.assigned);
    if (!selected.length || disabled || busy || assigning) return;
    setAssigning(true); setError(''); setMessage('');
    try {
      const assignments = selected.map(item => {
        const lesson = lessons.find(lesson => lesson.id === item.lessonId);
        if (!lesson) throw new CourseUploadInputError('Tanlangan dars topilmadi. Ro‘yxatni yangilang.');
        return { lessonId: lesson.id, expectedVersion: lesson.draftVersion, section: item.section, assetId: item.assetId };
      });
      if (new Set(assignments.map(item => `${item.lessonId}:${item.section}`)).size !== assignments.length) throw new CourseUploadInputError('Bir bo‘limga ikkita video tanlangan. Har bo‘lim uchun bitta video qoldiring.');
      await api.post(`/courses/staff/${context.courseId}/media/assign`, { assignments, reason: 'Video yuklash navbatidan dars bo‘limlariga biriktirish' });
      setItems(current => current.map(item => selected.some(row => row.id === item.id) ? { ...item, assigned: true } : item));
      await assigned(); setMessage(`${selected.length} ta video qoralamalarga biriktirildi. Strimingga tayyorlik va tasdiqdan keyin nashr qilasiz.`);
    } catch (cause) { setError(courseUploadErrorMessage(cause)); }
    finally { setAssigning(false); }
  };
  return <details className={styles.card}>
    <summary>Video yuklash navbati{items.length ? ` · ${items.filter(item => item.state === 'DONE').length}/${items.length}` : ''}</summary>
    <p>Bir nechta videoni tanlang, har biri uchun dars va bo‘limni belgilang. Yuklangach tanlanganlarini qoralamaga biriktirasiz.</p>
    {error && <p role="alert" className={styles.error}>{error}</p>}{message && <p role="status" className={styles.notice}>{message}</p>}
    <input type="file" aria-label="Videolarni navbatga qo‘shish" accept="video/*" multiple disabled={busy || assigning} onChange={event => {
      const files = Array.from(event.target.files ?? []); event.target.value = '';
      setItems(current => [...current, ...files.filter(file => !current.some(item => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified)).slice(0, Math.max(0, 75 - current.length)).map(file => ({ id: crypto.randomUUID(), file, state: 'WAITING' as const, percent: 0 }))]);
    }} />
    <div className={styles.toolbar}>
      <button disabled={busy || assigning || !items.some(item => item.state !== 'DONE')} onClick={() => void start()}>Yuklash / davom ettirish</button>
      <button disabled={!busy} onClick={() => controller.current?.abort()}>Vaqtincha to‘xtatish</button>
      <button disabled={busy || assigning || !items.some(item => item.assigned)} onClick={() => setItems(current => current.filter(item => !item.assigned))}>Biriktirilganlarni ro‘yxatdan olib tashlash</button>
      <button disabled={disabled || busy || assigning || !items.some(item => item.state === 'DONE' && item.assetId && item.lessonId && item.section && !item.assigned)} onClick={() => void assign()}>{assigning ? 'Biriktirilmoqda…' : 'Tanlangan videolarni darslarga biriktirish'}</button>
    </div>
    {items.map(item => <div className={styles.uploadItem} key={item.id}>
      <strong>{item.file.name}</strong><span>{label(item)} · {item.percent}%</span>
      <select aria-label={`${item.file.name} uchun dars`} value={item.lessonId ?? ''} disabled={assigning} onChange={event => update(item.id, { lessonId: event.target.value, assigned: false })}><option value="">Darsni tanlang</option>{lessons.map(lesson => <option key={lesson.id} value={lesson.id}>{lesson.position}. {lesson.title}</option>)}</select>
      <select aria-label={`${item.file.name} uchun bo‘lim`} value={item.section ?? ''} disabled={assigning} onChange={event => update(item.id, { section: event.target.value as Section, assigned: false })}><option value="">Bo‘limni tanlang</option><option value="vocabulary">Vokabulyar</option><option value="grammar">Grammatika</option><option value="examples">Misollar</option></select>
      <progress aria-label={`${item.file.name} yuklash`} max={100} value={item.percent} />
      {item.error && <p role="alert" className={styles.error}>{item.error}</p>}
      {!busy && !assigning && <button onClick={() => setItems(current => current.filter(row => row.id !== item.id))}>Ro‘yxatdan olish</button>}
    </div>)}
    <p>Sahifa yopilsa, shu fayllarni qayta tanlab davom ettirasiz. Videolar strimingga tayyor bo‘lgach bo‘limda tayyorligini tekshiring. Bir navbatda 75 tagacha fayl.</p>
  </details>;
}
