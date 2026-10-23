/** Install the reviewed backup script atomically; keep its previous copy. */
const fs = require('node:fs');
const path = require('node:path');
const { connect, APP_DIR } = require('./lib/ssh');
async function main() {
  if (process.env.COURSE_INSTALL_BACKUP !== 'true' || process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') throw new Error('Explicit opt-in and exact target required.');
  const source = fs.readFileSync(path.resolve(__dirname, '../infra/vps/backup-vocabjp.sh'), 'utf8').replace(/\r\n/g, '\n');
  const remote = `const fs=require('fs'),cp=require('child_process'),crypto=require('crypto');
const source=${JSON.stringify(source)};
const stamp=new Date().toISOString().replace(/[-:.]/g,'');
const live='/usr/local/sbin/backup-vocabjp',stage=live+'.course-stage-'+stamp;
const previous='/var/backups/vocabjp/backup-script-before-course-'+stamp+'.sh';
fs.writeFileSync(stage,source,{flag:'wx',mode:0o700});
cp.execFileSync('sh',['-n',stage],{stdio:['ignore','pipe','pipe']});
fs.copyFileSync(live,previous,fs.constants.COPYFILE_EXCL);fs.chmodSync(previous,0o600);
fs.renameSync(stage,live);
const content=fs.readFileSync(live);
process.stdout.write(JSON.stringify({installedAt:new Date().toISOString(),passed:content.equals(Buffer.from(source)),syntaxValid:true,previous,mode:(fs.statSync(live).mode&0o777).toString(8),sha256:crypto.createHash('sha256').update(content).digest('hex'),scope:'Backup script only, installed atomically with prior version retained. No backup pruning was executed; no API restart or DB migration.'}));`;
  const ssh = await connect();
  try {
    const result = await ssh.execCommand('node', { cwd: APP_DIR, stdin: remote });
    if (result.code !== 0) throw new Error('Backup script installation failed; raw remote output suppressed.');
    const report = JSON.parse(result.stdout);
    const target = path.resolve(__dirname, '../artifacts/course-platform/production/backup-script.json');
    fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2)); if (!report.passed) process.exitCode = 1;
  } finally { ssh.dispose(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
