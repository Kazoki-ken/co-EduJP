/** Authorized account key -> dedicated root-only server configuration, one GET. */
const fs = require('node:fs');
const path = require('node:path');
const { connect, APP_DIR } = require('./lib/ssh');
(async () => {
  if (process.env.COURSE_INSTALL_BILLING_PROBE !== 'true' || process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') throw new Error('Exact opt-in required.');
  const secretFile = path.resolve(__dirname, '../.tmp/course-bunny-account-billing.key');
  const key = fs.readFileSync(secretFile, 'utf8');
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(key)) throw new Error('Authorized key not available.');
  const probe = fs.readFileSync(path.resolve(__dirname, 'course-bunny-billing-probe.cjs'), 'utf8');
  const remote = String.raw`
const fs=require('fs'),cp=require('child_process');const key=__KEY_JSON__,probe=__PROBE_JSON__;
const directory='/etc/vocabjp';fs.mkdirSync(directory,{recursive:true,mode:0o700});
const target=directory+'/bunny-billing.env';if(fs.existsSync(target))throw new Error('Existing billing credential requires an explicit update; not overwritten.');
fs.writeFileSync(target,'BUNNY_ACCOUNT_BILLING_API_KEY='+JSON.stringify(key)+'\n',{mode:0o600,flag:'wx'});
const code='/var/www/vocabjp/scripts/course-bunny-billing-probe.cjs';fs.mkdirSync('/var/www/vocabjp/scripts',{recursive:true});fs.writeFileSync(code,probe,{mode:0o700});
const result=cp.spawnSync(process.execPath,[code],{cwd:'/var/www/vocabjp',env:{...process.env,BUNNY_ACCOUNT_BILLING_API_KEY:key,COURSE_BILLING_PROBE:'true'},encoding:'utf8',timeout:25000});
if(!result.stdout.trim().startsWith('{')){process.stdout.write(JSON.stringify({installed:true,probePassed:false,message:'Billing GET failed; raw output suppressed.'}));process.exitCode=1;}else process.stdout.write(JSON.stringify({installed:true,probePassed:result.status===0,envMode:(fs.statSync(target).mode&0o777).toString(8),report:JSON.parse(result.stdout)}));
`.replace('__KEY_JSON__', () => JSON.stringify(key)).replace('__PROBE_JSON__', () => JSON.stringify(probe));
  new (require('node:vm').Script)(remote);
  const ssh = await connect();
  try {
    const result = await ssh.execCommand('node', { stdin: remote });
    if (!result.stdout.startsWith('{')) throw new Error('Installation failed; raw output suppressed.');
    const report = JSON.parse(result.stdout);
    fs.writeFileSync(path.resolve(__dirname, '../artifacts/course-platform/bunny/billing-probe.json'), JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2));
    if (report.installed) fs.unlinkSync(secretFile);
    if (!report.probePassed) process.exitCode = 1;
  } finally { ssh.dispose(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
