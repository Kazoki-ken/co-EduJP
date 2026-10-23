import type { AuthUser } from './auth';

/** The auth screen and protected-route fallback must agree after sign-up. */
export function accountEntryRoute(user: AuthUser) {
  if (user.googleProfilePending) return '/complete-google-profile' as const;

  const profile = user.profile;
  // A completed lesson takes precedence, including accounts that skipped the quiz.
  if (profile?.firstLessonCompletedAt) return '/(tabs)' as const;
  if (profile?.onboardingCompletedAt === null) return '/onboarding' as const;
  if (profile?.onboardingCompletedAt && profile.firstLessonCompletedAt === null) {
    return '/first-lesson' as const;
  }
  // Older API responses may omit these fields. Do not infer unfinished work.
  return '/(tabs)' as const;
}
