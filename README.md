# VocabJP / EduJP

Japanese vocabulary learning platform — spaced repetition, games, leagues and an
AI practice partner. Interface language: Uzbek.

| Package | Stack | Notes |
| --- | --- | --- |
| `apps/backend` | Express + Prisma + PostgreSQL | REST API, Telegram bot, cron jobs |
| `apps/frontend` | Next.js 14 (App Router) + Tailwind | main web app |
| `apps/expo-preview` | Expo + React Native | active native mobile app; see [mobile plan](tahlillar/MOBILE_APP_PLAN.md) |
| `apps/mobile` | Capacitor + React + Vite | superseded first draft, retained for review |
| `packages/shared` | TypeScript types | shared API contracts |

## Windows 10

See [Windows setup and installed tools](docs/windows-setup.md) for the local database and terminal commands.

## Setup

```bash
pnpm install
docker compose up -d
cp apps/backend/.env.example apps/backend/.env   # then fill in the values
pnpm --filter backend db:migrate
pnpm --filter backend db:seed
```

Run the apps:

```bash
pnpm dev:backend
pnpm dev:frontend
pnpm dev:mobile                 # Expo Go preview on the same Wi-Fi
```

## Deployment

Credentials live in `.env.deploy` (gitignored — copy `.env.deploy.example`).
Never hardcode server passwords, bot tokens or API keys in scripts.

The current VPS setup and operational checks are documented in
[`infra/vps/README.md`](infra/vps/README.md). Its application directory is an
archive deployment without a Git checkout, so the legacy `pnpm deploy` command
below does not update that server.

Legacy deployment helper (older server only):

```bash
pnpm deploy
```

Run a one-off command on the server:

```bash
pnpm remote "pm2 logs vocabjp-backend --lines 100 --nostream"
```

## Monorepo notes

### React versions

The web and retained Capacitor draft use React 18; Expo SDK 57 uses React 19.
Keep each workspace's React resolution separate when changing dependencies.

### Answer grading

`apps/backend/src/utils/answerCheck.ts` and `apps/frontend/lib/answerCheck.ts`
currently mirror each other. The mobile game implementation must share or match
this logic so instant feedback agrees with the server.
