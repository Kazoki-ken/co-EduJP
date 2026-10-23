'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronRight, Menu, Search, X, ArrowUpRight } from 'lucide-react';
import { AdminNav } from './AdminNav';
import { ADMIN_NAV, getAdminSection } from './navigation';
import { useAuth } from '@/context/AuthContext';

export function AdminWorkspace({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const section = getAdminSection(pathname);
  const results = ADMIN_NAV.filter((item) =>
    `${item.label} ${item.description} ${item.keywords}`
      .toLocaleLowerCase('uz')
      .includes(query.trim().toLocaleLowerCase('uz')),
  );

  useEffect(() => {
    setOpen(false);
    setQuery('');
  }, [pathname]);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === 'Escape' && !event.defaultPrevented) {
        if (open) {
          setOpen(false);
          menuButton.current?.focus();
        }
        if (query) {
          setQuery('');
          searchRef.current?.focus();
        }
      }
    };
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  }, [open, query]);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const sidebar = document.getElementById('admin-navigation');
    const focusable = () =>
      Array.from(
        sidebar?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled])',
        ) ?? [],
      ).filter((el) => el.getClientRects().length > 0);
    const focusFrame = requestAnimationFrame(() => focusable()[0]?.focus());
    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = focusable();
      const first = items[0],
        last = items[items.length - 1];
      if (!sidebar?.contains(document.activeElement)) {
        event.preventDefault();
        first?.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', trap);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', trap);
    };
  }, [open]);

  async function signOut() {
    setBusy(true);
    setError('');
    try {
      await logout();
    } catch {
      setError('Chiqishda ulanish xatosi yuz berdi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-frame">
      <a className="admin-skip-link" href="#admin-content">
        Asosiy tarkibga o‘tish
      </a>
      <AdminNav
        open={open}
        onClose={() => {
          setOpen(false);
          menuButton.current?.focus();
        }}
        onLogout={signOut}
        busy={busy}
      />
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="flex min-w-0 items-center gap-3">
            <button
              ref={menuButton}
              className="admin-menu-button"
              aria-label="Menyuni ochish"
              aria-expanded={open}
              aria-controls="admin-navigation"
              onClick={() => setOpen((v) => !v)}
            >
              <Menu size={22} />
            </button>
            <div className="admin-breadcrumb">
              <Link href="/admin">Boshqaruv</Link>
              <ChevronRight size={13} />
              <span>{section?.label ?? 'Batafsil'}</span>
            </div>
          </div>
          <div className="admin-global-search">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (query.trim()) {
                  router.push(
                    `/admin/users?search=${encodeURIComponent(query.trim())}`,
                  );
                  setQuery('');
                }
              }}
            >
              <Search size={16} />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Bo‘lim yoki foydalanuvchini qidirish"
                placeholder="Bo‘lim yoki foydalanuvchi…"
              />
              <kbd>Ctrl K</kbd>
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Qidiruvni tozalash"
                >
                  <X size={14} />
                </button>
              )}
            </form>
            {query.trim() && (
              <>
                <button
                  className="admin-search-dismiss"
                  aria-label="Qidiruvni yopish"
                  onClick={() => setQuery('')}
                />
                <div className="admin-search-results">
                  <p>BO‘LIMLAR</p>
                  {results.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setQuery('')}
                    >
                      <item.icon size={17} />
                      <span>
                        {item.label}
                        <small>{item.description}</small>
                      </span>
                      <ChevronRight size={14} />
                    </Link>
                  ))}
                  {!results.length && (
                    <span className="block px-3 py-2 text-sm text-text-muted">
                      Mos bo‘lim topilmadi.
                    </span>
                  )}
                  <Link
                    href={`/admin/users?search=${encodeURIComponent(query.trim())}`}
                    onClick={() => setQuery('')}
                  >
                    <Search size={17} />
                    <span>
                      “{query}” foydalanuvchisini qidirish
                      <small>Ism yoki email bo‘yicha</small>
                    </span>
                    <ArrowUpRight size={14} />
                  </Link>
                </div>
              </>
            )}
          </div>
          <span className="admin-topbar-badge">ADMIN</span>
        </header>
        {error && (
          <div className="px-6 pt-3 text-sm text-danger" role="alert">
            {error}
          </div>
        )}
        <main id="admin-content" className="admin-content" tabIndex={-1}>
          {children}
        </main>
        <footer className="admin-bottom">
          <span>KitsuGO · Boshqaruv markazi</span>
          <Link href="/">
            Ilovaga o‘tish <ArrowUpRight size={12} />
          </Link>
        </footer>
      </div>
    </div>
  );
}
