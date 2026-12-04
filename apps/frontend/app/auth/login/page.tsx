'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { useGoogleLogin } from '@react-oauth/google';
import { Lock, ArrowRight, Loader2, AlertCircle, Phone, Send, UserRound } from 'lucide-react';
import SetupProfileModal from '@/components/auth/SetupProfileModal';
import { useLeaveAuthPageWhenSignedIn } from '@/hooks/useLeaveAuthPageWhenSignedIn';
import api from '@/lib/api';
import { BrandMark } from '@/components/ui/BrandMark';
import { LegalConsent, hasAcceptedLegal } from '@/components/auth/LegalConsent';

// ─── Custom Google Button using useGoogleLogin popup ──────────────────────────

const GoogleIcon = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" className="shrink-0" aria-hidden>
    <path fill="#ACBE61" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
    <path fill="#A0B54B" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
  </svg>
);

// ─── Login Page ───────────────────────────────────────────────────────────────

export default function LoginPage() {
  // LOGIN is a username + password form for staff and store review accounts;
  // everyone else signs in with a phone (Telegram) or Google.
  const [authMode, setAuthMode] = useState<'PHONE' | 'LOGIN'>('PHONE');

  const [legalAccepted, setLegalAccepted] = useState(false);
  useEffect(() => { if (hasAcceptedLegal()) setLegalAccepted(true); }, []);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Phone form
  const [phone, setPhone] = useState('+998');
  const [phoneToken, setPhoneToken] = useState<string | null>(null);
  const [botUsername, setBotUsername] = useState<string>('');
  const [isPolling, setIsPolling] = useState(false);
  const [showPasswordInput, setShowPasswordInput] = useState(false);
  /** The Telegram wait screen is for a password reset, not a sign-up. */
  const [resetting, setResetting] = useState(false);

  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  useLeaveAuthPageWhenSignedIn(showModal, setShowModal);
  
  const { login, googleLogin, needsUsername, setTokensAndUser } = useAuth();
  const router = useRouter();
  const prevNeedsUsername = useRef(needsUsername);
  const pollingInterval = useRef<NodeJS.Timeout | null>(null);

  // Watch for needsUsername: false → true after Google/Phone login
  useEffect(() => {
    if (!prevNeedsUsername.current && needsUsername) {
      setShowModal(true);
    }
    prevNeedsUsername.current = needsUsername;
  }, [needsUsername]);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingInterval.current) clearInterval(pollingInterval.current);
    };
  }, []);

  const startPolling = (token: string) => {
    setIsPolling(true);
    pollingInterval.current = setInterval(async () => {
      try {
        const res = await api.get(`/auth/phone/status/${token}`);
        if (res.data.status === 'VERIFIED') {
          if (pollingInterval.current) clearInterval(pollingInterval.current);
          setIsPolling(false);
          setTokensAndUser(res.data.accessToken, res.data.user, res.data.isNewUser);
          if (res.data.user?.googleProfilePending) {
            setShowModal(true);
          } else {
            router.push('/');
          }
        }
      } catch (err: any) {
        if (err.response?.status === 400 || err.response?.status === 404) {
          if (pollingInterval.current) clearInterval(pollingInterval.current);
          setIsPolling(false);
          setError(err.response?.data?.error || "Xatolik yuz berdi");
          setPhoneToken(null);
        }
      }
    }, 3000);
  };

  const needsConsent = () => {
    if (legalAccepted) return false;
    setError('Davom etish uchun Foydalanish shartlari va Maxfiylik siyosatiga rozilik bering.');
    return true;
  };

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (needsConsent()) return;
    setIsLoading(true);
    try {
      if (showPasswordInput) {
        await login(phone, password);
        router.push('/');
      } else {
        const checkRes = await api.post('/auth/phone/check', { phone });
        if (checkRes.data.exists) {
          // A known number signs in through the Telegram bot — no password.
          const { data } = await api.post('/auth/phone/start', { phone });
          setBotUsername(String(data.botUsername).replace(/^@/, ''));
          setPhoneToken(data.token);
          setResetting(false);
          startPolling(data.token);
        } else {
          setError("Bunday foydalanuvchi mavjud emas. Iltimos, ro'yxatdan o'ting.");
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.error || "Xatolik yuz berdi");
    } finally {
      setIsLoading(false);
    }
  };

  // Forgotten password: the bot confirms the number and takes a new password,
  // then the polling below signs the learner in.
  const handleForgotPassword = async () => {
    setError('');
    setIsLoading(true);
    try {
      const { data } = await api.post('/auth/phone/reset/start', { phone });
      setBotUsername(String(data.botUsername).replace(/^@/, ''));
      setPhoneToken(data.token);
      setResetting(true);
      startPolling(data.token);
      window.open(`https://t.me/${String(data.botUsername).replace(/^@/, '')}?start=${data.token}`, '_blank', 'noopener');
    } catch (err: any) {
      setError(err.response?.data?.error || "Xatolik yuz berdi");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (needsConsent()) return;
    setIsLoading(true);
    try {
      await login(username.trim(), password);
      router.push('/');
    } catch (err: any) {
      setError(err.response?.data?.error || "Kirish muvaffaqiyatsiz tugadi. Iltimos, ma'lumotlaringizni tekshiring.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      setGoogleLoading(true);
      setError('');
      try {
        const { needsUsername: needsName } = await googleLogin(undefined, tokenResponse.access_token);
        if (needsName) {
          setShowModal(true);
        } else {
          router.push('/');
        }
      } catch (err: any) {
        setError(err.response?.data?.error || 'Google bilan kirishda xato yuz berdi.');
      } finally {
        setGoogleLoading(false);
      }
    },
    onError: () => {
      setError('Google bilan kirishda xato yuz berdi.');
      setGoogleLoading(false);
    },
  });

  const handleModalClose = () => {
    setShowModal(false);
    router.push('/');
  };

  return (
    <>
      <div className="min-h-screen flex flex-col items-center justify-center p-4 py-12">
        {/* Background ambient effects */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10">
          <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-primary/12 rounded-full blur-[120px]" />
          <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-accent/10 rounded-full blur-[100px]" />
        </div>

        {/* The app chrome is hidden on /auth, so the way back home lives here. */}
        <Link href="/" className="flex items-center gap-2 mb-8 group">
          <BrandMark size={24} />
          <span className="font-black text-text-primary group-hover:text-primary transition-colors">
            {'Bosh sahifa'}
          </span>
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md card-glass p-8"
        >
          <div className="text-center mb-8">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', bounce: 0.5 }}
              className="w-16 h-16 bg-primary/20 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-primary/30 shadow-glow-sm"
            >
              <BrandMark size={40} />
            </motion.div>
            <h1 className="text-2xl font-extrabold text-text-primary mb-2">Xush kelibsiz</h1>
            <p className="text-text-muted text-sm">{"Lug'at boyligingizni oshirishda davom etish uchun tizimga kiring"}</p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mb-6 p-4 bg-danger/10 border border-danger/30 rounded-xl flex items-start gap-3 text-danger"
            >
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <p className="text-sm">{error}</p>
            </motion.div>
          )}

          {/* Signing in (Google can also create an account) means accepting the
              terms and the privacy policy; ticked once per document version. */}
          <div className="mb-5">
            <LegalConsent id="login-legal-consent" checked={legalAccepted} onChange={(value) => { setLegalAccepted(value); if (value) setError(''); }} />
          </div>

          {/* Google first — one tap for anyone who signed up that way. */}
          <button
            type="button"
            id="google-signin-btn"
            onClick={() => { if (needsConsent()) return; setGoogleLoading(true); handleGoogleLogin(); }}
            disabled={googleLoading}
            className="w-full flex items-center justify-center gap-3 py-3.5 px-5 rounded-xl
                       border border-border bg-surface-2/60 hover:bg-surface-2
                       hover:border-primary/40 transition-all duration-200
                       disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.99]"
          >
            {googleLoading ? (
              <Loader2 className="animate-spin text-text-muted" size={20} />
            ) : (
              <GoogleIcon />
            )}
            <span className="text-sm font-bold text-text-primary">
              {googleLoading ? 'Yuklanmoqda...' : 'Google bilan kirish'}
            </span>
          </button>

          <div className="flex items-center gap-3 my-6">
            <div className="flex-1 h-px bg-border" />
            <span className="text-text-muted text-xs">yoki</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          {authMode === 'PHONE' ? (
            !phoneToken ? (
              <form onSubmit={handlePhoneSubmit} className="space-y-5">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-text-secondary pl-1">Telefon raqam</label>
                  <div className="relative group">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-primary transition-colors" size={18} />
                    <input
                      id="login-phone"
                      type="tel"
                      required
                      disabled={showPasswordInput}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="input-field pl-10 py-3 disabled:opacity-60"
                      placeholder="+998 90 123 45 67"
                    />
                  </div>
                </div>

                {showPasswordInput && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-1.5"
                  >
                    <label className="text-sm font-medium text-text-secondary pl-1">Parol</label>
                    <div className="relative group">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-primary transition-colors" size={18} />
                      <input
                        id="login-phone-password"
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="input-field pl-10 py-3"
                        placeholder="••••••••"
                      />
                    </div>
                  </motion.div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-primary w-full py-3.5 flex items-center justify-center gap-2 mt-2 group shadow-glow-md"
                >
                  {isLoading ? (
                    <Loader2 className="animate-spin" size={20} />
                  ) : showPasswordInput ? (
                    <>
                      Tizimga kirish
                      <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                    </>
                  ) : (
                    <>
                      Davom etish
                      <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </button>

                {showPasswordInput && (
                  <button
                    type="button"
                    onClick={() => void handleForgotPassword()}
                    disabled={isLoading}
                    className="text-sm font-semibold text-primary hover:text-primary-hover transition-colors block mx-auto"
                  >
                    Parolni unutdingizmi?
                  </button>
                )}

                {showPasswordInput && (
                  <button
                    type="button"
                    onClick={() => { setShowPasswordInput(false); setPassword(''); setError(''); }}
                    className="text-xs text-text-muted hover:text-primary transition-colors mt-2 block mx-auto"
                  >
                    Raqamni o'zgartirish
                  </button>
                )}
              </form>
            ) : (
              <div className="space-y-5 text-center">
                <div className="p-4 bg-primary/10 rounded-xl border border-primary/20">
                  <p className="text-sm text-text-secondary mb-2">Raqamingiz:</p>
                  <p className="text-xl font-bold tracking-wider text-text-primary">{phone}</p>
                </div>
                
                <p className="text-sm text-text-muted">
                  {resetting
                    ? "Telegram botda raqamingizni tasdiqlang va yangi parol yozing. Keyin shu yerda avtomatik kirasiz."
                    : "Tizimga kirish uchun Telegram botimizga o'ting va raqamingizni tasdiqlang."}
                </p>

                <a
                  href={`https://t.me/${botUsername}?start=${phoneToken}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary w-full py-3.5 flex items-center justify-center gap-2 mt-2 group shadow-glow-md"
                >
                  <Send size={18} />
                  Telegramga o'tish
                </a>

                {isPolling && (
                  <div className="flex items-center justify-center gap-2 text-sm text-text-muted mt-4">
                    <Loader2 className="animate-spin" size={16} />
                    Botdagi tasdiq kutilmoqda...
                  </div>
                )}
                
                <button
                  onClick={() => {
                    if (pollingInterval.current) clearInterval(pollingInterval.current);
                    setIsPolling(false); setPhoneToken(null); setResetting(false); setShowPasswordInput(false); setPassword('');
                  }}
                  className="text-xs text-text-muted hover:text-primary transition-colors mt-4 block mx-auto"
                >
                  Raqamni o'zgartirish
                </button>
              </div>
            )
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-text-secondary pl-1">Login</label>
                <div className="relative group">
                  <UserRound className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-primary transition-colors" size={18} />
                  <input
                    id="login-username"
                    type="text"
                    required
                    autoCapitalize="none"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="input-field pl-10 py-3"
                    placeholder="Foydalanuvchi nomi"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-text-secondary pl-1">Parol</label>
                <div className="relative group">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-primary transition-colors" size={18} />
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field pl-10 py-3"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <button
                type="submit"
                id="login-submit-btn"
                disabled={isLoading}
                className="btn-primary w-full py-3.5 flex items-center justify-center gap-2 mt-2 group shadow-glow-md"
              >
                {isLoading ? (
                  <Loader2 className="animate-spin" size={20} />
                ) : (
                  <>
                    Tizimga kirish
                    <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={() => { setAuthMode(authMode === 'PHONE' ? 'LOGIN' : 'PHONE'); setError(''); setPassword(''); setShowPasswordInput(false); }}
            className="text-xs font-semibold text-text-muted hover:text-primary transition-colors mt-6 block mx-auto"
          >
            {authMode === 'PHONE' ? 'Login bilan kirish' : 'Telefon bilan kirish'}
          </button>

          <p className="text-center text-sm text-text-muted mt-6">
            <span className="block text-xs mb-3">Yangi qurilmada kirish avvalgi qurilmadagi sessiyani yakunlaydi.</span>
            {"Hisobingiz yo'qmi?"}{' '}
            <Link href="/auth/register" className="text-primary font-bold hover:text-primary-hover transition-colors">
              {"Ro'yxatdan o'tish"}
            </Link>
          </p>
        </motion.div>
      </div>

      {/* Setup Profile Modal */}
      <AnimatePresence>
        {showModal && <SetupProfileModal onClose={handleModalClose} />}
      </AnimatePresence>
    </>
  );
}
