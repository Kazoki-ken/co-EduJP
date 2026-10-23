'use client';

import { useEffect, useState } from 'react';
import api, { errorMessage } from '@/lib/api';
import styles from './CourseWorkspace.module.css';

type Release = { version: number; createdAt: string; restoredFrom: number | null };
type Member = { userId: string; role: 'OWNER' | 'OPERATOR' | 'REVIEWER'; user: { username: string } };
type FoundUser = { id: string; username: string; enrollment: { expiresAt: string; revokedAt: string | null } | null };
export function CourseOperations({ courseId, role, releaseVersion, lessonId, disabled, reload }: {
  courseId: string; role: Member['role']; releaseVersion: number; lessonId?: string; disabled: boolean; reload(): Promise<void>;
}) {
  const [username, setUsername] = useState(''), [found, setFound] = useState<FoundUser | null>(null);
  const [reason, setReason] = useState(''), [days, setDays] = useState(7);
  const [staffRole, setStaffRole] = useState<'OPERATOR' | 'REVIEWER'>('OPERATOR');
  const [members, setMembers] = useState<Member[]>([]), [releases, setReleases] = useState<Release[]>([]);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState('');
  const [revision, setRevision] = useState(0), [restoreVersion, setRestoreVersion] = useState<number | null>(null);
  useEffect(() => {
    let alive = true; setFound(null); setMembers([]); setReleases([]); setMessage(''); setError(''); setRestoreVersion(null);
    const read = async () => {
      try {
        const [history, staff] = await Promise.all([
          api.get<{ releases: Release[] }>(`/courses/staff/${courseId}/releases`),
          role === 'OWNER' ? api.get<{ members: Member[] }>(`/courses/staff/${courseId}/members`) : Promise.resolve(null),
        ]);
        if (alive) { setReleases(history.data.releases); setMembers(staff?.data.members ?? []); }
      } catch (err) { if (alive) setError(errorMessage(err)); }
    };
    void read(); return () => { alive = false; };
  }, [courseId, role, releaseVersion, revision]);
  const run = async (operation: () => Promise<unknown>, success: string | ((result: unknown) => string)) => {
    if (busy || disabled) return;
    if (reason.trim().length < 5) { setError('Kamida 5 belgili amal sababi yozing.'); return; }
    setBusy(true); setError(''); setMessage('');
    try { const result = await operation(); await reload(); setRevision(value => value + 1); setMessage(typeof success === 'function' ? success(result) : success); setRestoreVersion(null); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  };
  const blocked = busy || disabled;
  return <details className={styles.card}>
    <summary>Kurs boshqaruvi · o‘quvchilar, xodimlar va nashr tarixi</summary>
    {error && <p role="alert" className={styles.error}>{error}</p>}{message && <p role="status" className={styles.notice}>{message}</p>}
    <label className={styles.label}>O‘quvchi yoki xodim logini<div className={styles.search}>
      <input value={username} placeholder="KitsuGO username" onChange={event => { setUsername(event.target.value); setFound(null); }} />
      <button disabled={blocked || !username.trim()} onClick={async () => {
        setBusy(true); setError(''); setFound(null);
        try { const { data } = await api.get<FoundUser>(`/courses/staff/${courseId}/user`, { params: { username: username.trim() } }); setFound(data); }
        catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
      }}>Topish</button>
    </div></label>
    {found && <p><strong>@{found.username}</strong> · {found.enrollment && !found.enrollment.revokedAt ? `Kurs muddati: ${new Date(found.enrollment.expiresAt).toLocaleDateString('uz-UZ')}` : 'Kursga kirish huquqi yo‘q'}</p>}
    <label className={styles.label}>Amal sababi<textarea value={reason} rows={2} onChange={event => setReason(event.target.value)} placeholder="Masalan, o‘quvchiga sinov kursi berildi…" /></label>
    <div className={styles.toolbar}>
      <button disabled={blocked || !found || !lessonId} onClick={() => void run(() => api.post(`/courses/staff/${courseId}/unlock`, { studentId: found!.id, lessonId, reason }), 'Tanlangan dars ochildi. O‘quv natijasi o‘zgarmadi.')}>Tanlangan darsni ochish</button>
      <input aria-label="Sinov kunlari" className={styles.days} type="number" min={1} max={14} value={days} onChange={event => setDays(Number(event.target.value))} />
      <button disabled={blocked || !found || days < 1 || days > 14} onClick={() => void run(() => api.post(`/courses/staff/${courseId}/trial`, { studentId: found!.id, days, requestId: crypto.randomUUID(), reason }), 'Sinov kursi va shu muddatga Premium berildi.')}>Sinovga kirish berish</button>
    </div>
    {role === 'OWNER' && <><h3>Xodimlar</h3><div className={styles.toolbar}>
      <select value={staffRole} onChange={event => setStaffRole(event.target.value as typeof staffRole)}><option value="OPERATOR">Admin</option><option value="REVIEWER">Tekshiruvchi</option></select>
      <button disabled={blocked || !found} onClick={() => void run(() => api.put(`/courses/staff/${courseId}/members/${found!.id}`, { role: staffRole, reason }), 'Kurs vakolati biriktirildi.')}>Topilgan xodimga vakolat berish</button>
    </div>{members.map(member => <div className={styles.history} key={member.userId}><strong>@{member.user.username} · {member.role}</strong>{member.role !== 'OWNER' && <button disabled={blocked} onClick={() => void run(() => api.delete(`/courses/staff/${courseId}/members/${member.userId}`, { data: { reason } }), 'Kurs vakolati olib tashlandi.')}>Vakolatni olib tashlash</button>}</div>)}</>}
    <h3>Nashr tarixi</h3><p>Tiklash yangi nashr yaratadi. Tugallangan darslar va imtihon natijalari saqlanadi.</p>
    {role === 'OWNER' && releaseVersion > 0 && <button disabled={blocked} onClick={() => void run(() => api.post<{ queued: number }>(`/courses/staff/${courseId}/notify-release`, { releaseVersion, reason }).then(response => response.data), result => `${(result as { queued: number }).queued} ta o‘quvchiga nashr xabari navbatga qo‘shildi. Takroriy bosish yangi xabar yaratmaydi.`)}>Joriy nashr haqida eslatma yuborish</button>}
    {!releases.length && <p>Hali nashr qilinmagan.</p>}
    {releases.map(release => <div className={styles.history} key={release.version}><strong>{release.version}-nashr{release.version === releaseVersion ? ' · amaldagi' : ''}{release.restoredFrom ? ` · ${release.restoredFrom}-nashrdan tiklangan` : ''}</strong><small>{new Date(release.createdAt).toLocaleString('uz-UZ')}</small>{role !== 'OPERATOR' && release.version !== releaseVersion && <button disabled={blocked} onClick={() => setRestoreVersion(release.version)}>Shu nusxani tanlash</button>}</div>)}
    {restoreVersion && <div className={styles.toolbar}><span>{restoreVersion}-nashrdagi kontentni tiklash</span><button disabled={blocked} onClick={() => void run(() => api.post(`/courses/staff/${courseId}/restore`, { version: restoreVersion, expectedRelease: releaseVersion, reason }), 'Nashr tiklandi.')}>Tiklashni bajarish</button><button onClick={() => setRestoreVersion(null)}>Bekor qilish</button></div>}
  </details>;
}
