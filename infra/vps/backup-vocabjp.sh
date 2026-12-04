#!/bin/sh
# Daily backup of the database and uploaded files (vocabjp-backup.timer).
set -eu
umask 077
backup_dir=/var/backups/vocabjp
stamp=$(date -u +%Y%m%dT%H%M%SZ)
install -d -m 700 -o root -g root "$backup_dir"
runuser -u postgres -- pg_dump -Fc -d vocabjp > "$backup_dir/db-$stamp.dump"
tar -C /var/www/vocabjp/shared -czf "$backup_dir/files-$stamp.tar.gz" uploads private-course-media .env
# Two weeks of daily backups stay on the VPS.
find "$backup_dir" -maxdepth 1 -type f \( -name 'db-*.dump' -o -name 'files-*.tar.gz' \) -mtime +13 -delete
