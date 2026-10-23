/** Build the admin UI against the active server release, then promote with rollback. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { connect, APP_DIR } = require('./lib/ssh');

const root = path.resolve(__dirname, '..');
const reportFile = path.resolve(root, process.env.ADMIN_DEPLOY_REPORT || 'artifacts/admin-workspace/deployment.json');
const baselineDir = path.resolve(root, process.env.ADMIN_DEPLOY_BASELINE || 'artifacts/admin-workspace/deploy-baseline');
const files = [
  'app/admin/layout.tsx', 'app/admin/page.tsx', 'app/admin/users/page.tsx',
  'app/admin/admin.css', 'app/admin/payments/page.tsx',
  'components/admin/AdminGuard.tsx', 'components/admin/AdminNav.tsx',
  'components/admin/AdminWorkspace.tsx', 'components/admin/UserDetails.tsx',
  'components/admin/navigation.ts', 'components/layout/AppLayoutShell.tsx', 'lib/api.ts',
  'app/admin/ai/page.tsx', 'app/admin/ai/reports/page.tsx',
];
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const quote = text => `'${text.replace(/'/g, `'\\''`)}'`;

async function main() {
  if (APP_DIR !== '/var/www/vocabjp' || process.env.DEPLOY_HOST !== '13.140.169.200') throw Error('Unexpected deployment target');
  const mode = process.argv[2] || '--prepare';
  const ssh = await connect();
  async function run(script) {
    const response = await ssh.execCommand('node -', { stdin: script });
    if (response.code !== 0) throw Error(response.stderr || response.stdout || 'Remote step failed');
    return response.stdout.trim();
  }
  try {
    if (mode === '--capture-baseline') {
      const current = JSON.parse(await run(`const fs=require('fs'),cp=require('child_process'),path=require('path');const active=cp.execFileSync('systemctl',['show','vocabjp-frontend','--property=WorkingDirectory','--value'],{encoding:'utf8'}).trim();if(!active.startsWith('/var/www/vocabjp/'))throw Error('Unexpected source');console.log(JSON.stringify({active,root:path.resolve(active,'../..'),files:${JSON.stringify(files)}.filter(file=>fs.existsSync(active+'/'+file))}));`));
      fs.mkdirSync(baselineDir, { recursive: true });
      for (const file of current.files) {
        const target = path.join(baselineDir, file);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        await ssh.getFile(target, current.active + '/' + file);
      }
      fs.writeFileSync(path.join(baselineDir, 'server.json'), JSON.stringify(current, null, 2));
      console.log(JSON.stringify({ active: current.active, capturedFiles: current.files.length }));
    } else if (mode === '--prepare') {
      const stage = `${APP_DIR}/.admin-releases/admin-${new Date().toISOString().replace(/[-:.]/g, '')}`;
      const content = Object.fromEntries(files.map(file => [file, fs.readFileSync(path.join(root, 'apps/frontend', file), 'utf8')]));
      const expected = Object.fromEntries(files.filter(file => fs.existsSync(path.join(baselineDir, file))).map(file => [file, sha(fs.readFileSync(path.join(baselineDir, file)))]));
      const baseline = JSON.parse(fs.readFileSync(path.join(baselineDir, 'server.json')));
      const worker = String.raw`
const fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto');
const stage=__STAGE__,frontend=stage+'/apps/frontend';
const state=JSON.parse(fs.readFileSync(stage+'/status.json','utf8'));
const save=(phase,extra={})=>fs.writeFileSync(stage+'/status.json',JSON.stringify({...state,phase,updatedAt:new Date().toISOString(),...extra},null,2));
const next='/var/www/vocabjp/apps/frontend/node_modules/next/dist/bin/next';
const log=fs.openSync(stage+'/build.log','a',0o600);
try {
 save('BUILDING');
 const uid=Number(cp.execFileSync('id',['-u','vocabjp'],{encoding:'utf8'})),gid=Number(cp.execFileSync('id',['-g','vocabjp'],{encoding:'utf8'}));
 const result=cp.spawnSync(process.execPath,[next,'build'],{cwd:frontend,uid,gid,stdio:['ignore',log,log],timeout:900000,env:{...process.env,NODE_ENV:'production',NEXT_PUBLIC_API_URL:'/api',NEXT_TELEMETRY_DISABLED:'1',NODE_OPTIONS:'--max-old-space-size=2048'}});
 if(result.status!==0)throw Error('Frontend build failed: '+result.status+(result.error?' '+result.error.message:''));
 const manifest=JSON.parse(fs.readFileSync(frontend+'/.next/server/app-paths-manifest.json','utf8'));
 for(const route of ['/admin/page','/admin/users/page','/admin/payments/page','/admin/ai/page','/admin/ai/reports/page','/course-workspace/operator/page','/chat/page'])if(!manifest[route])throw Error('Missing route '+route);
 save('READY',{buildId:fs.readFileSync(frontend+'/.next/BUILD_ID','utf8').trim()});
}catch(error){save('FAILED',{error:error.message});process.exitCode=1;}finally{fs.closeSync(log);}
`.replace('__STAGE__', JSON.stringify(stage));
      const prepared = await run(String.raw`
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const stage=${JSON.stringify(stage)},files=${JSON.stringify(content)},expected=${JSON.stringify(expected)},baseline=${JSON.stringify(baseline)};
if(!/^\/var\/www\/vocabjp\/\.admin-releases\/admin-\d{8}T\d{9}Z$/.test(stage))throw Error('Unsafe release directory');
const active=cp.execFileSync('systemctl',['show','vocabjp-frontend','--property=WorkingDirectory','--value'],{encoding:'utf8'}).trim();
if(active!==baseline.active)throw Error('Active release changed since inspection');
const hashes={};for(const name of Object.keys(files)){const source=active+'/'+name;hashes[name]=fs.existsSync(source)?crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex'):null;if(expected[name]&&expected[name]!==hashes[name])throw Error('Remote file changed: '+name);}
const gid=Number(cp.execFileSync('id',['-g','vocabjp'],{encoding:'utf8'}));
fs.mkdirSync(path.dirname(stage),{recursive:true});fs.chownSync(path.dirname(stage),0,gid);fs.chmodSync(path.dirname(stage),0o710);
fs.mkdirSync(stage,{mode:0o750});
const frontend=stage+'/apps/frontend';fs.mkdirSync(frontend,{recursive:true});
fs.cpSync(active,frontend,{recursive:true,dereference:false,filter:source=>!['node_modules','.next','tsconfig.tsbuildinfo'].includes(path.basename(source))});
const activeRoot=path.resolve(active,'../..');
fs.cpSync(activeRoot+'/node_modules',stage+'/node_modules',{recursive:true,dereference:false});
if(!fs.existsSync(stage+'/node_modules/.pnpm'))fs.symlinkSync('/var/www/vocabjp/node_modules/.pnpm',stage+'/node_modules/.pnpm','dir');
fs.symlinkSync('/var/www/vocabjp/apps/frontend/node_modules',frontend+'/node_modules','dir');
if(fs.existsSync(activeRoot+'/packages'))fs.symlinkSync(activeRoot+'/packages',stage+'/packages','dir');
if(fs.existsSync(activeRoot+'/package.json'))fs.copyFileSync(activeRoot+'/package.json',stage+'/package.json');
for(const [name,source]of Object.entries(files)){const target=frontend+'/'+name;fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,source);}
const status={stage,active,baseline:hashes,preparedAt:new Date().toISOString(),phase:'PREPARED',files:Object.keys(files)};
fs.writeFileSync(stage+'/status.json',JSON.stringify(status,null,2));fs.writeFileSync(stage+'/build.cjs',${JSON.stringify(worker)});
cp.execFileSync('chown',['-R','-h','vocabjp:vocabjp',stage]);
console.log(JSON.stringify(status));`);
      const state = JSON.parse(prepared);
      fs.mkdirSync(path.dirname(reportFile), { recursive: true });
      fs.writeFileSync(reportFile, JSON.stringify(state, null, 2));
      const response = await ssh.execCommand(`nohup /usr/bin/node ${quote(stage + '/build.cjs')} > ${quote(stage + '/worker.log')} 2>&1 < /dev/null & echo $!`);
      if (response.code !== 0) throw Error(response.stderr || 'Cannot start candidate build');
      console.log(JSON.stringify({ stage, phase: 'BUILDING', workerPid: response.stdout.trim() }, null, 2));
    } else {
      const { stage } = JSON.parse(fs.readFileSync(reportFile));
      if (!/^\/var\/www\/vocabjp\/\.admin-releases\/admin-\d{8}T\d{9}Z$/.test(stage)) throw Error('Unsafe saved release directory');
      if (mode === '--status') {
        const status = JSON.parse(await run(`const fs=require('fs');const state=JSON.parse(fs.readFileSync(${JSON.stringify(stage + '/status.json')},'utf8'));console.log(JSON.stringify(state));`));
        fs.writeFileSync(reportFile, JSON.stringify(status, null, 2));
        console.log(JSON.stringify({ phase: status.phase, stage: status.stage, error: status.error, buildId: status.buildId }, null, 2));
        const output = await ssh.execCommand(`tail -n 14 ${quote(stage + '/build.log')}`);
        console.log(output.stdout);
      } else if (mode === '--promote') {
        const result = await run(promoteScript(stage));
        fs.writeFileSync(reportFile, result + '\n');
        console.log(result);
      } else throw Error('Use --capture-baseline, --prepare, --status, or --promote');
    }
  } finally { ssh.dispose(); }
}

function promoteScript(stage) {
  return String.raw`
const fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto'),net=require('node:net');
const stage=__STAGE__,state=JSON.parse(fs.readFileSync(stage+'/status.json','utf8'));
const frontend=stage+'/apps/frontend',drop='/etc/systemd/system/vocabjp-frontend.service.d/99-sensei-release.conf';
const command=(file,args)=>cp.execFileSync(file,args,{encoding:'utf8'}).trim();
const health=async(url,expected=200)=>{let last;for(let i=0;i<25;i++){try{const r=await fetch(url,{signal:AbortSignal.timeout(10000),redirect:'manual'});if(r.status===expected)return r;last=r.status;}catch(error){last=error.message;}await new Promise(resolve=>setTimeout(resolve,1000));}throw Error('Health failed '+url+': '+last);};
const atomic=(file,content)=>{fs.writeFileSync(file+'.tmp',content,{mode:0o644});fs.renameSync(file+'.tmp',file);};
(async()=>{
 if(state.phase!=='READY')throw Error('Candidate is not ready');
 if(command('systemctl',['show','vocabjp-frontend','--property=WorkingDirectory','--value'])!==state.active)throw Error('Active frontend changed before promotion');
 for(const [name,hash]of Object.entries(state.baseline)){const file=state.active+'/'+name;const current=fs.existsSync(file)?crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'):null;if(current!==hash)throw Error('Production source changed: '+name);}
 const port=await new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
 const uid=Number(command('id',['-u','vocabjp'])),gid=Number(command('id',['-g','vocabjp']));
 const log=fs.openSync(stage+'/canary.log','a',0o600);
 const canary=cp.spawn(process.execPath,['/var/www/vocabjp/apps/frontend/node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{cwd:frontend,uid,gid,stdio:['ignore',log,log],env:{...process.env,NODE_ENV:'production'}});
 try{for(const route of ['/admin','/admin/users','/admin/payments','/admin/ai','/admin/ai/reports','/','/course-workspace/operator','/chat'])await health('http://127.0.0.1:'+port+route);const page=await (await health('http://127.0.0.1:'+port+'/admin')).text();if(!page.includes('noindex')||!page.includes('Boshqaruv markazi'))throw Error('Admin metadata missing');await health('http://127.0.0.1:'+port+'/api/admin/stats',401);await health('http://127.0.0.1:'+port+'/api/ai/admin/usage',401);}finally{canary.kill('SIGTERM');fs.closeSync(log);}
 const previous=fs.existsSync(drop)?fs.readFileSync(drop):null;
 if(!previous||!/^WorkingDirectory=/m.test(previous.toString()))throw Error('Expected frontend release override missing');
 fs.writeFileSync(stage+'/previous-service.json',JSON.stringify({active:state.active,drop,previous:previous?previous.toString('base64'):null}));
 let switched=false;
 try{
  if(command('systemctl',['show','vocabjp-frontend','--property=WorkingDirectory','--value'])!==state.active)throw Error('Frontend changed during canary check');
  fs.mkdirSync(frontend+'/.next/cache',{recursive:true});command('chown',['vocabjp:vocabjp',frontend+'/.next/cache']);
  let override=previous.toString().replace(/^WorkingDirectory=.*$/m,'WorkingDirectory='+frontend);
  if(/^ReadWritePaths=/m.test(override))override=override.replace(/^ReadWritePaths=.*$/m,'ReadWritePaths='+frontend+'/.next/cache');else override+='\nReadWritePaths='+frontend+'/.next/cache\n';
  atomic(drop,override);switched=true;
  command('systemctl',['daemon-reload']);command('systemctl',['restart','vocabjp-frontend']);
  for(const route of ['/admin','/admin/users','/admin/payments','/admin/ai','/admin/ai/reports','/','/course-workspace/operator','/chat'])await health('http://127.0.0.1:3000'+route);
  await health('https://edujp.uz/admin');await health('https://edujp.uz/api/health');await health('https://edujp.uz/api/admin/stats',401);
  if(command('systemctl',['is-active','vocabjp-frontend'])!=='active')throw Error('Frontend inactive');
  const done={...state,phase:'LIVE',deployedAt:new Date().toISOString(),frontend,previousActive:state.active,override:drop,canaryPassed:true,publicHealthPassed:true};fs.writeFileSync(stage+'/status.json',JSON.stringify(done,null,2));console.log(JSON.stringify(done,null,2));
 }catch(error){if(switched){if(previous)atomic(drop,previous);else fs.unlinkSync(drop);command('systemctl',['daemon-reload']);command('systemctl',['restart','vocabjp-frontend']);await health('https://edujp.uz/admin');}throw error;}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
`.replace('__STAGE__', JSON.stringify(stage));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
