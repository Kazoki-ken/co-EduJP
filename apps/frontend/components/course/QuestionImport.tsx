'use client';

import { useRef, useState } from 'react';
import api, { errorMessage } from '@/lib/api';
import styles from './CourseWorkspace.module.css';

export type CourseQuestion = { id: string; stem: string; explanation: string; choices: { id: string; text: string; correct: boolean }[]; type?: string; instruction?: string; instructionUz?: string; passage?: string; focus?: string; imageAssetId?: string; audioAssetId?: string; transcript?: string };
type Preview = { valid: boolean; count: number; errors: { row: number; column: string; message: string }[]; questions: CourseQuestion[] };
export const questionTypes = ['CONTEXT_FILL', 'KANJI_READING', 'KANJI_WRITING', 'PARAPHRASE', 'USAGE', 'GRAMMAR_FILL', 'SENTENCE_ORDER', 'CLOZE_PASSAGE', 'READING_SHORT', 'READING_MID', 'READING_LONG', 'INFO_SEARCH', 'LISTEN_TASK', 'LISTEN_POINT', 'LISTEN_SPEECH', 'LISTEN_RESPONSE'];
export function QuestionImport({ courseId, lessonId, count, disabled, apply }: { courseId: string; lessonId: string; count: number; disabled: boolean; apply(questions: CourseQuestion[]): void }) {
  const [preview, setPreview] = useState<Preview | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const current = useRef(lessonId); current.current = lessonId;
  return <div className={styles.block}><h3>Excel orqali savol qo‘shish</h3><p>Avval xatolar tekshiriladi. Tasdiqlangandan so‘ng savollar shu dars qoralamasiga qo‘shiladi.</p>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    <div className={styles.toolbar}><button disabled={disabled || busy} onClick={async () => {
      setBusy(true); setError('');
      try { const { data } = await api.get<Blob>(`/courses/staff/${courseId}/questions/template`, { responseType: 'blob' }); const url = URL.createObjectURL(data); const link = document.createElement('a'); link.href = url; link.download = 'edujp-course-questions.xlsx'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
      catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
    }}>Excel shabloni</button>
    <input aria-label="Savollar fayli" type="file" accept=".xlsx,.csv" disabled={disabled || busy} onChange={async event => {
      const file = event.target.files?.[0]; event.target.value = ''; setPreview(null); setError(''); if (!file) return;
      if (file.size > 5 * 1024 * 1024) { setError('Fayl 5 MB dan oshmasin.'); return; }
      const epoch = lessonId; setBusy(true); const form = new FormData(); form.append('file', file);
      try { const { data } = await api.post<Preview>(`/courses/staff/${courseId}/questions/preview`, form); if (current.current === epoch) setPreview(data); }
      catch (err) { if (current.current === epoch) setError(errorMessage(err)); } finally { setBusy(false); }
    }} /></div>
    {preview && <><p>{preview.valid ? `${preview.count} savol tayyor.` : 'Faylni tuzatib qayta yuklang.'}</p>{preview.errors.slice(0, 30).map((item, i) => <p key={i}>{item.row}-qator · {item.column}: {item.message}</p>)}{preview.valid && <><ol>{preview.questions.slice(0, 5).map(question => <li key={question.id}>{question.stem}</li>)}</ol>{count + preview.count > 300 && <p>Darsda jami 300 savoldan oshmasin.</p>}<button disabled={disabled || busy || count + preview.count > 300} onClick={() => { apply(preview.questions); setPreview(null); }}>Darsga {preview.count} savol qo‘shish</button></>}</>}
  </div>;
}
