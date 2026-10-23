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
