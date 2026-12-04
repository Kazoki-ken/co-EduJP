import './lib/zodUz';
import express from 'express';
import { optionalAuth } from './middleware/auth.middleware';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import { createError, errorHandler } from './middleware/error.middleware';
import { maintenanceGate } from './middleware/maintenance.middleware';
import authRoutes from './routes/auth.routes';
import appleAuthRoutes from './apple/auth-routes';
import appleBillingRoutes from './apple/billing-routes';
import healthRoutes from './routes/health.routes';
import vocabularyRoutes from './routes/vocabulary.routes';
import gameRoutes from './routes/game.routes';
import adminRoutes from './routes/admin.routes';
import utilityRoutes from './routes/utility.routes';
import aiRoutes from './ai/routes';
import { AI_MEDIA_ROOT } from './ai/companions';
import libraryRoutes from './routes/library.routes';
import communityRoutes from './routes/community.routes';
import reportRoutes from './routes/report.routes';
import errorReportRoutes from './routes/error-report.routes';
import profileRoutes from './routes/profile.routes';
import profileGifAdminRoutes from './routes/profile-gif-admin.routes';
import premiumRoutes from './routes/premium.routes';
import jlptRoutes from './routes/jlpt.routes';
import courseRoutes from './course/routes';
import courseWebhooks from './course/webhooks';
import coursePreviewRoutes from './course/preview-routes';
import jlptAdminRoutes, { MEDIA_ROOT } from './routes/jlptAdmin.routes';
import { getLeaderboardHandler } from './controllers/game.controller';

const app = express();
const isProduction = process.env.NODE_ENV === 'production';

// ─── Proxy Awareness ──────────────────────────────────────────────────────────
// Behind nginx, req.ip is the proxy's address unless Express is told to trust
// the X-Forwarded-For header. Without this, express-rate-limit buckets EVERY
// visitor together and the auth limit is exhausted site-wide by a few users.
// TRUST_PROXY=1 means "trust exactly one hop" (nginx) — never use `true`, which
// lets a client spoof its own IP through the header.
const trustProxy = process.env.TRUST_PROXY ?? (isProduction ? '1' : '');
if (trustProxy) {
  const numericHops = Number(trustProxy);
  app.set('trust proxy', Number.isNaN(numericHops) ? trustProxy : numericHops);
}

// ─── Security & Core Middleware ───────────────────────────────────────────────
app.use(helmet());

/**
 * Origins are matched on the parsed hostname, never with `includes()`.
 * A substring check would let `https://ngrok-free.app.attacker.com` through.
 *
 * FRONTEND_URL may hold several comma-separated origins.
 */
const staticOrigins = new Set(
  (process.env.FRONTEND_URL ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
);

// Capacitor serves the bundled iOS UI from this fixed local origin. Android
// uses http://localhost, which is covered by the local-hostname rule below.
staticOrigins.add('capacitor://localhost');

/**
 * Dev-tunnel hosts allowed as an exact host or as a `*.domain` subdomain.
 * Anyone can open such a tunnel, so production ignores them unless
 * CORS_ALLOW_TUNNELS=true is set for a one-off test. A tunnel that must keep
 * working goes into FRONTEND_URL by its exact origin instead.
 */
const TUNNEL_DOMAINS = ['ngrok-free.app', 'ngrok-free.dev', 'ngrok.io', 'ngrok.app'];
const allowTunnels = () => process.env.NODE_ENV !== 'production' || process.env.CORS_ALLOW_TUNNELS === 'true';

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]', '10.0.2.2']);

export const isOriginAllowed = (origin: string): boolean => {
  if (staticOrigins.has(origin)) return true;

  let hostname: string;
  let protocol: string;
  try {
    const url = new URL(origin);
    hostname = url.hostname.toLowerCase();
    protocol = url.protocol;
  } catch {
    return false; // Malformed Origin header
  }

  if (protocol !== 'http:' && protocol !== 'https:') return false;

  // Local development hosts (any port). Kept in production: only a page served
  // from the visitor's own machine can carry such an Origin, and the Expo web
  // preview on the developer's computer talks to the live API this way.
  if (LOCAL_HOSTNAMES.has(hostname)) return true;

  // Tunnel domains: exact match or a direct subdomain — nothing else.
  if (!allowTunnels()) return false;
  return TUNNEL_DOMAINS.some(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
  );
};

app.use(
  cors({
    origin: (origin, callback) => {
      // No Origin header — native mobile apps, curl, server-to-server.
      if (!origin) {
        callback(null, true);
        return;
      }

      if (isOriginAllowed(origin)) {
        callback(null, true);
      } else {
        // A foreign site's request is refused, not a server fault: 403 keeps
        // scanners out of the admin's error list (only 5xx is recorded there).
        callback(createError('Not allowed by CORS', 403));
      }
    },
    credentials: true,
  }),
);
app.use(compression());
app.use(cookieParser());
// Signature verification must see exact bytes, before the general JSON parser.
app.use('/api/course-webhooks', courseWebhooks);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/api/course-preview', coursePreviewRoutes);

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev', { skip: req => req.path.startsWith('/api/courses/files/') }));
}

// ─── Global Rate Limiter ─────────────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isProduction ? 1000 : 5000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'So‘rovlar juda ko‘p. Birozdan keyin urinib ko‘ring.' },
  // Interactive heartbeats have their own limits; shared school/carrier IPs
  // must not exhaust the old page-navigation quota for every student.
  skip: req => req.path.startsWith('/api/courses/') || req.path === '/api/auth/session',
});
app.use(limiter);
app.use('/api/auth/session', rateLimit({ windowMs: 60_000, limit: 5000, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'So‘rovlar juda ko‘p. Birozdan keyin urinib ko‘ring.' } }));

// ─── Maintenance Gate ────────────────────────────────────────────────────────
// Sits above every route so a single admin toggle closes the whole API to
// ordinary users. Admins, auth and the health check stay open — see the
// middleware for the exact allowlist.
app.use(maintenanceGate);

// NOTE: auth routes are NOT wrapped in a blanket limiter here. Sign-in attempts
// and the Telegram status-polling endpoint need very different budgets, so each
// auth route picks its own limiter in routes/auth.routes.ts.

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/auth', appleAuthRoutes);
app.use('/api/premium/apple', appleBillingRoutes);
app.use('/api', vocabularyRoutes);
app.use('/api/games', gameRoutes);
app.use('/api/library', libraryRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/client-errors', errorReportRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/admin', profileGifAdminRoutes);
app.use('/api/premium', premiumRoutes);
app.use('/api/jlpt', jlptRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/admin/jlpt', jlptAdminRoutes);

// Uploaded JLPT images and audio. Served from this process so the existing
// /api/ proxy rule covers them and nginx needs no new location.
app.use(
  '/api/jlpt-media',
  express.static(MEDIA_ROOT, { maxAge: '30d', fallthrough: false }),
);

// Illustrations on official dictionary cards, named <wordId>.webp. Public
// like the JLPT media: official words are visible to every visitor. helmet's
// same-origin resource policy would block them in the Expo web client, which
// runs on another origin, so these files opt out (as profile media does).
app.use(
  '/api/word-media',
  express.static(path.resolve(process.cwd(), 'uploads', 'words'), {
    maxAge: '30d',
    fallthrough: false,
    setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),
  }),
);
// Pictures on the AI topic cards. Public and cross-origin like word-media.
app.use(
  '/api/ai-media',
  express.static(AI_MEDIA_ROOT, {
    maxAge: '30d',
    fallthrough: false,
    setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),
  }),
);
app.use('/api/admin', adminRoutes);
app.use('/api', utilityRoutes);
app.use('/api/ai', aiRoutes);
// optionalAuth: a signed-in viewer does not see the learners they blocked.
app.get('/api/leaderboard', optionalAuth, getLeaderboardHandler);

// ─── 404 Handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Bunday manzil yo‘q: ${req.method} ${req.path}` });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use(errorHandler);

export default app;
