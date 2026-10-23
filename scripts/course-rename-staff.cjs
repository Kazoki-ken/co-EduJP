/** Explicitly requested staff username changes; preserve passwords, roles and user IDs. */
const fs = require('node:fs');
const path = require('node:path');
const { connect, APP_DIR } = require('./lib/ssh');
const root = path.resolve(__dirname, '..');
const mappings = [
  { from: 'edujp_ishchi', to: 'reiwa_admin', role: 'OPERATOR' },
  { from: 'edujp_tekshiruvchi', to: 'reiwa_tekshiruvchi', role: 'REVIEWER' },
];
(async () => {
  if (process.env.COURSE_RENAME_STAFF !== 'true' || process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') throw new Error('Explicit opt-in and exact target required.');
  const credentialFile = path.join(root, '.tmp/course-staff-access-20261016.json');
  const credentials = JSON.parse(fs.readFileSync(credentialFile, 'utf8'));
  const entries = mappings.map(mapping => {
    const local = credentials.find(account => account.username === mapping.from || account.username === mapping.to);
    if (!local?.marker || local.role !== mapping.role) throw new Error('Requested account identity proof missing.');
    return { ...mapping, marker: local.marker };
  });
  const remote = String.raw`
const fs=require('fs'),cp=require('child_process'),original='/var/www/vocabjp/apps/backend',entries=__ENTRIES__;
const stage=cp.execFileSync('systemctl',['show','vocabjp-backend','--property=WorkingDirectory','--value'],{encoding:'utf8'}).trim();
if(!/^\/var\/www\/vocabjp\/\.course-releases\/course-\d{8}T\d{9}Z\/apps\/backend$/.test(stage))throw Error('Unexpected active backend');
Object.assign(process.env,require(require.resolve('dotenv',{paths:[original]})).parse(fs.readFileSync(stage+'/.env')));
const db=require(stage+'/dist/lib/prisma').default;
(async()=>{try{const course=await db.course.findUniqueOrThrow({where:{slug:'n5'},select:{id:true}}),owner=await db.user.findUniqueOrThrow({where:{username:'kazokiADMIN'},select:{id:true,role:true}});
if(owner.role!=='ADMIN'||(await db.courseStaff.findUnique({where:{courseId_userId:{courseId:course.id,userId:owner.id}}}))?.role!=='OWNER')throw Error('Owner guard');
const accounts=await db.$transaction(async tx=>{const output=[];for(const entry of entries){const source=await tx.user.findUnique({where:{username:entry.from},select:{id:true,username:true,passwordHash:true,role:true}}),target=await tx.user.findUnique({where:{username:entry.to},select:{id:true,username:true,passwordHash:true,role:true}});
if(source&&target)throw Error('Target username belongs to another account');const user=source||target;if(!user||user.role!=='USER')throw Error('Account guard');
const proof=await tx.courseAudit.findFirst({where:{courseId:course.id,targetId:user.id,action:'STAFF',reason:'Requested staff account '+entry.marker}}),staff=await tx.courseStaff.findUnique({where:{courseId_userId:{courseId:course.id,userId:user.id}}});if(!proof||staff?.role!==entry.role)throw Error('Identity or role guard');
if(source){const renamed=await tx.user.update({where:{id:user.id},data:{username:entry.to},select:{passwordHash:true}});if(renamed.passwordHash!==user.passwordHash)throw Error('Password preservation guard');await tx.courseAudit.create({data:{courseId:course.id,actorId:owner.id,action:'STAFF_LOGIN',targetId:user.id,reason:'Owner requested Reiwa staff logins',details:{previous:entry.from,username:entry.to,role:entry.role}}});}
output.push({username:entry.to,role:entry.role,passwordUnchanged:true,userIdUnchanged:true});}return output;});
process.stdout.write(JSON.stringify({passed:true,changedAt:new Date().toISOString(),accounts}));}finally{await db.$disconnect();}})().catch(()=>{process.stdout.write(JSON.stringify({passed:false,message:'Username change aborted; raw details suppressed.'}));process.exitCode=1;});
`.replace('__ENTRIES__', () => JSON.stringify(entries));
  const ssh = await connect();
  try {
    const result = await ssh.execCommand('node', { stdin: remote });
    if (!result.stdout.startsWith('{')) throw new Error('Username change result unavailable.');
    const report = JSON.parse(result.stdout);
    if (result.code !== 0 || !report.passed) throw new Error('Username change did not pass.');
    for (const account of credentials) { const mapping = mappings.find(item => account.username === item.from); if (mapping) account.username = mapping.to; }
    // Overwriting the same file retains its existing Windows ACL / Unix mode.
    fs.writeFileSync(credentialFile, JSON.stringify(credentials, null, 2));
    fs.writeFileSync(path.join(root, 'artifacts/course-platform/production/staff-rename.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally { ssh.dispose(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
