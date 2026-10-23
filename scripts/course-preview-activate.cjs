/** Activate only the isolated preview runner and its separate Expo web export. */
const fs = require('node:fs'), path = require('node:path');
const { connect, APP_DIR } = require('./lib/ssh');
(async () => {
  if (process.env.COURSE_PREVIEW_ACTIVATE !== 'true' || process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') throw Error('Explicit preview activation opt-in required.');
  const proof = JSON.parse(fs.readFileSync('artifacts/course-platform/production/release.json'));
  const web = JSON.parse(fs.readFileSync('artifacts/course-platform/production/preview-web-build.json'));
  if (proof.state !== 'READY' || !web.passed) throw Error('Ready backend candidate and Expo export required.');
  const runnerOnly = process.env.COURSE_PREVIEW_RUNNER_ONLY === 'true';
  const stage = proof.stage, destination = runnerOnly ? JSON.parse(fs.readFileSync('artifacts/course-platform/production/preview-activate.json')).web : '/var/www/vocabjp/.course-preview-web-' + new Date().toISOString().replace(/[-:.]/g, '');
  if (!/^\/var\/www\/vocabjp\/\.course-preview-web-\d{8}T\d{9}Z$/.test(destination)) throw Error('Preview web path guard');
  if (!/^\/var\/www\/vocabjp\/\.course-releases\/course-\d{8}T\d{9}Z$/.test(stage)) throw Error('Candidate guard');
  const ssh = await connect();
  try {
    if (!runnerOnly) {
      const created = await ssh.execCommand('mkdir -m 755 ' + destination); if (created.code !== 0) throw Error('Preview web destination unavailable');
      if (!await ssh.putDirectory(web.output, destination, { recursive: true, concurrency: 8 })) throw Error('Preview web transfer failed');
    }
    const remote = String.raw`
const fs=require('fs'),cp=require('child_process');const stage=__STAGE__,web=__WEB__,root='/var/www/vocabjp',link=root+'/course-preview-web';
if(!fs.existsSync(stage+'/apps/backend/dist/course/preview-runner.js')||!fs.existsSync(web+'/index.html'))throw Error('Preview artifacts unavailable');
if(fs.existsSync(link)){if(!fs.lstatSync(link).isSymbolicLink())throw Error('Existing web target is not a managed link');if(fs.readlinkSync(link)!==web){fs.renameSync(link,link+'.previous-'+Date.now());fs.symlinkSync(web,link,'dir');}}else fs.symlinkSync(web,link,'dir');
cp.execFileSync('chmod',['-R','a+rX',web]);
const unit='[Unit]\nDescription=EduJP isolated staff learner preview\nAfter=network.target postgresql.service\n\n[Service]\nType=simple\nUser=vocabjp\nGroup=vocabjp\nWorkingDirectory='+stage+'/apps/backend\nEnvironmentFile=/etc/vocabjp/course-preview.env\nExecStart=/usr/bin/node '+stage+'/apps/backend/dist/course/preview-runner.js\nRestart=on-failure\nRestartSec=5\nNoNewPrivileges=true\nPrivateTmp=true\nProtectSystem=strict\nProtectHome=true\nReadOnlyPaths='+root+'/private-course-media '+root+'/apps/backend/uploads\nMemoryMax=512M\nNice=10\n\n[Install]\nWantedBy=multi-user.target\n';
fs.writeFileSync('/etc/systemd/system/edujp-course-preview.service',unit);
cp.execFileSync('systemctl',['daemon-reload']);cp.execFileSync('systemctl',['enable','edujp-course-preview']);cp.execFileSync('systemctl',['restart','edujp-course-preview']);
const nginx='/etc/nginx/sites-available/vocabjp',old=fs.readFileSync(nginx,'utf8');if(!old.includes('location ^~ /api/course-preview/courses/files/')){let count=0;const next=old.replace(/    location \^~ \/api\/courses\/files\/ \{[\s\S]*?\n    \}/g,block=>{count++;return block.replace('/api/courses/files/','/api/course-preview/courses/files/')+'\n\n'+block;});if(count!==2)throw Error('Unexpected nginx blocks');fs.writeFileSync('/var/backups/vocabjp/nginx-before-preview-'+Date.now()+'.conf',old,{mode:0o600});fs.writeFileSync(nginx,next);try{cp.execFileSync('nginx',['-t']);cp.execFileSync('systemctl',['reload','nginx']);}catch(error){fs.writeFileSync(nginx,old);throw error;}}
const beforeFrame=fs.readFileSync(nginx,'utf8');if(!beforeFrame.includes('location ^~ /api/course-preview/app/')){let count=0;const afterFrame=beforeFrame.replace(/    location \^~ \/api\/course-preview\/courses\/files\/ \{[\s\S]*?\n    \}/g,block=>{count++;const frame=block.replace('/api/course-preview/courses/files/','/api/course-preview/app/').replace('        access_log off;','        access_log off;\n        proxy_hide_header X-Frame-Options;\n        add_header X-Frame-Options SAMEORIGIN always;\n        add_header Strict-Transport-Security "max-age=31536000" always;\n        add_header X-Content-Type-Options nosniff always;\n        add_header Referrer-Policy strict-origin-when-cross-origin always;');return frame+'\n\n'+block;});if(count!==2)throw Error('Unexpected preview frame location count');fs.writeFileSync('/var/backups/vocabjp/nginx-before-preview-frame-'+Date.now()+'.conf',beforeFrame,{mode:0o600});fs.writeFileSync(nginx,afterFrame);try{cp.execFileSync('nginx',['-t']);cp.execFileSync('systemctl',['reload','nginx']);}catch(error){fs.writeFileSync(nginx,beforeFrame);throw error;}}
(async()=>{let health=0;for(let i=0;i<20;i++){try{health=(await fetch('http://127.0.0.1:7510/api/health')).status;if(health===200)break;}catch{}await new Promise(r=>setTimeout(r,500));}if(health!==200)throw Error('Preview runner health failed');process.stdout.write(JSON.stringify({passed:true,activatedAt:new Date().toISOString(),stage,health,service:'edujp-course-preview',web,privateTicketsNotLogged:true,primaryServicesRestarted:false}));})().catch(()=>{process.stderr.write('Preview activation failed; raw details suppressed.');process.exitCode=1;});
`.replace('__STAGE__', () => JSON.stringify(stage)).replace('__WEB__', () => JSON.stringify(destination));
    const result = await ssh.execCommand('node', { stdin: remote });
    if (result.code !== 0 || !result.stdout.startsWith('{')) throw Error('Isolated preview activation failed; raw output suppressed.');
    const report = JSON.parse(result.stdout); fs.writeFileSync('artifacts/course-platform/production/preview-activate.json', JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2));
  } finally { ssh.dispose(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
