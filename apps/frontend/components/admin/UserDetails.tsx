'use client';

import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Crown, Film, X } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils';

export interface CRMUser {
  id: string;
  username: string;
  email: string | null;
  phone?: string | null;
  signInMethods?: SignInMethod[];
  role: 'USER' | 'ADMIN';
  createdAt: string;
  profileGifEnabled?: boolean;
  tier?: 'FREE' | 'PREMIUM';
  premiumUntil?: string | null;
  profile: {
    streak: number;
    xp: number;
    coins: number;
    league: string;
    lastLoginDate?: string | null;
  } | null;
  _count?: { savedWords: number; badges: number; gameSessions: number };
}
export type SignInMethod = 'GOOGLE' | 'APPLE' | 'PHONE' | 'EMAIL';
const METHOD_LABELS: Record<SignInMethod, string> = {
  GOOGLE: 'Google',
  APPLE: 'Apple',
  PHONE: 'Telefon (Telegram)',
  EMAIL: 'Email va parol',
};
interface GifChange {
  id: string;
  enabled: boolean;
  createdAt: string;
  note: string | null;
  changedBy: { username: string } | null;
}

export function UserDetails({
  user,
  onClose,
  onPremium,
  onChanged,
}: {
  user: CRMUser;
  onClose: () => void;
  onPremium: () => void;
  onChanged: (enabled: boolean) => void;
}) {
  const [enabled, setEnabled] = useState(user.profileGifEnabled ?? false);
  const [history, setHistory] = useState<GifChange[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  useEffect(() => {
    let active = true;
    api
      .get<{ data: GifChange[] }>(`/admin/users/${user.id}/profile-gif`)
      .then(({ data }) => {
        if (active) setHistory(data.data);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Ruxsatlar tarixi yuklanmadi.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user.id]);

  async function savePermission() {
    if (enabled && !confirmRevoke) {
      setConfirmRevoke(true);
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.put<{ user: { profileGifEnabled: boolean } }>(
        `/admin/users/${user.id}/profile-gif`,
        { enabled: !enabled, note: note.trim() },
      );
      setEnabled(data.user.profileGifEnabled);
      onChanged(data.user.profileGifEnabled);
      setNote('');
      setConfirmRevoke(false);
      setMessage(
        data.user.profileGifEnabled
          ? 'GIF ruxsati berildi.'
          : 'GIF ruxsati bekor qilindi.',
      );
      try {
        const response = await api.get<{ data: GifChange[] }>(
          `/admin/users/${user.id}/profile-gif`,
        );
        setHistory(response.data.data);
      } catch {
        setError('Ruxsat saqlandi, lekin tarixni yangilab bo‘lmadi.');
      }
    } catch (err) {
      setError(errorMessage(err, 'Ruxsatni saqlab bo‘lmadi.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog.Root
      open
      onOpenChange={(value) => {
        if (!value && !busy) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-slate-950/40" />
        <Dialog.Content
          className="admin-workspace admin-user-drawer fixed inset-y-0 right-0 z-[71] w-full max-w-lg overflow-y-auto bg-surface p-6 shadow-xl sm:p-8"
          onEscapeKeyDown={(event) => {
            if (busy) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (busy) event.preventDefault();
          }}
        >
          <div className="mb-7 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-bold">
                Foydalanuvchi kartasi
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-text-muted">
                Hisob ma’lumotlari, faollik va ruxsatlar
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Kartani yopish"
              disabled={busy}
              className="rounded-lg p-2 hover:bg-surface-2"
            >
              <X size={20} />
            </Dialog.Close>
          </div>
          <div className="mb-6 flex items-center gap-4">
            <span className="admin-avatar !h-14 !w-14 !text-lg">
              {user.username.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-xl font-bold">{user.username}</h2>
              <p className="break-all text-xs text-text-muted">
                {user.email ?? user.phone}
              </p>
              <p className="mt-2 text-xs font-semibold text-primary">
                {user.role === 'ADMIN' ? 'Administrator' : 'O‘quvchi'}
              </p>
            </div>
          </div>
          <dl className="space-y-3 border-y border-border py-5 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-text-muted">Kirish usuli</dt>
              <dd className="text-right font-semibold">
                {user.signInMethods?.length
                  ? user.signInMethods.map((m) => METHOD_LABELS[m]).join(', ')
                  : 'Ma’lumot yo‘q'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-text-muted">
                {user.signInMethods?.includes('GOOGLE')
                  ? 'Google manzili'
                  : 'Email'}
              </dt>
              <dd className="break-all text-right">
                {user.email ? (
                  <a href={`mailto:${user.email}`} className="hover:text-primary">
                    {user.email}
                  </a>
                ) : (
                  '—'
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-text-muted">Telefon</dt>
              <dd className="text-right">
                {user.phone ? (
                  <a href={`tel:${user.phone}`} className="hover:text-primary">
                    {user.phone}
                  </a>
                ) : (
                  '—'
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-text-muted">Ro‘yxatdan o‘tgan</dt>
              <dd>{formatDate(user.createdAt)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-text-muted">Oxirgi kirish</dt>
              <dd>
                {user.profile?.lastLoginDate
                  ? formatDate(user.profile.lastLoginDate)
                  : 'Ma’lumot yo‘q'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-text-muted">Hisob ID</dt>
              <dd className="break-all text-right font-mono text-[10px]">
                {user.id}
              </dd>
            </div>
          </dl>
          <div className="my-6 grid grid-cols-3 gap-3">
            {[
              { label: 'XP', value: user.profile?.xp ?? 0 },
              { label: 'Tangalar', value: user.profile?.coins ?? 0 },
              { label: 'Kunlik seriya', value: user.profile?.streak ?? 0 },
              {
                label: 'Saqlangan so‘zlar',
                value: user._count?.savedWords ?? 0,
              },
              { label: 'O‘yinlar', value: user._count?.gameSessions ?? 0 },
              { label: 'Nishonlar', value: user._count?.badges ?? 0 },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-surface-2 p-3">
                <strong className="block text-xl">
                  {item.value.toLocaleString('uz-UZ')}
                </strong>
                <span className="text-[10px] text-text-muted">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
          <button
            onClick={onPremium}
            disabled={busy}
            className="btn-ghost mb-7 flex w-full items-center justify-center gap-2 text-sm"
          >
            <Crown size={16} /> Premium va to‘lovlar tarixi
          </button>
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-semibold">
                <Film size={17} /> GIF ruxsati
              </h3>
              <span className="rounded-md bg-surface-2 px-2 py-1 text-xs">
                {enabled ? 'Ruxsat berilgan' : 'Yopiq'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-text-muted">
              Avatar va profil foniga animatsiyali GIF yuklash huquqi.
            </p>
            <label className="block text-xs font-medium" htmlFor="gif-note">
              O‘zgarish sababi{' '}
              <span className="text-text-muted">(ixtiyoriy)</span>
            </label>
            <input
              id="gif-note"
              className="input-field text-sm"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="200 belgigacha izoh"
              disabled={busy}
            />
            {confirmRevoke && (
              <p className="rounded-lg bg-danger/5 p-3 text-xs leading-relaxed text-danger">
                Ruxsat bekor qilinsa, mavjud GIF avatar va fon ham olib
                tashlanadi. Davom etish uchun tasdiqlang.
              </p>
            )}
            <div className="flex gap-2">
              <button
                className={
                  enabled
                    ? 'btn-ghost flex-1 text-sm text-danger'
                    : 'btn-primary flex-1 text-sm'
                }
                onClick={savePermission}
                disabled={busy}
              >
                {busy
                  ? 'Saqlanmoqda…'
                  : confirmRevoke
                    ? 'Bekor qilishni tasdiqlash'
                    : enabled
                      ? 'Ruxsatni bekor qilish'
                      : 'GIF ruxsatini berish'}
              </button>
              {confirmRevoke && (
                <button
                  className="btn-ghost text-sm"
                  disabled={busy}
                  onClick={() => setConfirmRevoke(false)}
                >
                  Qaytish
                </button>
              )}
            </div>
            {error && (
              <p role="alert" className="text-xs text-danger">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="text-xs text-success">
                {message}
              </p>
            )}
            <div className="border-t border-border pt-5">
              <h4 className="mb-3 text-xs font-semibold">Ruxsatlar tarixi</h4>
              {loading ? (
                <p className="text-xs text-text-muted">Yuklanmoqda…</p>
              ) : history.length ? (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="border-b border-border/60 py-3 text-xs"
                  >
                    <div className="flex justify-between gap-2">
                      <strong>
                        {item.enabled ? 'Ruxsat berildi' : 'Bekor qilindi'}
                      </strong>
                      <span className="text-text-muted">
                        {formatDate(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-text-muted">
                      {item.changedBy?.username ?? 'Admin'}
                      {item.note ? ` · ${item.note}` : ''}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-text-muted">
                  Hali o‘zgarishlar yo‘q.
                </p>
              )}
            </div>
          </section>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
