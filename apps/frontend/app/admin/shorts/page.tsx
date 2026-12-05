'use client';

/**
 * Video Shorts — the list. YouTube videos are checked nightly; ones YouTube
 * stopped allowing are hidden automatically and show up here as "Buzilgan".
 */

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, Film, Loader2, Plus, SquarePlay, Trash2 } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';

type Status = 'DRAFT' | 'PUBLISHED' | 'BROKEN';
interface AdminShort {
  id: string; provider: 'YOUTUBE' | 'R2'; format: 'VERTICAL' | 'WIDE'; title: string; jlptLevel: string | null; topic: string | null;
  thumbnailUrl: string | null; status: Status; brokenReason: string | null; checkedAt: string | null; publishedAt: string | null; updatedAt: string; lineCount: number;
}

const FILTERS: { id: Status | ''; label: string }[] = [
  { id: '', label: 'Hammasi' }, { id: 'PUBLISHED', label: 'Chop etilgan' }, { id: 'DRAFT', label: 'Qoralama' }, { id: 'BROKEN', label: 'Buzilgan' },
];
const STATUS_STYLE: Record<Status, string> = {
  PUBLISHED: 'bg-success/15 text-success', DRAFT: 'bg-border/60 text-text-secondary', BROKEN: 'bg-danger/15 text-danger',
};
const STATUS_LABEL: Record<Status, string> = { PUBLISHED: 'Chop etilgan', DRAFT: 'Qoralama', BROKEN: 'Buzilgan' };

export default function AdminShortsPage() {
  const [status, setStatus] = useState<Status | ''>('');
  const [items, setItems] = useState<AdminShort[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ items: AdminShort[] }>('/admin/shorts', { params: { ...(status && { status }), limit: 100 } });
      setItems(data.items);
      setErr(null);
    } catch (e) {
      setErr(errorMessage(e, 'Videolarni yuklab boʻlmadi.'));
    } finally {
      setLoading(false);
    }
  }, [status]);
  useEffect(() => { void load(); }, [load]);

  const act = async (item: AdminShort, action: 'publish' | 'unpublish' | 'delete') => {
    if (action === 'delete' && !confirm(`«${item.title}» va uning subtitrlari oʻchiriladi. Davom etasizmi?`)) return;
    setBusy(item.id);
    try {
      if (action === 'delete') await api.delete(`/admin/shorts/${item.id}`);
      else await api.post(`/admin/shorts/${item.id}/${action}`);
      await load();
    } catch (e) {
      setErr(errorMessage(e, 'Amal bajarilmadi.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="animate-fade-in">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary">Video shorts</h1>
          <p className="mt-1 text-sm text-text-muted">
            YouTube havolasi yoki oʻz videongiz (R2) + yaponcha subtitrlar. Chop etilganlari ilovadagi «Video shorts» boʻlimida chiqadi.
          </p>
        </div>
        <Link href="/admin/shorts/new" className="btn-primary flex items-center gap-1.5 px-4 py-2 text-sm">
          <Plus className="h-4 w-4" /> Yangi video
        </Link>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f.id || 'all'} onClick={() => setStatus(f.id)}
            className={cn('rounded-xl border px-4 py-2 text-sm font-bold transition-all',
              f.id === status ? 'border-primary bg-primary/10 text-primary' : 'border-border text-text-secondary hover:border-primary/40')}>
            {f.label}
          </button>
        ))}
      </div>

      {err && <div className="mb-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{err}</div>}

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : items.length === 0 ? (
        <div className="card-glass py-10 text-center text-sm text-text-muted">Bu roʻyxatda hali video yoʻq.</div>
      ) : (
        <div className="grid gap-3">
          {items.map((item) => (
            <div key={item.id} className="card-glass flex flex-wrap items-center gap-4 p-3">
              <div className={cn('relative shrink-0 overflow-hidden rounded-xl bg-black', item.format === 'VERTICAL' ? 'h-24 w-14' : 'h-16 w-28')}>
                {/* eslint-disable-next-line @next/next/no-img-element -- remote YouTube thumbnails */}
                {item.thumbnailUrl && <img src={item.thumbnailUrl} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <Link href={`/admin/shorts/${item.id}`} className="font-bold text-text-primary hover:text-primary">{item.title}</Link>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-muted">
                  <span className={cn('rounded-md px-2 py-0.5 font-bold', STATUS_STYLE[item.status])}>{STATUS_LABEL[item.status]}</span>
                  <span className="flex items-center gap-1">{item.provider === 'YOUTUBE' ? <SquarePlay className="h-3.5 w-3.5" /> : <Film className="h-3.5 w-3.5" />}{item.provider === 'YOUTUBE' ? 'YouTube' : 'Oʻz videomiz'}</span>
                  <span>{item.format === 'VERTICAL' ? 'Short (9:16)' : 'Uzun (16:9)'}</span>
                  {item.jlptLevel && <span>{item.jlptLevel}</span>}
                  <span>{item.lineCount} ta gap</span>
                </div>
                {item.status === 'BROKEN' && item.brokenReason && <p className="mt-1 text-xs text-danger">Sabab: {item.brokenReason.replace(/^AUTO:/, 'avtomatik tekshiruv — ')}</p>}
              </div>
              <div className="flex items-center gap-2">
                {item.status === 'PUBLISHED' ? (
                  <button disabled={busy === item.id} onClick={() => void act(item, 'unpublish')} className="btn-ghost flex items-center gap-1 px-3 py-1.5 text-xs"><EyeOff className="h-3.5 w-3.5" /> Yashirish</button>
                ) : (
                  <button disabled={busy === item.id} onClick={() => void act(item, 'publish')} className="btn-primary flex items-center gap-1 px-3 py-1.5 text-xs disabled:opacity-50"><Eye className="h-3.5 w-3.5" /> Chop etish</button>
                )}
                <button disabled={busy === item.id} aria-label="Oʻchirish" onClick={() => void act(item, 'delete')} className="rounded-lg p-2 text-text-muted hover:bg-danger/10 hover:text-danger"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
