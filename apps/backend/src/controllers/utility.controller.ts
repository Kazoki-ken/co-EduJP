import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { synthesise } from '../services/tts.service';
const TtsQuerySchema = z.object({ text: z.string().min(1).max(400), voice: z.string().optional(), lang: z.string().optional() });
// ─── 2. Text-to-Speech ────────────────────────────────────────────────────────

/**
 * GET /api/tts?text=日本語&voice=ja-JP-NanamiNeural
 *
 * Returns a raw MP3 audio buffer with proper headers.
 * Cached in-memory for 24 hours keyed by voice + text.
 *
 * Query params:
 *   text  — text to synthesise (required, max 400 chars)
 *   voice — voice short-name or locale alias (optional, default: ja-JP-NanamiNeural)
 *   lang  — convenience alias for voice locale (e.g. "ja-JP")
 */
export const ttsHandler = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const parsed = TtsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.errors[0]?.message });
    return;
  }

  const { text, voice, lang } = parsed.data;

  // Word pronunciation is free and unlimited for everyone; only the IP rate
  // limiter applies. The daily voice allowance (limits.dailyTts) is spent by
  // the AI tutor's spoken replies alone.

  // `voice` takes priority over `lang`; if neither provided the service defaults to Nanami
  const resolvedVoice = voice ?? lang;

  const audioBuffer = await synthesise(text, resolvedVoice);

  res.setHeader('Content-Type', 'audio/mpeg');
  res.setHeader('Content-Length', audioBuffer.length);
  res.setHeader('Cache-Control', 'public, max-age=86400'); // 24 h browser cache
  res.setHeader('Accept-Ranges', 'bytes');
  res.send(audioBuffer);
};

import prisma from '../lib/prisma';
import {
  MAINTENANCE_KEY,
  MAINTENANCE_MESSAGE_KEY,
  DEFAULT_MAINTENANCE_MESSAGE,
  isMaintenanceValueOn,
} from '../middleware/maintenance.middleware';

/**
 * The maintenance flag ships with the public config because the web app has to
 * render its own "texnik ko'rik" screen before it makes any other request —
 * and this endpoint stays reachable while the gate is closed.
 */
/**
 * Forced update: the mobile app compares its own version with these and, if
 * it is older, shows only a "Yangilang" screen with a store link. Empty means
 * no minimum. Set from the admin "Platforma sozlamalari" page after an
 * important release is live in the store.
 */
const APP_VERSION_KEYS = ['app_min_version_android', 'app_min_version_ios', 'app_store_url_android', 'app_store_url_ios'];

/** Telegram account shown as "Yordam" on the site and in the app (editable in admin settings). */
const CONTACT_KEYS = ['support_telegram'];

export const getPublicConfigHandler = async (
  _req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const configs = await prisma.siteConfiguration.findMany({
    where: {
      key: { in: ['site_name', MAINTENANCE_KEY, MAINTENANCE_MESSAGE_KEY, ...APP_VERSION_KEYS, ...CONTACT_KEYS] },
    },
  });
  const map = new Map(configs.map((c) => [c.key, c.value]));

  // Answers must not be cached by nginx or the browser — a stale "off" would
  // leave visitors clicking into a closed API.
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ...Object.fromEntries(configs.map((c) => [c.key, c.value])),
    maintenance_mode: isMaintenanceValueOn(map.get(MAINTENANCE_KEY)) ? 'on' : 'off',
    maintenance_message:
      map.get(MAINTENANCE_MESSAGE_KEY)?.trim() || DEFAULT_MAINTENANCE_MESSAGE,
  });
};
