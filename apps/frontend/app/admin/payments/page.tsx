'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, CreditCard, RefreshCw, Search, X } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils';

interface Payment {
  id: string;
  amount: number;
  months: number;
  plan: string;
  createdAt: string;
  user: { id: string; username: string; email: string };
}

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [decision, setDecision] = useState<{
    payment: Payment;
    action: 'approve' | 'reject';
  } | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get<{ data: Payment[] }>('/admin/payments');
      setPayments(data.data);
    } catch (err) {
      setError(errorMessage(err, 'To‘lovlarni yuklab bo‘lmadi.'));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const filtered = payments.filter((item) =>
    `${item.user.username} ${item.user.email} ${item.id}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  async function submit() {
    if (!decision) return;
    setBusy(true);
    setDecisionError('');
    setMessage('');
    try {
      const { data } = await api.post<{ alreadyDone?: boolean }>(
        `/admin/payments/${decision.payment.id}/${decision.action}`,
        decision.action === 'reject' ? { reason: reason.trim() } : {},
      );
      setPayments((current) =>
        current.filter((item) => item.id !== decision.payment.id),
      );
      setMessage(
        data.alreadyDone
          ? 'Bu to‘lov avval ko‘rib chiqilgan. Ro‘yxat yangilandi.'
          : decision.action === 'approve'
            ? 'To‘lov tasdiqlandi. Premium faollashtirildi.'
            : 'To‘lov rad etildi.',
      );
      setDecision(null);
    } catch (err) {
      setDecisionError(
        errorMessage(err, 'Amalni bajarib bo‘lmadi. Qayta urinib ko‘ring.'),
      );
    } finally {
      setBusy(false);
    }
  }
  function choose(payment: Payment, action: 'approve' | 'reject') {
    setDecision({ payment, action });
    setReason('');
    setDecisionError('');
  }
  return (
    <div className="space-y-6">
      <div className="admin-page-heading">
        <div>
          <span className="admin-section-label">PREMIUM TO‘LOVLARI</span>
          <h1 className="mt-2">To‘lovlarni ko‘rib chiqish</h1>
          <p>Tasdiqlash kutilayotgan so‘rovlar va Premium faollashtirish.</p>
        </div>
        <button
          onClick={load}
          disabled={loading || busy}
          className="btn-ghost flex items-center gap-2 text-xs"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />{' '}
          Yangilash
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="admin-stat">
          <div className="admin-stat-top">
            Kutilayotgan so‘rovlar
            <CreditCard size={18} />
          </div>
          <strong>
            {loading || error ? '—' : payments.length.toLocaleString('uz-UZ')}
          </strong>
          <small>Ko‘rib chiqish uchun yuborilgan</small>
        </div>
        <div className="admin-stat">
          <div className="admin-stat-top">Kutilayotgan summa</div>
          <strong>
            {loading || error
              ? '—'
              : payments
                  .reduce((sum, item) => sum + item.amount, 0)
                  .toLocaleString('uz-UZ')}{' '}
            <span className="text-sm font-normal text-text-muted">so‘m</span>
          </strong>
          <small>Hali tasdiqlanmagan to‘lovlar</small>
        </div>
      </div>
      {message && (
        <p
          role="status"
          className="rounded-lg border border-success/20 bg-success/5 p-4 text-sm text-success"
        >
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="relative max-w-md">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
        />
        <input
          className="input-field pl-10 text-sm"
          placeholder="Ism, email yoki to‘lov ID…"
          aria-label="To‘lovlarni qidirish"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {loading ? (
        <div
          className="skeleton h-64 rounded-xl"
          role="status"
          aria-label="To‘lovlar yuklanmoqda"
        />
      ) : (
        !error && (
          <div className="card-glass overflow-hidden">
            {!filtered.length ? (
              <div className="py-16 text-center">
                <Check size={32} className="mx-auto mb-4 text-primary" />
                <h2 className="font-semibold">
                  {search
                    ? 'Mos to‘lov topilmadi'
                    : 'Barcha so‘rovlar ko‘rib chiqilgan'}
                </h2>
                <p className="mt-2 text-xs text-text-muted">
                  {search
                    ? 'Qidiruvni o‘zgartirib ko‘ring.'
                    : 'Yangi to‘lov so‘rovlari shu yerda paydo bo‘ladi.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border uppercase tracking-wide text-text-muted">
                      <th className="p-4">Foydalanuvchi</th>
                      <th className="p-4">Tarif</th>
                      <th className="p-4">Summa</th>
                      <th className="p-4">Sana</th>
                      <th className="p-4 text-right">Qaror</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((item) => (
                      <tr
                        key={item.id}
                        className="border-b border-border/60 last:border-0"
                      >
                        <td className="p-4">
                          <Link
                            href={`/admin/users?search=${encodeURIComponent(item.user.email)}`}
                            className="font-semibold hover:text-primary"
                          >
                            {item.user.username}
                          </Link>
                          <p className="mt-1 text-[10px] text-text-muted">
                            {item.user.email}
                          </p>
                          <p className="mt-1 font-mono text-[9px] text-text-muted">
                            {item.id}
                          </p>
                        </td>
                        <td className="whitespace-nowrap p-4">
                          {item.months === 0 ? 'Umrbod' : `${item.months} oy`}
                        </td>
                        <td className="whitespace-nowrap p-4 font-semibold">
                          {item.amount.toLocaleString('uz-UZ')} so‘m
                        </td>
                        <td className="whitespace-nowrap p-4 text-text-secondary">
                          {formatDate(item.createdAt)}
                        </td>
                        <td className="p-4">
                          <div className="flex justify-end gap-2">
                            <button
                              disabled={busy}
                              onClick={() => choose(item, 'approve')}
                              className="btn-primary !px-3 !py-2 text-xs"
                            >
                              Tasdiqlash
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => choose(item, 'reject')}
                              className="btn-ghost !px-3 !py-2 text-xs text-danger"
                            >
                              Rad etish
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )
      )}
      <p className="text-xs leading-relaxed text-text-muted">
        To‘lov cheki Telegram botda saqlanadi. Tasdiqlashdan oldin chekni
        tekshiring. Tasdiqlanganda tanlangan muddat uchun Premium avtomatik
        beriladi.
      </p>
      <Dialog.Root
        open={!!decision}
        onOpenChange={(value) => {
          if (!value && !busy) setDecision(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[70] bg-slate-950/40" />
          <Dialog.Content
            className="admin-workspace admin-payment-dialog fixed left-1/2 top-1/2 z-[71] w-[calc(100%_-_32px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-surface p-6 shadow-xl"
            onEscapeKeyDown={(event) => {
              if (busy) event.preventDefault();
            }}
            onPointerDownOutside={(event) => {
              if (busy) event.preventDefault();
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <Dialog.Title className="text-lg font-bold">
                {decision?.action === 'approve'
                  ? 'To‘lovni tasdiqlash'
                  : 'To‘lovni rad etish'}
              </Dialog.Title>
              <Dialog.Close disabled={busy} aria-label="Yopish" className="p-2">
                <X size={18} />
              </Dialog.Close>
            </div>
            <Dialog.Description className="my-4 text-sm leading-relaxed text-text-secondary">
              {decision?.payment.user.username} ·{' '}
              {decision?.payment.amount.toLocaleString('uz-UZ')} so‘m.{' '}
              {decision?.action === 'approve'
                ? 'Tasdiqlansa, foydalanuvchiga Premium beriladi.'
                : 'So‘rov rad etiladi va Premium berilmaydi.'}
            </Dialog.Description>
            {decision?.action === 'reject' && (
              <div className="mb-4">
                <label
                  htmlFor="reject-reason"
                  className="mb-2 block text-xs font-semibold"
                >
                  Rad etish sababi (ixtiyoriy)
                </label>
                <textarea
                  id="reject-reason"
                  maxLength={300}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  className="input-field min-h-24 text-sm"
                />
              </div>
            )}
            {decisionError && (
              <p role="alert" className="mb-4 text-sm text-danger">
                {decisionError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Dialog.Close disabled={busy} className="btn-ghost text-sm">
                Qaytish
              </Dialog.Close>
              <button
                disabled={busy}
                onClick={submit}
                className="btn-primary text-sm"
              >
                {busy
                  ? 'Saqlanmoqda…'
                  : decision?.action === 'approve'
                    ? 'Tasdiqlash'
                    : 'Rad etish'}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
