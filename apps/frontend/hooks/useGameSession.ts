'use client';

import { useState, useCallback } from 'react';
import api, { errorMessage, isQuotaError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { GameSession, GameType } from '@/lib/types';

/** What GET /games/session plays. Kanji fields apply only with source "kanji". */
export interface GameSessionOptions {
  gameType: GameType;
  topicId?: string;
  bookId?: string;
  limit?: number;
  dueOnly?: boolean;
  source?: 'words' | 'kanji';
  /** Kanji set: saved (default) | due | level | category. */
  set?: string;
  /** N5…N1 or a category id, for set=level / category. */
  value?: string;
  kanjiMode?: 'meaning' | 'reading';
}

interface UseGameSessionResult {
  session:     GameSession | null;
  isLoading:   boolean;
  error:       string | null;
  /** True when the failure was a spent daily allowance (HTTP 402), not a real error. */
  quotaExceeded: boolean;
  fetchSession: (opts: GameSessionOptions) => Promise<GameSession | null>;
  reset: () => void;
}

/** Fired with the server's message when a game needs more saved words. */
export const NEED_WORDS_EVENT = 'kitsugo:need-words';

export function useGameSession(): UseGameSessionResult {
  const { refreshUser } = useAuth();
  const [session,   setSession]   = useState<GameSession | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error,     setError]     = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const fetchSession = useCallback(async (opts: GameSessionOptions): Promise<GameSession | null> => {
    setIsLoading(true);
    setError(null);
    setQuotaExceeded(false);
    try {
      const { data } = await api.get<GameSession>('/games/session', {
        params: {
          type:    opts.gameType,
          limit:   opts.limit ?? 15,
          ...(opts.topicId && { topicId: opts.topicId }),
          ...(opts.bookId  && { bookId:  opts.bookId  }),
          ...(opts.dueOnly && { dueOnly: true          }),
          ...(opts.source === 'kanji' && {
            source: 'kanji',
            set: opts.set ?? 'saved',
            ...(opts.value && { value: opts.value }),
            ...(opts.kanjiMode && { kanjiMode: opts.kanjiMode }),
          }),
        },
      });
      setSession(data);
      // Ordinary sessions spend the daily allowance when they are created,
      // so refresh the shared entitlement counter immediately.
      await refreshUser();
      return data;
    } catch (err: unknown) {
      // Too few saved words is a normal first-day state: a dialog explains it
      // (see NeedWordsDialog in the app shell) instead of a red error line.
      if ((err as { response?: { data?: { code?: string } } })?.response?.data?.code === 'NOT_ENOUGH_WORDS') {
        window.dispatchEvent(new CustomEvent(NEED_WORDS_EVENT, { detail: errorMessage(err, '') }));
        return null;
      }
      const quotaError = isQuotaError(err);
      setQuotaExceeded(quotaError);
      if (quotaError) await refreshUser();
      setError(
        errorMessage(err, opts.source === 'kanji'
          ? 'O‘yinni boshlab bo‘lmadi. Bu to‘plamda kanji borligini tekshiring.'
          : 'Sessiyani boshlab bo‘lmadi. Saqlangan so‘zlaringiz borligini tekshiring.'),
      );
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [refreshUser]);

  const reset = useCallback(() => {
    setSession(null);
    setError(null);
    setQuotaExceeded(false);
  }, []);

  return { session, isLoading, error, quotaExceeded, fetchSession, reset };
}
