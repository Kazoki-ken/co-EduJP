/** Read-only verification of the existing protected Bunny thumbnail paths. */
const fs = require('node:fs');
const { connect } = require('./lib/ssh');
(async () => {
  const stage = JSON.parse(fs.readFileSync('artifacts/course-platform/production/release.json')).stage;
  if (!/^\/var\/www\/vocabjp\/\.course-releases\/course-\d{8}T\d{9}Z$/.test(stage)) throw Error('Release guard');
  const ssh = await connect();
  try {
    const remote = String.raw`
const fs=require('fs'),stage=__STAGE__;
Object.assign(process.env,require(require.resolve('dotenv',{paths:['/var/www/vocabjp/apps/backend']})).parse(fs.readFileSync(stage+'/apps/backend/.env.production-ready')));
const db=require(stage+'/apps/backend/dist/lib/prisma').default,{bunnyHlsUrl,bunnyPlaybackHeaders}=require(stage+'/apps/backend/dist/course/bunny');
(async()=>{try{const media=await db.courseMediaAsset.findMany({where:{kind:'VIDEO',status:'READY'},select:{id:true,providerId:true},take:3});const checks=[];for(const asset of media){const url=bunnyHlsUrl(asset.providerId,Math.floor(Date.now()/1000)+300).replace(/\/playlist\.m3u8$/,'/thumbnail.jpg');const r=await fetch(url,{headers:bunnyPlaybackHeaders(),signal:AbortSignal.timeout(15000)});checks.push({assetId:asset.id,status:r.status,image:r.headers.get('content-type')?.startsWith('image/'),bytes:(await r.arrayBuffer()).byteLength});}process.stdout.write(JSON.stringify({passed:checks.length>0&&checks.every(x=>x.status===200&&x.image&&x.bytes>0),checks}));}finally{await db.$disconnect();}})().then(()=>process.exit(0)).catch(()=>{console.error('Thumbnail check failed; raw details suppressed.');process.exit(1)});
`.replace('__STAGE__', () => JSON.stringify(stage));
    const result = await ssh.execCommand('node', { stdin: remote });
    if (result.code !== 0 || !result.stdout.startsWith('{')) throw Error('Protected thumbnail verification failed.');
    const report = JSON.parse(result.stdout);
    fs.writeFileSync('artifacts/course-platform/production/video-poster-check.json', JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    if (!report.passed) process.exitCode = 1;
  } finally { ssh.dispose(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
