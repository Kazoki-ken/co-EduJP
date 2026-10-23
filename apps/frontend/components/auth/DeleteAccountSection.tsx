'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2, Trash2, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';

/** The phrase the learner types to confirm; apostrophe style does not matter. */
const CONFIRMATION = "o'chirishga roziman";
const normalise = (text: string) => text.trim().toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").replace(/\s+/g, ' ');

/**
 * "Hisobni o'chirish" at the bottom of the profile. The confirm dialog asks
 * the learner to type the phrase themselves — no password, because Telegram,
 * Google and Apple accounts may not have one.
 */
export function DeleteAccountSection() {
  const { logout } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const confirmed = normalise(text) === CONFIRMATION;

  const close = () => { if (busy) return; setOpen(false); setText(''); setError(''); };

  const remove = async () => {
    if (!confirmed || busy) return;
    setBusy(true);
    setError('');
    try {
      await api.delete('/auth/account', { data: { confirmation: text }, timeout: 90_000 });
      // The account is gone; signing out only clears this browser.
      await logout().catch(() => {});
      router.replace('/');
    } catch (err: any) {
      setError(err.response?.data?.error || "Hisob o'chmadi. Qayta urinib ko'ring.");
      setBusy(false);
    }
  };

  return (
    <section className="card-glass border-danger/30 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-danger/30 bg-danger/10 text-danger">
            <Trash2 size={19} />
          </div>
          <div>
            <h2 className="font-bold text-text-primary">Hisobni o&lsquo;chirish</h2>
            <p className="mt-0.5 text-sm text-text-muted">
              Profil, o&lsquo;quv natijalari va shaxsiy materiallar butunlay o&lsquo;chadi. Bu amalni qaytarib bo&lsquo;lmaydi.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="shrink-0 rounded-xl border border-danger/40 px-4 py-2.5 text-sm font-bold text-danger transition-colors hover:bg-danger/10"
        >
          Hisobni o&lsquo;chirish
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
          className="fixed inset-0 z-[90] flex items-end justify-center bg-stone-950/50 p-4 sm:items-center"
          onClick={close}
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-4">
              <h3 id="delete-account-title" className="text-xl font-extrabold text-text-primary">Hisob butunlay o&lsquo;chadi</h3>
              <button type="button" onClick={close} aria-label="Yopish" className="grid h-8 w-8 place-items-center rounded-full text-text-muted hover:bg-surface-2">
                <X size={18} />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-text-secondary">
              Tasdiqlash uchun pastga <strong className="text-text-primary">{CONFIRMATION}</strong> deb yozing.
            </p>
            <input
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={CONFIRMATION}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="input-field mt-4"
              disabled={busy}
              onKeyDown={(event) => { if (event.key === 'Enter') void remove(); }}
            />
            {error && (
              <p className="mt-3 flex items-center gap-1.5 text-sm text-danger">
                <AlertCircle size={15} /> {error}
              </p>
            )}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={close} disabled={busy} className="btn-ghost text-sm">Bekor qilish</button>
              <button
                type="button"
                onClick={() => void remove()}
                disabled={!confirmed || busy}
                className="flex items-center justify-center gap-2 rounded-lg bg-danger px-5 py-2.5 text-sm font-bold text-white transition-opacity disabled:opacity-40"
              >
                {busy && <Loader2 size={15} className="animate-spin" />}
                Butunlay o&lsquo;chirish
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
