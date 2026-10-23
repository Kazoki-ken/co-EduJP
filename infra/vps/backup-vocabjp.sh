#!/bin/sh
set -eu
umask 077

backup_dir=/var/backups/vocabjp
stamp=$(date -u +%Y%m%dT%H%M%SZ)
install -d -m 700 -o root -g root "$backup_dir"

runuser -u vocabjp -- pg_dump -Fc -d vocabjp > "$backup_dir/db-$stamp.dump"
tar -C /var/www/vocabjp/apps/backend -czf "$backup_dir/uploads-$stamp.tar.gz" uploads

# Private course files live outside uploads/static. Read configuration as data;
# sourcing .env here would execute arbitrary shell content as root.
course_media_root=$(cd /var/www/vocabjp/apps/backend && node <<'NODE'
const fs = require('fs'), path = require('path'), dotenv = require('dotenv');
const root = process.cwd();
const env = dotenv.parse(fs.readFileSync(path.join(root, '.env')));
const target = path.resolve(root, env.COURSE_PRIVATE_MEDIA_ROOT || 'private-course-media');
if (['/', '/var', '/var/www', '/var/www/vocabjp', '/home', root].includes(target)) throw new Error('Unsafe course media backup root');
process.stdout.write(target);
NODE
)
if [ -d "$course_media_root" ]; then
  tar -C "$course_media_root" -czf "$backup_dir/course-media-$stamp.tar.gz" .
fi

# Numeric billing status/deduplication only; account credentials are separate.
if [ -d /var/lib/edujp-billing ]; then
  tar -C /var/lib/edujp-billing -czf "$backup_dir/billing-state-$stamp.tar.gz" .
fi

# Keep two weeks of daily backups on the VPS.
find "$backup_dir" -maxdepth 1 -type f -name 'db-*.dump' -mtime +13 -delete
find "$backup_dir" -maxdepth 1 -type f -name 'uploads-*.tar.gz' -mtime +13 -delete
find "$backup_dir" -maxdepth 1 -type f -name 'course-media-*.tar.gz' -mtime +13 -delete
find "$backup_dir" -maxdepth 1 -type f -name 'billing-state-*.tar.gz' -mtime +13 -delete
