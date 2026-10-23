# VocabJP VPS deployment

Production runs at `https://edujp.uz` on Ubuntu 24.04. The application lives in
`/var/www/vocabjp` and runs as the login-disabled `vocabjp` system user.
`https://13.140.169.200` also serves the app while DNS caches still hold the
previous address.

| Component | Service / path |
| --- | --- |
| API | `vocabjp-backend.service`, loopback port 4000 |
| Web | `vocabjp-frontend.service`, loopback port 3000 |
| PostgreSQL | Version 16, loopback only |
| Reverse proxy | `/etc/nginx/sites-available/vocabjp` |
| TLS | Certbot snap, `edujp` and `vocabjp-ip` certificates |
| Backups | `vocabjp-backup.timer`, `/var/backups/vocabjp` |

The server was provisioned from a snapshot of the working tree, including
uncommitted files. It does **not** contain a Git checkout. The legacy
`pnpm deploy` command uses `git pull` and is not suitable for this server until
its deployment workflow is updated.

## Service checks

```sh
systemctl status vocabjp-backend vocabjp-frontend nginx postgresql fail2ban
curl -fsS https://edujp.uz/api/health
/snap/bin/certbot renew --dry-run
systemctl list-timers vocabjp-backup.timer snap.certbot.renew.timer
```

Expo web opened from a phone uses the computer's LAN origin, which must be
listed explicitly in the backend `FRONTEND_URL`. On 29 September 2026,
`http://192.168.1.104:8081` was added. If the computer's IP changes, preview
the new setting with `node scripts/allow-expo-lan-origin.cjs http://NEW_IP:8081`,
then append `--apply` to save it. The script preserves existing origins, backs
up the environment file, restarts the API and rolls back if its health check
fails. Native Expo Go requests do not send a browser Origin header.

The database and uploaded files are backed up daily at 03:30 Asia/Tashkent,
with 14 days of local retention. The original July 2026 SQL dump is retained
as `/var/backups/vocabjp/bootstrap-2026-07-06.sql`. Backups on the same VPS
do not protect against losing the whole VPS; copy them to separate storage
when a destination is available.

The restored SQL dump contains 10 users and 10,120 words. The previous server
was unreachable during migration, so any data created after that dump is not
included. The registration and payment Telegram bots are running with their
current credentials. Payment checkout also requires card details and prices in
the admin configuration; these values were absent from the restored database.

On 28 September 2026, `Minna no Nihongo I` was imported separately from the
current local database with 3 topics and 138 word links. Existing server word
records were preserved. `migrate-book.cjs` supports exporting one book and
importing it transactionally after taking a server backup.

The dump's admin password matched the seed default and was rotated after
restore. The owner later set the admin username to `kazokiADMIN` and supplied
a new password. The old root-only temporary password file was removed. If the
original bootstrap dump is ever restored again, rotate the admin password
immediately.

Password-based root SSH access remains enabled at the owner's request. UFW
allows only 22, 80 and 443, and Fail2ban protects SSH against repeated login
failures.
