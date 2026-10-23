'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Gamepad2,
  RefreshCw,
  Tag,
  Upload,
  Users,
  GraduationCap,
  BarChart3,
  Bookmark,
  Coins,
  Zap,
  TrendingUp,
} from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { LeagueIcon } from '@/components/ui/LeagueIcon';

interface PlatformStats {
  totals: {
    users: number;
    words: number;
    books: number;
    topics: number;
    completedGameSessions: number;
    savedWords: number;
    newUsersThisWeek: number;
  };
  leagueDistribution: { league: string; count: number }[];
  currentWeek: {
    gamesPlayed: number;
    coinsEarned: number;
    xpEarned: number;
    wordsLearned: number;
  };
}
interface RecentUser {
  id: string;
  username: string;
  email: string;
  createdAt: string;
  role: string;
}
const number = (value: number) => value.toLocaleString('uz-UZ');
const quickActions = [
  {
    href: '/admin/users',
    title: 'Foydalanuvchi topish',
    description: 'Hisob, ruxsatlar va Premium',
    icon: Users,
  },
  {
    href: '/admin/upload',
    title: 'So‘zlarni yuklash',
    description: 'CSV yoki Excel orqali import',
    icon: Upload,
  },
  {
    href: '/admin/topics',
    title: 'Mavzularni tartiblash',
    description: 'Kitoblar va dars materiallari',
    icon: Tag,
  },
  {
    href: '/admin/jlpt',
    title: 'JLPT testlari',
    description: 'Savollar va imtihonlar',
    icon: GraduationCap,
  },
];

export default function AdminDashboard() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [recent, setRecent] = useState<RecentUser[]>([]);
  const [recentError, setRecentError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState<Date | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setRecentError(false);
    const [summary, users] = await Promise.allSettled([
      api.get<PlatformStats>('/admin/stats'),
      api.get<{ data: RecentUser[] }>('/admin/users', {
        params: { page: 1, limit: 5 },
      }),
    ]);
    if (summary.status === 'fulfilled') {
      setStats(summary.value.data);
      setUpdated(new Date());
    } else
      setError(
        errorMessage(
          summary.reason,
          'Statistikani yuklab bo‘lmadi. Qayta urinib ko‘ring.',
        ),
      );
    if (users.status === 'fulfilled') setRecent(users.value.data.data);
    else setRecentError(true);
    setLoading(false);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const cards = stats
    ? [
        {
          label: 'Foydalanuvchilar',
          value: stats.totals.users,
          note: `+${number(stats.totals.newUsersThisWeek)} so‘nggi 7 kunda`,
          icon: Users,
          href: '/admin/users',
        },
        {
          label: 'So‘zlar bazasi',
          value: stats.totals.words,
          note: `${number(stats.totals.books)} ta kitobda`,
          icon: BookOpen,
          href: '/admin/words',
        },
        {
          label: 'O‘quv mavzulari',
          value: stats.totals.topics,
          note: 'Barcha kitob va mavzular',
          icon: Tag,
          href: '/admin/topics',
        },
        {
          label: 'Yakunlangan o‘yinlar',
          value: stats.totals.completedGameSessions,
          note: `${number(stats.currentWeek.gamesPlayed)} ta shu haftada`,
          icon: Gamepad2,
          href: '/admin/analytics',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="admin-page-heading">
        <div>
          <span className="admin-section-label">BOSHQARUV MARKAZI</span>
          <h1 className="mt-2">Umumiy ko‘rinish</h1>
          <p>Platformadagi muhim raqamlar va kundalik ishlar — bir sahifada.</p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="btn-ghost flex items-center gap-2 text-xs"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />{' '}
          Yangilash
        </button>
      </div>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm text-danger"
        >
          {error}
        </div>
      )}
      {loading && !stats ? (
        <div
          className="admin-stat-grid"
          role="status"
          aria-label="Statistika yuklanmoqda"
        >
          {Array.from({ length: 4 }, (_, i) => (
            <div className="skeleton h-40 rounded-xl" key={i} />
          ))}
        </div>
      ) : (
        stats && (
          <>
            <div className="admin-stat-grid">
              {cards.map((card) => (
                <Link
                  key={card.label}
                  href={card.href}
                  className="admin-stat transition-colors hover:border-primary/40"
                >
                  <div className="admin-stat-top">
                    <span>{card.label}</span>
                    <span className="admin-stat-icon">
                      <card.icon size={17} />
                    </span>
                  </div>
                  <strong>{number(card.value)}</strong>
                  <small>{card.note}</small>
                </Link>
              ))}
            </div>
            <div className="admin-dashboard-columns">
              <section className="admin-panel">
                <div className="admin-panel-title">
                  <h2>Bu haftadagi faollik</h2>
                  <span className="text-[10px] text-text-muted">
                    Joriy hafta
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-7">
                  {[
                    {
                      label: 'O‘rganilgan so‘zlar',
                      value: stats.currentWeek.wordsLearned,
                      icon: TrendingUp,
                    },
                    {
                      label: 'O‘ynalgan o‘yinlar',
                      value: stats.currentWeek.gamesPlayed,
                      icon: Gamepad2,
                    },
                    {
                      label: 'Yig‘ilgan XP',
                      value: stats.currentWeek.xpEarned,
                      icon: Zap,
                    },
                    {
                      label: 'Yig‘ilgan tangalar',
                      value: stats.currentWeek.coinsEarned,
                      icon: Coins,
                    },
                  ].map((item) => (
                    <div key={item.label}>
                      <div className="mb-2 flex items-center gap-2 text-text-muted">
                        <item.icon size={14} />
                        <span className="text-[11px]">{item.label}</span>
                      </div>
                      <strong className="text-2xl font-bold tracking-tight">
                        {number(item.value)}
                      </strong>
                    </div>
                  ))}
                </div>
                <div className="mt-6 flex items-center gap-2 border-t border-border pt-4 text-[11px] text-text-muted">
                  <Bookmark size={13} /> Jami {number(stats.totals.savedWords)}{' '}
                  ta so‘z saqlangan
                </div>
              </section>
              <section className="admin-panel">
                <div className="admin-panel-title">
                  <h2>Ligalar taqsimoti</h2>
                  <BarChart3 size={16} className="text-text-muted" />
                </div>
                {stats.leagueDistribution.length ? (
                  <div className="space-y-4">
                    {stats.leagueDistribution.map((item) => {
                      const total = stats.leagueDistribution.reduce(
                        (sum, league) => sum + league.count,
                        0,
                      );
                      const percent = total ? (item.count / total) * 100 : 0;
                      return (
                        <div key={item.league}>
                          <div className="mb-1.5 flex items-center justify-between text-[11px]">
                            <span className="inline-flex items-center gap-2 text-text-secondary">
                              <LeagueIcon league={item.league} size={13} />
                              {(
                                {
                                  BRONZE: 'Bronza',
                                  SILVER: 'Kumush',
                                  GOLD: 'Oltin',
                                  PLATINUM: 'Platina',
                                  DIAMOND: 'Olmos',
                                } as Record<string, string>
                              )[item.league] ?? item.league}
                            </span>
                            <span className="font-semibold">
                              {number(item.count)}{' '}
                              <span className="ml-1 font-normal text-text-muted">
                                {Math.round(percent)}%
                              </span>
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-text-muted">
                    Hali liga ma’lumotlari yo‘q.
                  </p>
                )}
              </section>
            </div>
          </>
        )
      )}
      <section className="admin-panel">
        <div className="admin-panel-title">
          <h2>Tezkor amallar</h2>
          <span className="text-[10px] text-text-muted">
            Kundalik boshqaruv
          </span>
        </div>
        <div className="admin-quick-grid">
          {quickActions.map((action) => (
            <Link
              className="admin-quick-link"
              href={action.href}
              key={action.href}
            >
              <action.icon size={20} />
              <span>
                {action.title}
                <small>{action.description}</small>
              </span>
              <ArrowUpRight size={15} />
            </Link>
          ))}
        </div>
      </section>
      <section className="admin-panel">
        <div className="admin-panel-title">
          <h2>Yangi foydalanuvchilar</h2>
          <Link href="/admin/users">
            Barchasini ko‘rish <ArrowRight size={13} />
          </Link>
        </div>
        {recentError ? (
          <p className="text-sm text-danger">
            Foydalanuvchilar yuklanmadi. Yangilash tugmasi bilan qayta urinib
            ko‘ring.
          </p>
        ) : recent.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[10px] uppercase tracking-wider text-text-muted">
                  <th className="p-3">Foydalanuvchi</th>
                  <th className="p-3">Ro‘yxatdan o‘tgan</th>
                  <th className="p-3">Rol</th>
                  <th className="p-3">
                    <span className="sr-only">Ochish</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {recent.map((user) => (
                  <tr
                    key={user.id}
                    className="border-b border-border/60 last:border-0"
                  >
                    <td className="p-3">
                      <Link
                        href={`/admin/users?search=${encodeURIComponent(user.email)}`}
                        className="flex items-center gap-3"
                      >
                        <span className="admin-avatar">
                          {user.username.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="font-semibold">
                          {user.username}
                          <small className="mt-1 block font-normal text-text-muted">
                            {user.email}
                          </small>
                        </span>
                      </Link>
                    </td>
                    <td className="p-3 text-text-secondary">
                      {formatDate(user.createdAt)}
                    </td>
                    <td className="p-3">
                      <span className="rounded-md bg-surface-2 px-2 py-1 text-[10px] text-text-secondary">
                        {user.role === 'ADMIN' ? 'Admin' : 'O‘quvchi'}
                      </span>
                    </td>
                    <td className="p-3">
                      <Link
                        href={`/admin/users?search=${encodeURIComponent(user.email)}`}
                        aria-label={`${user.username} tafsilotlari`}
                        className="inline-flex p-2 text-primary"
                      >
                        <ArrowUpRight size={15} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-text-muted">
            {loading ? 'Yuklanmoqda…' : 'Hozircha foydalanuvchilar yo‘q.'}
          </p>
        )}
      </section>
      {updated && (
        <p className="text-right text-[10px] text-text-muted">
          Oxirgi yangilanish:{' '}
          {updated.toLocaleTimeString('uz-UZ', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
      )}
    </div>
  );
}
