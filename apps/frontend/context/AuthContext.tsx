'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import api, { setAccessToken, getAccessToken, SESSION_ENDED_EVENT } from '@/lib/api';
import type { Entitlements, Tier } from '@/lib/types';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface UserProfile {
  streak: number;
  coins: number;
  xp: number;
  league: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM' | 'DIAMOND';
  lastLoginDate: string | null;
  /**
   * Per-day game counters. The backend resets these when the local day rolls
   * over (streak.service), so unlike lifetime totals they can drive genuinely
   * daily goals on the dashboard.
   */
  dailyTestCount?: number;
  dailyMatchCount?: number;
  dailyWriteCount?: number;
  lastGameDate?: string | null;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: 'USER' | 'ADMIN';
  createdAt: string;
  profile: UserProfile | null;
  _count: { savedWords: number; badges: number };
  /** Subscription tier, recomputed server-side on every /me — never from the token. */
  tier?: Tier;
  premiumUntil?: string | null;
  /** Tier limits and today's usage, so the shell knows both on first paint. */
  entitlements?: Entitlements;
  hasPassword: boolean;
  /** Uploaded photo/cover (`/api/profile/media/…`) or a Google picture. */
  avatarUrl?: string | null;
  coverUrl?: string | null;
  /**
   * Signed up through Google, Apple or the Telegram bot and has not chosen a
   * name yet (it is still a placeholder). Nothing else opens until they do.
   */
  googleProfilePending?: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  /** Shorthand for `user?.entitlements?.isPremium`. */
  isPremium: boolean;
  entitlements: Entitlements | null;
  needsUsername: boolean;
  pendingGoogleToken: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  /** isNewUser: the account was made just now. needsUsername: it still has a placeholder name. */
  googleLogin: (idToken?: string, accessToken?: string) => Promise<{ isNewUser: boolean; needsUsername: boolean }>;
  setUsername: (username: string) => Promise<void>;
  setPassword: (password: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setTokensAndUser: (newAccessToken: string, newUser: AuthUser, isNew: boolean) => void;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [needsUsername, setNeedsUsername] = useState(false);
  const [pendingGoogleToken, setPendingGoogleToken] = useState<string | null>(null);
  // Prevent double-init in React StrictMode
  const initialised = useRef(false);
  /** When the profile (streak, coins, limits) was last loaded from /auth/me. */
  const userFetchedAt = useRef(0);
  const authEpoch = useRef(0);
  useEffect(() => {
    const ended = () => { authEpoch.current++; setUser(null); setNeedsUsername(false); setPendingGoogleToken(null); setIsLoading(false); };
    window.addEventListener(SESSION_ENDED_EVENT, ended);
    return () => window.removeEventListener(SESSION_ENDED_EVENT, ended);
  }, []);
  useEffect(() => {
    if (!user?.id) return;
    let checking = false;
    const check = async () => {
      if (checking || document.visibilityState === 'hidden') return;
      checking = true;
      try { await api.get('/auth/session'); } catch { /* Session errors dispatch SESSION_ENDED_EVENT. */ }
      finally { checking = false; }
    };
    // A tab left open for days kept showing yesterday's streak; coming back to
    // it reloads the profile once it is more than five minutes old.
    const refreshIfStale = async () => {
      if (document.visibilityState === 'hidden' || Date.now() - userFetchedAt.current < 5 * 60 * 1000) return;
      const epoch = authEpoch.current;
      try {
        const { data } = await api.get<{ user: AuthUser }>('/auth/me');
        if (epoch === authEpoch.current) { setUser(data.user); userFetchedAt.current = Date.now(); }
      } catch { /* session errors are handled by the check above */ }
    };
    const onFocus = () => { void check(); void refreshIfStale(); };
    const timer = setInterval(() => { void check(); }, 10_000);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => { clearInterval(timer); window.removeEventListener('focus', onFocus); document.removeEventListener('visibilitychange', onFocus); };
  }, [user?.id]);

  // ── Fetch current user from /auth/me ────────────────────────────────────
  const fetchMe = useCallback(async (): Promise<void> => {
    const epoch = authEpoch.current;
    try {
      const { data } = await api.get<{ user: AuthUser }>('/auth/me');
      if (epoch === authEpoch.current) { setUser(data.user); userFetchedAt.current = Date.now(); }
    } catch {
      if (epoch === authEpoch.current) setUser(null);
    }
  }, []);

  // ── Silent refresh on mount ──────────────────────────────────────────────
  // On page load, try to get a new access token from the httpOnly refresh
  // cookie, then fetch /me. If the cookie has expired, user stays null.
  useEffect(() => {
    if (initialised.current) return;
    initialised.current = true;

    const init = async () => {
      const epoch = authEpoch.current;
      try {
        // The probe header makes a guest's "no session" a quiet 200 instead of a 401.
        const { data } = await api.post<{ accessToken: string | null }>('/auth/refresh', undefined, {
          headers: { 'X-Auth-Probe': '1' },
        });
        if (epoch !== authEpoch.current) return;
        if (!data.accessToken) {
          setUser(null);
          return;
        }
        setAccessToken(data.accessToken);
        await fetchMe();
      } catch {
        // No valid refresh cookie — user is logged out
        if (epoch === authEpoch.current) setUser(null);
      } finally {
        setIsLoading(false);
      }
    };

    init();
  }, [fetchMe]);

  // ── Login ────────────────────────────────────────────────────────────────
  const login = useCallback(
    async (email: string, password: string): Promise<void> => {
      const epoch = ++authEpoch.current;
      const { data } = await api.post<{
        accessToken: string;
        user: AuthUser;
      }>('/auth/login', { email, password });

      if (epoch !== authEpoch.current) return;
      setAccessToken(data.accessToken);
      setUser(data.user);
    },
    [],
  );

  // ── Register ─────────────────────────────────────────────────────────────
  const register = useCallback(
    async (username: string, email: string, password: string): Promise<void> => {
      const epoch = ++authEpoch.current;
      const { data } = await api.post<{
        accessToken: string;
        user: AuthUser;
      }>('/auth/register', { username, email, password });

      if (epoch !== authEpoch.current) return;
      setAccessToken(data.accessToken);
      setUser(data.user);
    },
    [],
  );

  // ── Google Login ─────────────────────────────────────────────────────────
  const googleLogin = useCallback(async (idToken?: string, accessToken?: string): Promise<{ isNewUser: boolean; needsUsername: boolean }> => {
    const epoch = ++authEpoch.current;
    const { data } = await api.post<{
      accessToken?: string;
      user?: AuthUser;
      isNewUser?: boolean;
      needsUsername?: boolean;
    }>('/auth/google', { idToken, accessToken });

    const none = { isNewUser: false, needsUsername: false };
    if (epoch !== authEpoch.current || !data.accessToken || !data.user) return none;
    // The server names new accounts itself; only an account it could not
    // name still carries the pending flag and gets the "choose a name" modal.
    const needs = Boolean(data.user.googleProfilePending ?? data.needsUsername);
    setAccessToken(data.accessToken);
    setUser(data.user);
    setNeedsUsername(needs);
    return { isNewUser: Boolean(data.isNewUser), needsUsername: needs };
  }, []);

  // ── Phone Login (External Update) ────────────────────────────────────────
  const setTokensAndUser = useCallback((newAccessToken: string, newUser: AuthUser, isNew: boolean) => {
    authEpoch.current++;
    setAccessToken(newAccessToken);
    setUser(newUser);
    if (isNew && newUser.googleProfilePending) {
      setNeedsUsername(true);
    }
  }, []);

  // ── Set Username (after Google login) ────────────────────────────────────
  const setUsername = useCallback(async (username: string): Promise<void> => {
    const { data } = await api.patch<{
      message: string;
      user: AuthUser;
    }>('/auth/set-username', { username });
    setUser(data.user);        // username ni yangilash
    setNeedsUsername(false);   // setup modal yopiladi
    setPendingGoogleToken(null);
  }, []);

  // ── Set Password (after Google login, optional) ──────────────────────
  const setPassword = useCallback(async (password: string): Promise<void> => {
    const { data } = await api.patch<{ user: AuthUser }>('/auth/set-password', { password });
    setUser(data.user);
  }, []);

  const changePassword = useCallback(async (
    currentPassword: string,
    newPassword: string,
  ): Promise<void> => {
    const { data } = await api.patch<{ user: AuthUser }>('/auth/change-password', {
      currentPassword,
      newPassword,
    });
    setUser(data.user);
  }, []);

  // ── Logout ───────────────────────────────────────────────────────────────
  const logout = useCallback(async (): Promise<void> => {
    const epoch = ++authEpoch.current;
    try {
      await api.post('/auth/logout');
    } finally {
      if (epoch === authEpoch.current) { setAccessToken(null); setUser(null); setNeedsUsername(false); setPendingGoogleToken(null); }
    }
  }, []);

  // ── Refresh user data (call after profile updates) ───────────────────────
  const refreshUser = useCallback(async (): Promise<void> => {
    if (getAccessToken()) await fetchMe();
  }, [fetchMe]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        isPremium: user?.entitlements?.isPremium ?? false,
        entitlements: user?.entitlements ?? null,
        needsUsername,
        pendingGoogleToken,
        login,
        register,
        googleLogin,
        setUsername,
        setPassword,
        changePassword,
        logout,
        refreshUser,
        setTokensAndUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
