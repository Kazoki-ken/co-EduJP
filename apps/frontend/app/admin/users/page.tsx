'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Shield, ShieldOff, Trash2, ChevronDown, AlertCircle, UserCheck, Crown, Download, RefreshCw, ArrowUpRight } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { cn, formatDate } from '@/lib/utils';
import { Pagination } from '@/components/ui/Pagination';
import type { PremiumGrant } from '@/lib/types';
import { LeagueIcon } from '@/components/ui/LeagueIcon';
import { UserDetails, type CRMUser } from '@/components/admin/UserDetails';

// ─── Types ────────────────────────────────────────────────────────────────────

interface AdminUser extends CRMUser {
  id: string;
  username: string;
  email: string | null;
  role: 'USER' | 'ADMIN';
  createdAt: string;
  /** Stored tier. A past `premiumUntil` still reads PREMIUM here — the server
   *  treats it as FREE, and the nightly job tidies the column. */
  tier?: 'FREE' | 'PREMIUM';
  premiumUntil?: string | null;
  profile: {
    streak: number;
    xp: number;
    coins: number;
    league: string;
  } | null;
}

/** Whether a stored tier is still in force right now. */
const isPremiumNow = (u: AdminUser): boolean =>
  u.tier === 'PREMIUM' && (!u.premiumUntil || new Date(u.premiumUntil) > new Date());

interface UsersResponse {
  data: AdminUser[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

type RoleFilter = '' | 'USER' | 'ADMIN';

// ─── Premium Dialog ───────────────────────────────────────────────────────────

/** Preset durations. 0 months is how a lifetime grant is expressed. */
const DURATIONS = [
  { months: 1, label: '1 oy' },
  { months: 3, label: '3 oy' },
  { months: 6, label: '6 oy' },
  { months: 12, label: '1 yil' },
  { months: 0, label: 'Umrbod' },
];

/**
 * Manual premium granting — stage one of billing.
 *
 * Payment is collected outside the app (Payme/Click transfer, cash) and
 * recorded here. `amount` and `note` exist so the ledger can be reconciled
 * later; the Payme/Click webhooks will write the same rows automatically.
 */
function PremiumDialog({
  user, onClose, onDone,
}: {
  user: AdminUser;
  onClose: () => void;
  onDone: (msg: string) => void;
}) {
  const [months, setMonths] = useState(1);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [grants, setGrants] = useState<PremiumGrant[]>([]);

  useEffect(() => {
    api.get<{ data: PremiumGrant[] }>(`/admin/users/${user.id}/premium`)
      .then(({ data }) => setGrants(data.data))
      .catch(() => {});
  }, [user.id]);

  const grant = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api.post(`/admin/users/${user.id}/premium`, {
        months,
        amount: amount ? Number(amount) : null,
        note: note.trim() || null,
      });
      onDone(`${user.username} — Premium berildi`);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api.delete(`/admin/users/${user.id}/premium`);
      onDone(`${user.username} — Premium bekor qilindi`);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="card-glass p-6 max-w-md w-full space-y-4 max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/30 flex items-center
                           justify-center text-accent shrink-0">
            <Crown size={17} />
          </span>
          <div className="min-w-0">
            <h2 className="font-bold text-text-primary">{user.username}</h2>
            <p className="text-xs text-text-muted truncate">{user.email ?? user.phone}</p>
            <p className="text-xs mt-1">
              {isPremiumNow(user) ? (
                <span className="text-accent font-semibold">
                  {user.premiumUntil
                    ? `Premium — ${formatDate(user.premiumUntil)} gacha`
                    : 'Premium — umrbod'}
                </span>
              ) : (
                <span className="text-text-muted">Bepul tarif</span>
              )}
            </p>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-text-muted uppercase tracking-wider">
            Muddat
          </label>
          <div className="flex flex-wrap gap-2 mt-2">
            {DURATIONS.map((d) => (
              <button
                key={d.months}
                onClick={() => setMonths(d.months)}
                className={cn(
                  'text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors',
                  months === d.months
                    ? 'bg-accent/15 text-accent border-accent/40'
                    : 'border-border text-text-muted hover:text-text-primary',
                )}
              >
                {d.label}
              </button>
            ))}
          </div>
          {isPremiumNow(user) && months > 0 && (
            <p className="text-[11px] text-text-muted mt-2">
              {"Mavjud muddat ustiga qo'shiladi — qolgan kunlar yo'qolmaydi."}
            </p>
          )}
        </div>

        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
          placeholder="To'langan summa, so'm (ixtiyoriy)"
          inputMode="numeric"
          className="input-field text-sm"
        />
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Izoh — masalan: Payme orqali, 05.08 (ixtiyoriy)"
          className="input-field text-sm"
        />

        {err && <p className="text-danger text-sm">{err}</p>}

        <div className="flex gap-2">
          <button onClick={grant} disabled={busy} className="btn-primary text-sm flex-1 disabled:opacity-50">
            {busy ? '...' : months === 0 ? 'Umrbod berish' : `${months} oy berish`}
          </button>
          {isPremiumNow(user) && (
            <button
              onClick={revoke}
              disabled={busy}
              className="text-sm px-4 rounded-lg font-semibold text-danger hover:bg-danger/10 transition-colors"
            >
              Bekor qilish
            </button>
          )}
          <button onClick={onClose} className="btn-ghost text-sm px-4">Yopish</button>
        </div>

        {grants.length > 0 && (
          <div className="pt-3 border-t border-border/50">
            <p className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">
              Tarix
            </p>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {grants.map((g) => (
                <div key={g.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className={cn('text-text-secondary', g.revokedAt && 'line-through opacity-50')}>
                    {formatDate(g.createdAt)} ·{' '}
                    {g.expiresAt ? `${formatDate(g.expiresAt)} gacha` : 'umrbod'}
                    {g.amount ? ` · ${g.amount.toLocaleString('uz-UZ')} so'm` : ''}
                  </span>
                  <span className="text-text-muted shrink-0">
                    {g.grantedBy?.username ?? g.source}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

// ─── Confirm Dialog ───────────────────────────────────────────────────────────

function ConfirmDialog({
  message, onConfirm, onCancel,
}: { message: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="card-glass p-6 max-w-sm w-full space-y-4"
      >
        <div className="flex gap-3">
          <AlertCircle size={20} className="text-danger shrink-0 mt-0.5" />
          <p className="text-sm text-text-secondary leading-relaxed">{message}</p>
        </div>
        <div className="flex gap-3">
          <button onClick={onCancel} className="btn-ghost flex-1 py-2 text-sm">Qaytish</button>
          <button
            onClick={onConfirm}
            className="flex-1 py-2 rounded-lg text-sm font-semibold bg-danger text-white hover:bg-danger/80 transition-colors"
          >
            Tasdiqlash
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Users Page ───────────────────────────────────────────────────────────────

export default function AdminUsersPage({ searchParams }: { searchParams?: { search?: string } }) {
  const { user: me } = useAuth();
  const [users,     setUsers]     = useState<AdminUser[]>([]);
  const [meta,      setMeta]      = useState<UsersResponse['meta'] | null>(null);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState<string | null>(null);
  const [page,      setPage]      = useState(1);
  const [search,    setSearch]    = useState(searchParams?.search ?? '');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('');
  const [premiumFor, setPremiumFor] = useState<AdminUser | null>(null);
  const [confirm,   setConfirm]   = useState<{ message: string; onConfirm: () => void } | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const requestId = useRef(0);

  useEffect(() => { setSearch(searchParams?.search ?? ''); setPage(1); }, [searchParams?.search]);

  const fetchUsers = useCallback(async (pg = page, signal?: AbortSignal) => {
    const id = ++requestId.current;
    setLoading(true); setError(null);
    try {
      const { data } = await api.get<UsersResponse>('/admin/users', {
        signal,
        params: { page: pg, limit: 20, ...(search && { search }), ...(roleFilter && { role: roleFilter }) },
      });
      if (id !== requestId.current || signal?.aborted) return;
      if (pg > Math.max(1, data.meta.totalPages)) { setPage(Math.max(1, data.meta.totalPages)); return; }
      setUsers(data.data);
      setMeta(data.meta);
    } catch (err) { if (id === requestId.current && !signal?.aborted) setError(errorMessage(err, 'Foydalanuvchilarni yuklab bo‘lmadi.')); }
    finally { if (id === requestId.current && !signal?.aborted) setLoading(false); }
  }, [page, search, roleFilter]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => { void fetchUsers(undefined, controller.signal); }, search ? 300 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [fetchUsers, search]);

  const exportPage = () => {
    const cell = (value: string) => `"${(/^[=+\-@\t\r\n]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
    const rows = [['Ism', 'Email', 'Telefon', 'Rol', 'Tarif', 'Ro‘yxatdan o‘tgan'], ...users.map(u => [u.username, u.email ?? '', u.phone ?? '', u.role, isPremiumNow(u) ? 'Premium' : 'Bepul', u.createdAt])];
    const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `foydalanuvchilar-sahifa-${page}.csv`; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const toast = (msg: string) => {
    setActionMsg(msg);
    setTimeout(() => setActionMsg(null), 3000);
  };

  const changeRole = (userId: string, newRole: 'USER' | 'ADMIN') => {
    setConfirm({
      message: `Foydalanuvchi rolini ${newRole === 'ADMIN' ? 'administrator' : 'o‘quvchi'} qilib o‘zgartirasizmi?`,
      onConfirm: async () => {
        setConfirm(null);
        try {
          await api.put(`/admin/users/${userId}/role`, { role: newRole });
          toast('Foydalanuvchi roli yangilandi.');
          fetchUsers();
        } catch { toast('Rolni yangilab bo‘lmadi.'); }
      },
    });
  };

  const deleteUser = (userId: string, username: string) => {
    setConfirm({
      message: `“${username}” hisobi va barcha ma’lumotlari butunlay o‘chiriladi. Bu amalni qaytarib bo‘lmaydi. Tasdiqlaysizmi?`,
      onConfirm: async () => {
        setConfirm(null);
        try {
          await api.delete(`/admin/users/${userId}`);
          toast('Foydalanuvchi o‘chirildi.');
          fetchUsers();
        } catch (err: unknown) {
          const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
          toast(msg ?? 'Foydalanuvchini o‘chirib bo‘lmadi.');
        }
      },
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="admin-page-heading">
        <div><span className="admin-section-label">FOYDALANUVCHILAR BAZASI</span><h1 className="mt-2">Foydalanuvchilar</h1>
        <p>Hisoblar, faollik, Premium va ruxsatlarni boshqaring.</p></div>
        <div className="flex gap-2"><button onClick={() => fetchUsers()} disabled={loading} className="btn-ghost flex items-center gap-2 text-xs" aria-label="Ro‘yxatni yangilash"><RefreshCw size={14} /></button><button onClick={exportPage} disabled={loading || !!error || !users.length} className="btn-ghost flex items-center gap-2 text-xs"><Download size={14} /> Joriy sahifa CSV</button></div>
      </div>

      {/* ── Filters ─────────────────────────────────────────────── */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            aria-label="Ism yoki email bo‘yicha qidirish"
            placeholder="Ism, email yoki telefon bo‘yicha qidirish…"
            className="input-field pl-9 text-sm"
          />
        </div>
        <div className="relative">
          <select
            value={roleFilter}
            onChange={(e) => { setRoleFilter(e.target.value as RoleFilter); setPage(1); }}
            aria-label="Rol bo‘yicha saralash"
            className="input-field pr-8 appearance-none cursor-pointer text-sm"
          >
            <option value="">Barcha rollar</option>
            <option value="USER">O‘quvchilar</option>
            <option value="ADMIN">Administratorlar</option>
          </select>
          <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
        </div>
      </div>

      {meta && !loading && !error && <p className="text-xs text-text-muted">{meta.total.toLocaleString('uz-UZ')} ta foydalanuvchi topildi · Tafsilotlar uchun ismni bosing</p>}

      {/* ── Toast ───────────────────────────────────────────────── */}
      <AnimatePresence>
        {actionMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-3 rounded-xl bg-success/10 border border-success/30 text-success text-sm flex items-center gap-2"
          >
            <UserCheck size={14} /> {actionMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Table ───────────────────────────────────────────────── */}
      {error ? (
        <p className="text-danger text-sm">{error}</p>
      ) : loading ? (
        <div className="space-y-2">
          {[...Array(8)].map((_, i) => <div key={i} className="h-14 skeleton rounded-xl" />)}
        </div>
      ) : (
        <>
          <div className="card-glass overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left px-4 py-3 text-xs font-semibold text-text-muted uppercase tracking-wider">Foydalanuvchi</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-text-muted uppercase tracking-wider hidden sm:table-cell">Liga</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-text-muted uppercase tracking-wider hidden md:table-cell">Qo‘shilgan sana</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-text-muted uppercase tracking-wider">Rol</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-text-muted uppercase tracking-wider">Tarif</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-text-muted uppercase tracking-wider">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {!users.length && <tr><td colSpan={6} className="px-4 py-14 text-center"><Search size={28} className="mx-auto text-text-muted" /><p className="mt-3 font-semibold">Foydalanuvchi topilmadi</p><p className="mt-1 text-xs text-text-muted">Qidiruv yoki rol filtrini o‘zgartirib ko‘ring.</p><button className="btn-ghost mt-4 text-xs" onClick={() => { setSearch(''); setRoleFilter(''); setPage(1); }}>Filtrlarni tozalash</button></td></tr>}
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-surface-2/40 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-primary/20 border border-primary/30
                                          flex items-center justify-center text-xs font-bold text-primary shrink-0">
                            {u.username[0]?.toUpperCase()}
                          </div>
                          <div>
                            <button onClick={() => setSelected(u)} className="flex items-center gap-1.5 text-left font-semibold text-text-primary hover:text-primary">
                              {u.username}
                              {u.id === me?.id && <span className="ml-1.5 text-xs text-primary">(siz)</span>}<ArrowUpRight size={12} />
                            </button>
                            <p className="text-xs text-text-muted">{u.email ?? u.phone}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell">
                        <span className="text-sm">
                          <span className="inline-flex items-center gap-1"><LeagueIcon league={u.profile?.league ?? 'BRONZE'} size={12} /> {u.profile?.league ?? '—'}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell text-text-muted">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn(
                          'badge-chip text-xs',
                          u.role === 'ADMIN'
                            ? 'bg-primary/20 text-primary border border-primary/30'
                            : 'bg-surface-2 text-text-muted border border-border',
                        )}>
                          {u.role === 'ADMIN' ? 'Admin' : 'O‘quvchi'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {isPremiumNow(u) ? (
                          <span className="badge-chip text-xs bg-accent/15 text-accent border border-accent/30 whitespace-nowrap">
                            <Crown size={11} />
                            {u.premiumUntil
                              ? formatDate(u.premiumUntil)
                              : 'Umrbod'}
                          </span>
                        ) : (
                          <span className="badge-chip text-xs bg-surface-2 text-text-muted border border-border">
                            Bepul
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setPremiumFor(u)}
                            title="Premium boshqarish"
                            className={cn(
                              'p-1.5 rounded-lg transition-colors',
                              isPremiumNow(u)
                                ? 'text-accent hover:bg-accent/10'
                                : 'text-text-muted hover:text-accent hover:bg-accent/10',
                            )}
                          >
                            <Crown size={14} />
                          </button>
                          {u.id !== me?.id && (
                            <>
                              <button
                                onClick={() => changeRole(u.id, u.role === 'ADMIN' ? 'USER' : 'ADMIN')}
                                title={u.role === 'ADMIN' ? 'O‘quvchi qilish' : 'Admin qilish'}
                                className={cn(
                                  'p-1.5 rounded-lg transition-colors',
                                  u.role === 'ADMIN'
                                    ? 'text-text-muted hover:text-danger hover:bg-danger/10'
                                    : 'text-text-muted hover:text-primary hover:bg-primary/10',
                                )}
                              >
                                {u.role === 'ADMIN' ? <ShieldOff size={14} /> : <Shield size={14} />}
                              </button>
                              <button
                                onClick={() => deleteUser(u.id, u.username)}
                                title="Foydalanuvchini o‘chirish"
                                className="p-1.5 rounded-lg text-text-muted hover:text-danger hover:bg-danger/10 transition-colors"
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {meta && (
            <Pagination
              page={page}
              totalPages={meta.totalPages}
              total={meta.total}
              limit={meta.limit}
              onChange={setPage}
            />
          )}
        </>
      )}

      {/* ── Confirm Dialog ──────────────────────────────────────── */}
      {selected && <UserDetails key={selected.id} user={selected} onClose={() => setSelected(null)} onPremium={() => { setPremiumFor(selected); setSelected(null); }} onChanged={enabled => { setUsers(current => current.map(u => u.id === selected.id ? { ...u, profileGifEnabled: enabled } : u)); setSelected(current => current ? { ...current, profileGifEnabled: enabled } : null); }} />}
      <AnimatePresence>
        {confirm && (
          <ConfirmDialog
            message={confirm.message}
            onConfirm={confirm.onConfirm}
            onCancel={() => setConfirm(null)}
          />
        )}
      </AnimatePresence>

      {/* ── Premium Dialog ──────────────────────────────────────── */}
      <AnimatePresence>
        {premiumFor && (
          <PremiumDialog
            user={premiumFor}
            onClose={() => setPremiumFor(null)}
            onDone={(msg) => {
              setPremiumFor(null);
              toast(msg);
              fetchUsers();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
