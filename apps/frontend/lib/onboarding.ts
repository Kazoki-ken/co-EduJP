import api from '@/lib/api';

export type OnboardingAnswers = Record<string, string[]>;

export interface OnboardingPayload {
  goal: string;
  level: string;
  dailyMinutes: 5 | 10 | 20 | 30;
  blocker: string;
  learningStyles: string[];
  referralSource: string;
}

const STORAGE_KEY = 'vocabjp_pending_onboarding_v1';

export const toOnboardingPayload = (answers: OnboardingAnswers): OnboardingPayload | null => {
  const dailyMinutes = Number(answers.time?.[0]);
  const payload = {
    goal: answers.goal?.[0],
    level: answers.level?.[0],
    dailyMinutes,
    blocker: answers.blocker?.[0],
    learningStyles: answers.style ?? [],
    referralSource: answers.source?.[0],
  };

  if (
    !payload.goal || !payload.level || ![5, 10, 20, 30].includes(dailyMinutes)
    || !payload.blocker || payload.learningStyles.length === 0 || !payload.referralSource
  ) return null;

  return payload as OnboardingPayload;
};

export const storePendingOnboarding = (answers: OnboardingAnswers): void => {
  if (typeof window === 'undefined') return;
  const payload = toOnboardingPayload(answers);
  if (payload) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
};

export const clearPendingOnboarding = (): void => {
  if (typeof window !== 'undefined') window.localStorage.removeItem(STORAGE_KEY);
};

export const syncPendingOnboarding = async (): Promise<boolean> => {
  if (typeof window === 'undefined') return false;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return false;

  try {
    const payload = JSON.parse(raw) as OnboardingPayload;
    await api.put('/auth/onboarding', payload);
    clearPendingOnboarding();
    return true;
  } catch {
    // Keep it for the next authenticated page load; registration must not fail
    // just because the analytics/profile write had a temporary network error.
    return false;
  }
};
