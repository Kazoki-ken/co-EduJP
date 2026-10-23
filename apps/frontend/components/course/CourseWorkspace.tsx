'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Check, ChevronRight, FileText, Layers, Monitor, Play, Plus, Save, ShieldCheck, Undo2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import api, { errorMessage } from '@/lib/api';
import styles from './CourseWorkspace.module.css';
import { CourseOperations } from './CourseOperations';
import { QuestionImport, questionTypes, type CourseQuestion } from './QuestionImport';
import { CourseMediaPicker, CourseMediaProvider } from './CourseMedia';
import { CourseDraftHistory } from './CourseDraftHistory';
import { CourseUploadQueue } from './CourseUploadQueue';
import { CourseBudget } from './CourseBudget';
import { CourseStaffLogin } from './CourseStaffLogin';

type SectionId = 'vocabulary' | 'grammar' | 'examples';
type Block = { id: string; type: 'text'; enabled: boolean; title: string; text: string } | { id: string; type: 'image' | 'pdf'; enabled: boolean; title: string; assetId: string };
type Content = { title: string; subtitle: string; sections: Record<SectionId, { title: string; description: string; videoAssetId: string | null; blocks: Block[] }>; topicIds: string[]; exam: { title: string; minutes: number; questions: CourseQuestion[] } };
type Lesson = { id: string; chapterId: string; position: number; title: string; draftVersion: number; reviewState: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'RETURNED'; publishedVersion: number | null; updatedAt: string; readiness?: { videos: string[]; topics: number; questions: number } };
type Course = { id: string; title: string; slug: string; role: 'OPERATOR' | 'REVIEWER' | 'OWNER'; requireWordLevel2: boolean; releaseVersion: number; chapters: { id: string; title: string; position: number }[]; lessons: Lesson[] };
type Detail = Lesson & { draft: Content; history: { action: string; reason: string; createdAt: string; actorId: string | null }[] };
type Topic = { id: string; name: string; book?: { title: string } };
const sectionIds: SectionId[] = ['vocabulary', 'grammar', 'examples'];
const states = { DRAFT: 'Qoralama', SUBMITTED: 'Tekshiruvda', APPROVED: 'Tasdiqlangan', RETURNED: 'Qaytarilgan' };

export function CourseWorkspace({ mode }: { mode: 'operator' | 'reviewer' }) {
  const { user, isLoading } = useAuth();
  const userId = user?.id;
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState('');
  const [detail, setDetail] = useState<Detail | null>(null);
  const [content, setContent] = useState<Content | null>(null);
  const [tab, setTab] = useState<SectionId | 'exam'>('vocabulary');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reason, setReason] = useState('');
  const [search, setSearch] = useState('');
  const [topics, setTopics] = useState<Topic[]>([]);
  const requestVersion = useRef(0);
  const saving = useRef(false);
  const latestContent = useRef(content); latestContent.current = content;
  const latestDetail = useRef(detail); latestDetail.current = detail;
  const undoStack = useRef<Content[]>([]);
  const course = courses.find(item => item.id === courseId);
  const lastEdited = course?.lessons.filter(lesson => lesson.draftVersion > 1).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0];
  const reviewer = mode === 'reviewer';
  const canReview = course?.role === 'REVIEWER' || course?.role === 'OWNER';

  const reloadCourses = useCallback(async () => {
    const { data } = await api.get<{ courses: Course[] }>('/courses/staff/courses');
    setCourses(data.courses);
    setCourseId(current => current && data.courses.some(item => item.id === current) ? current : data.courses[0]?.id ?? '');
  }, []);
  useEffect(() => {
    setCourses([]); setCourseId(''); setDetail(null); setContent(null); setDirty(false); setError(''); setNotice(''); undoStack.current = [];
    if (!userId) return;
    let cancelled = false;
    const invalidatePending = () => { requestVersion.current++; };
    setBusy(true);
    api.get<{ courses: Course[] }>('/courses/staff/courses').then(({ data }) => {
      if (cancelled) return;
      setCourses(data.courses); setCourseId(data.courses[0]?.id ?? '');
      if (!data.courses.length) setNotice('Sizga kurs vakolati hali biriktirilmagan.');
    }).catch(err => { if (!cancelled) setError(errorMessage(err)); }).finally(() => { if (!cancelled) setBusy(false); });
    return () => { cancelled = true; invalidatePending(); };
  }, [userId]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const save = useCallback(async (): Promise<Detail | null> => {
    const current = latestDetail.current, draft = latestContent.current;
    if (!current || !draft || !courseId || saving.current) return null;
    if (!dirty) return current;
    saving.current = true; setBusy(true); setError('');
    const epoch = requestVersion.current, snapshot = JSON.stringify(draft);
    try {
      const { data } = await api.put<Detail>(`/courses/staff/${courseId}/lessons/${current.id}`, { expectedVersion: current.draftVersion, content: draft });
      if (epoch !== requestVersion.current) return null;
      const next = { ...data, history: current.history };
      setDetail(next); latestDetail.current = next;
      if (JSON.stringify(latestContent.current) === snapshot) setDirty(false);
      setNotice('Qoralama saqlandi.');
      setCourses(items => items.map(item => item.id !== courseId ? item : { ...item, lessons: item.lessons.map(lesson => lesson.id === current.id ? { ...lesson, title: draft.title, reviewState: 'DRAFT', draftVersion: data.draftVersion } : lesson) }));
      void reloadCourses().catch(() => {});
      return next;
    } catch (err) { if (epoch === requestVersion.current) setError(errorMessage(err)); return null; }
    finally { saving.current = false; if (epoch === requestVersion.current) setBusy(false); }
  }, [courseId, dirty, reloadCourses]);
  useEffect(() => {
    if (!dirty || reviewer || busy || error) return;
    const timer = setTimeout(() => { void save(); }, 1000);
    return () => clearTimeout(timer);
  }, [dirty, content, detail?.draftVersion, reviewer, busy, error, save]);

  const openLesson = async (id: string) => {
    if (saving.current) return;
    if (dirty && !await save()) return;
    const epoch = ++requestVersion.current;
    setBusy(true); setError(''); setNotice('');
    try {
      const { data } = await api.get<Detail>(`/courses/staff/${courseId}/lessons/${id}`);
      if (epoch === requestVersion.current) { setDetail(data); setContent(data.draft); setDirty(false); setReason(''); undoStack.current = []; }
    } catch (err) { if (epoch === requestVersion.current) setError(errorMessage(err)); }
    finally { if (epoch === requestVersion.current) setBusy(false); }
  };
  const mutate = (fn: (draft: Content) => void) => {
    const current = latestContent.current;
    if (!current) return;
    undoStack.current.push(structuredClone(current));
    if (undoStack.current.length > 30) undoStack.current.shift();
    const next = structuredClone(current); fn(next); latestContent.current = next;
    setContent(next); setDirty(true); setNotice(''); setError('');
  };
  const action = async (path: string, body: unknown, message: string) => {
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await api.post(path, body); await reloadCourses(); setNotice(message);
      if (detail) {
        const { data } = await api.get<Detail>(`/courses/staff/${courseId}/lessons/${detail.id}`);
        setDetail(data); setContent(data.draft); setDirty(false);
      }
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  };
  const requireReason = (): boolean => { if (reason.trim().length >= 5) return true; setError('Amal uchun kamida 5 belgili sabab yoki izoh yozing.'); return false; };
  const findTopics = async () => {
    try {
      const { data } = await api.get<Topic[]>('/topics');
      const query = search.trim().toLocaleLowerCase();
      setTopics(data.filter(topic => !query || `${topic.name} ${topic.book?.title ?? ''}`.toLocaleLowerCase().includes(query)).slice(0, 30));
    } catch (err) { setError(errorMessage(err)); }
  };

  if (isLoading) return <div className={styles.empty}>Panel yuklanmoqda…</div>;
  if (!user) return <CourseStaffLogin mode={mode} />;

  return <CourseMediaProvider key={courseId} courseId={courseId} onRefresh={reloadCourses}><div className={styles.workspace}>
    <div className={styles.mobileNotice}><Monitor /><h2>Kompyuter uchun panel</h2><p>Kontentni boshqarish uchun panelni kompyuterda oching.</p></div>
    <div className={styles.desktop}>
      <aside className={styles.sidebar}>
        <Link className={styles.brand} href="/"><span>K</span><div>KitsuGO <small>COURSE STUDIO</small></div></Link>
        <div className={styles.role}><ShieldCheck size={15} />{reviewer ? 'O‘quv bo‘limi' : 'Admin'}</div>
        <label className={styles.label}>KURS<select value={courseId} disabled={dirty || busy} onChange={event => { requestVersion.current++; setCourseId(event.target.value); setDetail(null); setContent(null); setDirty(false); }}><option value="">Kursni tanlang</option>{courses.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
        <div className={styles.lessonList}>{course?.chapters.map(chapter => <div key={chapter.id}><h3>{String(chapter.position).padStart(2, '0')} · {chapter.title}</h3>{course.lessons.filter(lesson => lesson.chapterId === chapter.id).map(lesson => <button key={lesson.id} disabled={busy} className={`${styles.lesson} ${detail?.id === lesson.id ? styles.active : ''}`} onClick={() => void openLesson(lesson.id)}><span className={styles.number}>{String(lesson.position).padStart(2, '0')}</span><span>{lesson.title}<small>{states[lesson.reviewState]}</small>{lesson.readiness && <small>{lesson.readiness.videos.filter(status => status === 'READY').length}/3 video · {lesson.readiness.topics} mavzu · {lesson.readiness.questions} savol</small>}</span>{lesson.reviewState === 'APPROVED' ? <Check size={16} /> : <ChevronRight size={15} />}</button>)}</div>)}</div>
        <div className={styles.sidebarBottom}><span>{user.username}</span><Link href={`/course-workspace/preview?courseId=${courseId}`} target="_blank" rel="noopener noreferrer">Ilovada sinash ↗</Link><Link href={reviewer ? '/course-workspace/operator' : '/course-workspace/reviewer'}>{reviewer ? 'Muharrirga o‘tish' : 'Tekshiruv paneli'} →</Link></div>
      </aside>
      <main className={styles.main}>
        <header className={styles.header}><div><p>{reviewer ? 'O‘QUV BO‘LIMI' : 'KONTENT BOSHQARUVI'}</p><h1>{reviewer ? 'Tekshirish va nashr' : 'Darslarni tayyorlash'}</h1></div><span className={styles.saveState}>{busy ? 'Saqlanmoqda / yuklanmoqda…' : dirty ? 'Saqlanmagan o‘zgarishlar' : 'O‘zgarishlar saqlangan'}</span></header>
        {error && <div role="alert" className={styles.error}>{error}</div>}{notice && <div role="status" className={styles.notice}>{notice}</div>}
        {reviewer && course && !canReview ? <div className={styles.card}><ShieldCheck /><h2>Tekshiruvchi vakolati kerak</h2><p>Admin panelida darslarni tayyorlashingiz mumkin.</p></div> : <>
          {course && <div className={styles.overview}><div className={styles.stat}><Layers /><strong>{course.chapters.length}</strong><span>bosqich</span></div><div className={styles.stat}><BookOpen /><strong>{course.lessons.length}</strong><span>dars</span></div><div className={styles.stat}><ShieldCheck /><strong>{course.lessons.filter(lesson => lesson.reviewState === 'APPROVED').length}</strong><span>tasdiqlangan</span></div><div className={styles.stat}><Play /><strong>{course.releaseVersion}</strong><span>nashr versiyasi</span></div></div>}
          {course?.role === 'OWNER' && <CourseBudget />}
          {course && <CourseOperations key={course.id} courseId={course.id} role={course.role} releaseVersion={course.releaseVersion} lessonId={detail?.id} disabled={busy || dirty} reload={reloadCourses} />}
          {course && !reviewer && <CourseUploadQueue key={`uploads-${course.id}`} lessons={course.lessons} disabled={busy || dirty} assigned={async () => { await reloadCourses(); if (detail) await openLesson(detail.id); }} />}
          {!detail || !content ? <div className={styles.start}><BookOpen size={40} /><h2>Darsni tanlang</h2>{lastEdited && <button disabled={busy} onClick={() => void openLesson(lastEdited.id)}>Davom ettirish · {lastEdited.position}-dars</button>}<p>Chapdan dars oching. Kontent, mavzular va savollar shu yerda boshqariladi.</p><button disabled={busy} onClick={() => void reloadCourses()}>Ro‘yxatni yangilash</button></div> : <div className={styles.editorGrid}>
            <section className={styles.editor}>
              <div className={styles.card}><div className={styles.cardTop}><span className={styles.badge}>{states[detail.reviewState]}</span><span>{detail.position}-dars</span></div><label className={styles.label}>Dars nomi<input value={content.title} readOnly={reviewer} onChange={event => mutate(draft => { draft.title = event.target.value; })} /></label><label className={styles.label}>Qisqa tavsif<input value={content.subtitle} readOnly={reviewer} onChange={event => mutate(draft => { draft.subtitle = event.target.value; })} /></label></div>
              {!reviewer && <CourseDraftHistory courseId={courseId} lessonId={detail.id} currentVersion={detail.draftVersion} disabled={busy || dirty} restore={async (version, restoreReason) => { await action(`/courses/staff/${courseId}/lessons/${detail.id}/restore`, { version, expectedVersion: detail.draftVersion, reason: restoreReason }, `${version}-versiya qoralamaga tiklandi.`); }} />}
              <nav className={styles.tabs}>{sectionIds.map(id => <button className={tab === id ? styles.selectedTab : ''} key={id} onClick={() => setTab(id)}>{content.sections[id].title || id}</button>)}<button className={tab === 'exam' ? styles.selectedTab : ''} onClick={() => setTab('exam')}>Imtihon</button></nav>
              {!reviewer && <button className={styles.smallButton} style={{ marginBottom: 16 }} disabled={busy || !undoStack.current.length} onClick={() => { const previous = undoStack.current.pop(); if (previous) { latestContent.current = previous; setContent(previous); setDirty(true); setNotice('Oxirgi tahrir qaytarildi.'); } }}><Undo2 size={14} />Oxirgi tahrirni qaytarish</button>}
              {tab !== 'exam' ? <div className={styles.card}>
                <label className={styles.label}>Bo‘lim nomi<input value={content.sections[tab].title} readOnly={reviewer} onChange={event => mutate(draft => { draft.sections[tab].title = event.target.value; })} /></label>
                <CourseMediaPicker key={`${detail.id}-${tab}`} kind="VIDEO" value={content.sections[tab].videoAssetId} disabled={reviewer} select={id => mutate(draft => { draft.sections[tab].videoAssetId = id || null; })} />
                <label className={styles.label}>Video ostidagi tavsif<textarea rows={4} value={content.sections[tab].description} readOnly={reviewer} onChange={event => mutate(draft => { draft.sections[tab].description = event.target.value; })} /></label>
                <div className={styles.sectionTop}><h3>Qo‘shimcha bloklar</h3>{!reviewer && <button className={styles.smallButton} onClick={() => mutate(draft => { draft.sections[tab].blocks.push({ id: crypto.randomUUID(), type: 'text', enabled: true, title: '', text: '' }); })}><Plus size={14} />Matn qo‘shish</button>}</div>
                {!reviewer && <div className={styles.toolbar}>{(['image', 'pdf'] as const).map(type => <button key={type} onClick={() => mutate(draft => { draft.sections[tab].blocks.push({ id: crypto.randomUUID(), type, enabled: true, title: '', assetId: '' }); })}>{type === 'pdf' ? 'PDF blok qo‘shish' : 'Rasm blok qo‘shish'}</button>)}</div>}
                {content.sections[tab].blocks.map((block, index) => <div className={styles.block} key={block.id}><div className={styles.sectionTop}><span><FileText size={15} /> {block.type === 'text' ? 'Matn' : block.type === 'pdf' ? 'PDF' : 'Rasm'}</span><label><input type="checkbox" checked={block.enabled} disabled={reviewer} onChange={event => mutate(draft => { draft.sections[tab].blocks[index].enabled = event.target.checked; })} /> Ko‘rsatish</label></div><input aria-label="Blok sarlavhasi" placeholder="Blok sarlavhasi" value={block.title} readOnly={reviewer} onChange={event => mutate(draft => { draft.sections[tab].blocks[index].title = event.target.value; })} />{block.type !== 'text' && <CourseMediaPicker kind={block.type === 'pdf' ? 'PDF' : 'IMAGE'} value={block.assetId || null} disabled={reviewer} select={id => { if (id) mutate(draft => { const item = draft.sections[tab].blocks[index]; if (item.type !== 'text') item.assetId = id; }); }} />}{block.type === 'text' && <textarea aria-label="Blok matni" rows={5} value={block.text} readOnly={reviewer} onChange={event => mutate(draft => { const target = draft.sections[tab].blocks[index]; if (target.type === 'text') target.text = event.target.value; })} />}{!reviewer && <div className={styles.blockActions}><button disabled={index === 0} onClick={() => mutate(draft => { const blocks = draft.sections[tab].blocks; [blocks[index - 1], blocks[index]] = [blocks[index], blocks[index - 1]]; })}>Yuqoriga</button><button disabled={index === content.sections[tab].blocks.length - 1} onClick={() => mutate(draft => { const blocks = draft.sections[tab].blocks; [blocks[index], blocks[index + 1]] = [blocks[index + 1], blocks[index]]; })}>Pastga</button><button onClick={() => mutate(draft => { draft.sections[tab].blocks.splice(index, 1); })}>Olib tashlash</button></div>}</div>)}
                {tab === 'vocabulary' && <div className={styles.topicPicker}><h3>Kitob mavzulari</h3>{content.topicIds.map(topicId => <div key={topicId} className={styles.topic}><BookOpen size={16} /><span>{topics.find(topic => topic.id === topicId)?.name ?? 'Biriktirilgan mavzu'}</span>{!reviewer && <button onClick={() => mutate(draft => { draft.topicIds = draft.topicIds.filter(id => id !== topicId); })}>Olib tashlash</button>}</div>)}{!reviewer && <><div className={styles.search}><input aria-label="Mavzu qidirish" placeholder="Mavzu nomi…" value={search} onChange={event => setSearch(event.target.value)} /><button onClick={() => void findTopics()}>Izlash</button></div>{topics.map(topic => <button key={topic.id} className={styles.topicResult} disabled={content.topicIds.includes(topic.id)} onClick={() => mutate(draft => { draft.topicIds.push(topic.id); })}>{topic.book?.title && <small>{topic.book.title}</small>}{topic.name}<Plus size={14} /></button>)}</>}</div>}
              </div> : <div className={styles.card}>
                <div className={styles.sectionTop}><h3>Imtihon · {content.exam.questions.length} savol</h3><span>O‘tish: 80%</span></div><label className={styles.label}>Imtihon nomi<input value={content.exam.title} readOnly={reviewer} onChange={event => mutate(draft => { draft.exam.title = event.target.value; })} /></label><label className={styles.label}>Vaqt, daqiqa<input type="number" min={1} max={180} value={content.exam.minutes} readOnly={reviewer} onChange={event => mutate(draft => { draft.exam.minutes = Number(event.target.value); })} /></label>
                {!reviewer && <QuestionImport key={detail.id} courseId={courseId} lessonId={detail.id} count={content.exam.questions.length} disabled={busy} apply={questions => mutate(draft => { draft.exam.questions.push(...questions); })} />}
                {content.exam.questions.map((question, index) => <div className={styles.question} key={question.id}><div className={styles.sectionTop}><h3>{index + 1}-savol</h3>{!reviewer && <button onClick={() => mutate(draft => { draft.exam.questions.splice(index, 1); })}>Olib tashlash</button>}</div><label className={styles.label}>Savol turi<select value={question.type ?? 'CONTEXT_FILL'} disabled={reviewer} onChange={event => mutate(draft => { draft.exam.questions[index].type = event.target.value; })}>{questionTypes.map(type => <option key={type} value={type}>{type}</option>)}</select></label><details><summary>Yo‘riqnoma va o‘qish matni</summary>{(['instruction', 'instructionUz', 'passage', 'focus', 'transcript'] as const).map(field => <label key={field} className={styles.label}>{({ instruction: 'Yaponcha yo‘riqnoma', instructionUz: 'O‘zbekcha yo‘riqnoma', passage: 'O‘qish matni', focus: 'Ajratilgan so‘z', transcript: 'Audio transkripti (faqat natijada)' })[field]}<textarea rows={field === 'passage' ? 6 : 2} value={question[field] ?? ''} readOnly={reviewer} onChange={event => mutate(draft => { draft.exam.questions[index][field] = event.target.value; })} /></label>)}</details><textarea aria-label={`${index + 1}-savol matni`} placeholder="Savol matni" rows={3} readOnly={reviewer} value={question.stem} onChange={event => mutate(draft => { draft.exam.questions[index].stem = event.target.value; })} />{question.choices.map((choice, choiceIndex) => <div className={styles.choice} key={choice.id}><input type="radio" aria-label={`${choiceIndex + 1}-variant to‘g‘ri`} name={`answer-${question.id}`} checked={choice.correct} disabled={reviewer} onChange={() => mutate(draft => { draft.exam.questions[index].choices.forEach((item, i) => { item.correct = i === choiceIndex; }); })} /><input aria-label={`${choiceIndex + 1}-variant`} placeholder={`${choiceIndex + 1}-variant`} value={choice.text} readOnly={reviewer} onChange={event => mutate(draft => { draft.exam.questions[index].choices[choiceIndex].text = event.target.value; })} /></div>)}<details><summary>Savol rasmi yoki audiosi</summary>{(['IMAGE', 'AUDIO'] as const).map(kind => <CourseMediaPicker key={kind} kind={kind} value={kind === 'IMAGE' ? question.imageAssetId ?? null : question.audioAssetId ?? null} disabled={reviewer} select={id => mutate(draft => { const item = draft.exam.questions[index]; const field = kind === 'IMAGE' ? 'imageAssetId' : 'audioAssetId'; if (id) item[field] = id; else delete item[field]; })} />)}</details><textarea aria-label="Javob izohi" placeholder="Ixtiyoriy javob izohi" rows={2} readOnly={reviewer} value={question.explanation} onChange={event => mutate(draft => { draft.exam.questions[index].explanation = event.target.value; })} /></div>)}
                {!reviewer && <button className={styles.addQuestion} onClick={() => mutate(draft => { draft.exam.questions.push({ id: crypto.randomUUID(), stem: '', explanation: '', choices: Array.from({ length: 4 }, () => ({ id: crypto.randomUUID(), text: '', correct: false })) }); })}><Plus size={18} />Savol qo‘shish</button>}
              </div>}
              <div className={styles.card}><h3>Izoh va boshqarish</h3><textarea aria-label="Amal sababi" placeholder="Tekshiruv izohi yoki amal sababi…" rows={3} value={reason} onChange={event => setReason(event.target.value)} /><div className={styles.toolbar}>{!reviewer && <><button disabled={busy || !dirty} onClick={() => void save()}><Save size={16} />Saqlash</button><button className={styles.primary} disabled={busy || dirty} onClick={() => void action(`/courses/staff/${courseId}/lessons/${detail.id}/submit`, { expectedVersion: detail.draftVersion }, 'Tekshiruvga yuborildi.')}><ShieldCheck size={16} />Tekshiruvga yuborish</button></>}{reviewer && canReview && <><button className={styles.primary} disabled={busy || detail.reviewState !== 'SUBMITTED'} onClick={() => { if (requireReason()) void action(`/courses/staff/${courseId}/lessons/${detail.id}/review`, { expectedVersion: detail.draftVersion, approve: true, reason }, 'Dars tasdiqlandi.'); }}><Check size={16} />Tasdiqlash</button><button disabled={busy || detail.reviewState !== 'SUBMITTED'} onClick={() => { if (requireReason()) void action(`/courses/staff/${courseId}/lessons/${detail.id}/review`, { expectedVersion: detail.draftVersion, approve: false, reason }, 'Dars izoh bilan qaytarildi.'); }}><Undo2 size={16} />Qaytarish</button></>}</div></div>
              <div className={styles.card}><h3>Oxirgi amallar</h3>{detail.history.map((item, index) => <div className={styles.history} key={`${item.createdAt}-${index}`}><strong>{item.action}</strong><span>{item.reason}</span><small>{new Date(item.createdAt).toLocaleString('uz-UZ')}</small></div>)}</div>
            </section>
            <aside className={styles.previewColumn}><div className={styles.card}><div className={styles.sectionTop}><h3>O‘quvchi ko‘rinishi</h3><Monitor size={16} /></div><div className={styles.phonePreview}><div className={styles.previewVideo}><Play size={36} /></div><small>{detail.position}-DARS</small><h2>{content.title || 'Dars nomi'}</h2><p>{content.subtitle}</p><h3>{tab === 'exam' ? content.exam.title : content.sections[tab].title}</h3>{tab !== 'exam' && <><p>{content.sections[tab].description}</p>{content.sections[tab].blocks.filter(block => block.enabled).map(block => <div className={styles.previewBlock} key={block.id}><h4>{block.title}</h4>{block.type === 'text' ? <p>{block.text}</p> : <p>{block.type === 'pdf' ? 'PDF qo‘llanma' : 'Rasm'}</p>}</div>)}</>}</div></div>
              {course && <div className={styles.card}><h3>Kurs qoidalari</h3><label className={styles.toggle}><input type="checkbox" checked={course.requireWordLevel2} disabled={busy || dirty} onChange={event => { if (!requireReason()) return; const enabled = event.target.checked; setBusy(true); api.patch(`/courses/staff/${courseId}/settings`, { requireWordLevel2: enabled, reason }).then(reloadCourses).then(() => setNotice('2-daraja qoidasi yangilandi.')).catch(err => setError(errorMessage(err))).finally(() => setBusy(false)); }} /><span>Keyingi dars uchun barcha so‘zlar 2-daraja bo‘lsin</span></label><p>O‘chiq bo‘lsa darsning 100% tugallanishi yetarli.</p>{reviewer && canReview && <button className={styles.publish} disabled={busy || dirty || course.lessons.some(lesson => lesson.reviewState !== 'APPROVED')} onClick={() => { if (requireReason()) void action(`/courses/staff/${courseId}/release`, { expectedRelease: course.releaseVersion, reason }, 'Butun kurs nashr qilindi.'); }}>Butun kursni nashr qilish</button>}</div>}
            </aside>
          </div>}
        </>}
      </main>
    </div>
  </div></CourseMediaProvider>;
}
