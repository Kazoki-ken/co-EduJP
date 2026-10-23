/** Read-only production inventory. Never prints environment values or user records. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { connect, APP_DIR } = require('./lib/ssh');

const probe = String.raw`
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root='/var/www/vocabjp', backend=path.join(root,'apps/backend');
const env={};
for(const line of fs.readFileSync(path.join(backend,'.env'),'utf8').split(/\r?\n/)) {
 const match=line.match(/^([A-Z0-9_]+)=(.*)$/);if(match)env[match[1]]=match[2].trim().replace(/^['"]|['"]$/g,'');
}
const exec=(file,args)=>{try{return cp.execFileSync(file,args,{encoding:'utf8',timeout:15000,stdio:['ignore','pipe','pipe']}).trim();}catch{return null;}};
const sql='SELECT json_build_object('+ 
 "'appliedCourseMigrations', (SELECT coalesce(json_agg(migration_name ORDER BY migration_name),'[]'::json) FROM _prisma_migrations WHERE migration_name LIKE '%course%' AND finished_at IS NOT NULL AND rolled_back_at IS NULL),"+
 "'appliedMigrations', (SELECT coalesce(json_agg(json_build_object('name',migration_name,'checksum',checksum) ORDER BY migration_name),'[]'::json) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL),"+
 "'unfinishedMigrationCount', (SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL),"+
 "'hasCourseTables', to_regclass('public.courses') IS NOT NULL,"+
 "'databaseBytes', pg_database_size(current_database()))::text";
const database=exec('runuser',['-u','vocabjp','--','psql','-d','vocabjp','-At','-c',sql]);
const backupRoot='/var/backups/vocabjp';
const backups=fs.existsSync(backupRoot)?fs.readdirSync(backupRoot).filter(name=>/^db-.*\.dump$/.test(name)).map(name=>{const stat=fs.statSync(path.join(backupRoot,name));return {createdAt:stat.mtime.toISOString(),bytes:stat.size};}).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)):[];
const configured={};for(const key of ['COURSES_ENABLED','AUTH_SINGLE_SESSION_ENABLED','COURSE_PUSH_ENABLED'])configured[key]=env[key]==='true';
for(const key of ['COURSE_MEDIA_TOKEN_SECRET','COURSE_PRIVATE_MEDIA_ROOT','COURSE_PUBLIC_API_URL','BUNNY_STREAM_LIBRARY_ID','BUNNY_STREAM_API_KEY','BUNNY_STREAM_READ_ONLY_KEY','BUNNY_STREAM_CDN_HOST','BUNNY_STREAM_TOKEN_KEY'])configured[key]=!!env[key];
const backupScript=fs.existsSync('/usr/local/sbin/backup-vocabjp')?fs.readFileSync('/usr/local/sbin/backup-vocabjp','utf8'):'';
const report={testedAt:new Date().toISOString(),services:Object.fromEntries(['vocabjp-backend','vocabjp-frontend','nginx','postgresql','vocabjp-backup.timer'].map(name=>[name,exec('systemctl',['is-active',name])??'inactive-or-unavailable'])),database:database?JSON.parse(database):null,latestDatabaseBackup:backups[0]??null,retainedDatabaseBackups:backups.length,configured,backupIncludesPrivateCourseMedia:/private-course-media|COURSE_PRIVATE_MEDIA_ROOT/.test(backupScript),courseFilesPresent:fs.existsSync(path.join(backend,'src/course/routes.ts')),migrationFolders:fs.readdirSync(path.join(backend,'prisma/migrations')).filter(name=>name.includes('course')),scope:'Read-only SSH inventory: service status, migration metadata, configuration presence and backup metadata. No env values, learner records, migration, restart, upload or deletion.'};
process.stdout.write(JSON.stringify(report));
`;

async function main() {
  if (process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') throw new Error('Unexpected production target.');
  const ssh = await connect();
  try {
    const result = await ssh.execCommand('node', { cwd: APP_DIR, stdin: probe });
    if (result.code !== 0) throw new Error('Read-only production probe failed; raw output suppressed.');
    const report = JSON.parse(result.stdout);
    if (report.database?.appliedMigrations) {
      const migrationRoot = path.resolve(__dirname, '../apps/backend/prisma/migrations');
      const applied = new Map(report.database.appliedMigrations.map(item => [item.name, item.checksum]));
      const local = fs.readdirSync(migrationRoot).filter(name => /^\d{14}_/.test(name) && fs.existsSync(path.join(migrationRoot, name, 'migration.sql')));
      const changedApplied = local.filter(name => {
        if (!applied.has(name)) return false;
        const raw = fs.readFileSync(path.join(migrationRoot, name, 'migration.sql'), 'utf8');
        const lf = raw.replace(/\r\n/g, '\n');
        return ![raw, lf, lf.replace(/\n/g, '\r\n')].some(text => crypto.createHash('sha256').update(text).digest('hex') === applied.get(name));
      });
      report.migrationPlan = { pending: local.filter(name => !applied.has(name)), changedApplied, appliedMissingLocally: [...applied.keys()].filter(name => !local.includes(name)), lineEndingsChecked: ['original', 'LF', 'CRLF'] };
      report.database.appliedMigrationCount = applied.size;
      delete report.database.appliedMigrations;
    }
    const target = path.resolve(__dirname, '../artifacts/course-platform/production/preflight.json');
    fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally { ssh.dispose(); }
}
main().catch(() => { console.error('Production preflight failed; no credential or raw remote output logged.'); process.exitCode = 1; });
