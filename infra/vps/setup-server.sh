#!/usr/bin/env bash
# One-time (and safe to re-run) provisioning of a fresh Ubuntu/Debian VPS for KitsuGO.
#
#   sudo bash setup-server.sh
#
# Installs Node 24, pnpm, PostgreSQL 16, nginx, certbot, ufw and fail2ban,
# creates the login-less `vocabjp` user, the release layout and the database.
# It never touches an existing database, .env or uploads.
set -euo pipefail

APP_DIR=/var/www/vocabjp
SHARED=$APP_DIR/shared
DB_NAME=vocabjp
DB_USER=vocabjp
export DEBIAN_FRONTEND=noninteractive

log() { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }

[ "$(id -u)" -eq 0 ] || { echo "Run as root"; exit 1; }

log "System packages"
apt-get update -y
apt-get upgrade -y
apt-get install -y ca-certificates curl gnupg git rsync unzip jq ufw fail2ban nginx \
  certbot python3-certbot-nginx unattended-upgrades build-essential

log "Swap (2 GB) for builds"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

log "Node.js 24 + pnpm"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 24 ]; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi
corepack enable
corepack prepare pnpm@10.33.4 --activate
node -v; pnpm -v

log "PostgreSQL 16"
if ! command -v psql >/dev/null; then
  install -d /usr/share/postgresql-common/pgdg
  curl -fsSL -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc https://www.postgresql.org/media/keys/ACCC4CF8.asc
  . /etc/os-release
  echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt ${VERSION_CODENAME}-pgdg main" \
    > /etc/apt/sources.list.d/pgdg.list
  apt-get update -y
  apt-get install -y postgresql-16
fi
systemctl enable --now postgresql

log "App user and directories"
id vocabjp >/dev/null 2>&1 || useradd --system --create-home --home-dir /home/vocabjp --shell /usr/sbin/nologin vocabjp
install -d -o vocabjp -g vocabjp -m 750 "$APP_DIR" "$APP_DIR/releases" "$SHARED"
install -d -o vocabjp -g vocabjp -m 750 "$SHARED/uploads" "$SHARED/private-course-media" "$SHARED/next-cache"
install -d -o vocabjp -g vocabjp -m 755 "$APP_DIR/tts-models"
install -d -m 750 -o root -g vocabjp /etc/vocabjp
install -d -m 700 /var/backups/vocabjp
install -d -m 755 /var/www/letsencrypt /var/www/edujp-policy

log "Database (peer auth for the vocabjp user, password for the app)"
if ! runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='$DB_USER'" | grep -q 1; then
  DB_PASS=$(openssl rand -hex 24)
  runuser -u postgres -- psql -c "CREATE ROLE $DB_USER LOGIN PASSWORD '$DB_PASS'"
  umask 077
  echo "DATABASE_URL=\"postgresql://$DB_USER:$DB_PASS@127.0.0.1:5432/$DB_NAME?connection_limit=20&pool_timeout=10\"" > /root/vocabjp-database-url
  echo "Saved the new database URL to /root/vocabjp-database-url"
fi
runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" | grep -q 1 \
  || runuser -u postgres -- createdb -O "$DB_USER" -E UTF8 "$DB_NAME"

log "Firewall"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

log "Fail2ban"
cat > /etc/fail2ban/jail.d/sshd.local <<'EOF'
[sshd]
enabled = true
backend = systemd
maxretry = 5
findtime = 10m
bantime = 1h
EOF
systemctl enable --now fail2ban
systemctl restart fail2ban

log "Automatic security updates"
dpkg-reconfigure -f noninteractive unattended-upgrades || true

log "Journal size"
mkdir -p /etc/systemd/journald.conf.d
printf '[Journal]\nSystemMaxUse=500M\n' > /etc/systemd/journald.conf.d/size.conf
systemctl restart systemd-journald

log "Done. Next: deploy a release (scripts/deploy-vps.cjs)."
