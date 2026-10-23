'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isAxiosError } from 'axios';
import { CheckCircle2, Flag, Loader2, MoreHorizontal, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import { cn } from '@/lib/utils';

export type ReportTarget = 'TOPIC' | 'BOOK' | 'USER';
type Reason = 'SPAM' | 'OFFENSIVE' | 'INAPPROPRIATE_IMAGE' | 'WRONG_CONTENT' | 'OTHER';

const REASONS: { id: Reason; title: string; detail: string }[] = [
  { id: 'OFFENSIVE', title: 'Haqoratli yoki nomaqbul', detail: 'So‘kinish, kamsitish, zo‘ravonlik' },
  { id: 'INAPPROPRIATE_IMAGE', title: 'Nomaqbul rasm', detail: 'Profil rasmi, muqova yoki kartochka rasmi' },
  { id: 'SPAM', title: 'Spam yoki reklama', detail: 'Havolalar, reklama, takroriy kontent' },
  { id: 'WRONG_CONTENT', title: 'Xato yoki chalg‘ituvchi', detail: 'Noto‘g‘ri tarjima yoki ma’lumot' },
  { id: 'OTHER', title: 'Boshqa sabab', detail: 'Izohda yozing' },
];
const TARGET_LABEL: Record<ReportTarget, string> = { TOPIC: 'mavzu', BOOK: 'kitob', USER: 'profil' };

/**
 * The ⋯ menu on public content with a single "Shikoyat qilish" item. Guests
 * are sent to sign in first — reports are tied to an account.
 */
export function ReportMenu({ targetType, targetId, className }: { targetType: ReportTarget; targetId: string; className?: string }) {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (event: MouseEvent) => { if (!wrap.current?.contains(event.target as Node)) setMenu(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu]);

  const openDialog = () => {
    setMenu(false);
    if (!isAuthenticated) { router.push('/auth/login'); return; }
    setDialog(true);
  };

  return (
    <div ref={wrap} className={cn('relative', className)}>
      <button
        type="button"
        aria-label="Qo‘shimcha amallar"
        aria-expanded={menu}
        onClick={(event) => { event.preventDefault(); event.stopPropagation(); setMenu((v) => !v); }}
        className="grid h-10 w-10 place-items-center rounded-full border border-border bg-surface text-text-secondary shadow-sm transition-colors hover:border-primary/40 hover:text-text-primary"
      >
        <MoreHorizontal size={19} />
      </button>
      {menu && (
        <div className="absolute right-0 top-12 z-30 w-48 overflow-hidden rounded-xl border border-border bg-background py-1 text-sm shadow-xl">
          <button
            type="button"
            onClick={(event) => { event.preventDefault(); event.stopPropagation(); openDialog(); }}
            className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left font-semibold text-danger hover:bg-danger/10"
          >
            <Flag size={15} /> Shikoyat qilish
          </button>
        </div>
      )}
      {dialog && <ReportDialog targetType={targetType} targetId={targetId} onClose={() => setDialog(false)} />}
    </div>
  );
}

function ReportDialog({ targetType, targetId, onClose }: { targetType: ReportTarget; targetId: string; onClose: () => void }) {
  const [reason, setReason] = useState<Reason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const close = () => { if (!busy) onClose(); };

  const submit = async () => {
    if (!reason || busy) return;
    if (reason === 'OTHER' && !details.trim()) { setError('Sababni qisqacha yozing.'); return; }
    setBusy(true);
    setError('');
    try {
      await api.post('/reports', { targetType, targetId, reason, details: details.trim() || null });
      setSent(true);
    } catch (err) {
      setError(isAxiosError<{ error?: string }>(err) && err.response?.data?.error ? err.response.data.error : 'Shikoyat yuborilmadi. Qayta urinib ko‘ring.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-title"
      className="fixed inset-0 z-[90] flex items-end justify-center bg-stone-950/50 p-4 sm:items-center"
      onClick={(event) => { event.stopPropagation(); close(); }}
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
        {sent ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <CheckCircle2 size={44} className="text-primary" />
            <h3 className="text-xl font-extrabold text-text-primary">Shikoyatingiz yuborildi</h3>
            <p className="text-sm text-text-secondary">Rahmat! Admin ko‘rib chiqadi va kerak bo‘lsa choralar ko‘radi.</p>
            <button type="button" onClick={onClose} className="btn-primary mt-2 px-6 py-2.5 text-sm">Yopish</button>
          </div>
        ) : (
          <>
            <div className="mb-1 flex items-start justify-between gap-4">
              <h3 id="report-title" className="flex items-center gap-2 text-xl font-extrabold text-text-primary">
                <Flag size={19} className="text-danger" /> Shikoyat qilish
              </h3>
              <button type="button" onClick={close} aria-label="Yopish" className="grid h-8 w-8 place-items-center rounded-full text-text-muted hover:bg-surface-2">
                <X size={18} />
              </button>
            </div>
            <p className="mb-4 text-sm text-text-secondary">Bu {TARGET_LABEL[targetType]}da nima noto‘g‘ri?</p>
            <div className="space-y-2" role="radiogroup">
              {REASONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={reason === item.id}
                  onClick={() => setReason(item.id)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors',
                    reason === item.id ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/40',
                  )}
                >
                  <span className={cn('h-4 w-4 shrink-0 rounded-full border-2', reason === item.id ? 'border-primary bg-primary' : 'border-border')} />
                  <span>
                    <span className="block text-sm font-bold text-text-primary">{item.title}</span>
                    <span className="block text-xs text-text-muted">{item.detail}</span>
                  </span>
                </button>
              ))}
            </div>
            <textarea
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder={reason === 'OTHER' ? 'Sababni yozing' : 'Izoh (ixtiyoriy)'}
              className="input-field mt-3 resize-none text-sm"
            />
            {error && <p className="mt-2 text-sm text-danger">{error}</p>}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={close} disabled={busy} className="btn-ghost text-sm">Bekor qilish</button>
              <button
                type="button"
                onClick={() => void submit()}
                disabled={!reason || busy}
                className="btn-primary flex items-center justify-center gap-2 px-5 py-2.5 text-sm disabled:opacity-50"
              >
                {busy && <Loader2 size={15} className="animate-spin" />} Yuborish
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
