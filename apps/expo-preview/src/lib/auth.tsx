import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, api, clearTokens, jsonBody, onSessionEnded, refreshAccessToken, saveTokens, storedRefreshToken, type AuthTokens } from './api';
import { markWelcomeSeen } from './welcome';
import { clearGoogleSignIn } from './google-signin';
import { AppState } from 'react-native';
import type { AppleProof } from './apple-signin';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  profileGifEnabled?: boolean;
  role: 'USER' | 'ADMIN';
  profile?: {
    streak: number; coins: number; xp: number; league: string;
    dailyTestCount?: number; dailyMatchCount?: number; dailyWriteCount?: number;
    onboardingCompletedAt?: string | null;
    firstLessonCompletedAt?: string | null;
  } | null;
  _count?: { savedWords: number; badges: number };
  tier?: string;
  hasPassword?: boolean;
  hasAppleLogin?: boolean;
  googleProfilePending?: boolean;
  /** featuresOpen: Premium-only features are usable (Premium, or the server's "Tekin davr"). */
  entitlements?: { isPremium?: boolean; featuresOpen?: boolean; limits?: { dailyAiMessages?: number | null } };
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  connectionError: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  googleLogin: (idToken: string) => Promise<boolean>;
  appleLogin: (proof: AppleProof) => Promise<boolean>;
  completePhoneLogin: (tokens: AuthTokens, user: AuthUser) => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfileImages: (images: { avatarUrl: string | null; coverUrl: string | null }) => void;
  retryRestore: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const authEpoch = useRef(0);
  /** When the profile (streak, coins, limits) was last loaded from /auth/me. */
  const userFetchedAt = useRef(0);
  useEffect(() => onSessionEnded(() => { authEpoch.current++; setUser(null); setConnectionError(null); setLoading(false); }), []);
  useEffect(() => {
    if (!user?.id) return;
    let checking = false;
    const check = async () => {
      if (checking || AppState.currentState === 'background') return;
      checking = true;
      try { await api('/auth/session'); } catch { /* 401 handling clears the session; offline does not. */ }
      finally { checking = false; }
    };
    // A phone left on the home screen for days kept showing the old streak:
    // returning to the app only checked the session. Reload the profile too
    // once it is more than five minutes old.
    const refreshIfStale = async () => {
      if (Date.now() - userFetchedAt.current < 5 * 60 * 1000) return;
      const epoch = authEpoch.current;
      try {
        const result = await api<{ user: AuthUser }>('/auth/me');
        if (epoch === authEpoch.current) { setUser(result.user); userFetchedAt.current = Date.now(); }
      } catch { /* offline: keep what is shown */ }
    };
    const timer = setInterval(() => { void check(); }, 10_000);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') { void check(); void refreshIfStale(); } });
    return () => { clearInterval(timer); subscription.remove(); };
  }, [user?.id]);

  const restore = useCallback(async () => {
    const epoch = ++authEpoch.current;
    setLoading(true);
    setConnectionError(null);
    try {
      if (!await storedRefreshToken()) { if (epoch === authEpoch.current) setUser(null); return; }
      const token = await refreshAccessToken();
      if (!token) { if (epoch === authEpoch.current) setUser(null); return; }
      const result = await api<{ user: AuthUser }>('/auth/me');
      if (epoch !== authEpoch.current) return;
      setUser(result.user);
      userFetchedAt.current = Date.now();
      void markWelcomeSeen();
    } catch (error) {
      if (epoch !== authEpoch.current) return;
      // Offline or a server fault (5xx) says nothing about the account: keep
      // the session and offer a retry instead of showing the sign-in screen.
      if (error instanceof ApiError && (error.status === 0 || error.status >= 500)) {
        setConnectionError(error.status === 0 ? error.message : 'Server vaqtincha javob bermayapti. Birozdan keyin qayta urinib ko‘ring.');
      }
      else setUser(null);
    } finally {
      if (epoch === authEpoch.current) setLoading(false);
    }
  }, []);

  useEffect(() => { void restore(); }, [restore]);

  const acceptAuth = useCallback(async (tokens: AuthTokens, nextUser: AuthUser) => {
    const epoch = ++authEpoch.current;
    await saveTokens(tokens);
    if (epoch !== authEpoch.current) return;
    setConnectionError(null);
    setLoading(false);
    setUser(nextUser);
    userFetchedAt.current = Date.now();
    void markWelcomeSeen();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api<AuthTokens & { user: AuthUser }>('/auth/login', jsonBody({ email, password }), false);
    await acceptAuth(result, result.user);
  }, [acceptAuth]);

  const register = useCallback(async (username: string, email: string, password: string) => {
    const result = await api<AuthTokens & { user: AuthUser }>('/auth/register', jsonBody({ username, email, password }), false);
    await acceptAuth(result, result.user);
  }, [acceptAuth]);


  const googleLogin = useCallback(async (idToken: string) => {
    const result = await api<AuthTokens & { user: AuthUser; isNewUser: boolean; needsUsername?: boolean }>('/auth/google', jsonBody({ idToken }), false);
    const pending = result.user.googleProfilePending ?? result.needsUsername ?? result.isNewUser;
    await acceptAuth(result, { ...result.user, googleProfilePending: pending });
    return pending;
  }, [acceptAuth]);

  const refreshUser = useCallback(async () => {
    const epoch = authEpoch.current;
    const result = await api<{ user: AuthUser }>('/auth/me');
    if (epoch === authEpoch.current) { setUser(result.user); userFetchedAt.current = Date.now(); }
  }, []);

  const appleLogin = useCallback(async (proof: AppleProof) => {
    const result = await api<AuthTokens & { user: AuthUser; needsUsername: boolean }>('/auth/apple', { ...jsonBody(proof), timeoutMs: 60000 }, false);
    await acceptAuth(result, result.user);
    return result.needsUsername;
  }, [acceptAuth]);

  const updateProfileImages = useCallback((images: { avatarUrl: string | null; coverUrl: string | null }) => {
    setUser(current => current ? { ...current, ...images } : null);
  }, []);

  const logout = useCallback(async () => {
    const epoch = ++authEpoch.current;
    const refreshToken = await storedRefreshToken();
    try {
      if (refreshToken) await api('/auth/logout', jsonBody({ refreshToken }), false);
    } catch {
      // A local sign-out still needs to work while the development API is offline.
    } finally {
      if (epoch === authEpoch.current) {
        await clearGoogleSignIn().catch(() => {});
        if (epoch === authEpoch.current) {
          await clearTokens();
          if (epoch === authEpoch.current) { setUser(null); setLoading(false); }
        }
      }
    }
  }, []);

  const value = useMemo(() => ({
    user, loading, connectionError, login, register, googleLogin, appleLogin,
    completePhoneLogin: acceptAuth, refreshUser, updateProfileImages, retryRestore: restore, logout,
  }), [user, loading, connectionError, login, register, googleLogin, appleLogin, acceptAuth, refreshUser, updateProfileImages, restore, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('AuthProvider topilmadi');
  return context;
}
