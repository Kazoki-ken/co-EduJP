/** Promote only a compiled, restored-DB-tested course candidate.
 * Additive DB migration is rehearsed first. On failure restore code/env/nginx,
 * never restore a DB over live learner writes or downgrade its schema.
 */
const fs = require('node:fs');
const path = require('node:path');
const { connect, APP_DIR } = require('./lib/ssh');
async function main() {
  if (process.env.COURSE_RELEASE_PROMOTE !== 'true' || process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') throw new Error('Explicit production promotion opt-in and exact target required.');
  const prepared = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../artifacts/course-platform/production/release.json')));
  if (prepared.state !== 'READY' || !prepared.backendCompiled || !prepared.frontendBuilt || prepared.lessons !== 25) throw new Error('A ready candidate is required.');
  const remote = String.raw`
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto');
const stage=__STAGE_JSON__,original='/var/www/vocabjp',oldBackend=original+'/apps/backend',oldFrontend=original+'/apps/frontend';
if(!/^\/var\/www\/vocabjp\/\.course-releases\/course-\d{8}T\d{9}Z$/.test(stage))throw new Error('Unsafe release target');
const stamp=new Date().toISOString().replace(/[-:.]/g,''),backup='/var/backups/vocabjp/course-promotion-'+stamp;
fs.mkdirSync(backup,{mode:0o700});const log=fs.openSync(backup+'/promotion.log','wx',0o600);
const progress=phase=>{fs.writeFileSync(backup+'/progress.json',JSON.stringify({phase,at:new Date().toISOString()}));};
const run=(file,args,options={})=>{const r=cp.spawnSync(file,args,{stdio:['ignore',log,log],timeout:120000,...options});if(r.status!==0)throw new Error('Command failed: '+file);};
const read=(file)=>fs.existsSync(file)?fs.readFileSync(file):null;
const dotenv=require(require.resolve('dotenv',{paths:[oldBackend]}));
const previousEnv=fs.readFileSync(oldBackend+'/.env'),env=dotenv.parse(fs.readFileSync(stage+'/apps/backend/.env.production-ready'));
const dbUrl=new URL(env.DATABASE_URL);if(dbUrl.pathname!=='/vocabjp'||!['localhost','127.0.0.1'].includes(dbUrl.hostname))throw new Error('Unexpected primary datasource');
const backendDrop='/etc/systemd/system/vocabjp-backend.service.d/90-course-release.conf',frontendDrop='/etc/systemd/system/vocabjp-frontend.service.d/90-course-release.conf',nginx='/etc/nginx/sites-available/vocabjp';
const previousBackend=read(backendDrop),previousFrontend=read(frontendDrop),previousNginx=fs.readFileSync(nginx);
fs.writeFileSync(backup+'/backend.env',previousEnv,{mode:0o600});fs.writeFileSync(backup+'/nginx.conf',previousNginx,{mode:0o600});
for(const [name,data]of [['backend.override',previousBackend],['frontend.override',previousFrontend]])if(data)fs.writeFileSync(backup+'/'+name,data,{mode:0o600});
const atomic=(file,data,mode=0o644)=>{const tmp=file+'.course-'+stamp;fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(tmp,data,{mode});fs.renameSync(tmp,file);};
const restore=(file,data)=>{if(data!==null)atomic(file,data);else if(fs.existsSync(file))fs.unlinkSync(file);};
const health=async(url,expected=200,attempts=30)=>{for(let i=0;i<attempts;i++){try{const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(3000)});await r.body?.cancel();if(r.status===expected)return r.status;}catch{}await new Promise(resolve=>setTimeout(resolve,1000));}throw new Error('Health check failed');};
let switched=false,migrated=false;
(async()=>{
 progress('verify candidate and unchanged application baseline');
 if(fs.existsSync(stage+'/promotion-result.json')&&JSON.parse(fs.readFileSync(stage+'/promotion-result.json')).passed)throw new Error('This candidate has already been promoted');
 const proof=JSON.parse(fs.readFileSync(stage+'/prepare-result.json'));if(proof.state!=='READY'||proof.lessons!==25)throw new Error('Candidate proof invalid');
 if(fs.existsSync(stage+'/baseline-sources.json'))for(const [name,directory]of Object.entries(JSON.parse(fs.readFileSync(stage+'/baseline-sources.json'))))if(cp.execFileSync('systemctl',['show','vocabjp-'+name,'--property=WorkingDirectory','--value'],{encoding:'utf8'}).trim()!==directory)throw new Error('Active release changed since preparation');
 for(const [file,hash]of Object.entries(JSON.parse(fs.readFileSync(stage+'/baseline.json'))))if(crypto.createHash('sha256').update(fs.readFileSync(file.startsWith(original+'/')?file:original+'/'+file)).digest('hex')!==hash)throw new Error('Production source changed since preparation');
 if(!fs.readFileSync(oldBackend+'/.env').equals(previousEnv))throw new Error('Production environment changed');
 await health('http://127.0.0.1:7506/api/health',200,1);
 progress('fresh production database backup');
 const dump=backup+'/before-course.dump',output=fs.openSync(dump,'wx',0o600);
 try{run('runuser',['-u','vocabjp','--','pg_dump','-Fc','-d','vocabjp'],{stdio:['ignore',output,log]});}finally{fs.closeSync(output);}
 if(fs.statSync(dump).size<100000)throw new Error('Unexpectedly small database backup');
 progress('apply rehearsed additive migrations');
 run(process.execPath,[require.resolve('prisma/build/index.js',{paths:[oldBackend]}),'migrate','deploy','--schema',stage+'/apps/backend/prisma/schema.prisma'],{cwd:stage+'/apps/backend',env:{...process.env,...env}});migrated=true;
 Object.assign(process.env,env);
 const db=require(stage+'/apps/backend/dist/lib/prisma.js').default;
 let initialized;
 try{
  const owner=await db.user.findFirst({where:{username:'kazokiADMIN',role:'ADMIN'},select:{id:true}});if(!owner)throw new Error('Expected existing owner not found');
  const service=require(stage+'/apps/backend/dist/course/service.js');initialized=await service.initializeN5(owner.id);
  const courses=await service.listStaffCourses(owner.id),course=courses.find(item=>item.slug==='n5');
  if(course?.role!=='OWNER'||course.lessons.length!==25||course.releaseVersion!==0||course.publishedAt!==null||course.lessons.some(item=>item.publishedVersion!==null))throw new Error('Production draft/owner verification failed');
 }finally{await db.$disconnect();}
 progress('prepare shared media and protected configuration');
 fs.mkdirSync(original+'/private-course-media',{recursive:true,mode:0o700});run('chown',['vocabjp:vocabjp',original+'/private-course-media']);
 const uploads=stage+'/apps/backend/uploads';
 if(!fs.existsSync(uploads))fs.symlinkSync(oldBackend+'/uploads',uploads,'dir');
 else if(fs.realpathSync(uploads)!==fs.realpathSync(oldBackend+'/uploads')){
  // Only an isolated empty canary media directory may be replaced.
  const walkEmpty=dir=>fs.readdirSync(dir,{withFileTypes:true}).every(item=>item.isDirectory()&&walkEmpty(path.join(dir,item.name)));
  if(!walkEmpty(uploads))throw new Error('Candidate contains unexpected uploaded files');
  fs.renameSync(uploads,stage+'/canary-empty-uploads-'+stamp);fs.symlinkSync(oldBackend+'/uploads',uploads,'dir');
 }
 if(env.GOOGLE_APPLICATION_CREDENTIALS&&!path.isAbsolute(env.GOOGLE_APPLICATION_CREDENTIALS))env.GOOGLE_APPLICATION_CREDENTIALS=path.resolve(oldBackend,env.GOOGLE_APPLICATION_CREDENTIALS);
 const envText=Object.entries(env).map(([key,value])=>key+'='+JSON.stringify(value)).join('\n')+'\n';
 atomic(stage+'/apps/backend/.env',envText,0o600);run('chown',['vocabjp:vocabjp',stage+'/apps/backend/.env']);
 fs.mkdirSync(stage+'/apps/frontend/.next/cache',{recursive:true});run('chown',['vocabjp:vocabjp',stage+'/apps/frontend/.next/cache']);
 progress('switch services with reversible systemd overrides');switched=true;
 atomic(oldBackend+'/.env',envText,0o600);run('chown',['vocabjp:vocabjp',oldBackend+'/.env']);
 atomic(backendDrop,'[Service]\nWorkingDirectory='+stage+'/apps/backend\nExecStart=\nExecStart=/usr/bin/node '+stage+'/apps/backend/dist/index.js\nReadWritePaths='+original+'/private-course-media\n');
 atomic(frontendDrop,'[Service]\nWorkingDirectory='+stage+'/apps/frontend\nExecStart=\nExecStart=/usr/bin/node '+oldFrontend+'/node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3000\nReadWritePaths='+stage+'/apps/frontend/.next/cache\n');
 const oldText=previousNginx.toString('utf8');
 if(!oldText.includes('location ^~ /api/courses/files/')){
  let blocks=0;const newText=oldText.replace(/    location \/api\/ \{[\s\S]*?\n    \}/g,block=>{blocks++;return block.replace('location /api/','location ^~ /api/courses/files/').replace('\n        proxy_pass','\n        access_log off;\n        proxy_pass')+'\n\n'+block.replace('location /api/','location ^~ /api/courses/staff/').replace('\n        proxy_pass','\n        client_max_body_size 32m;\n        proxy_pass')+'\n\n'+block;});
  if(blocks!==2)throw new Error('Unexpected nginx API layout');atomic(nginx,newText);
 }
 run('nginx',['-t']);run('systemctl',['daemon-reload']);run('systemctl',['restart','vocabjp-backend']);
 await health('http://127.0.0.1:4000/api/health');
 run('systemctl',['restart','vocabjp-frontend']);await health('http://127.0.0.1:3000/auth/login');
 run('systemctl',['reload','nginx']);
 progress('verify live HTTPS course routes and protection');
 const liveHealth=await health('https://edujp.uz/api/health');
 const unauthorized=await health('https://edujp.uz/api/courses/staff/courses',401,3);
 const files=await health('https://edujp.uz/api/courses/files/not-a-real-asset?ticket=invalid',401,3);
 const pages={};for(const page of ['/auth/login','/course-workspace/operator','/course-workspace/reviewer','/course-reader'])pages[page]=await health('https://edujp.uz'+page,200,3);
 const webhook=await fetch('https://edujp.uz/api/course-webhooks/bunny',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(5000)});await webhook.body?.cancel();if(webhook.status!==401)throw new Error('Unsigned webhook was not rejected');
 const services={};for(const name of ['vocabjp-backend','vocabjp-frontend','nginx','postgresql']){services[name]=cp.execFileSync('systemctl',['is-active',name],{encoding:'utf8'}).trim();if(services[name]!=='active')throw new Error('Service inactive');}
 const pid=Number(fs.readFileSync(stage+'/canary.pid','utf8'));
 if(Number.isInteger(pid)&&fs.existsSync('/proc/'+pid+'/cmdline')&&fs.readFileSync('/proc/'+pid+'/cmdline','utf8').includes(stage+'/canary.cjs'))process.kill(pid,'SIGTERM');
 const report={promotedAt:new Date().toISOString(),passed:true,stage,backup,primaryMigrationsApplied:migrated,lessons:initialized.lessons,chapters:initialized.chapters,ownerRole:'OWNER',published:false,liveHealth,unauthorized,privateFileWithoutTicket:files,unsignedWebhook:webhook.status,pages,services,pushEnabled:false,singleSessionEnabled:true,rollback:'Previous env, nginx and drop-ins retained in protected backup. Additive schema is retained on code rollback; no live DB overwrite.'};
 fs.writeFileSync(backup+'/result.json',JSON.stringify(report));fs.writeFileSync(stage+'/promotion-result.json',JSON.stringify(report));progress('complete');process.stdout.write(JSON.stringify(report));
})().catch(async error=>{
 let rolledBack=false;if(switched){try{atomic(oldBackend+'/.env',previousEnv,0o600);run('chown',['vocabjp:vocabjp',oldBackend+'/.env']);restore(backendDrop,previousBackend);restore(frontendDrop,previousFrontend);atomic(nginx,previousNginx);run('nginx',['-t']);run('systemctl',['daemon-reload']);run('systemctl',['restart','vocabjp-backend']);run('systemctl',['restart','vocabjp-frontend']);run('systemctl',['reload','nginx']);await health('https://edujp.uz/api/health');rolledBack=true;}catch{}}
 const report={passed:false,stage,backup,phase:JSON.parse(fs.readFileSync(backup+'/progress.json')).phase,message:error.message,primaryMigrationsApplied:migrated,codeAndEnvRolledBack:rolledBack,primaryDatabaseWasNotRestored:true};fs.writeFileSync(backup+'/result.json',JSON.stringify(report));process.stdout.write(JSON.stringify(report));process.exitCode=1;
});
`.replace('__STAGE_JSON__', () => JSON.stringify(prepared.stage));
  new (require('node:vm').Script)(remote);
  const ssh = await connect();
  try {
    const result = await ssh.execCommand('node', { cwd: APP_DIR, stdin: remote });
    if (!result.stdout.startsWith('{')) throw new Error('Promotion failed before a safe report; raw output suppressed.');
    const report = JSON.parse(result.stdout);
    fs.writeFileSync(path.resolve(__dirname, '../artifacts/course-platform/production/promotion.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2)); if (!report.passed || result.code !== 0) process.exitCode = 1;
  } finally { ssh.dispose(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
