/** Explicit production backup/restore proof; restores only into a new isolated DB.
 * No primary DB mutation, migration, service restart, deletion or backup download.
 */
const fs = require('node:fs');
const path = require('node:path');
const { connect, APP_DIR } = require('./lib/ssh');

const probe = String.raw`
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const stamp=new Date().toISOString().replace(/[-:.]/g,'');
const restore='course_restore_'+stamp.toLowerCase();
if(!/^course_restore_\d{8}t\d{9}z$/.test(restore))throw new Error('Invalid restore DB name');
const root='/var/backups/vocabjp',dump=path.join(root,'db-course-check-'+stamp+'.dump');
let stage='backup';
const exec=(file,args,options={})=>cp.execFileSync(file,args,{encoding:'utf8',timeout:120000,stdio:['ignore','pipe','pipe'],...options});
(async()=>{
 fs.mkdirSync(root,{recursive:true,mode:0o700});
 const output=fs.openSync(dump,'wx',0o600);
 try{exec('runuser',['-u','vocabjp','--','pg_dump','-Fc','-d','vocabjp'],{stdio:['ignore',output,'pipe']});}finally{fs.closeSync(output);}
 stage='create isolated restore';
 exec('runuser',['-u','postgres','--','createdb','--owner=vocabjp',restore]);
 stage='restore';
 const input=fs.openSync(dump,'r');
 try{exec('runuser',['-u','vocabjp','--','pg_restore','--exit-on-error','--no-owner','--no-privileges','-d',restore],{stdio:[input,'ignore','pipe']});}finally{fs.closeSync(input);}
 stage='verify restored tables';
 const sql="SELECT json_build_object('users',(SELECT count(*) FROM users),'words',(SELECT count(*) FROM words),'topics',(SELECT count(*) FROM topics),'unfinishedMigrations',(SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL),'hasCourseTables',to_regclass('public.courses') IS NOT NULL)::text";
 const restored=JSON.parse(exec('runuser',['-u','vocabjp','--','psql','-d',restore,'-At','-c',sql]).trim());
 stage='primary API health';
 const health=await fetch('http://127.0.0.1:4000/api/health',{signal:AbortSignal.timeout(10000)});await health.body?.cancel();
 const stat=fs.statSync(dump);
 const report={testedAt:new Date().toISOString(),passed:restored.unfinishedMigrations===0&&health.ok,backup:dump,backupBytes:stat.size,backupMode:(stat.mode&0o777).toString(8),sha256:crypto.createHash('sha256').update(fs.readFileSync(dump)).digest('hex'),restoreDatabase:restore,restored,primaryHealthStatus:health.status,scope:'Fresh production pg_dump restored only into a newly named DB on the same VPS. Copy and protected dump retained. No primary data change, migration, restart, backup deletion or download. Private course media does not exist in this production installation yet.'};
 process.stdout.write(JSON.stringify(report));
})().catch(()=>{process.stderr.write('Backup/restore verification failed at '+stage+'; raw output suppressed.');process.exitCode=1;});
`;

async function main() {
  if (process.env.COURSE_PRODUCTION_BACKUP_SMOKE !== 'true' || process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') throw new Error('Explicit opt-in and exact production target are required.');
  const ssh = await connect();
  try {
    const result = await ssh.execCommand('node', { cwd: APP_DIR, stdin: probe });
    if (result.code !== 0) throw new Error(result.stderr.startsWith('Backup/restore verification failed at ') ? result.stderr : 'Remote backup verification failed.');
    const report = JSON.parse(result.stdout);
    const target = path.resolve(__dirname, '../artifacts/course-platform/production/backup-restore.json');
    fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2)); if (!report.passed) process.exitCode = 1;
  } finally { ssh.dispose(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
