'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bot, BookOpen, Check, EyeOff, Flag, ImageOff, Layers, Loader2, RefreshCw, UserRound, X } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { cn, formatDate } from '@/lib/utils';

type Status = 'OPEN' | 'RESOLVED' | 'DISMISSED' | 'ALL';
type Action = 'NONE' | 'HIDE' | 'CLEAR_IMAGES';

interface Report {
  id: string;
  targetType: 'TOPIC' | 'BOOK' | 'USER' | 'AI_TURN';
  targetId: string;
  reason: string;
  details: string | null;
  status: Exclude<Status, 'ALL'>;
  adminNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
  reporter: { id: string; username: string } | null;
  target: { title: string; author: string | null; isPublic: boolean | null; avatarUrl?: string | null; coverUrl?: string | null } | null;
  openReportsForTarget: number;
}
interface ReportList { data: Report[]; meta: { total: number; openCount: number; totalPages: number; page: number } }

const REASON: Record<string, string> = {
  SPAM: 'Spam yoki reklama',
  OFFENSIVE: 'Haqoratli yoki nomaqbul',
  INAPPROPRIATE_IMAGE: 'Nomaqbul rasm',
  WRONG_CONTENT: 'Xato yoki chalg‘ituvchi',
  OTHER: 'Boshqa sabab',
};
const TYPE: Record<Report['targetType'], { label: string; icon: typeof Layers }> = {
  TOPIC: { label: 'Mavzu', icon: Layers },
  BOOK: { label: 'Kitob', icon: BookOpen },
  USER: { label: 'Profil', icon: UserRound },
  // The reply text itself is kept in the report's details.
  AI_TURN: { label: 'Sensei AI javobi', icon: Bot },
};
const STATUS_TABS: { id: Status; label: string }[] = [
  { id: 'OPEN', label: 'Yangi' },
  { id: 'RESOLVED', label: 'Hal qilingan' },
  { id: 'DISMISSED', label: 'Rad etilgan' },
  { id: 'ALL', label: 'Hammasi' },
];
const STATUS_LABEL: Record<Exclude<Status, 'ALL'>, string> = { OPEN: 'Yangi', RESOLVED: 'Hal qilingan', DISMISSED: 'Rad etilgan' };

/** Where an admin can look at the reported thing itself. */
function targetHref(report: Report): string | null {
  if (!report.target) return null;
  if (report.targetType === 'TOPIC') return `/dictionary/topics/${report.targetId}`;
  if (report.target.author) return `/dictionary/users/${encodeURIComponent(report.target.author)}`;
  return null;
}

export default function AdminReportsPage() {
  const [status, setStatus] = useState<Status>('OPEN');
  const [list, setList] = useState<ReportList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get<ReportList>('/admin/reports', { params: { status, limit: 50 } });
      setList(data);
    } catch (err) {
      setError(errorMessage(err, 'Shikoyatlarni yuklab bo‘lmadi.'));
    } finally {
      setLoading(false);
    }
  }, [status]);
  useEffect(() => { void load(); }, [load]);

  async function decide(report: Report, nextStatus: 'RESOLVED' | 'DISMISSED', action: Action) {
    setBusyId(report.id);
    setMessage('');
    setError('');
    try {
      await api.patch(`/admin/reports/${report.id}`, { status: nextStatus, action, adminNote: notes[report.id] || null });
      setMessage(
        action === 'HIDE' ? 'Kontent yashirildi, shikoyat yopildi.'
          : action === 'CLEAR_IMAGES' ? 'Profil rasmlari olib tashlandi, shikoyat yopildi.'
            : nextStatus === 'DISMISSED' ? 'Shikoyat rad etildi.' : 'Shikoyat hal qilingan deb belgilandi.',
      );
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Amalni bajarib bo‘lmadi.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="admin-page-heading">
        <div>
          <span className="admin-section-label">MODERATSIYA</span>
          <h1 className="mt-2">Shikoyatlar</h1>
          <p>Foydalanuvchilar ochiq mavzu, kitob yoki profil haqida yuborgan shikoyatlar.</p>
        </div>
        <button onClick={() => void load()} disabled={loading} className="btn-ghost flex items-center gap-2 text-xs">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Yangilash
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="admin-stat">
          <div className="admin-stat-top">Yangi shikoyatlar <Flag size={18} /></div>
          <strong>{list ? list.meta.openCount.toLocaleString('uz-UZ') : '—'}</strong>
          <small>Ko‘rib chiqilishi kerak</small>
        </div>
        <div className="admin-stat">
          <div className="admin-stat-top">Shu ro‘yxatda</div>
          <strong>{list ? list.meta.total.toLocaleString('uz-UZ') : '—'}</strong>
          <small>{STATUS_TABS.find((t) => t.id === status)?.label}</small>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={status === tab.id}
            onClick={() => setStatus(tab.id)}
            className={cn(
              'rounded-full border px-4 py-1.5 text-xs font-bold transition-colors',
              status === tab.id ? 'border-primary bg-primary/15 text-primary' : 'border-border text-text-muted hover:text-text-primary',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {message && <p role="status" className="rounded-lg border border-success/20 bg-success/5 p-4 text-sm text-success">{message}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {loading ? (
        <div className="skeleton h-64 rounded-xl" role="status" aria-label="Shikoyatlar yuklanmoqda" />
      ) : list && !list.data.length ? (
        <div className="card-glass py-16 text-center">
          <Check size={32} className="mx-auto mb-4 text-primary" />
          <h2 className="font-semibold">{status === 'OPEN' ? 'Yangi shikoyat yo‘q' : 'Bu ro‘yxat bo‘sh'}</h2>
          <p className="mt-2 text-xs text-text-muted">Foydalanuvchilar yuborgan shikoyatlar shu yerda paydo bo‘ladi.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {list?.data.map((report) => {
            const Type = TYPE[report.targetType];
            const href = targetHref(report);
            const busy = busyId === report.id;
            return (
              <article key={report.id} className="card-glass p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 py-1 font-bold">
                        <Type.icon size={13} /> {Type.label}
                      </span>
                      <span className="rounded-full bg-danger/10 px-2.5 py-1 font-bold text-danger">{REASON[report.reason] ?? report.reason}</span>
                      {report.openReportsForTarget > 1 && (
                        <span className="rounded-full bg-accent/15 px-2.5 py-1 font-bold text-accent">{report.openReportsForTarget} ta ochiq shikoyat</span>
                      )}
                      {report.status !== 'OPEN' && (
                        <span className="rounded-full border border-border px-2.5 py-1 text-text-muted">{STATUS_LABEL[report.status]}</span>
                      )}
                    </div>
                    <h2 className="truncate text-base font-bold text-text-primary">
                      {report.target ? (
                        href ? <Link href={href} target="_blank" className="hover:text-primary">{report.target.title}</Link> : report.target.title
                      ) : (
                        <span className="text-text-muted">O‘chirilgan kontent</span>
                      )}
                    </h2>
                    <p className="text-xs text-text-muted">
                      {report.target?.author && report.targetType !== 'USER' && <>Muallif: <b>{report.target.author}</b> · </>}
                      {report.target?.isPublic === false && <>hozir yashirin · </>}
                      Shikoyatchi: {report.reporter ? <b>{report.reporter.username}</b> : 'o‘chirilgan hisob'} · {formatDate(report.createdAt)}
                    </p>
                    {report.details && (
                      <p className="rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-text-secondary">“{report.details}”</p>
                    )}
                    {report.targetType === 'USER' && (report.target?.avatarUrl || report.target?.coverUrl) && (
                      <div className="flex gap-2">
                        {report.target.avatarUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={report.target.avatarUrl} alt="Profil rasmi" className="h-16 w-16 rounded-xl border border-border object-cover" />
                        )}
                        {report.target.coverUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={report.target.coverUrl} alt="Muqova" className="h-16 w-40 rounded-xl border border-border object-cover" />
                        )}
                      </div>
                    )}
                    {report.adminNote && <p className="text-xs text-text-muted">Admin izohi: {report.adminNote}</p>}
                  </div>

                  {report.status === 'OPEN' && (
                    <div className="w-full shrink-0 space-y-2 lg:w-64">
                      <input
                        className="input-field text-xs"
                        placeholder="Izoh (ixtiyoriy)"
                        value={notes[report.id] ?? ''}
                        onChange={(event) => setNotes((current) => ({ ...current, [report.id]: event.target.value }))}
                      />
                      {report.targetType !== 'USER' && report.target?.isPublic !== false && report.target?.author && (
                        <button disabled={busy} onClick={() => void decide(report, 'RESOLVED', 'HIDE')} className="flex w-full items-center justify-center gap-2 rounded-lg bg-danger px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
                          {busy ? <Loader2 size={14} className="animate-spin" /> : <EyeOff size={14} />} Ommadan yashirish
                        </button>
                      )}
                      {report.targetType === 'USER' && (report.target?.avatarUrl || report.target?.coverUrl) && (
                        <button disabled={busy} onClick={() => void decide(report, 'RESOLVED', 'CLEAR_IMAGES')} className="flex w-full items-center justify-center gap-2 rounded-lg bg-danger px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
                          {busy ? <Loader2 size={14} className="animate-spin" /> : <ImageOff size={14} />} Rasmlarni olib tashlash
                        </button>
                      )}
                      {report.targetType === 'USER' && report.target && (
                        <Link href={`/admin/users?search=${encodeURIComponent(report.target.title)}`} className="btn-ghost flex w-full items-center justify-center gap-2 py-2 text-xs">
                          <UserRound size={14} /> Foydalanuvchini ochish
                        </Link>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <button disabled={busy} onClick={() => void decide(report, 'RESOLVED', 'NONE')} className="btn-ghost flex items-center justify-center gap-1.5 py-2 text-xs">
                          <Check size={14} /> Hal qilindi
                        </button>
                        <button disabled={busy} onClick={() => void decide(report, 'DISMISSED', 'NONE')} className="btn-ghost flex items-center justify-center gap-1.5 py-2 text-xs">
                          <X size={14} /> Rad etish
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
