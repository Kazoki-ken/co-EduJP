'use client';

import { useEffect, useState } from 'react';
import api, { errorMessage } from '@/lib/api';
import styles from './CourseWorkspace.module.css';

type Revision = { version: number; reviewState: string; editorId: string | null; createdAt: string };
export function CourseDraftHistory({ courseId, lessonId, currentVersion, disabled, restore }: {
  courseId: string; lessonId: string; currentVersion: number; disabled: boolean;
  restore(version: number, reason: string): Promise<void>;
}) {
  const [items, setItems] = useState<Revision[]>([]), [reason, setReason] = useState(''), [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    api.get<{ revisions: Revision[] }>(`/courses/staff/${courseId}/lessons/${lessonId}/revisions`)
      .then(({ data }) => { if (alive) { setItems(data.revisions); setSelected(null); } })
      .catch(err => { if (alive) setError(errorMessage(err)); });
    return () => { alive = false; };
  }, [courseId, lessonId, currentVersion]);
  return <details className={styles.card}>
    <summary>Qoralama tarixi · {items.length} saqlangan nusxa</summary>
    <p>Avvalgi nusxani tiklash yangi qoralama versiyasini yaratadi; joriy nusxa tarixda saqlanadi. Nashrdagi dars o‘zgarmaydi.</p>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {!items.length && <p>Bu dars hali tahrirlanmagan.</p>}
    {items.map(item => <div className={styles.history} key={item.version}>
      <strong>{item.version}-versiya · {item.reviewState}</strong><small>{new Date(item.createdAt).toLocaleString('uz-UZ')}</small>
      <button disabled={disabled || busy} onClick={() => setSelected(item.version)}>Tiklash uchun tanlash</button>
    </div>)}
    {selected !== null && <div className={styles.block}>
      <p>{selected}-versiyani tiklash sababi</p>
      <input aria-label="Qoralamani tiklash sababi" value={reason} onChange={event => setReason(event.target.value)} placeholder="Masalan, tasodifiy tahrirni qaytarish" />
      <div className={styles.toolbar}>
        <button disabled={disabled || busy || reason.trim().length < 5} onClick={async () => { setBusy(true); setError(''); try { await restore(selected, reason.trim()); setSelected(null); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); } }}>Versiyani tiklash</button>
        <button disabled={busy} onClick={() => setSelected(null)}>Bekor qilish</button>
      </div>
    </div>}
  </details>;
}
