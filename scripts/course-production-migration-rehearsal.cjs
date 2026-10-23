/** Rehearse Prisma deploy only against the restored DB named by our backup proof.
 * Never generates/replaces the production Prisma client or restarts a service.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { connect, APP_DIR } = require('./lib/ssh');
async function main() {
  if (process.env.COURSE_MIGRATION_REHEARSAL !== 'true' || process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') throw new Error('Explicit rehearsal opt-in and exact host required.');
  const evidence = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../artifacts/course-platform/production/backup-restore.json'), 'utf8'));
  const restore = evidence.restoreDatabase;
  if (!evidence.passed || !/^course_restore_\d{8}t\d{9}z$/.test(restore)) throw new Error('A successful isolated restore proof is required.');
  const prismaRoot = path.resolve(__dirname, '../apps/backend/prisma');
  const files = { 'schema.prisma': fs.readFileSync(path.join(prismaRoot, 'schema.prisma'), 'utf8'), 'migrations/migration_lock.toml': fs.readFileSync(path.join(prismaRoot, 'migrations/migration_lock.toml'), 'utf8') };
  for (const name of fs.readdirSync(path.join(prismaRoot, 'migrations')).filter(name => /^\d{14}_/.test(name))) {
    const source = path.join(prismaRoot, 'migrations', name, 'migration.sql');
    if (fs.existsSync(source)) files[`migrations/${name}/migration.sql`] = fs.readFileSync(source, 'utf8');
  }
  const manifest = crypto.createHash('sha256').update(JSON.stringify(files)).digest('hex');
  const remote = `const fs=require('fs'),path=require('path'),cp=require('child_process');
const backend='/var/www/vocabjp/apps/backend',restore=${JSON.stringify(restore)},files=${JSON.stringify(files)};
const stage='/var/backups/vocabjp/course-rehearsal-'+new Date().toISOString().replace(/[-:.]/g,'');
if(!/^course_restore_\\d{8}t\\d{9}z$/.test(restore))throw new Error('Unsafe restore target');
fs.mkdirSync(stage,{mode:0o700});
for(const [name,content]of Object.entries(files)){const file=path.join(stage,name);fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});fs.writeFileSync(file,content,{flag:'wx',mode:0o600});}
const dotenv=require(require.resolve('dotenv',{paths:[backend]}));
const env=dotenv.parse(fs.readFileSync(path.join(backend,'.env')));
const url=new URL(env.DATABASE_URL);
if(!['localhost','127.0.0.1'].includes(url.hostname)||url.pathname!=='/vocabjp')throw new Error('Unexpected original datasource');
url.pathname='/'+restore;
const cli=require.resolve('prisma/build/index.js',{paths:[backend]});
const result=cp.spawnSync(process.execPath,[cli,'migrate','deploy','--schema',path.join(stage,'schema.prisma')],{cwd:stage,env:{...process.env,DATABASE_URL:url.href},encoding:'utf8',timeout:120000,maxBuffer:4*1024*1024});
if(result.status!==0){process.stdout.write(JSON.stringify({testedAt:new Date().toISOString(),passed:false,restoreDatabase:restore,stage,exitCode:result.status,prismaErrorCode:(result.stderr+' '+result.stdout).match(/\\bP\\d{4}\\b/)?.[0]??null,scope:'Only the isolated restored DB was targeted. Raw CLI output suppressed.'}));process.exitCode=1;}
else{
 const sql="SELECT json_build_object('hasCourseTables',to_regclass('public.courses') IS NOT NULL,'users',(SELECT count(*) FROM users),'words',(SELECT count(*) FROM words),'topics',(SELECT count(*) FROM topics),'appliedMigrations',(SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL),'unfinishedMigrations',(SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL))::text";
 const restored=JSON.parse(cp.execFileSync('runuser',['-u','vocabjp','--','psql','-d',restore,'-At','-c',sql],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim());
 process.stdout.write(JSON.stringify({testedAt:new Date().toISOString(),passed:restored.hasCourseTables&&restored.unfinishedMigrations===0,restoreDatabase:restore,stage,restored,scope:'Prisma migrate deploy on the isolated restored production copy only. No primary DB change, Prisma generate, service restart or user record output.'}));}
`;
  const ssh = await connect();
  try {
    const result = await ssh.execCommand('node', { cwd: APP_DIR, stdin: remote });
    if (!result.stdout.trim().startsWith('{')) throw new Error('Rehearsal failed before a safe report; raw output suppressed.');
    const report = { ...JSON.parse(result.stdout), manifestSha256: manifest };
    const target = path.resolve(__dirname, '../artifacts/course-platform/production/migration-rehearsal.json');
    fs.writeFileSync(target, JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2));
    if (result.code !== 0 || !report.passed) process.exitCode = 1;
  } finally { ssh.dispose(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
