'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, LogOut, ShieldCheck, X } from 'lucide-react';
import { ADMIN_NAV, getAdminSection } from './navigation';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

export function AdminNav({
  open,
  onClose,
  onLogout,
  busy,
}: {
  open: boolean;
  onClose: () => void;
  onLogout: () => void;
  busy: boolean;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const active = getAdminSection(pathname);
  return (
    <>
      {open && (
        <button
          className="admin-nav-backdrop"
          onClick={onClose}
          aria-label="Menyuni yopish"
        />
      )}
      <aside
        id="admin-navigation"
        className={cn('admin-sidebar', open && 'is-open')}
        role={open ? 'dialog' : undefined}
        aria-modal={open ? true : undefined}
        aria-label="Boshqaruv menyusi"
      >
        <div className="admin-sidebar-brand">
          <Link href="/admin" onClick={onClose} className="admin-brand">
            <span className="admin-brand-icon">
              <ShieldCheck size={22} />
            </span>
            <span>
              KitsuGO <small>BOSHQARUV MARKAZI</small>
            </span>
          </Link>
          <button
            className="admin-mobile-close"
            onClick={onClose}
            aria-label="Menyuni yopish"
          >
            <X size={20} />
          </button>
        </div>
        <nav className="admin-nav-list">
          {['ASOSIY', 'O‘QUV MATERIALLARI', 'DARSLAR', 'TIZIM'].map((group) => (
            <div key={group} className="admin-nav-group">
              <p>{group}</p>
              {ADMIN_NAV.filter((item) => item.group === group).map(
                ({ href, label, icon: Icon, parent }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={onClose}
                    aria-current={active?.href === href ? 'page' : undefined}
                    className={cn(
                      'admin-nav-link',
                      parent &&
                        '!ml-3 !gap-2 border-l border-border !rounded-l-none !text-[11px]',
                      active?.href === href && 'active',
                    )}
                  >
                    <Icon
                      size={parent ? 15 : 18}
                      strokeWidth={1.8}
                      className="shrink-0"
                    />
                    <span className={parent ? 'leading-relaxed' : undefined}>
                      {label}
                    </span>
                    {active?.href === href && (
                      <span className="admin-active-dot" />
                    )}
                  </Link>
                ),
              )}
            </div>
          ))}
        </nav>
        <div className="admin-sidebar-footer">
          <Link href="/" className="admin-back-link">
            O‘quvchi ilovasini ochish
            <ArrowUpRight size={16} />
          </Link>
          <div className="admin-account">
            <span className="admin-avatar">
              {user?.username.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <strong>{user?.username}</strong>
              <small>Administrator</small>
            </div>
            <button
              onClick={onLogout}
              disabled={busy}
              title="Hisobdan chiqish"
              aria-label="Hisobdan chiqish"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
