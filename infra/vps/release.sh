#!/usr/bin/env bash
# Server side of a deploy. Builds a release from an uploaded source archive,
# migrates the database, switches `current` and restarts the services.
# If the new release fails its health check, the previous one comes back.
#
#   sudo bash release.sh /tmp/kitsugo-<sha>.tar.gz <label>
#
# Layout:
#   /var/www/vocabjp/releases/<stamp>-<label>/   one full source tree per release
#   /var/www/vocabjp/current -> releases/...      what systemd runs
#   /var/www/vocabjp/shared/{.env,uploads,...}    kept across releases
set -euo pipefail

ARCHIVE=${1:?archive path}
LABEL=${2:-manual}
APP_DIR=/var/www/vocabjp
SHARED=$APP_DIR/shared
STORE=$APP_DIR/.pnpm-store
KEEP=5
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
REL=$APP_DIR/releases/$STAMP-$LABEL
PREV=""
[ -L "$APP_DIR/current" ] && [ -d "$(readlink -f "$APP_DIR/current")" ] && PREV=$(readlink -f "$APP_DIR/current")

log() { printf '\n\033[1;36m[release] %s\033[0m\n' "$*"; }
as_app() { runuser -u vocabjp -- env HOME=/home/vocabjp PATH="$PATH" CI=1 "$@"; }

[ -f "$SHARED/.env" ] || { echo "Missing $SHARED/.env"; exit 1; }

log "Unpacking $LABEL into $REL"
install -d -o vocabjp -g vocabjp "$REL"
tar -xzf "$ARCHIVE" -C "$REL"
chown -R vocabjp:vocabjp "$REL"

# Shared state lives outside the release.
ln -sfn "$SHARED/.env" "$REL/apps/backend/.env"
ln -sfn "$SHARED/uploads" "$REL/apps/backend/uploads"
ln -sfn "$SHARED/private-course-media" "$REL/apps/backend/private-course-media"
[ -f "$SHARED/frontend.env" ] && ln -sfn "$SHARED/frontend.env" "$REL/apps/frontend/.env.production.local"

cd "$REL"
log "Installing dependencies (backend + web only)"
install -d -o vocabjp -g vocabjp "$STORE"
if ! as_app pnpm install --frozen-lockfile --store-dir "$STORE" --filter backend... --filter frontend... --filter vocabjp; then
  log "Lockfile out of date, installing without --frozen-lockfile"
  as_app pnpm install --no-frozen-lockfile --store-dir "$STORE" --filter backend... --filter frontend... --filter vocabjp
fi

log "Prisma client + migrations"
(cd apps/backend && as_app npx prisma generate && as_app npx prisma migrate deploy)

log "Building backend"
(cd apps/backend && as_app npx tsc -p tsconfig.json)

log "Building web"
(cd apps/frontend && as_app env NEXT_PUBLIC_API_URL=/api NEXT_PUBLIC_SITE_URL=https://edujp.uz NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=3072 pnpm build)

# Policy pages are served by nginx straight from disk.
cp -f apps/frontend/public/privacy.html apps/frontend/public/terms.html apps/frontend/public/support.html /var/www/edujp-policy/ 2>/dev/null || true
[ -f apps/frontend/public/delete-account.html ] && cp -f apps/frontend/public/delete-account.html /var/www/edujp-policy/

log "Switching current -> $REL"
ln -sfn "$REL" "$APP_DIR/current.new" && mv -Tf "$APP_DIR/current.new" "$APP_DIR/current"
systemctl daemon-reload
systemctl restart vocabjp-backend vocabjp-frontend

healthy() {
  for _ in $(seq 1 60); do
    if curl -fsS -m 5 http://127.0.0.1:4000/api/health >/dev/null && curl -fsS -m 10 -o /dev/null http://127.0.0.1:3000/; then return 0; fi
    sleep 3
  done
  return 1
}

if healthy; then
  log "Healthy: $(curl -fsS http://127.0.0.1:4000/api/health)"
else
  log "HEALTH CHECK FAILED"
  journalctl -u vocabjp-backend -n 40 --no-pager || true
  if [ -n "$PREV" ] && [ -d "$PREV" ]; then
    log "Rolling back to $PREV"
    ln -sfn "$PREV" "$APP_DIR/current.new" && mv -Tf "$APP_DIR/current.new" "$APP_DIR/current"
    systemctl restart vocabjp-backend vocabjp-frontend
  fi
  exit 1
fi

log "Pruning old releases (keeping $KEEP)"
ls -1dt "$APP_DIR"/releases/*/ | tail -n +$((KEEP + 1)) | while read -r old; do
  [ "$(readlink -f "$old")" = "$(readlink -f "$APP_DIR/current")" ] || rm -rf "$old"
done
rm -f "$ARCHIVE"
log "Done: $REL"
