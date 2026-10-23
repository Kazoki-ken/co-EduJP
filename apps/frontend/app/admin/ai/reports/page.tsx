'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Save, Search } from 'lucide-react';
import api from '@/lib/api';
import { aiError } from '@/lib/ai';

type UsageUser = {
  id: string;
  username: string;
  tokenLimit: number | null;
  adultAt: string | null;
  repliesToday: number;
  tokensUsed: number;
  cost: number;
};
type Usage = {
  data: UsageUser[];
  page: number;
  count: number;
  total: {
    _count: number;
    _sum: {
      inputTokens: number | null;
      outputTokens: number | null;
      totalTokens: number | null;
      cost: number | null;
      ttsTokens: number | null;
      ttsCost: number | null;
    };
  };
};

export default function AiReportsPage() {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const request = useRef(0);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      const id = ++request.current;
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get<Usage>('/ai/admin/usage', {
          params: { q: search, page },
          signal,
        });
        if (id !== request.current || signal?.aborted) return;
        const lastPage = Math.max(1, Math.ceil(data.count / 25));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setUsage(data);
      } catch (err) {
        if (id === request.current && !signal?.aborted) setError(aiError(err));
      } finally {
        if (id === request.current && !signal?.aborted) setLoading(false);
      }
    },
    [page, search],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const totals = usage?.total;
  const cards = totals
    ? [
        ['Javoblar', totals._count.toLocaleString('uz-UZ')],
        [
          'Kirish tokenlari',
          (totals._sum.inputTokens ?? 0).toLocaleString('uz-UZ'),
        ],
        [
          'Jami tokenlar',
          (totals._sum.totalTokens ?? 0).toLocaleString('uz-UZ'),
        ],
        ['Taxminiy xarajat', `$${(totals._sum.cost ?? 0).toFixed(4)}`],
        ['TTS tokenlari', (totals._sum.ttsTokens ?? 0).toLocaleString('uz-UZ')],
        ['TTS xarajati', `$${(totals._sum.ttsCost ?? 0).toFixed(4)}`],
      ]
    : [];

  return (
    <div className="space-y-6">
      <header className="admin-page-heading">
        <div>
          <span className="admin-section-label">AI BOSHQARUVI</span>
          <h1 className="mt-2">Hisobot va individual limitlar</h1>
          <p>
            AI foydalanish hisoboti va har bir foydalanuvchining token limiti.
          </p>
        </div>
        <button
          className="btn-ghost flex items-center gap-2 text-xs"
          disabled={loading}
          onClick={() => void load()}
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />{' '}
          Yangilash
        </button>
      </header>
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm text-danger"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-xl border border-success/20 bg-success/5 p-4 text-sm text-success"
        >
          {notice}
        </p>
      )}
      <section
        aria-label="AI foydalanish ko‘rsatkichlari"
        className="grid grid-cols-2 gap-3 lg:grid-cols-3"
      >
        {loading && !usage
          ? Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="skeleton h-24 rounded-xl" />
            ))
          : cards.map(([label, value]) => (
              <div className="admin-panel" key={label}>
                <p className="text-xs text-text-muted">{label}</p>
                <p className="mt-2 text-xl font-bold">{value}</p>
              </div>
            ))}
      </section>
      <section
        className="card-glass space-y-5 p-4 sm:p-6"
        aria-label="Foydalanuvchi token limitlari"
      >
        <p className="text-xs leading-relaxed text-text-muted">
          Joriy saqlangan hisob davri. Token limiti: bo‘sh = standart, 0 =
          cheksiz. Suhbatni o‘chirish foydalanish hisobini tozalamaydi.
        </p>
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setSearch(query.trim());
            setNotice('');
          }}
        >
          <div className="relative min-w-0 flex-1">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
            />
            <input
              className="input-field pl-9 text-sm"
              aria-label="Foydalanuvchi nomi bo‘yicha qidirish"
              placeholder="Foydalanuvchi nomi bo‘yicha qidirish"
              maxLength={80}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <button className="btn-ghost text-sm">Qidirish</button>
        </form>
        {loading && (
          <p role="status" className="text-xs text-text-muted">
            Hisobot yuklanmoqda…
          </p>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-text-muted">
              <tr>
                <th className="p-3">Foydalanuvchi</th>
                <th className="p-3">Bugun</th>
                <th className="p-3">Tokenlar</th>
                <th className="p-3">Xarajat</th>
                <th className="whitespace-nowrap p-3">18+ rozilik</th>
                <th className="p-3">Token limiti</th>
              </tr>
            </thead>
            <tbody>
              {usage?.data.map((user) => (
                <UserRow
                  key={user.id}
                  user={user}
                  onSaved={async () => {
                    setNotice(`${user.username} uchun token limiti saqlandi.`);
                    await load();
                  }}
                  onError={setError}
                />
              ))}
              {!loading && usage?.data.length === 0 && (
                <tr>
                  <td className="p-8 text-center text-text-muted" colSpan={6}>
                    Foydalanuvchi topilmadi.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-border pt-4 text-xs">
          <button
            disabled={loading || page === 1}
            onClick={() => setPage((p) => p - 1)}
            className="btn-ghost !px-3 !py-2"
          >
            ← Oldingi
          </button>
          <span>
            {page} / {Math.max(1, Math.ceil((usage?.count ?? 0) / 25))}
          </span>
          <button
            disabled={loading || page * 25 >= (usage?.count ?? 0)}
            onClick={() => setPage((p) => p + 1)}
            className="btn-ghost !px-3 !py-2"
          >
            Keyingi →
          </button>
        </div>
      </section>
    </div>
  );
}

function UserRow({
  user,
  onSaved,
  onError,
}: {
  user: UsageUser;
  onSaved: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [value, setValue] = useState(user.tokenLimit?.toString() ?? '');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setValue(user.tokenLimit?.toString() ?? '');
  }, [user.tokenLimit]);
  return (
    <tr className="border-t border-border">
      <td className="p-3 font-medium">{user.username}</td>
      <td className="p-3">{user.repliesToday}</td>
      <td className="p-3">{user.tokensUsed.toLocaleString('uz-UZ')}</td>
      <td className="p-3">${user.cost.toFixed(4)}</td>
      <td className="whitespace-nowrap p-3">
        {user.adultAt
          ? new Date(user.adultAt).toLocaleDateString('uz-UZ')
          : 'Yo‘q'}
      </td>
      <td className="p-3">
        <form
          className="flex items-center gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            setBusy(true);
            onError('');
            try {
              await api.put(`/ai/admin/users/${user.id}/limit`, {
                tokenLimit: value.trim() ? Number(value) : null,
              });
              await onSaved();
            } catch (err) {
              onError(aiError(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <input
            aria-label={`${user.username} token limiti`}
            type="number"
            min="0"
            max="100000000"
            step="1"
            placeholder="Standart"
            value={value}
            disabled={busy}
            onChange={(event) => setValue(event.target.value)}
            className="input-field !w-28 text-sm"
          />
          <button
            disabled={busy}
            aria-label={`${user.username} limitini saqlash`}
            title="Limitni saqlash"
            className="rounded-lg p-2 text-primary hover:bg-primary/10"
          >
            <Save size={16} />
          </button>
        </form>
      </td>
    </tr>
  );
}
