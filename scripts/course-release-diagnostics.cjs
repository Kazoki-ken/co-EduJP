/** Sanitized metadata only; never dumps candidate env or raw signed URLs. */
const fs = require('node:fs');
const { connect } = require('./lib/ssh');
(async () => {
  const report = JSON.parse(fs.readFileSync('artifacts/course-platform/production/release.json'));
  const stage = report.stage;
  if (!/^\/var\/www\/vocabjp\/\.course-releases\/course-\d{8}T\d{9}Z$/.test(stage)) throw new Error('Unexpected release');
  if (report.diagnostics) { report.diagnostics = report.diagnostics.map(line => line.slice(0, 350)); fs.writeFileSync('artifacts/course-platform/production/release.json', JSON.stringify(report, null, 2)); }
  const ssh = await connect();
  try {
    const source = `const fs=require('fs');const stage=${JSON.stringify(stage)};const p=JSON.parse(fs.readFileSync(stage+'/prepare-progress.json'));const lines=fs.readFileSync(stage+'/prepare.log','utf8').split('\\n').slice(-65).map(x=>x.slice(0,350).replace(/https?:\\/\\/\\S+/g,'[URL]'));process.stdout.write(JSON.stringify({progress:p,lines}));`;
    const result = await ssh.execCommand('node', { stdin: source });
    if (!result.stdout.startsWith('{')) throw new Error('Diagnostic output unavailable');
    console.log(JSON.stringify(JSON.parse(result.stdout), null, 2));
  } finally { ssh.dispose(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
