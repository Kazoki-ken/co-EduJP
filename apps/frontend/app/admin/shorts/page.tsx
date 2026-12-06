'use client';

/**
 * Darslar → Videolar: every YouTube video in the Darslar tab, with the
 * banners shown above them. YouTube videos are checked nightly; ones YouTube
 * stopped allowing are hidden automatically and show up here as "Buzilgan".
 */

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BookPlus, Eye, EyeOff, Loader2, PackageOpen, Pencil, Plus, Trash2, X } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { CATEGORY_LABEL, DIFFICULTY_LABEL, type Difficulty } from '@/lib/shortsAdmin';

type Status = 'DRAFT' | 'PUBLISHED' | 'BROKEN';
interface AdminShort {
  id: string; format: 'VERTICAL' | 'WIDE'; title: string; difficulty: Difficulty; topic: string | null; durationSec: number;
  thumbnailUrl: string | null; status: Status; brokenReason: string | null; updatedAt: string;
  lineCount: number; wordCount: number; questionCount: number; pendingWords: number; untranslated: number;
}
interface Stats { published: number; draft: number; broken: number; pendingWords: number }
interface Banner {
  id: string; eyebrow: string | null; title: string; detail: string | null; imageUrl: string | null; shortId: string | null;
  sortOrder: number; active: boolean; startsAt: string | null; endsAt: string | null; short: { id: string; title: string; status: Status } | null;
}
type BannerForm = { id?: string; eyebrow: string; title: string; detail: string; imageUrl: string; shortId: string; sortOrder: number; active: boolean; startsAt: string; endsAt: string };

const FILTERS: { id: Status | ''; label: string }[] = [
  { id: '', label: 'Hammasi' }, { id: 'PUBLISHED', label: 'Nashr qilingan' }, { id: 'DRAFT', label: 'Qoralama' }, { id: 'BROKEN', label: 'Buzilgan' },
];
const STATUS_STYLE: Record<Status, string> = {
  PUBLISHED: 'bg-success/15 text-success', DRAFT: 'bg-border/60 text-text-secondary', BROKEN: 'bg-danger/15 text-danger',
};
const STATUS_LABEL: Record<Status, string> = { PUBLISHED: 'Nashr qilingan', DRAFT: 'Qoralama', BROKEN: 'Buzilgan' };
const DIFF_STYLE: Record<Difficulty, string> = { EASY: 'bg-[#E6EDCB] text-[#586625]', MEDIUM: 'bg-[#FBEBCB] text-[#9A6A12]', HARD: 'bg-[#F6D7D2] text-[#A2402F]' };

const minutes = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `0:${String(s).padStart(2, '0')}`);
const dateInput = (iso: string | null) => (iso ? iso.slice(0, 10) : '');

export default function AdminVideosPage() {
  const [status, setStatus] = useState<Status | ''>('');
  const [items, setItems] = useState<AdminShort[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [form, setForm] = useState<BannerForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, b] = await Promise.all([
        api.get<{ items: AdminShort[]; stats: Stats }>('/admin/shorts', { params: { ...(status && { status }), limit: 100 } }),
        api.get<{ items: Banner[] }>('/admin/shorts/banners'),
      ]);
      setItems(list.data.items); setStats(list.data.stats); setBanners(b.data.items);
      setErr(null);
    } catch (e) {
      setErr(errorMessage(e, 'Videolarni yuklab bo‘lmadi.'));
    } finally {
      setLoading(false);
    }
  }, [status]);
  useEffect(() => { void load(); }, [load]);

  const act = async (item: AdminShort, action: 'publish' | 'unpublish' | 'delete') => {
    if (action === 'delete' && !confirm(`«${item.title}» o‘chiriladi: subtitrlar, savollar va hali tasdiqlanmagan yangi so‘zlari bilan. Lug‘atdagi so‘zlarga tegilmaydi. Davom etasizmi?`)) return;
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

  const saveBanner = async () => {
    if (!form) return;
    setBusy('banner');
    const body = {
      eyebrow: form.eyebrow.trim() || null, title: form.title.trim(), detail: form.detail.trim() || null, imageUrl: form.imageUrl.trim() || null,
      shortId: form.shortId || null, sortOrder: form.sortOrder, active: form.active,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null, endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
    };
    try {
      if (form.id) await api.put(`/admin/shorts/banners/${form.id}`, body); else await api.post('/admin/shorts/banners', body);
      setForm(null);
      await load();
    } catch (e) {
      setErr(errorMessage(e, 'Bannerni saqlab bo‘lmadi.'));
    } finally {
      setBusy(null);
    }
  };
  const removeBanner = async (b: Banner) => {
    if (!confirm(`«${b.title}» banneri o‘chiriladi.`)) return;
    try { await api.delete(`/admin/shorts/banners/${b.id}`); await load(); } catch (e) { setErr(errorMessage(e, 'Bannerni o‘chirib bo‘lmadi.')); }
  };

  return (
    <div className="animate-fade-in">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary">Videolar</h1>
          <p className="mt-1 text-sm text-text-muted">YouTube Shorts, videolar va podkastlar — subtitr, so‘zlar va savollar bilan. Nashr qilinganlari ilovadagi Darslar bo‘limida chiqadi.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/shorts/import" className="btn-ghost flex items-center gap-1.5 px-4 py-2 text-sm"><PackageOpen className="h-4 w-4" /> Claude paketi</Link>
          <Link href="/admin/shorts/new" className="btn-primary flex items-center gap-1.5 px-4 py-2 text-sm"><Plus className="h-4 w-4" /> Yangi video</Link>
        </div>
      </div>

      {stats && (
        <div className="mb-5 grid gap-3 sm:grid-cols-4">
          {[
            { label: 'Nashr qilingan', value: stats.published },
            { label: 'Qoralama', value: stats.draft },
            { label: 'Buzilgan', value: stats.broken, tone: stats.broken ? 'text-danger' : '' },
            { label: 'Tasdiq kutayotgan so‘zlar', value: stats.pendingWords, href: '/admin/shorts/words' },
          ].map((s) => {
            const body = (<><p className="text-xs font-bold text-text-muted">{s.label}</p><p className={cn('mt-1 text-2xl font-extrabold text-text-primary', s.tone)}>{s.value}</p></>);
            return s.href
              ? <Link key={s.label} href={s.href} className="card-glass p-4 hover:border-primary/40"><div className="flex items-start justify-between">{<div>{body}</div>}<BookPlus className="h-4 w-4 text-primary" /></div></Link>
              : <div key={s.label} className="card-glass p-4">{body}</div>;
          })}
        </div>
      )}

      {/* Banners */}
      <div className="card-glass mb-5 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-text-secondary">Bannerlar · {banners.length}</h2>
          <button type="button" onClick={() => setForm({ eyebrow: 'YANGI SERIYA', title: '', detail: '', imageUrl: '', shortId: '', sortOrder: banners.length, active: true, startsAt: '', endsAt: '' })}
            className="btn-ghost flex items-center gap-1 px-3 py-1.5 text-xs"><Plus className="h-3.5 w-3.5" /> Banner</button>
        </div>
        {banners.length === 0 && !form && <p className="text-sm text-text-muted">Banner yo‘q — ilovada Darslar tepasidagi joy bo‘sh turadi.</p>}
        <div className="flex gap-3 overflow-x-auto pb-1">
          {banners.map((b) => (
            <div key={b.id} className={cn('w-64 shrink-0 rounded-2xl border p-3', b.active ? 'border-border' : 'border-dashed border-border opacity-60')}>
              {b.eyebrow && <p className="text-[10px] font-black tracking-wider text-primary">{b.eyebrow}</p>}
              <p className="font-extrabold text-text-primary">{b.title}</p>
              {b.detail && <p className="text-xs text-text-muted">{b.detail}</p>}
              <p className="mt-2 text-[11px] text-text-muted">{b.short ? `→ ${b.short.title}${b.short.status !== 'PUBLISHED' ? ' (nashr qilinmagan — ko‘rinmaydi)' : ''}` : 'Videoga bog‘lanmagan'}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => setForm({ id: b.id, eyebrow: b.eyebrow ?? '', title: b.title, detail: b.detail ?? '', imageUrl: b.imageUrl ?? '', shortId: b.shortId ?? '', sortOrder: b.sortOrder, active: b.active, startsAt: dateInput(b.startsAt), endsAt: dateInput(b.endsAt) })}
                  className="text-xs font-bold text-primary hover:underline">Tahrirlash</button>
                <button type="button" onClick={() => void removeBanner(b)} className="text-xs text-text-muted hover:text-danger">O‘chirish</button>
              </div>
            </div>
          ))}
        </div>
        {form && (
          <div className="mt-3 grid gap-2 rounded-2xl border border-primary/30 bg-primary/5 p-3 sm:grid-cols-2">
            <label className="text-xs font-bold text-text-secondary">Kichik yozuv<input className="input-field mt-1 text-sm" value={form.eyebrow} onChange={(e) => setForm({ ...form, eyebrow: e.target.value })} placeholder="YANGI SERIYA" /></label>
            <label className="text-xs font-bold text-text-secondary">Sarlavha<input className="input-field mt-1 text-sm" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Konbinida yapon tili" /></label>
            <label className="text-xs font-bold text-text-secondary">Izoh<input className="input-field mt-1 text-sm" value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })} placeholder="5 ta qisqa video · Oson" /></label>
            <label className="text-xs font-bold text-text-secondary">Ochadigan video
              <select className="input-field mt-1 text-sm" value={form.shortId} onChange={(e) => setForm({ ...form, shortId: e.target.value })}>
                <option value="">— yo‘q —</option>
                {items.map((v) => <option key={v.id} value={v.id}>{v.title}{v.status !== 'PUBLISHED' ? ' (qoralama)' : ''}</option>)}
              </select>
            </label>
            <label className="text-xs font-bold text-text-secondary">Rasm (ixtiyoriy, https)<input className="input-field mt-1 text-sm" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://…" /></label>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs font-bold text-text-secondary">Tartib<input type="number" min={0} className="input-field mt-1 text-sm" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) || 0 })} /></label>
              <label className="text-xs font-bold text-text-secondary">Boshlanish<input type="date" className="input-field mt-1 text-sm" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></label>
              <label className="text-xs font-bold text-text-secondary">Tugash<input type="date" className="input-field mt-1 text-sm" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} /></label>
            </div>
            <div className="flex items-center gap-3 sm:col-span-2">
              <label className="flex items-center gap-2 text-sm text-text-secondary"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Faol</label>
              <div className="ml-auto flex gap-2">
                <button type="button" onClick={() => setForm(null)} className="btn-ghost flex items-center gap-1 px-3 py-1.5 text-xs"><X className="h-3.5 w-3.5" /> Bekor</button>
                <button type="button" disabled={!form.title.trim() || busy === 'banner'} onClick={() => void saveBanner()} className="btn-primary px-4 py-1.5 text-xs disabled:opacity-50">Saqlash</button>
              </div>
            </div>
          </div>
        )}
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
        <div className="card-glass py-10 text-center text-sm text-text-muted">Bu ro‘yxatda hali video yo‘q. «Claude paketi» yoki «Yangi video» bilan boshlang.</div>
      ) : (
        <div className="card-glass overflow-x-auto p-0">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-text-muted">
                <th className="p-3">Video</th><th className="p-3">Qiyinlik</th><th className="p-3">Gaplar</th><th className="p-3">So‘zlar</th><th className="p-3">Savollar</th><th className="p-3">Holat</th><th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-border/60 last:border-0">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <div className={cn('relative shrink-0 overflow-hidden rounded-lg bg-black', item.format === 'VERTICAL' ? 'h-16 w-9' : 'h-12 w-20')}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- remote YouTube thumbnails */}
                        {item.thumbnailUrl && <img src={item.thumbnailUrl} alt="" className="h-full w-full object-cover" />}
                      </div>
                      <div className="min-w-0">
                        <Link href={`/admin/shorts/${item.id}`} className="font-bold text-text-primary hover:text-primary">{item.title}</Link>
                        <p className="text-xs text-text-muted">{item.format === 'VERTICAL' ? 'Short' : 'Video'} · {minutes(item.durationSec)}{item.topic ? ` · ${CATEGORY_LABEL[item.topic] ?? item.topic}` : ''}</p>
                        {item.status === 'BROKEN' && item.brokenReason && <p className="text-xs text-danger">{item.brokenReason.replace(/^AUTO:/, 'Avtomatik tekshiruv: ')}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="p-3"><span className={cn('rounded-md px-2 py-0.5 text-xs font-bold', DIFF_STYLE[item.difficulty])}>{DIFFICULTY_LABEL[item.difficulty]}</span></td>
                  <td className="p-3">{item.lineCount}{item.untranslated > 0 && <span className="ml-1 text-xs text-[#9A6A12]">({item.untranslated} tarjimasiz)</span>}</td>
                  <td className="p-3">{item.wordCount}{item.pendingWords > 0 && <Link href="/admin/shorts/words" className="ml-1 text-xs text-[#9A6A12] hover:underline">({item.pendingWords} kutmoqda)</Link>}</td>
                  <td className="p-3">{item.questionCount}</td>
                  <td className="p-3"><span className={cn('rounded-md px-2 py-0.5 text-xs font-bold', STATUS_STYLE[item.status])}>{STATUS_LABEL[item.status]}</span></td>
                  <td className="p-3">
                    <div className="flex items-center justify-end gap-1">
                      <Link href={`/admin/shorts/${item.id}`} aria-label="Tahrirlash" className="rounded-lg p-2 text-text-muted hover:bg-primary/10 hover:text-primary"><Pencil className="h-4 w-4" /></Link>
                      {item.status === 'PUBLISHED' ? (
                        <button disabled={busy === item.id} onClick={() => void act(item, 'unpublish')} aria-label="Yashirish" className="rounded-lg p-2 text-text-muted hover:bg-border/60"><EyeOff className="h-4 w-4" /></button>
                      ) : (
                        <button disabled={busy === item.id} onClick={() => void act(item, 'publish')} aria-label="Nashr qilish" className="rounded-lg p-2 text-primary hover:bg-primary/10"><Eye className="h-4 w-4" /></button>
                      )}
                      <button disabled={busy === item.id} aria-label="O‘chirish" onClick={() => void act(item, 'delete')} className="rounded-lg p-2 text-text-muted hover:bg-danger/10 hover:text-danger"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
