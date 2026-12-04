'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import { errorMessage } from '@/lib/api';

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user, isLoading, login, logout } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      setPassword('');
    } catch (err) {
      setError(
        errorMessage(
          err,
          'Kirish amalga oshmadi. Login va parolni tekshiring.',
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    setBusy(true);
    try {
      await logout();
    } catch {
      setError('Hisobdan chiqishda ulanish xatosi yuz berdi.');
    } finally {
      setBusy(false);
    }
  }

  if (isLoading)
    return (
      <div className="grid min-h-screen place-items-center" role="status">
        <span className="sr-only">Yuklanmoqda</span>
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  if (user?.role === 'ADMIN') return <>{children}</>;

  return (
    <div className="admin-login">
      <div className="admin-login-story">
        <Link href="/" className="admin-brand">
          <span className="admin-brand-icon">
            <ShieldCheck size={24} />
          </span>
          <span>
            KitsuGO <small>BOSHQARUV MARKAZI</small>
          </span>
        </Link>
        <div>
          <p className="admin-eyebrow">HAMMASI BIR JOYDA</p>
          <h1>
            Platformangiz.
            <br />
            Boshqaruv sizda.
          </h1>
          <p>
            Foydalanuvchilar, o‘quv materiallari va platforma faoliyatini yagona
            markazdan boshqaring.
          </p>
          <div className="admin-login-tags">
            <span>Foydalanuvchilar</span>
            <span>Kontent</span>
            <span>Tahlil</span>
          </div>
        </div>
        <span className="text-sm opacity-60">
          KitsuGO · Administrator ish maydoni
        </span>
      </div>
      <div className="admin-login-form">
        <div className="w-full max-w-sm">
          {user ? (
            <>
              <ShieldAlert className="mb-5 text-danger" size={36} />
              <h2 className="text-2xl font-bold">Admin huquqi kerak</h2>
              <p className="my-4 text-sm text-text-secondary">
                {user.username} hisobida bu sahifaga kirish huquqi yo‘q.
                Administrator hisobingiz bilan kiring.
              </p>
              <button
                onClick={signOut}
                disabled={busy}
                className="btn-primary w-full"
              >
                {busy ? 'Kutilmoqda…' : 'Boshqa hisob bilan kirish'}
              </button>
            </>
          ) : (
            <>
              <span className="admin-section-label">ADMINISTRATOR</span>
              <h2 className="mt-3 text-3xl font-bold tracking-tight">
                Xush kelibsiz
              </h2>
              <p className="mb-8 mt-3 text-sm text-text-secondary">
                Boshqaruv markaziga kirish uchun hisobingizni tasdiqlang.
              </p>
              <form onSubmit={signIn} className="space-y-5">
                <div>
                  <label
                    htmlFor="admin-login"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Login
                  </label>
                  <input
                    id="admin-login"
                    type="text"
                    autoCapitalize="none"
                    spellCheck={false}
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin"
                    className="input-field"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-password"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Parol
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={visible ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="input-field pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setVisible((v) => !v)}
                      aria-label={
                        visible ? 'Parolni yashirish' : 'Parolni ko‘rsatish'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-text-muted"
                    >
                      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <button
                  disabled={busy}
                  className="btn-primary flex w-full items-center justify-center gap-3"
                >
                  {busy ? 'Tekshirilmoqda…' : 'Boshqaruvga kirish'}
                  <ArrowRight size={16} />
                </button>
              </form>
            </>
          )}
          {error && (
            <p role="alert" className="mt-4 text-sm text-danger">
              {error}
            </p>
          )}
          <Link
            href="/"
            className="mt-8 inline-flex items-center gap-2 text-sm text-text-muted hover:text-primary"
          >
            <ArrowLeft size={15} /> Ilovaga qaytish
          </Link>
        </div>
      </div>
    </div>
  );
}
