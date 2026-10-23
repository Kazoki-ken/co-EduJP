/** Read-only, sanitized course upload diagnosis. No credentials or signed URLs in output. */
const fs = require('node:fs');
const path = require('node:path');
const { connect } = require('./lib/ssh');
(async () => { const ssh = await connect(); try {
  const remote = String.raw`
const fs=require('fs'),cp=require('child_process'),original='/var/www/vocabjp/apps/backend';
const stage=cp.execFileSync('systemctl',['show','vocabjp-backend','--property=WorkingDirectory','--value'],{encoding:'utf8'}).trim();
if(!/^\/var\/www\/vocabjp\/\.course-releases\/course-\d{8}T\d{9}Z\/apps\/backend$/.test(stage))throw Error('Unexpected backend');
Object.assign(process.env,require(require.resolve('dotenv',{paths:[original]})).parse(fs.readFileSync(stage+'/.env')));
const db=require(stage+'/dist/lib/prisma').default;
(async()=>{try{const course=await db.course.findUniqueOrThrow({where:{slug:'n5'},select:{id:true,releaseVersion:true,publishedAt:true}}),assets=await db.courseMediaAsset.findMany({where:{courseId:course.id},orderBy:{createdAt:'desc'},take:12,select:{id:true,kind:true,status:true,providerId:true,durationSeconds:true,createdAt:true}});const provider=[];
for(const asset of assets.filter(a=>a.kind==='VIDEO')){try{const r=await fetch('https://video.bunnycdn.com/library/'+process.env.BUNNY_STREAM_LIBRARY_ID+'/videos/'+asset.providerId,{headers:{AccessKey:process.env.BUNNY_STREAM_API_KEY},signal:AbortSignal.timeout(10000)});const v=await r.json();provider.push({assetId:asset.id,http:r.status,status:v.status,length:v.length,storageSize:v.storageSize,dateUploaded:v.dateUploaded,encodeProgress:v.encodeProgress});}catch{provider.push({assetId:asset.id,unavailable:true});}}
const logs=cp.execFileSync('journalctl',['-u','vocabjp-backend','--since','90 minutes ago','--no-pager','-o','cat'],{encoding:'utf8',maxBuffer:5*1024*1024});const statuses={};for(const line of logs.split('\n')){const clean=line.replace(/\x1b\[[0-9;]*m/g,'');const m=clean.match(/(GET|POST|PUT) \/api\/courses\/staff\/[^\s?]+\/media[^\s?]*\s+(\d{3})/);if(m){const key=m[1]+' '+m[2];statuses[key]=(statuses[key]||0)+1;}}
const nginx=fs.readFileSync('/etc/nginx/sites-available/vocabjp','utf8').split('\n').filter(line=>/course|client_max_body_size|client_body_timeout/.test(line));const service=cp.execFileSync('systemctl',['show','vocabjp-backend','--property=ReadWritePaths','--value'],{encoding:'utf8'}).trim();const privateRoot=process.env.COURSE_PRIVATE_MEDIA_ROOT||stage+'/private-course-media';let storage;try{const s=fs.statSync(privateRoot);storage={exists:true,mode:(s.mode&0o777).toString(8),uid:s.uid,gid:s.gid,serviceWritable:service.includes(privateRoot)};}catch{storage={exists:false};}
process.stdout.write(JSON.stringify({checkedAt:new Date().toISOString(),stage,course,assets:assets.map(({providerId,...safe})=>safe),provider,statuses,nginx,storage}));}finally{await db.$disconnect();}})().catch(()=>{process.stderr.write('Sanitized upload diagnosis failed.');process.exitCode=1;});
`;
  const result = await ssh.execCommand('node', { stdin: remote });
  if (result.code !== 0 || !result.stdout.startsWith('{')) throw Error('Upload diagnosis failed; raw output suppressed.');
  const report = JSON.parse(result.stdout);
  fs.writeFileSync(path.resolve(__dirname, '../artifacts/course-platform/production/upload-diagnostics.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally { ssh.dispose(); } })().catch(error => { console.error(error.message); process.exitCode = 1; });
