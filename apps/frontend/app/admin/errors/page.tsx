'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, ChevronDown, ChevronUp, Globe, RefreshCw, RotateCcw, Server, Smartphone, Trash2 } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { cn, formatDate } from '@/lib/utils';

type Status = 'OPEN' | 'RESOLVED' | 'ALL';
type Source = 'WEB' | 'APP' | 'SERVER';

interface ErrorReport {
  id: string;
  source: Source;
  platform: string | null;
  message: string;
  stack: string | null;
  location: string | null;
  appVersion: string | null;
  userAgent: string | null;
  lastUserId: string | null;
  count: number;
  resolved: boolean;
  firstSeen: string;
  lastSeen: string;
}
interface ErrorList { data: ErrorReport[]; meta: { total: number; openCount: number; lastDay: number } }

const SOURCE: Record<Source, { label: string; icon: typeof Globe }> = {
  WEB: { label: 'Sayt', icon: Globe },
  APP: { label: 'Ilova', icon: Smartphone },
  SERVER: { label: 'Server', icon: Server },
};

/**
 * Crashes from the web app, the mobile app and the API, grouped: one row per
 * kind of error with how often and how recently it happened.
 */
export default function AdminErrorsPage() {
  const [status, setStatus] = useState<Status>('OPEN');
  const [source, setSource] = useState<Source | ''>('');
  const [list, setList] = useState<ErrorList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get<ErrorList>('/admin/errors', { params: { status, ...(source ? { source } : {}) } });
      setList(data);
    } catch (err) {
      setError(errorMessage(err, 'Xatolar ro‘yxatini yuklab bo‘lmadi.'));
    } finally {
      setLoading(false);
    }
  }, [status, source]);
  useEffect(() => { void load(); }, [load]);

  async function setResolved(item: ErrorReport, resolved: boolean) {
    setBusy(item.id);
    try {
      await api.patch(`/admin/errors/${item.id}`, { resolved });
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Saqlab bo‘lmadi.'));
    } finally {
      setBusy(null);
    }
  }

  async function clearResolved() {
    setBusy('clear');
    try {
      await api.delete('/admin/errors/resolved');
      await load();
    } catch (err) {
      setError(errorMessage(err, 'O‘chirib bo‘lmadi.'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="admin-page-heading">
        <div>
          <span className="admin-section-label">KUZATUV</span>
          <h1 className="mt-2">Xatolar</h1>
          <p>Sayt, ilova va serverda yuz bergan xatolar. Bir xil xato bitta qatorda sanaladi.</p>
        </div>
        <button onClick={() => void load()} disabled={loading} className="btn-ghost flex items-center gap-2 text-xs">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Yangilash
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="admin-stat">
          <div className="admin-stat-top">Ochiq xatolar <AlertTriangle size={18} /></div>
          <strong>{list ? list.meta.openCount.toLocaleString('uz-UZ') : '—'}</strong>
          <small>Hali hal qilinmagan</small>
        </div>
        <div className="admin-stat">
          <div className="admin-stat-top">Oxirgi 24 soatda</div>
          <strong>{list ? list.meta.lastDay.toLocaleString('uz-UZ') : '—'}</strong>
          <small>Takrorlangan yoki yangi xato turlari</small>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(['OPEN', 'RESOLVED', 'ALL'] as Status[]).map((id) => (
          <button
            key={id}
            onClick={() => setStatus(id)}
            className={cn('rounded-full border px-4 py-1.5 text-xs font-bold', status === id ? 'border-primary bg-primary/15 text-primary' : 'border-border text-text-muted hover:text-text-primary')}
          >
            {{ OPEN: 'Ochiq', RESOLVED: 'Hal qilingan', ALL: 'Hammasi' }[id]}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-border" />
        {([['', 'Barcha manbalar'], ['WEB', 'Sayt'], ['APP', 'Ilova'], ['SERVER', 'Server']] as [Source | '', string][]).map(([id, label]) => (
          <button
            key={label}
            onClick={() => setSource(id)}
            className={cn('rounded-full border px-3 py-1.5 text-xs font-semibold', source === id ? 'border-accent bg-accent/15 text-accent' : 'border-border text-text-muted hover:text-text-primary')}
          >
            {label}
          </button>
        ))}
        {status === 'RESOLVED' && !!list?.data.length && (
          <button onClick={() => void clearResolved()} disabled={busy === 'clear'} className="ml-auto flex items-center gap-1.5 text-xs font-semibold text-danger hover:underline">
            <Trash2 size={13} /> Hal qilinganlarni o‘chirish
          </button>
        )}
      </div>

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {loading ? (
        <div className="skeleton h-64 rounded-xl" role="status" aria-label="Xatolar yuklanmoqda" />
      ) : list && !list.data.length ? (
        <div className="card-glass py-16 text-center">
          <Check size={32} className="mx-auto mb-4 text-primary" />
          <h2 className="font-semibold">{status === 'OPEN' ? 'Ochiq xato yo‘q' : 'Bu ro‘yxat bo‘sh'}</h2>
          <p className="mt-2 text-xs text-text-muted">Yangi xato yuz bersa, shu yerda paydo bo‘ladi.</p>
        </div>
      ) : (
        <div className="card-glass divide-y divide-border/60 overflow-hidden">
          {list?.data.map((item) => {
            const Source = SOURCE[item.source];
            const expanded = open === item.id;
            return (
              <div key={item.id} className="p-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border bg-surface-2 text-text-secondary" title={Source.label}>
                    <Source.icon size={15} />
                  </span>
                  <button type="button" onClick={() => setOpen(expanded ? null : item.id)} className="min-w-0 flex-1 text-left">
                    <p className="break-words text-sm font-semibold text-text-primary">{item.message}</p>
                    <p className="mt-1 text-xs text-text-muted">
                      {Source.label}{item.platform && item.platform !== 'server' && item.platform !== 'web' ? ` · ${item.platform}` : ''}
                      {item.location ? ` · ${item.location}` : ''}
                      {' · '}oxirgisi {formatDate(item.lastSeen)}
                    </p>
                  </button>
                  <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-xs font-bold', item.count >= 10 ? 'bg-danger/15 text-danger' : 'bg-surface-2 text-text-secondary')}>
                    {item.count.toLocaleString('uz-UZ')} marta
                  </span>
                  <button type="button" aria-label="Batafsil" onClick={() => setOpen(expanded ? null : item.id)} className="shrink-0 text-text-muted">
                    {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                </div>
                {expanded && (
                  <div className="mt-3 space-y-2 pl-11 text-xs text-text-muted">
                    <p>Birinchi marta: {formatDate(item.firstSeen)}{item.appVersion ? ` · versiya ${item.appVersion}` : ''}{item.lastUserId ? ` · oxirgi foydalanuvchi ID: ${item.lastUserId}` : ''}</p>
                    {item.userAgent && <p className="break-all">Qurilma: {item.userAgent}</p>}
                    {item.stack && <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-border bg-surface-2 p-3 font-mono text-[11px] leading-relaxed text-text-secondary">{item.stack}</pre>}
                    <button
                      type="button"
                      disabled={busy === item.id}
                      onClick={() => void setResolved(item, !item.resolved)}
                      className="btn-ghost inline-flex items-center gap-1.5 py-1.5 text-xs"
                    >
                      {item.resolved ? <><RotateCcw size={13} /> Qayta ochish</> : <><Check size={13} /> Hal qilindi</>}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
