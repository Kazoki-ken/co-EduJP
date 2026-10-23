/** Read-only live checks plus an explicitly isolated private-media restore probe. */
const fs = require('node:fs');
const path = require('node:path');
const { connect, APP_DIR } = require('./lib/ssh');
async function main() {
  if (process.env.COURSE_PRODUCTION_VERIFY !== 'true' || process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') throw new Error('Exact verification opt-in required.');
  const proof = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../artifacts/course-platform/production/promotion.json')));
  if (!proof.passed) throw new Error('Successful promotion required.');
  const remote = String.raw`
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto');
const stage=__STAGE_JSON__,backend='/var/www/vocabjp/apps/backend';
const env=require(require.resolve('dotenv',{paths:[backend]})).parse(fs.readFileSync(backend+'/.env'));Object.assign(process.env,env);
const exec=(file,args)=>cp.execFileSync(file,args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:120000});
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
(async()=>{
 const sql="SELECT json_build_object('users',(SELECT count(*) FROM users),'words',(SELECT count(*) FROM words),'topics',(SELECT count(*) FROM topics),'courses',(SELECT count(*) FROM courses),'lessons',(SELECT count(*) FROM course_lessons),'publishedCourses',(SELECT count(*) FROM courses WHERE published_at IS NOT NULL),'unfinishedMigrations',(SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL),'appliedMigrations',(SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL))::text";
 const database=JSON.parse(exec('runuser',['-u','vocabjp','--','psql','-d','vocabjp','-At','-c',sql]).trim());
 const provider=await fetch('https://video.bunnycdn.com/library/'+env.BUNNY_STREAM_LIBRARY_ID+'/videos?page=1&itemsPerPage=1',{headers:{AccessKey:env.BUNNY_STREAM_READ_ONLY_KEY},signal:AbortSignal.timeout(15000)});
 const payload=provider.ok?await provider.json():{};
 const staticFiles={};for(const item of ['/pdfjs/6.4.299/pdf.worker.min.mjs','/pdfjs/6.4.299/wasm/openjpeg.wasm']){const r=await fetch('https://edujp.uz'+item,{method:'HEAD',signal:AbortSignal.timeout(10000)});staticFiles[item]={status:r.status,type:r.headers.get('content-type')};}
 const root=path.resolve(env.COURSE_PRIVATE_MEDIA_ROOT||path.join(backend,'private-course-media'));
 if(root!=='/var/www/vocabjp/private-course-media')throw new Error('Unexpected private-media root');
 const stamp=new Date().toISOString().replace(/[-:.]/g,''),backup='/var/backups/vocabjp/course-media-restore-'+stamp;fs.mkdirSync(backup,{mode:0o700});
 const marker='.restore-probe-'+stamp,fixture=path.join(root,marker),restored=backup+'/restored';fs.mkdirSync(restored,{mode:0o700});
 const originalCount=fs.readdirSync(root).length;fs.writeFileSync(fixture,crypto.randomBytes(64),{mode:0o600,flag:'wx'});
 try{
  exec('tar',['-C',root,'-czf',backup+'/private-media.tar.gz','.']);fs.chmodSync(backup+'/private-media.tar.gz',0o600);
  exec('tar',['-C',restored,'-xzf',backup+'/private-media.tar.gz']);
  if(sha(fixture)!==sha(path.join(restored,marker)))throw new Error('Private-media restore hash mismatch');
 }finally{if(fs.existsSync(fixture))fs.unlinkSync(fixture);}
 const services={};for(const name of ['vocabjp-backend','vocabjp-frontend'])services[name]={state:exec('systemctl',['is-active',name]).trim(),restarts:Number(exec('systemctl',['show',name,'--property=NRestarts','--value']).trim()),workingDirectory:exec('systemctl',['show',name,'--property=WorkingDirectory','--value']).trim()};
 const passed=database.lessons===25&&database.publishedCourses===0&&database.unfinishedMigrations===0&&provider.status===200&&Object.values(staticFiles).every(file=>file.status===200)&&Object.values(services).every(service=>service.state==='active'&&service.restarts===0&&service.workingDirectory.startsWith(stage+'/'));
 const report={verifiedAt:new Date().toISOString(),passed,database,bunny:{status:provider.status,videoCount:payload.totalItems??null},staticFiles,privateMedia:{archive:backup+'/private-media.tar.gz',existingFiles:originalCount,restoredHashMatched:true,probeRemovedFromApplication:true,scope:'Own 64-byte verification marker only; retained protected archive/restore. No real course files uploaded yet.'},services,scope:'No real-user sign-in/session issuance, fake production enrollments, published test lessons or provider mutation.'};
 fs.writeFileSync(backup+'/result.json',JSON.stringify(report));process.stdout.write(JSON.stringify(report));if(!passed)process.exitCode=1;
})().catch(()=>{process.stderr.write('Live verification failed; raw provider/DB output suppressed.');process.exitCode=1;});
`.replace('__STAGE_JSON__', () => JSON.stringify(proof.stage));
  new (require('node:vm').Script)(remote);
  const ssh = await connect();
  try {
    const result = await ssh.execCommand('node', { cwd: APP_DIR, stdin: remote });
    if (!result.stdout.startsWith('{')) throw new Error('Live verification failed; raw output suppressed.');
    const report = JSON.parse(result.stdout); fs.writeFileSync(path.resolve(__dirname, '../artifacts/course-platform/production/verification.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2)); if (!report.passed || result.code !== 0) process.exitCode = 1;
  } finally { ssh.dispose(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
