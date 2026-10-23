/**
 * Games that are still being built. The server refuses them to everyone but
 * admins (backend game-access.service.ts); this mirrors that rule so the web
 * shows "Tez orada" instead of opening a game that would fail to start.
 * Expo keeps the same rule in apps/expo-preview/src/lib/games.ts.
 */
const ADMIN_ONLY_GAMES = ['/games/shooter'];

export const isGameLocked = (href: string, role?: string): boolean =>
  ADMIN_ONLY_GAMES.includes(href) && role !== 'ADMIN';

/** Arcade games need Premium; the learning games are free for everyone. */
const PREMIUM_GAMES = ['/games/blocks', '/games/shooter'];

export const isPremiumGame = (href: string): boolean => PREMIUM_GAMES.includes(href);
