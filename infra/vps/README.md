# KitsuGO VPS (edujp.uz)

Server: Contabo Cloud VPS 4, Ubuntu 24.04, `77.216.193.48` (since 2026-12-04).
DNS: ahost.uz → `@` and `www` A records point to this IP.

## Daily use (from the repo root)

| Command | What it does |
| --- | --- |
| `pnpm release` | Ships the **last commit**: builds a new release on the server, runs Prisma migrations, switches, health-checks, rolls back on failure |
| `pnpm release:status` | Services, health, active release, disk, backup timer |
| `pnpm release:setup` | Re-provision (packages, Postgres, systemd units, nginx, backup timer). Safe to re-run |

Pushing to `main` does the same as `pnpm release` through `.github/workflows/deploy.yml`
once the repository secret `VPS_SSH_KEY` is set.

SSH: `ssh -i ~/.ssh/edujp_vps root@77.216.193.48`.

## Layout

| Path | Purpose |
| --- | --- |
| `/var/www/vocabjp/releases/<stamp>-<sha>/` | One build per release (last 5 kept) |
| `/var/www/vocabjp/current` | Symlink to the live release |
| `/var/www/vocabjp/shared/.env` | Backend environment (root:vocabjp 640) |
| `/var/www/vocabjp/shared/uploads` | Uploaded images/audio, kept across releases |
| `/etc/vocabjp/*.p8` | Apple Sign In / IAP keys |
| `/var/www/vocabjp/tts-models` | Supertonic model (TTS_MODEL_DIR) |
| `/var/backups/vocabjp` | Daily DB + files backup (03:30, 14 days) |

Services: `vocabjp-backend` (127.0.0.1:4000), `vocabjp-frontend` (127.0.0.1:3000),
nginx (certbot-managed TLS, auto-renew), PostgreSQL 16, ufw (22/80/443), fail2ban.

## Telegram bots

The auth bot (`TELEGRAM_BOT_TOKEN`) runs on the server. The payment bot is off:
add `PAYMENT_BOT_TOKEN=...` to `shared/.env` and `systemctl restart vocabjp-backend`.
Never run a second copy of a bot locally with the same token (409 Conflict).

## Data

The database was restored on 2026-12-04 from the 2026-07-06 dump (10 users,
10,120 words); the previous server (13.140.169.200) was unreachable, so newer
users and uploads are not here. The default admin password from that dump was
rotated (`infra/vps/rotate-default-admin.cjs`).

The books were then rebuilt from the lesson files in the repo, replaying the
October imports in order with their original ids (`remote-import.cjs apply
<bundle> <old undo file>`): Minna no Nihongo I (25 lessons, 1056 words) and II
(8 lessons, 413 words), 710 word pictures, then the 2026-10-18 duplicate merge
and the 2026-10-19 wrong-word fixes → 6,365 words. Pictures whose files were
only on the old server (lessons 1–3, 11–14, 20–25: 333) are not set yet.

Server data scripts (`scripts/lessons/remote-*.cjs`, `deploy-word-images.cjs`)
connect through `scripts/lib/ssh.js` with the same VPS_* settings as `pnpm release`.
