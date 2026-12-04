export interface PremiumLimits {
  dailyGames: number | null;
  dailyAiMessages: number | null;
  maxTopics: number | null;
  maxWordsPerTopic: number | null;
  maxSavedWords: number | null;
  dailyTts: number | null;
  canShare: boolean;
}
export type PremiumPlanId = 'monthly' | 'yearly' | 'lifetime';
export interface PremiumPlans {
  prices: Record<PremiumPlanId, number>;
  tiers: { FREE: { limits: PremiumLimits }; PREMIUM: { limits: PremiumLimits } };
}
export interface PremiumEntitlement {
  isPremium: boolean;
  premiumUntil: string | null;
  limits: PremiumLimits;
  usage: { gamesToday: number; aiMessagesToday: number; ttsToday: number; topics: number; savedWords: number };
}
export interface PremiumCheckout {
  id: string;
  plan: PremiumPlanId;
  amount: number;
  deepLink: string;
  expiresAt: string;
}
export const premiumPlanNames: Record<PremiumPlanId, string> = { monthly: '1 oy', yearly: '1 yil', lifetime: 'Umrbod' };
export const premiumPlanIds: PremiumPlanId[] = ['monthly', 'yearly', 'lifetime'];
export const formatSom = (amount: number) => new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 0 }).format(amount);
export const formatLimit = (limit: number | null) => limit === null ? 'Cheksiz' : formatSom(limit);
export function annualSavings(prices: PremiumPlans['prices']) {
  return prices.monthly > 0 && prices.yearly > 0 ? Math.max(0, Math.floor((1 - prices.yearly / (prices.monthly * 12)) * 100)) : 0;
}
export function defaultPremiumPlan(prices: PremiumPlans['prices']): PremiumPlanId | undefined {
  return annualSavings(prices) > 0 ? 'yearly' : premiumPlanIds.find(id => prices[id] > 0);
}

/**
 * Whether this account may use the Premium-only features (Blok jumboq, JLPT,
 * card images, profile pictures, sharing): admins, paying users, and everyone
 * while the server's "Tekin davr" switch is on (`entitlements.featuresOpen`).
 * The server decides in the end; this only keeps locks and badges in step.
 */
export function premiumFeaturesOpen(user: { role?: string; entitlements?: { isPremium?: boolean; featuresOpen?: boolean } } | null | undefined): boolean {
  if (!user) return false;
  return user.role === 'ADMIN' || !!user.entitlements?.isPremium || !!user.entitlements?.featuresOpen;
}

/**
 * Whether this account may talk to the AI: admins, Premium, or a free tier with
 * a daily AI allowance (admin panel «Bepul — kunlik AI xabar»; 0 keeps it closed,
 * null means no cap). Mirrors the server's ai/access.ts.
 */
export function aiOpen(user: { role?: string; entitlements?: { isPremium?: boolean; limits?: { dailyAiMessages?: number | null } } } | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN' || user.entitlements?.isPremium) return true;
  const daily = user.entitlements?.limits?.dailyAiMessages;
  return daily !== undefined && daily !== 0;
}
