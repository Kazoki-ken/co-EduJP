/** Count only webhook HTTP outcomes; never emit raw access logs, IPs or tickets. */
const fs = require('node:fs');
const path = require('node:path');
const { connect } = require('./lib/ssh');
(async () => {
  const ssh = await connect();
  try {
    const remote = String.raw`const fs=require('fs');const counts={accepted:0,rejected:0,other:0};for(const line of fs.readFileSync('/var/log/nginx/access.log','utf8').split('\n')){const m=line.match(/"POST \/api\/course-webhooks\/bunny HTTP\/[\d.]+" (\d+)/);if(m){const code=Number(m[1]);if(code===200)counts.accepted++;else if(code===401)counts.rejected++;else counts.other++;}}process.stdout.write(JSON.stringify({checkedAt:new Date().toISOString(),...counts}));`;
    const result = await ssh.execCommand('node', { stdin: remote });
    if (!result.stdout.startsWith('{')) throw new Error('Webhook outcome counts unavailable');
    const current = JSON.parse(result.stdout), baseFile = path.resolve(__dirname, '../artifacts/course-platform/bunny/provider-delivery-baseline.json');
    if (process.argv.includes('--baseline')) fs.writeFileSync(baseFile, JSON.stringify(current, null, 2));
    const baseline = fs.existsSync(baseFile) ? JSON.parse(fs.readFileSync(baseFile)) : null;
    const report = { ...current, acceptedSinceBaseline: baseline ? current.accepted - baseline.accepted : null, rejectedSinceBaseline: baseline ? current.rejected - baseline.rejected : null, scope: 'Only aggregated nginx webhook response codes. A successful known provider-triggered event is required for a delivery claim.' };
    fs.writeFileSync(path.resolve(__dirname, '../artifacts/course-platform/bunny/provider-delivery-check.json'), JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2));
  } finally { ssh.dispose(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
