'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import api, { errorMessage } from '@/lib/api';
import styles from './CourseWorkspace.module.css';
import { CourseVideoPreview } from './CourseVideoPreview';
import { courseUploadErrorMessage, uploadCourseVideo } from './courseVideoUpload';
import { uploadCourseFile } from './courseFileUpload';

type Asset = { id: string; title: string; kind: 'VIDEO' | 'IMAGE' | 'PDF' | 'AUDIO'; status: string; durationSeconds: number | null; createdAt: string };
type MediaContext = { courseId: string; assets: Asset[]; refresh(): Promise<void> };
export const CourseMediaContext = createContext<MediaContext | null>(null);
export function CourseMediaProvider({ courseId, children, onRefresh }: { courseId: string; children: ReactNode; onRefresh?(): Promise<void> }) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const refresh = useCallback(async () => { if (!courseId) return; const { data } = await api.get<{ assets: Asset[] }>(`/courses/staff/${courseId}/media`); setAssets(data.assets); await onRefresh?.(); }, [courseId, onRefresh]);
  useEffect(() => { if (!courseId) return; let alive = true; api.get<{ assets: Asset[] }>(`/courses/staff/${courseId}/media`).then(({ data }) => { if (alive) setAssets(data.assets); }).catch(() => {}); return () => { alive = false; }; }, [courseId]);
  return <CourseMediaContext.Provider value={{ courseId, assets, refresh }}>{children}</CourseMediaContext.Provider>;
}
const durationLabel = (seconds: number) => seconds < 60 ? `${Math.ceil(seconds)} soniya` : `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
export function CourseMediaPicker({ kind, value, disabled, select }: { kind: Asset['kind']; value: string | null; disabled: boolean; select(id: string): void }) {
  const context = useContext(CourseMediaContext)!;
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [progress, setProgress] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const upload = useRef<AbortController | null>(null), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; upload.current?.abort(); }; }, []);
  const current = context.assets.find(asset => asset.id === value);
  const currentId = current?.id, currentStatus = current?.status;
  useEffect(() => {
    if (kind !== 'VIDEO' || !currentId || currentStatus === 'READY' || currentStatus === 'FAILED' || busy) return;
    let alive = true, checking = false;
    const check = async () => {
      if (document.hidden || checking || !alive) return;
      checking = true;
      try { await api.post(`/courses/staff/${context.courseId}/media/${currentId}/status`); if (alive) await context.refresh(); }
      catch { /* Keep the last known status; a provider outage is not a failed upload. */ }
      finally { checking = false; }
    };
    void check(); const timer = setInterval(() => { void check(); }, 20_000);
    return () => { alive = false; clearInterval(timer); };
  }, [kind, currentId, currentStatus, busy, context.courseId, context.refresh]);
  const send = async (file: File) => {
    setBusy(true); setError(''); setProgress(0);
    const aborter = new AbortController(); upload.current = aborter;
    try {
      if (kind !== 'VIDEO') {
        const data = await uploadCourseFile(context.courseId, kind, file, aborter.signal, percent => { if (mounted.current) setProgress(percent); });
        if (mounted.current) { await context.refresh(); select(data.id); setProgress(100); }
      } else {
        await uploadCourseVideo(context.courseId, file, aborter.signal, percent => { if (mounted.current) setProgress(percent); }, assetId => {
          if (mounted.current) { select(assetId); void context.refresh().catch(() => {}); }
        });
        if (mounted.current) await context.refresh();
      }
    } catch (err) { if (mounted.current) setError(courseUploadErrorMessage(err)); }
    finally { if (mounted.current) setBusy(false); upload.current = null; }
  };
  const preview = async () => {
    setError('');
    try { const { data } = await api.post<{ url: string }>(`/courses/staff/${context.courseId}/media/${value}/access`); window.open(data.url, '_blank', 'noopener,noreferrer'); }
    catch (err) { setError(errorMessage(err)); }
  };
  return <div className={styles.block}>
    <label className={styles.label}>{kind === 'VIDEO' ? 'Dars videosi' : kind === 'PDF' ? 'PDF qo‘llanma' : kind === 'AUDIO' ? 'Savol audiosi' : 'Rasm'}
      <select value={value ?? ''} disabled={disabled || busy} onChange={event => select(event.target.value)}><option value="">Fayl biriktirilmagan</option>{context.assets.filter(asset => asset.kind === kind).map(asset => <option key={asset.id} value={asset.id}>{asset.title || new Date(asset.createdAt).toLocaleDateString('uz-UZ')} · {asset.status === 'READY' ? 'Tayyor' : asset.status === 'FAILED' ? 'Xato' : 'Tayyorlanmoqda'}{asset.durationSeconds ? ` · ${durationLabel(asset.durationSeconds)}` : ''} · …{asset.id.slice(-6)}</option>)}{value && !current && <option value={value}>Biriktirilgan fayl</option>}</select>
    </label>
    {!disabled && <input aria-label={`${kind} yuklash`} type="file" accept={kind === 'VIDEO' ? 'video/*' : kind === 'IMAGE' ? '.png,.jpg,.jpeg,.webp' : kind === 'PDF' ? '.pdf' : '.mp3,.m4a,.wav,.ogg'} disabled={busy} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void send(file); }} />}
    {busy && <p role="status">Yuklanmoqda · {progress}%</p>}{error && <p role="alert" className={styles.error}>{error}</p>}
    {!busy && current?.kind === 'VIDEO' && current.status === 'PROCESSING' && <p role="status">Video hali strimingga tayyor emas. Bunny qayta ishlashi vaqt olishi mumkin; holat avtomatik yangilanadi. Yuklash uzilgan bo‘lsa, shu faylni qayta tanlang.</p>}
    {!busy && current?.status === 'READY' && kind !== 'VIDEO' && <p role="status">Fayl yuklandi va biriktirildi.</p>}
    {!disabled && kind !== 'VIDEO' && <p>{kind === 'IMAGE' ? 'PNG, JPG yoki WebP · 10 MB gacha' : kind === 'PDF' ? 'PDF fayl · 30 MB gacha' : 'MP3, M4A, WAV yoki OGG · 30 MB gacha'}</p>}
    <div className={styles.toolbar}>{current?.kind === 'VIDEO' && <button disabled={busy} onClick={async () => { setBusy(true); setError(''); try { await api.post(`/courses/staff/${context.courseId}/media/${value}/status`); await context.refresh(); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); } }}>Video tayyorligini tekshirish</button>}{current?.kind === 'VIDEO' && current.status === 'READY' && <button disabled={busy} onClick={() => setShowVideo(value => !value)}>{showVideo ? 'Previewni yopish' : 'Videoni ko‘rish'}</button>}{current?.status === 'READY' && kind !== 'VIDEO' && <button onClick={() => void preview()}>Faylni ko‘rish</button>}</div>
    {showVideo && kind === 'VIDEO' && value && <CourseVideoPreview key={value} courseId={context.courseId} assetId={value} />}
    {kind === 'VIDEO' && <p>Video uzilib qolsa, shu faylni qayta tanlang — yuklash davom etadi. Tayyor bo‘lgach tekshiruvga yuboring.</p>}
  </div>;
}
