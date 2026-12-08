'use client';

import React, { useCallback, useState, useEffect, useLayoutEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { NavBar } from './NavBar';
import { Footer } from './Footer';
import {
  BookOpen,
  Gamepad2,
  Trophy,
  User,
  MessageCircle,
  Wrench,
  LogOut,
  Settings,
  Flame,
  LayoutDashboard,
  Library,
  ChevronRight,
  Crown,
  GraduationCap,
  Plus,
  Coins,
  Clapperboard,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSiteName, useMaintenance } from '@/lib/siteConfig';
import { MaintenanceScreen } from './MaintenanceScreen';
import { ThemeToggleButton } from './ThemeToggle';
import { DashboardTour } from './DashboardTour';
import { MobileActionSheet } from './MobileActionSheet';
import { BrandMark } from '@/components/ui/BrandMark';
import { LeagueIcon } from '@/components/ui/LeagueIcon';
import { UserAvatar } from '@/components/profile/UserAvatar';
import { SESSION_HINT_KEY } from '@/lib/sessionHint';
import { NeedWordsDialog } from '@/components/games/NeedWordsDialog';
import SetupProfileModal from '@/components/auth/SetupProfileModal';
import { NEED_WORDS_EVENT } from '@/hooks/useGameSession';

/** Pages a visitor can read without an account — the ones worth indexing. */
const PUBLIC_EXACT = new Set(['/', '/premium', '/leaderboard', '/ai-terms', '/jlpt']);
const PUBLIC_PREFIXES = ['/dictionary', '/kanji', '/tools', '/jlpt/moji', '/jlpt/bunpou', '/jlpt/dokkai', '/jlpt/choukai'];
const isPublicPath = (pathname: string) =>
  PUBLIC_EXACT.has(pathname) || PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/** The sidebar's Kanji item: the 漢 glyph sized like the lucide icons around it. */
function KanjiNavIcon({ size = 17, className }: { size?: number | string; className?: string }) {
  const px = Number(size) || 17;
  return (
    <span
      aria-hidden="true"
      style={{ width: px, height: px, fontSize: px - 1 }}
      className={cn('inline-flex items-center justify-center font-kanji font-semibold leading-none', className)}
    >
      漢
    </span>
  );
}

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * The guest chrome. Rendered in the same place while auth loads and after,
 * so a visitor's page is not remounted (and does not refetch) when the
 * check comes back "signed out".
 */
function GuestLayout({ children, loading }: { children: React.ReactNode; loading: boolean }) {
  return (
    <>
      <div data-guest-shell className="contents">
        <NavBar />
        <main className="flex-1 pt-16">{children}</main>
        <Footer />
      </div>
      {loading && (
        <div data-session-spinner>
          <LoadingScreen />
        </div>
      )}
    </>
  );
}

function LoadingScreen() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background text-text-primary">
      <div className="relative">
        <div className="w-16 h-16 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        <span className="absolute inset-0 flex items-center justify-center"><BrandMark size={26} /></span>
      </div>
      <p className="text-text-secondary text-sm mt-4 font-semibold animate-pulse">
        Yuklanmoqda...
      </p>
    </div>
  );
}

export function AppLayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileActionsOpen, setMobileActionsOpen] = useState(false);
  const siteName = useSiteName();
  const maintenance = useMaintenance();

  const closeMobileActions = useCallback(() => setMobileActionsOpen(false), []);

  const [needWords, setNeedWords] = useState<string | null>(null);
  useEffect(() => {
    const show = (event: Event) => setNeedWords((event as CustomEvent<string>).detail || "O‘yin uchun kamida 4 ta saqlangan so‘z kerak. Lug‘atdan so‘z yoki mavzu saqlang.");
    window.addEventListener(NEED_WORDS_EVENT, show);
    return () => window.removeEventListener(NEED_WORDS_EVENT, show);
  }, []);

  // Keep the session hint in step with the answer, and drop the head script's
  // attribute before paint so the real layout is never hidden.
  useIsomorphicLayoutEffect(() => {
    if (isLoading) return;
    try {
      if (user) localStorage.setItem(SESSION_HINT_KEY, '1');
      else localStorage.removeItem(SESSION_HINT_KEY);
    } catch { /* storage blocked: the hint is only a nicety */ }
    document.documentElement.removeAttribute('data-session');
  }, [isLoading, user]);

  useEffect(() => {
    setMobileActionsOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    setProfileOpen(false);
    setMobileActionsOpen(false);
    await logout();
  };

  // While the sign-in check runs, public pages render their guest version
  // straight away — that HTML is what search engines and link previews read.
  // A returning learner (session hint set, see SESSION_HINT_SCRIPT) sees the
  // spinner instead, through CSS alone, so the server and first client render
  // stay identical.
  if (isLoading && isPublicPath(pathname)) {
    return <GuestLayout loading>{children}</GuestLayout>;
  }

  if (isLoading && pathname !== '/admin' && !pathname.startsWith('/admin/')) {
    return <LoadingScreen />;
  }

  // Login and signup are deliberately chrome-free: the navbar's own "Kirish /
  // Boshlash" buttons and the footer links are exits from the one flow the
  // page is trying to finish.
  const isAuthRoute = pathname.startsWith('/auth');
  const isOnboardingRoute = pathname.startsWith('/onboarding/');
  // The admin workspace provides its own navigation and sign-in screen.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return <main className="flex-1 min-h-screen">{children}</main>;
  }

  // ─── Maintenance gate ──────────────────────────────────────────────────────
  // Admins keep the whole app; everyone else gets the notice. The sign-in flow
  // stays reachable so an admin can still authenticate — the API allows the
  // auth routes through for the same reason.
  if (maintenance.on === true && user?.role !== 'ADMIN') {
    // The sign-in page keeps no chrome at all during maintenance — a signed-in
    // non-admin would otherwise still see the full sidebar behind the form,
    // with every link leading back to the notice.
    if (isAuthRoute) return <main className="flex-1">{children}</main>;
    return <MaintenanceScreen message={maintenance.message} />;
  }

  // The sign-in pages keep the same chrome-free tree after the sign-in
  // succeeds. Swapping in the sidebar layout here remounted the page, which
  // lost its "choose a name" modal and left a signed-in learner looking at
  // the login form until they clicked away. The pages themselves move a
  // signed-in learner on (see useLeaveAuthPageWhenSignedIn).
  if (isAuthRoute) {
    return <main className="flex-1">{children}</main>;
  }

  // A new account without a chosen name (Google, Apple or the Telegram bot
  // left a placeholder) sees only the "choose a name" screen — on every page,
  // after a reload too — until it picks one. The sign-in pages stay reachable.
  if (user?.googleProfilePending && !isAuthRoute) {
    return (
      <main className="min-h-screen bg-background">
        <SetupProfileModal onClose={() => {}} />
      </main>
    );
  }

  // First-run lessons and the product tour are focused flows. The learner sees
  // one action at a time, without the desktop sidebar, top header or mobile
  // bottom navigation competing for attention.
  if (isOnboardingRoute) {
    return <main className="flex-1 min-h-screen bg-background">{children}</main>;
  }

  // Guest Layout (unauthenticated)
  if (!isAuthenticated || !user) {
    if (isAuthRoute) {
      return <main className="flex-1">{children}</main>;
    }

    return <GuestLayout loading={false}>{children}</GuestLayout>;
  }

  // Authenticated Sidebar/Bottom-Nav Layout.
  // Profile and Premium deliberately sit outside this list — they are pinned
  // to the bottom of the sidebar rather than mixed into the main navigation.
  const navItems: { href: string; label: string; icon: React.ComponentType<{ size?: number | string; className?: string }>; isNew?: boolean }[] = [
    { href: '/', label: 'Bosh sahifa', icon: LayoutDashboard },
    { href: '/dictionary', label: "Lug‘at", icon: BookOpen },
    { href: '/kanji', label: 'Kanji', icon: KanjiNavIcon, isNew: true },
    { href: '/video', label: 'Video', icon: Clapperboard },
    { href: '/jlpt', label: 'JLPT tayyorgarlik', icon: GraduationCap },
    { href: '/library', label: "Shaxsiy lug‘atim", icon: Library },
    { href: '/games', label: "Mashqlar va o‘yinlar", icon: Gamepad2 },
    { href: '/chat', label: "AI suhbat", icon: MessageCircle },
    { href: '/leaderboard', label: 'Haftalik reyting', icon: Trophy },
    { href: '/tools', label: 'Uskunalar', icon: Wrench },
  ];

  const tourKeyByHref: Record<string, string> = {
    '/': 'dashboard',
    '/dictionary': 'dictionary',
    '/jlpt': 'jlpt',
    '/library': 'library',
    '/games': 'games',
    '/chat': 'chat',
    '/leaderboard': 'leaderboard',
    '/tools': 'tools',
    '/profile': 'profile',
  };

  /** Pinned to the sidebar footer — still needs a page title in the header. */
  const footerNavItems = [
    { href: '/profile', label: 'Profilim', icon: User },
    { href: '/premium', label: 'Premium', icon: Crown },
  ];

  const hidesMobileBottomNav = (
    (pathname.startsWith('/library/topics/') && pathname !== '/library/topics/new')
    || pathname.startsWith('/dictionary/topics/')
  );

  return (
    <div className="app-layout-shell min-h-screen bg-background text-text-primary flex">
      {/* ─── 1. Desktop Sidebar ────────────────────────────────────────── */}
      <aside className="hidden lg:flex flex-col fixed top-0 bottom-0 left-0 w-56 bg-surface border-r border-border/60 z-40">
        {/* Brand logo */}
        <div className="h-16 flex items-center px-6 border-b border-border/60">
          <Link href="/" className="flex items-center gap-2 group">
            <BrandMark size={28} className="group-hover:scale-110 transition-transform" />
            <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-primary to-diamond bg-clip-text text-transparent group-hover:opacity-90">
              {siteName}
            </span>
          </Link>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 py-6 px-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                data-tour={tourKeyByHref[item.href] ? `nav-${tourKeyByHref[item.href]}` : undefined}
                className={cn(
                  'flex items-center justify-between gap-1 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-all duration-200 group',
                  active
                    ? 'bg-primary/15 text-primary border border-primary/20 shadow-glow-sm'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface-2'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon size={17} className={cn('transition-transform group-hover:scale-110', active ? 'text-primary' : 'text-text-muted group-hover:text-text-primary')} />
                  <span className="truncate">{item.label}</span>
                  {item.isNew && !active && (
                    <span className="shrink-0 rounded-full bg-primary px-1.5 py-px text-[9px] font-extrabold text-on-primary">YANGI</span>
                  )}
                </div>
                {active && <ChevronRight size={14} className="text-primary" />}
              </Link>
            );
          })}

          {user.role === 'ADMIN' && (
            <Link
              href="/admin"
              className={cn(
                'flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-all duration-200 group',
                pathname.startsWith('/admin')
                  ? 'bg-accent/15 text-accent border border-accent/20 shadow-glow-accent'
                  : 'text-text-secondary hover:text-text-primary hover:bg-surface-2'
              )}
            >
              <Settings size={17} className="text-text-muted group-hover:text-text-primary shrink-0" />
              <span className="truncate">Admin paneli</span>
            </Link>
          )}
        </nav>

        {/* Footer of Sidebar */}
        <div className="p-4 border-t border-border/60 space-y-2">
          {/* Profile — pinned here rather than in the main nav list */}
          <Link
            href="/profile"
            data-tour="nav-profile"
            className={cn(
              'flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-all duration-200 group',
              pathname.startsWith('/profile')
                ? 'bg-primary/15 text-primary'
                : 'text-text-secondary hover:text-text-primary hover:bg-surface-2',
            )}
          >
            <User
              size={18}
              className={cn(
                'transition-transform group-hover:scale-110',
                pathname.startsWith('/profile') ? 'text-primary' : 'text-text-muted group-hover:text-text-primary',
              )}
            />
            <span className="truncate">Profilim</span>
          </Link>

          {/* Premium — the one call-to-action in the sidebar, so it carries
              the accent gradient instead of the muted nav styling. Already
              subscribed users get a plain status link instead of a pitch. */}
          <Link
            href="/premium"
            className={cn(
              'flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-[13px] font-bold transition-all duration-200',
              user.entitlements?.isPremium
                ? 'bg-accent/15 text-accent border border-accent/30 hover:bg-accent/20'
                : 'bg-accent-gradient text-white hover:shadow-glow-accent active:scale-[0.98]',
            )}
          >
            <Crown size={16} />
            <span>{user.entitlements?.isPremium ? 'Premium faol' : 'Premium olish'}</span>
          </Link>

          {/* User profile preview */}
          <div className="flex items-center gap-3 p-2 rounded-xl bg-surface-2/40">
            <UserAvatar
              username={user.username}
              avatarUrl={user.avatarUrl}
              className="w-9 h-9 shrink-0 rounded-full bg-primary/25 border border-primary/40"
              textClassName="text-primary text-sm"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-text-primary truncate flex items-center gap-1.5">
                {user.username}
                {user.entitlements?.isPremium && (
                  <Crown size={11} className="text-accent shrink-0" aria-label="Premium" />
                )}
              </p>
              <p className="text-[10px] text-text-muted truncate capitalize">
                <LeagueIcon league={user.profile?.league ?? 'BRONZE'} size={10} />{' '}
                {{
                  BRONZE: 'Bronza',
                  SILVER: 'Kumush',
                  GOLD: 'Oltin',
                  PLATINUM: 'Platina',
                  DIAMOND: 'Olmos',
                }[user.profile?.league ?? 'BRONZE'] ?? (user.profile?.league ?? 'BRONZE')} ligasi
              </p>
            </div>
            <ThemeToggleButton className="shrink-0 p-1.5" size={16} />
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold text-danger hover:bg-danger/10 transition-colors"
          >
            <LogOut size={16} />
            <span>Chiqish</span>
          </button>
        </div>
      </aside>

      {/* ─── 2. Main Page Layout (Header + Content) ────────────────────────── */}
      <div className={cn(
        'app-content-column flex-1 flex flex-col lg:pl-56 min-w-0 lg:pb-0',
        hidesMobileBottomNav ? 'pb-0' : 'pb-16',
      )}>
        
        {/* Top Header */}
        <header className={cn(
          'fixed top-0 right-0 left-0 lg:left-56 h-16 bg-background/80 backdrop-blur-xl border-b border-border/60 z-30 items-center justify-between px-4 sm:px-6',
          pathname === '/' ? 'flex' : 'hidden lg:flex',
        )}>
          {/* Mobile Logo / Page Title */}
          <div className="flex items-center gap-3">
            <Link href="/" className="lg:hidden flex items-center gap-1.5 group">
              <BrandMark size={24} />
              <span className="font-black text-base bg-gradient-to-r from-primary to-diamond bg-clip-text text-transparent">
                {siteName}
              </span>
            </Link>
            
            {/* Page title on Desktop */}
            <span className="hidden lg:inline text-xs font-bold bg-surface-2 border border-border/40 text-text-muted px-2.5 py-1 rounded-full uppercase tracking-wider">
              {pathname === '/'
                ? 'Bosh sahifa'
                : [...navItems, ...footerNavItems].find((i) => pathname.startsWith(i.href) && i.href !== '/')?.label ||
                  (pathname.startsWith('/admin') ? 'Admin paneli' : 'Ilova')}
            </span>
          </div>

          {/* Stats & Profile Dropdown */}
          <div className="flex items-center gap-2">
            {/* Streak */}
            <div className="stat-pill">
              <Flame
                size={14}
                className={cn(
                  'transition-colors',
                  (user.profile?.streak ?? 0) > 0 ? 'text-orange-400 animate-pulse-glow' : 'text-text-muted'
                )}
              />
              <span className="text-text-primary font-bold">{user.profile?.streak ?? 0}</span>
            </div>

            {/* Coins */}
            <div className="stat-pill hidden sm:flex">
              <Coins size={14} className="text-accent" />
              <span className="text-text-primary font-bold">
                {(user.profile?.coins ?? 0).toLocaleString()}
              </span>
            </div>

            {/* Avatar Dropdown */}
            <div className="relative">
              <button
                onClick={() => setProfileOpen((v) => !v)}
                aria-label="Profil menyusi"
                className="rounded-full hover:ring-2 hover:ring-primary/50 transition cursor-pointer"
              >
                <UserAvatar
                  username={user.username}
                  avatarUrl={user.avatarUrl}
                  className="w-8 h-8 rounded-full bg-primary/20 border border-primary/40"
                  textClassName="text-primary text-xs"
                />
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 top-full mt-2 w-52 z-50 card-glass border border-border/80 animate-slide-in">
                    <div className="flex items-start justify-between gap-2 px-4 py-3 border-b border-border/50">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-text-primary truncate">{user.username}</p>
                        <p className="text-xs text-text-muted truncate">{user.email}</p>
                      </div>
                      <ThemeToggleButton className="-mr-1 shrink-0 border border-border" />
                    </div>
                    <div className="py-1">
                      <Link
                        href="/profile"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-text-secondary hover:text-text-primary hover:bg-surface-2 transition-colors"
                      >
                        <User size={14} /> Mening profilim
                      </Link>
                      {user.role === 'ADMIN' && (
                        <Link
                          href="/admin"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-text-secondary hover:text-text-primary hover:bg-surface-2 transition-colors"
                        >
                          <Settings size={14} /> Admin paneli
                        </Link>
                      )}
                      <button
                        onClick={handleLogout}
                        className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm text-danger hover:bg-danger/10 transition-colors border-t border-border/40 mt-1"
                      >
                        <LogOut size={14} /> Chiqish
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Content Body */}
        <main className={cn(
          'flex-1 px-4 sm:px-6 md:px-8',
          pathname === '/' ? 'pt-16' : 'pt-0 lg:pt-16',
        )}>
          {children}
        </main>
      </div>

      {/* ─── 3. Mobile Bottom Navigation Bar ────────────────────────── */}
      <nav className={cn(
        'mobile-bottom-navigation lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[calc(69px+env(safe-area-inset-bottom))] grid-cols-5 items-start border-t border-border/60 bg-surface/95 px-1 pt-1.5 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl',
        hidesMobileBottomNav ? 'hidden' : 'grid',
      )}>
        {[
          { href: '/', label: 'Bosh', icon: LayoutDashboard },
          { href: '/dictionary', label: "Lug‘at", icon: BookOpen },
        ].map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              data-tour={tourKeyByHref[item.href] ? `nav-${tourKeyByHref[item.href]}` : undefined}
              className={cn(
                'flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10px] font-bold transition-colors',
                active ? 'text-primary' : 'text-text-secondary',
              )}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={20} className={cn('transition-transform', active && 'scale-110')} />
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          aria-label="Tezkor amal"
          aria-expanded={mobileActionsOpen}
          onClick={() => setMobileActionsOpen(true)}
          className="relative mx-auto -mt-8 grid h-[58px] w-[58px] place-items-center rounded-full border-[5px] border-background bg-primary text-white shadow-[0_8px_18px_rgba(136,154,63,0.28)] transition-transform active:scale-95"
        >
          <Plus size={28} strokeWidth={2.6} />
        </button>

        {[
          { href: '/games', label: "O‘yinlar", icon: Gamepad2 },
          { href: '/library', label: "Lug‘atlarim", icon: Library },
        ].map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              data-tour={tourKeyByHref[item.href] ? `nav-${tourKeyByHref[item.href]}` : undefined}
              className={cn(
                'flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10px] font-bold transition-colors',
                active ? 'text-primary' : 'text-text-secondary',
              )}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={20} className={cn('transition-transform', active && 'scale-110')} />
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <MobileActionSheet open={mobileActionsOpen} onClose={closeMobileActions} />
      {needWords && <NeedWordsDialog message={needWords} onClose={() => setNeedWords(null)} />}

      {pathname === '/' && <DashboardTour />}
    </div>
  );
}
