/**
 * KitsuGO release (2026-10-19): backend + web from the local working tree.
 *
 *   node scripts/deploy-kitsugo-release.cjs --prepare   build and test a candidate next to the live release
 *     add --allow-delete=apps/backend/src/x.ts,... when files were deleted on purpose locally
 *   node scripts/deploy-kitsugo-release.cjs --promote   back up the DB, migrate, switch services (auto-rollback)
 *
 * The server has no Git checkout. A candidate is a copy of the two active
 * releases with every locally changed source file written over it, so work
 * already on the server is kept. Server-tuned package.json / tsconfig.json
 * files are never replaced.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { connect, APP_DIR } = require('./lib/ssh');

const root = path.resolve(__dirname, '..');
const reportFile = path.join(root, 'artifacts/kitsugo-release/release.json');
const SETS = {
  backend: { local: 'apps/backend', prefix: 'apps/backend', dirs: ['src', 'prisma'], keep: [] },
  frontend: {
    local: 'apps/frontend', prefix: 'apps/frontend',
    dirs: ['app', 'components', 'context', 'hooks', 'lib', 'public', 'next.config.mjs', 'tailwind.config.ts', 'postcss.config.mjs'],
    keep: [],
  },
  // Types shared by the web admin and the backend; a release keeps its copy in packages/.
  shared: { local: 'packages/shared', prefix: 'packages/shared', dirs: ['src'], keep: [] },
};
const TEXT = /\.(tsx?|jsx?|mjs|cjs|css|json|md|prisma|sql|html|txt|svg)$/;
const SKIP = new Set(['node_modules', '.next', 'dist', 'tsconfig.tsbuildinfo', 'uploads']);

/** Same walker runs locally and on the server; CRLF is ignored for text. */
const HASH_TREE = String.raw`
const hashTree=(base,dirs)=>{const fs=require('fs'),path=require('path'),crypto=require('crypto');
const TEXT=/\.(tsx?|jsx?|mjs|cjs|css|json|md|prisma|sql|html|txt|svg)$/,SKIP=new Set(['node_modules','.next','dist','tsconfig.tsbuildinfo','uploads']);
const out={};const walk=rel=>{const p=path.join(base,rel);let st;try{st=fs.lstatSync(p)}catch{return}
if(st.isSymbolicLink())return;if(st.isDirectory()){for(const n of fs.readdirSync(p))if(!SKIP.has(n))walk(path.posix.join(rel,n));return}
let b=fs.readFileSync(p);if(TEXT.test(p))b=Buffer.from(b.toString('utf8').replace(/\r\n/g,'\n'));
out[rel]=crypto.createHash('sha1').update(b).digest('hex');};for(const d of dirs)walk(d);return out;};`;
// eslint-disable-next-line no-new-func
const hashTree = new Function('require', `${HASH_TREE}; return hashTree;`)(require);

async function main() {
  if (APP_DIR !== '/var/www/vocabjp' || process.env.DEPLOY_HOST !== '13.140.169.200') throw Error('Unexpected deployment target');
  const mode = process.argv[2];
  const ssh = await connect();
  const run = async (script) => {
    const r = await ssh.execCommand('node -', { stdin: script });
    if (r.code !== 0) throw Error((r.stderr || r.stdout || 'remote step failed').slice(-4000));
    return r.stdout.trim();
  };
  try {
    if (mode === '--prepare') {
      const active = JSON.parse(await run(`const cp=require('child_process');const w=s=>cp.execFileSync('systemctl',['show',s,'--property=WorkingDirectory','--value'],{encoding:'utf8'}).trim();console.log(JSON.stringify({backend:w('vocabjp-backend'),frontend:w('vocabjp-frontend')}))`));
      for (const dir of Object.values(active)) if (!/^\/var\/www\/vocabjp\/\.[a-z]+-releases\/[a-z]+-\d{8}T\d{9}Z\/apps\/(backend|frontend)$/.test(dir)) throw Error('Unexpected active release ' + dir);

      active.shared = active.backend.replace(/\/apps\/backend$/, '/packages/shared');
      const files = {};
      const baseline = {};
      // Files removed locally on purpose; anything else missing locally stops the deploy.
      const allowDelete = new Set((process.argv.find((a) => a.startsWith('--allow-delete=')) || '').slice('--allow-delete='.length).split(',').filter(Boolean));
      const deletions = [];
      for (const [name, set] of Object.entries(SETS)) {
        const remote = JSON.parse(await run(`${HASH_TREE};console.log(JSON.stringify(hashTree(${JSON.stringify(active[name])},${JSON.stringify(set.dirs)})))`));
        const local = hashTree(path.join(root, set.local), set.dirs);
        const onlyRemote = Object.keys(remote).filter((f) => !(f in local));
        const unexpected = onlyRemote.filter((f) => !allowDelete.has(`${set.prefix}/${f}`));
        if (unexpected.length) throw Error(`${name}: files exist only on the server: ${unexpected.join(', ')} (pass --allow-delete=${set.prefix}/<file> if removed on purpose)`);
        deletions.push(...onlyRemote.map((f) => `${set.prefix}/${f}`));
        for (const [rel, hash] of Object.entries(local)) {
          if (remote[rel] === hash) continue;
          files[`${set.prefix}/${rel}`] = fs.readFileSync(path.join(root, set.local, rel)).toString('base64');
          baseline[`${set.prefix}/${rel}`] = remote[rel] ?? null;
        }
      }
      console.log(`Uploading ${Object.keys(files).length} changed files`);
      const stage = `${APP_DIR}/.kitsugo-releases/kitsugo-${new Date().toISOString().replace(/[-:.]/g, '')}`;
      const remote = PREPARE.replace('__STAGE__', () => JSON.stringify(stage))
        .replace('__ACTIVE__', () => JSON.stringify(active))
        .replace('__FILES__', () => JSON.stringify(files))
        .replace('__BASELINE__', () => JSON.stringify(baseline))
        .replace('__DELETIONS__', () => JSON.stringify(deletions));
      if (deletions.length) console.log(`Removing ${deletions.length} deleted files: ${deletions.join(', ')}`);
      new (require('node:vm').Script)(remote);
      const out = await run(remote);
      const report = JSON.parse(out.split('\n').pop());
      fs.mkdirSync(path.dirname(reportFile), { recursive: true });
      fs.writeFileSync(reportFile, JSON.stringify({ ...report, files: Object.keys(files) }, null, 2));
      console.log(JSON.stringify(report, null, 2));
      if (report.state !== 'READY') process.exitCode = 1;
    } else if (mode === '--promote') {
      const prepared = JSON.parse(fs.readFileSync(reportFile, 'utf8'));
      if (prepared.state !== 'READY') throw Error('No ready candidate');
      const policy = Object.fromEntries(['privacy.html', 'delete-account.html'].map((n) => [n, fs.readFileSync(path.join(root, 'apps/frontend/public', n)).toString('base64')]));
      const remote = PROMOTE.replace('__STAGE__', () => JSON.stringify(prepared.stage)).replace('__POLICY__', () => JSON.stringify(policy));
      new (require('node:vm').Script)(remote);
      const r = await ssh.execCommand('node -', { stdin: remote });
      const report = JSON.parse(r.stdout.trim().split('\n').pop() || '{}');
      fs.writeFileSync(path.join(path.dirname(reportFile), 'promotion.json'), JSON.stringify(report, null, 2));
      console.log(JSON.stringify(report, null, 2));
      if (!report.passed) { if (r.stderr) console.error(r.stderr.slice(-3000)); process.exitCode = 1; }
    } else throw Error('Use --prepare or --promote');
  } finally {
    ssh.dispose();
  }
}

const PREPARE = String.raw`
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto'),net=require('net');
const stage=__STAGE__,active=__ACTIVE__,files=__FILES__,baseline=__BASELINE__,deletions=__DELETIONS__;
const original='/var/www/vocabjp',oldBackend=original+'/apps/backend',oldFrontend=original+'/apps/frontend';
if(!/^\/var\/www\/vocabjp\/\.kitsugo-releases\/kitsugo-\d{8}T\d{9}Z$/.test(stage))throw Error('Unsafe stage');
const backendRoot=path.resolve(active.backend,'../..');
fs.mkdirSync(path.dirname(stage),{recursive:true});
const gid=Number(cp.execFileSync('id',['-g','vocabjp'],{encoding:'utf8'})),uid=Number(cp.execFileSync('id',['-u','vocabjp'],{encoding:'utf8'}));
fs.chownSync(path.dirname(stage),0,gid);fs.chmodSync(path.dirname(stage),0o710);
fs.mkdirSync(stage,{mode:0o750});
const log=fs.openSync(stage+'/prepare.log','a',0o600);
const progress=phase=>fs.writeFileSync(stage+'/progress.json',JSON.stringify({phase,at:new Date().toISOString()}));
const run=(file,args,options={})=>{const r=cp.spawnSync(file,args,{cwd:stage,stdio:['ignore',log,log],timeout:900000,...options});if(r.status!==0)throw Error('Step failed: '+path.basename(file)+' '+args.slice(0,2).join(' ')+' exit '+r.status);};
const health=async(url,expected=200,attempts=40)=>{let last;for(let i=0;i<attempts;i++){try{const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(15000)});const body=await r.text();if(r.status===expected)return body;last=r.status;}catch(e){last=e.message;}await new Promise(s=>setTimeout(s,1500));}throw Error('Health failed '+url+': '+last);};
const freePort=()=>new Promise((res,rej)=>{const s=net.createServer();s.once('error',rej);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>res(p));});});
(async()=>{
 progress('verify baseline');
 for(const [rel,hash]of Object.entries(baseline)){
  const file=rel.startsWith('packages/shared/')?backendRoot+'/'+rel:(()=>{const app=rel.startsWith('apps/backend/')?'backend':'frontend';return active[app]+'/'+rel.slice(('apps/'+app+'/').length);})();
  const now=fs.existsSync(file)?(()=>{let b=fs.readFileSync(file);if(/\.(tsx?|jsx?|mjs|cjs|css|json|md|prisma|sql|html|txt|svg)$/.test(file))b=Buffer.from(b.toString('utf8').replace(/\r\n/g,'\n'));return crypto.createHash('sha1').update(b).digest('hex');})():null;
  if(now!==hash)throw Error('Server file changed since comparison: '+rel);
 }
 progress('copy active releases');
 for(const name of ['node_modules','.apple-runtime','packages','package.json'])if(fs.existsSync(backendRoot+'/'+name))fs.cpSync(backendRoot+'/'+name,stage+'/'+name,{recursive:true,dereference:false,verbatimSymlinks:true});
 fs.cpSync(active.backend,stage+'/apps/backend',{recursive:true,dereference:false,verbatimSymlinks:true,filter:s=>s!==active.backend+'/dist'});
 fs.cpSync(active.frontend,stage+'/apps/frontend',{recursive:true,dereference:false,verbatimSymlinks:true,filter:s=>!(s===active.frontend+'/.next'||s===active.frontend+'/node_modules'||s.endsWith('tsconfig.tsbuildinfo'))});
 fs.symlinkSync(oldFrontend+'/node_modules',stage+'/apps/frontend/node_modules','dir');
 progress('write changed files');
 for(const rel of deletions){if(rel.includes('..')||!/^(apps\/(backend|frontend)|packages\/shared)\//.test(rel))throw Error('Bad path '+rel);fs.rmSync(stage+'/'+rel,{force:true});}
 for(const [rel,b64]of Object.entries(files)){if(rel.includes('..')||!/^(apps\/(backend|frontend)|packages\/shared)\//.test(rel))throw Error('Bad path '+rel);const target=stage+'/'+rel;fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,Buffer.from(b64,'base64'));}
 const schema=stage+'/apps/backend/prisma/schema.prisma';let text=fs.readFileSync(schema,'utf8');
 text=text.replace(/\n\s*output\s*=.*\n/,'\n').replace('provider = "prisma-client-js"','provider = "prisma-client-js"\n  output = '+JSON.stringify(stage+'/node_modules/.prisma/client'));
 fs.writeFileSync(schema,text);
 const dotenv=require(require.resolve('dotenv',{paths:[oldBackend]}));
 const env=dotenv.parse(fs.readFileSync(stage+'/apps/backend/.env'));
 const db=new URL(env.DATABASE_URL);if(db.pathname!=='/vocabjp'||!['localhost','127.0.0.1'].includes(db.hostname))throw Error('Unexpected datasource');
 progress('prisma generate');
 // Same trick as the sensei/apple releases: point the generator straight at
 // the release's own client, or the CLI tries (and fails) to pnpm-install one.
 fs.writeFileSync(schema,text.replace('provider = "prisma-client-js"','provider = '+JSON.stringify('node '+stage+'/node_modules/@prisma/client/generator-build/index.js')));
 try{run(process.execPath,[require.resolve('prisma/build/index.js',{paths:[oldBackend]}),'generate','--schema',schema],{cwd:stage+'/apps/backend',env:{...process.env,...env}});}finally{fs.writeFileSync(schema,text);}
 progress('compile backend');
 run(process.execPath,[require.resolve('typescript/bin/tsc',{paths:[oldBackend]}),'-p','tsconfig.json'],{cwd:stage+'/apps/backend'});
 if(!fs.existsSync(stage+'/apps/backend/dist/index.js'))throw Error('Backend dist missing');
 progress('build frontend');
 run(process.execPath,[require.resolve('next/dist/bin/next',{paths:[oldFrontend]}),'build'],{cwd:stage+'/apps/frontend',env:{...process.env,NODE_ENV:'production',NEXT_TELEMETRY_DISABLED:'1',NEXT_PUBLIC_API_URL:'/api',NODE_OPTIONS:'--max-old-space-size=2048'}});
 run('chown',['-R','-h','vocabjp:vocabjp',stage]);
 progress('canary');
 const apiPort=await freePort(),webPort=await freePort();
 const launcher=stage+'/canary-api.cjs';
 fs.writeFileSync(launcher,'require('+JSON.stringify(require.resolve('dotenv',{paths:[oldBackend]}))+').config({path:'+JSON.stringify(stage+'/apps/backend/.env')+',override:true});require('+JSON.stringify(require.resolve('express-async-errors',{paths:[oldBackend]}))+');require('+JSON.stringify(stage+'/apps/backend/dist/app.js')+').default.listen('+apiPort+",'127.0.0.1');");
 const api=cp.spawn(process.execPath,[launcher],{cwd:stage+'/apps/backend',uid,gid,stdio:['ignore',log,log],env:{...process.env,NODE_ENV:'production'}});
 const web=cp.spawn(process.execPath,[require.resolve('next/dist/bin/next',{paths:[oldFrontend]}),'start','-H','127.0.0.1','-p',String(webPort)],{cwd:stage+'/apps/frontend',uid,gid,stdio:['ignore',log,log],env:{...process.env,NODE_ENV:'production'}});
 const checks={};
 try{
  await health('http://127.0.0.1:'+apiPort+'/api/health');checks.apiHealth=200;
  const words=JSON.parse(await health('http://127.0.0.1:'+apiPort+'/api/words?search=taberu&limit=5'));checks.romajiSearch=words.data.length;
  for(const p of ['/','/dictionary','/jlpt','/premium','/auth/login','/robots.txt','/admin'])await health('http://127.0.0.1:'+webPort+p);
  const home=await health('http://127.0.0.1:'+webPort+'/');if(!home.includes('KitsuGO')||!home.includes('data-guest-shell'))throw Error('Landing HTML unexpected');
  checks.pages='ok';
 }finally{api.kill('SIGTERM');web.kill('SIGTERM');}
 const report={state:'READY',stage,active,checks,preparedAt:new Date().toISOString()};
 fs.writeFileSync(stage+'/status.json',JSON.stringify(report,null,2));progress('ready');console.log(JSON.stringify(report));
})().catch(error=>{const tail=fs.existsSync(stage+'/prepare.log')?fs.readFileSync(stage+'/prepare.log','utf8').split('\n').filter(l=>/error|Error|failed|Failed/.test(l)).slice(-15):[];const report={state:'FAILED',stage,message:error.message,diagnostics:tail.map(l=>l.slice(0,300))};try{fs.writeFileSync(stage+'/status.json',JSON.stringify(report,null,2));}catch{}console.log(JSON.stringify(report));});
`;

const PROMOTE = String.raw`
const fs=require('fs'),path=require('path'),cp=require('child_process');
const stage=__STAGE__,policy=__POLICY__,original='/var/www/vocabjp',oldBackend=original+'/apps/backend';
if(!/^\/var\/www\/vocabjp\/\.kitsugo-releases\/kitsugo-\d{8}T\d{9}Z$/.test(stage))throw Error('Unsafe stage');
const state=JSON.parse(fs.readFileSync(stage+'/status.json','utf8'));
const stamp=new Date().toISOString().replace(/[-:.]/g,''),backup='/var/backups/vocabjp/kitsugo-promotion-'+stamp;
fs.mkdirSync(backup,{mode:0o700});const log=fs.openSync(backup+'/promotion.log','a',0o600);
let phase='start';const progress=p=>{phase=p;fs.writeFileSync(backup+'/progress.json',JSON.stringify({phase:p,at:new Date().toISOString()}));};
const run=(file,args,options={})=>{const r=cp.spawnSync(file,args,{stdio:['ignore',log,log],timeout:300000,...options});if(r.status!==0)throw Error('Command failed: '+file+' '+args.slice(0,2).join(' '));};
const show=s=>cp.execFileSync('systemctl',['show',s,'--property=WorkingDirectory','--value'],{encoding:'utf8'}).trim();
const atomic=(file,data,mode=0o644)=>{fs.writeFileSync(file+'.tmp-'+stamp,data,{mode});fs.renameSync(file+'.tmp-'+stamp,file);};
const health=async(url,expected=200,attempts=40)=>{let last;for(let i=0;i<attempts;i++){try{const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(15000)});const body=await r.text();if(r.status===expected)return body;last=r.status;}catch(e){last=e.message;}await new Promise(s=>setTimeout(s,1500));}throw Error('Health failed '+url+': '+last);};
const drops={backend:'/etc/systemd/system/vocabjp-backend.service.d/99-sensei-release.conf',frontend:'/etc/systemd/system/vocabjp-frontend.service.d/99-sensei-release.conf'};
const previous={backend:fs.readFileSync(drops.backend,'utf8'),frontend:fs.readFileSync(drops.frontend,'utf8')};
const policyDir='/var/www/edujp-policy',previousPolicy={};
let migrated=false,switched=false;
(async()=>{
 progress('verify');
 if(state.state!=='READY')throw Error('Candidate not ready');
 if(show('vocabjp-backend')!==state.active.backend||show('vocabjp-frontend')!==state.active.frontend)throw Error('Active release changed since preparation');
 fs.writeFileSync(backup+'/backend.override',previous.backend);fs.writeFileSync(backup+'/frontend.override',previous.frontend);
 progress('database backup');
 const dump=backup+'/before-kitsugo.dump',out=fs.openSync(dump,'wx',0o600);
 try{run('runuser',['-u','vocabjp','--','pg_dump','-Fc','-d','vocabjp'],{stdio:['ignore',out,log]});}finally{fs.closeSync(out);}
 if(fs.statSync(dump).size<100000)throw Error('Database backup unexpectedly small');
 progress('migrate');
 const dotenv=require(require.resolve('dotenv',{paths:[oldBackend]}));
 const env=dotenv.parse(fs.readFileSync(stage+'/apps/backend/.env'));
 const db=new URL(env.DATABASE_URL);if(db.pathname!=='/vocabjp')throw Error('Unexpected datasource');
 // Apply each migration the database has not recorded yet, oldest first,
 // each in one transaction, then record it — the same way the sensei and
 // apple releases did.
 const cli=require.resolve('prisma/build/index.js',{paths:[oldBackend]}),schema=stage+'/apps/backend/prisma/schema.prisma';
 const done=new Set(cp.execFileSync('runuser',['-u','vocabjp','--','psql','-d','vocabjp','-Atqc',"SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL"],{encoding:'utf8'}).split('\n').map(s=>s.trim()).filter(Boolean));
 const dir=stage+'/apps/backend/prisma/migrations';
 const pending=fs.readdirSync(dir).filter(n=>/^\d{14}_/.test(n)&&fs.existsSync(dir+'/'+n+'/migration.sql')&&!done.has(n)).sort();
 for(const name of pending){
  const wrapped=backup+'/'+name+'.sql';fs.writeFileSync(wrapped,'BEGIN;\n'+fs.readFileSync(dir+'/'+name+'/migration.sql','utf8')+'\nCOMMIT;\n',{mode:0o600});
  run(process.execPath,[cli,'db','execute','--file',wrapped,'--schema',schema],{cwd:stage+'/apps/backend',env:{...process.env,...env}});
  run(process.execPath,[cli,'migrate','resolve','--applied',name,'--schema',schema],{cwd:stage+'/apps/backend',env:{...process.env,...env}});
 }
 fs.writeFileSync(backup+'/migrations-applied.json',JSON.stringify(pending));
 migrated=true;
 progress('switch');switched=true;
 fs.mkdirSync(stage+'/apps/frontend/.next/cache',{recursive:true});run('chown',['-R','vocabjp:vocabjp',stage+'/apps/frontend/.next/cache']);
 let b=previous.backend.replace(/^WorkingDirectory=.*$/m,'WorkingDirectory='+stage+'/apps/backend').replace(/^ExecStart=\/usr\/bin\/node .*$/m,'ExecStart=/usr/bin/node '+stage+'/apps/backend/dist/index.js');
 let f=previous.frontend.replace(/^WorkingDirectory=.*$/m,'WorkingDirectory='+stage+'/apps/frontend').replace(/^ReadWritePaths=.*$/m,'ReadWritePaths='+stage+'/apps/frontend/.next/cache');
 if(!b.includes(stage+'/apps/backend/dist/index.js')||!f.includes('WorkingDirectory='+stage))throw Error('Override layout unexpected');
 atomic(drops.backend,b);atomic(drops.frontend,f);
 run('systemctl',['daemon-reload']);
 run('systemctl',['restart','vocabjp-backend']);await health('http://127.0.0.1:4000/api/health');
 run('systemctl',['restart','vocabjp-frontend']);await health('http://127.0.0.1:3000/');
 progress('policy pages');
 for(const [name,b64]of Object.entries(policy)){const file=policyDir+'/'+name;previousPolicy[name]=fs.existsSync(file)?fs.readFileSync(file):null;if(previousPolicy[name])fs.writeFileSync(backup+'/'+name,previousPolicy[name]);atomic(file,Buffer.from(b64,'base64'));}
 progress('verify live');
 const checks={};
 checks.health=(await health('https://edujp.uz/api/health'),200);
 const home=await health('https://edujp.uz/');if(!home.includes('KitsuGO'))throw Error('Live landing missing brand');
 for(const p of ['/dictionary','/jlpt','/premium','/auth/login','/robots.txt','/admin','/privacy.html'])await health('https://edujp.uz'+p);
 const sitemap=await health('https://edujp.uz/sitemap.xml');checks.sitemapUrls=(sitemap.match(/<url>/g)||[]).length;
 await health('https://edujp.uz/api/admin/stats',401);
 const reset=await fetch('https://edujp.uz/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'a@b.uz',password:'x12345678'})});checks.emailLoginStatus=reset.status;
 const services={};for(const n of ['vocabjp-backend','vocabjp-frontend','nginx','postgresql']){services[n]=cp.execFileSync('systemctl',['is-active',n],{encoding:'utf8'}).trim();if(services[n]!=='active')throw Error(n+' inactive');}
 const report={passed:true,promotedAt:new Date().toISOString(),stage,backup,migrated,checks,services,previous:state.active};
 fs.writeFileSync(backup+'/result.json',JSON.stringify(report,null,2));fs.writeFileSync(stage+'/promotion.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
})().catch(async error=>{
 let rolledBack=false;
 if(switched){try{atomic(drops.backend,previous.backend);atomic(drops.frontend,previous.frontend);for(const [name,data]of Object.entries(previousPolicy))if(data)atomic(policyDir+'/'+name,data);run('systemctl',['daemon-reload']);run('systemctl',['restart','vocabjp-backend']);run('systemctl',['restart','vocabjp-frontend']);await health('https://edujp.uz/api/health');rolledBack=true;}catch{}}
 const report={passed:false,phase,message:error.message,stage,backup,migrated,codeRolledBack:rolledBack,note:'Migration is additive and stays; old code works with it.'};
 fs.writeFileSync(backup+'/result.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));process.exitCode=1;
});
`;

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
