/** Prepare and build an isolated course release, then test it on the restored DB. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const dotenv = require('dotenv');
const { connect, APP_DIR } = require('./lib/ssh');
const root = path.resolve(__dirname, '..');
async function main() {
  if (process.env.COURSE_RELEASE_PREPARE !== 'true' || process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') throw new Error('Explicit opt-in and exact deployment target required.');
  const evidence = JSON.parse(fs.readFileSync(path.join(root, 'artifacts/course-platform/production/migration-rehearsal.json')));
  if (!evidence.passed || !/^course_restore_\d{8}t\d{9}z$/.test(evidence.restoreDatabase)) throw new Error('Successful restored-DB migration proof required.');
  const files = {};
  const add = file => { files[file] = fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n'); };
  const walk = dir => { for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) { const file = `${dir}/${entry.name}`; if (entry.isDirectory()) walk(file); else if (/\.(ts|tsx|css)$/.test(file) && !file.endsWith('.test.ts')) add(file); } };
  walk('apps/backend/src/course'); walk('apps/frontend/components/course'); walk('apps/frontend/app/course-workspace'); walk('apps/frontend/app/course-reader');
  add('apps/frontend/scripts/prepare-course-pdf.cjs');
  for (const file of ['apps/backend/src/app.ts','apps/backend/src/index.ts','apps/backend/src/jobs/courseExam.job.ts','apps/backend/src/jobs/coursePush.job.ts','apps/backend/src/middleware/auth.middleware.ts','apps/backend/src/middleware/error.middleware.ts','apps/backend/src/controllers/auth.controller.ts','apps/backend/src/routes/auth.routes.ts','apps/backend/src/services/auth.service.ts','apps/backend/src/services/googleIdentity.service.ts','apps/backend/src/services/single-session.service.ts','apps/backend/src/services/game.service.ts','apps/backend/prisma/schema.prisma','apps/frontend/components/layout/AppLayoutShell.tsx','apps/frontend/context/AuthContext.tsx','apps/frontend/lib/api.ts','apps/frontend/lib/types.ts','apps/frontend/app/auth/login/page.tsx','apps/frontend/app/auth/register/page.tsx']) add(file);
  // Keep production's existing game access policy; only the internal course scope is needed.
  files['apps/backend/src/services/game.service.ts'] = files['apps/backend/src/services/game.service.ts'].replace("import { assertGameAccess } from './game-access.service';\n", '').replace('  await assertGameAccess(opts.userId, opts.gameType);\n', '').replace('  await assertGameAccess(userId, session.gameType);\n', '');
  for (const name of fs.readdirSync(path.join(root, 'apps/backend/prisma/migrations'))) { const file = `apps/backend/prisma/migrations/${name}/migration.sql`; if (/^\d{14}_/.test(name) && fs.existsSync(path.join(root, file))) add(file); }
  const local = dotenv.parse(fs.readFileSync(path.join(root, 'apps/backend/.env.course.local')));
  const bunny = {};
  for (const name of ['BUNNY_STREAM_LIBRARY_ID','BUNNY_STREAM_API_KEY','BUNNY_STREAM_READ_ONLY_KEY','BUNNY_STREAM_CDN_HOST','BUNNY_STREAM_TOKEN_KEY']) { if (!local[name]) throw new Error(`Missing ${name}`); bunny[name] = local[name]; }
  const target = path.join(root, 'artifacts/course-platform/production/release.json');
  const previous = fs.existsSync(target) ? JSON.parse(fs.readFileSync(target)) : null;
  const stage = process.env.COURSE_RELEASE_RESUME === 'true' && previous?.state === 'FAILED' ? previous.stage : `${APP_DIR}/.course-releases/course-${new Date().toISOString().replace(/[-:.]/g, '')}`;
  fs.writeFileSync(target, JSON.stringify({ stage, state: 'PREPARING', manifestSha256: crypto.createHash('sha256').update(JSON.stringify(files)).digest('hex') }, null, 2));
  const remote = String.raw`
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto');
const stage=__COURSE_STAGE_JSON__,files=__COURSE_FILES_JSON__,bunny=__COURSE_BUNNY_JSON__,restore=__COURSE_RESTORE_JSON__;
const original='/var/www/vocabjp',oldBackend=original+'/apps/backend',oldFrontend=original+'/apps/frontend';
const activeDirectory=service=>cp.execFileSync('systemctl',['show',service,'--property=WorkingDirectory','--value'],{encoding:'utf8'}).trim();
const sourceBackend=activeDirectory('vocabjp-backend'),sourceFrontend=activeDirectory('vocabjp-frontend');
for(const [directory,app]of [[sourceBackend,'backend'],[sourceFrontend,'frontend']])if(directory!==original+'/apps/'+app&&!new RegExp('^/var/www/vocabjp/\\.course-releases/course-\\d{8}T\\d{9}Z/apps/'+app+'$').test(directory))throw new Error('Unexpected active application source');
if(!/^\/var\/www\/vocabjp\/\.course-releases\/course-\d{8}T\d{9}Z$/.test(stage))throw new Error('Unsafe release path');
fs.mkdirSync(stage,{recursive:true,mode:0o700});
const progress=name=>fs.writeFileSync(stage+'/prepare-progress.json',JSON.stringify({phase:name,at:new Date().toISOString()}));
const log=fs.openSync(stage+'/prepare.log','w',0o600);
const run=(file,args,options={})=>{const result=cp.spawnSync(file,args,{cwd:stage,stdio:['ignore',log,log],timeout:300000,...options});if(result.status!==0)throw new Error('Step failed: '+file+' exit '+result.status);};
const copy=(from,to)=>{if(fs.existsSync(from)){fs.mkdirSync(path.dirname(to),{recursive:true});fs.cpSync(from,to,{recursive:true,dereference:true});}};
const baseline={};for(const file of Object.keys(files)){const source=file.startsWith('apps/backend/')?sourceBackend+'/'+file.slice(13):sourceFrontend+'/'+file.slice(14);if(fs.existsSync(source))baseline[source]=crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex');}
fs.writeFileSync(stage+'/baseline.json',JSON.stringify(baseline));
fs.writeFileSync(stage+'/baseline-sources.json',JSON.stringify({backend:sourceBackend,frontend:sourceFrontend}));
(async()=>{
 progress('copy existing application sources');
 for(const dir of ['src','prisma'])copy(sourceBackend+'/'+dir,stage+'/apps/backend/'+dir);
 for(const file of ['package.json','tsconfig.json'])copy(sourceBackend+'/'+file,stage+'/apps/backend/'+file);
 for(const dir of ['app','components','context','lib','hooks','public'])copy(sourceFrontend+'/'+dir,stage+'/apps/frontend/'+dir);
 for(const file of ['package.json','tsconfig.json','next-env.d.ts','next.config.mjs','tailwind.config.ts','postcss.config.mjs','postcss.config.js','.eslintrc.json','.env.local'])copy(sourceFrontend+'/'+file,stage+'/apps/frontend/'+file);
 if(!fs.existsSync(stage+'/apps/frontend/node_modules'))fs.symlinkSync(oldFrontend+'/node_modules',stage+'/apps/frontend/node_modules','dir');
 const backendModules=stage+'/apps/backend/node_modules';fs.mkdirSync(backendModules,{recursive:true});
 for(const name of fs.readdirSync(oldBackend+'/node_modules')){
  if(['@prisma','.prisma','.bin'].includes(name))continue;
  const link=backendModules+'/'+name;if(!fs.existsSync(link))fs.symlinkSync(oldBackend+'/node_modules/'+name,link,'dir');
 }
 for(const [name,content]of Object.entries(files)){if(name.includes('..'))throw new Error('Invalid release file');const file=path.join(stage,name);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,content);}
 const backendConfig=JSON.parse(fs.readFileSync(stage+'/apps/backend/tsconfig.json','utf8'));
 backendConfig.compilerOptions.typeRoots=[oldBackend+'/node_modules/@types',original+'/node_modules/@types'];
 backendConfig.exclude=[...(backendConfig.exclude||[]),'src/**/*.test.ts'];
 fs.writeFileSync(stage+'/apps/backend/tsconfig.json',JSON.stringify(backendConfig));
 fs.writeFileSync(stage+'/package.json',JSON.stringify({name:'edujp-course-release',private:true,version:'1.0.0',dependencies:{'hls.js':'1.7.3','tus-js-client':'4.3.1','pdfjs-dist':'6.4.299'}}));
 const dotenv=require(require.resolve('dotenv',{paths:[oldBackend]}));
 const base=dotenv.parse(fs.readFileSync(oldBackend+'/.env'));
 const production={...base,...bunny,COURSES_ENABLED:'true',AUTH_SINGLE_SESSION_ENABLED:'true',COURSE_PUSH_ENABLED:'false',COURSE_PRIVATE_MEDIA_ROOT:original+'/private-course-media',COURSE_PUBLIC_API_URL:'https://edujp.uz/api',COURSE_PLAYER_ORIGIN:'https://edujp.uz',COURSE_MEDIA_TOKEN_SECRET:crypto.randomBytes(48).toString('hex'),NODE_ENV:'production',HOST:'127.0.0.1',PORT:'4000'};
 const url=new URL(base.DATABASE_URL);if(url.pathname!=='/vocabjp'||!['localhost','127.0.0.1'].includes(url.hostname))throw new Error('Unexpected datasource');url.pathname='/'+restore;
 const canary={...production,DATABASE_URL:url.href,PORT:'7506',COURSE_PRIVATE_MEDIA_ROOT:stage+'/private-course-media',JWT_ACCESS_SECRET:crypto.randomBytes(48).toString('hex'),JWT_REFRESH_SECRET:crypto.randomBytes(48).toString('hex')};
 for(const name of Object.keys(canary))if(/BOT|TELEGRAM/.test(name))canary[name]='';
 const envText=env=>Object.entries(env).map(([key,value])=>key+'='+JSON.stringify(value)).join('\n')+'\n';
 fs.writeFileSync(stage+'/apps/backend/.env',envText(canary),{mode:0o600});
 fs.writeFileSync(stage+'/apps/backend/.env.production-ready',envText(production),{mode:0o600});
 progress('install isolated player dependencies');
 run('npm',['install','--ignore-scripts','--no-audit','--no-fund'],{env:{...process.env,NODE_ENV:'production'}});
 const client=path.dirname(require.resolve('@prisma/client/package.json',{paths:[oldBackend]}));
 copy(client,stage+'/node_modules/@prisma/client');
 const schema=stage+'/apps/backend/prisma/schema.prisma';
 fs.writeFileSync(schema,fs.readFileSync(schema,'utf8').replace('provider = "prisma-client-js"','provider = "prisma-client-js"\n  output = '+JSON.stringify(stage+'/node_modules/.prisma/client')));
 progress('generate isolated Prisma client');
 run(process.execPath,[require.resolve('prisma/build/index.js',{paths:[oldBackend]}),'generate','--schema',schema],{env:{...process.env,...canary}});
 progress('compile candidate backend');
 run(process.execPath,[require.resolve('typescript/bin/tsc',{paths:[oldBackend]}),'-p','tsconfig.json'],{cwd:stage+'/apps/backend',env:{...process.env,...canary}});
 progress('build candidate frontend');
 run(process.execPath,[stage+'/apps/frontend/scripts/prepare-course-pdf.cjs']);
 run(process.execPath,[require.resolve('next/dist/bin/next',{paths:[oldFrontend]}),'build'],{cwd:stage+'/apps/frontend',env:{...process.env,NODE_ENV:'production',NEXT_TELEMETRY_DISABLED:'1',NEXT_PUBLIC_API_URL:'/api',NODE_OPTIONS:'--max-old-space-size=2048'}});
 progress('test candidate on restored database');
 const uploads=stage+'/apps/backend/uploads';
 if(!fs.existsSync(uploads))fs.symlinkSync(oldBackend+'/uploads',uploads,'dir');
 const uid=Number(cp.execFileSync('id',['-u','vocabjp'],{encoding:'utf8'})),gid=Number(cp.execFileSync('id',['-g','vocabjp'],{encoding:'utf8'}));
 // The service can traverse the root-owned release container; other users cannot.
 fs.chownSync(path.dirname(stage),0,gid);fs.chmodSync(path.dirname(stage),0o710);
 const launcher=stage+'/canary.cjs';
 fs.writeFileSync(launcher,"require("+JSON.stringify(require.resolve('dotenv',{paths:[oldBackend]}))+").config({path:"+JSON.stringify(stage+'/apps/backend/.env')+",override:true});require("+JSON.stringify(require.resolve('express-async-errors',{paths:[oldBackend]}))+");require("+JSON.stringify(stage+'/apps/backend/dist/app.js')+").default.listen(7506,'127.0.0.1');");
 run('chown',['-R','-h','vocabjp:vocabjp',stage]);
 const child=cp.spawn(process.execPath,[launcher],{cwd:stage+'/apps/backend',detached:true,uid,gid,env:{...process.env,...canary},stdio:['ignore',log,log]});child.unref();fs.writeFileSync(stage+'/canary.pid',String(child.pid));
 let health=0;for(let i=0;i<25;i++){try{health=(await fetch('http://127.0.0.1:7506/api/health',{signal:AbortSignal.timeout(2000)})).status;if(health===200)break;}catch{}await new Promise(resolve=>setTimeout(resolve,1000));}
 if(health!==200)throw new Error('Canary API did not start');
 Object.assign(process.env,canary);
 const db=require(stage+'/apps/backend/dist/lib/prisma.js').default;
 try{
  const owner=await db.user.findFirst({where:{username:'kazokiADMIN',role:'ADMIN'},select:{id:true,username:true,email:true,role:true}});if(!owner)throw new Error('Existing owner account not found');
  const seeded=await require(stage+'/apps/backend/dist/course/service.js').initializeN5(owner.id);
  const tokens=await require(stage+'/apps/backend/dist/services/single-session.service.js').issueSingleSession(owner);
  const response=await fetch('http://127.0.0.1:7506/api/courses/staff/courses',{headers:{Authorization:'Bearer '+tokens.accessToken}});
  const data=await response.json();const lessonCount=data.courses?.find(course=>course.slug==='n5')?.lessons?.length;
  const unauthorized=(await fetch('http://127.0.0.1:7506/api/courses/staff/courses')).status;
  const webhook=(await fetch('http://127.0.0.1:7506/api/course-webhooks/bunny',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status;
  if(response.status!==200||lessonCount!==25||unauthorized!==401||webhook!==401)throw new Error('Candidate API acceptance failed');
  const report={preparedAt:new Date().toISOString(),stage,state:'READY',backendCompiled:true,frontendBuilt:true,health,staffStatus:response.status,lessons:lessonCount,unauthorizedStatus:unauthorized,unsignedWebhookStatus:webhook,canaryPid:child.pid,restoreDatabase:restore,courseId:seeded.courseId,scope:'Candidate only, restored DB only. Production services and main DB unchanged; unrelated production source preserved.'};
  fs.writeFileSync(stage+'/prepare-result.json',JSON.stringify(report));progress('ready');process.stdout.write(JSON.stringify(report));
 }finally{await db.$disconnect();}
})().catch(error=>{const lines=fs.readFileSync(stage+'/prepare.log','utf8').split('\n').filter(line=>/error TS\d+|Module not found|Type error:|Error:|Failed to compile/.test(line)).slice(-12);const report={stage,state:'FAILED',phase:JSON.parse(fs.readFileSync(stage+'/prepare-progress.json')).phase,message:error.message,diagnostics:lines.map(line=>line.slice(0,350).replace(/https?:\/\/\S+/g,'[URL]'))};fs.writeFileSync(stage+'/prepare-result.json',JSON.stringify(report));process.stdout.write(JSON.stringify(report));process.exitCode=1;});
`.replace('__COURSE_STAGE_JSON__',()=>JSON.stringify(stage)).replace('__COURSE_FILES_JSON__',()=>JSON.stringify(files)).replace('__COURSE_BUNNY_JSON__',()=>JSON.stringify(bunny)).replace('__COURSE_RESTORE_JSON__',()=>JSON.stringify(evidence.restoreDatabase));
  new (require('node:vm').Script)(remote); // Validate before sending any code or configuration.
  const ssh = await connect();
  try {
    const result = await ssh.execCommand('node', { cwd: APP_DIR, stdin: remote });
    if (!result.stdout.trim().startsWith('{')) throw new Error('Preparation failed; raw remote output suppressed.');
    const report = { ...JSON.parse(result.stdout), manifestSha256: crypto.createHash('sha256').update(JSON.stringify(files)).digest('hex') };
    fs.writeFileSync(target,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(result.code!==0||report.state!=='READY')process.exitCode=1;
  } finally { ssh.dispose(); }
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
