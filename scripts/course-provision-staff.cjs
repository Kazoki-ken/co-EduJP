/** Provision the two explicitly requested course staff accounts; never reset existing users. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const cp = require('node:child_process');
const { connect, APP_DIR } = require('./lib/ssh');
const root = path.resolve(__dirname, '..');
const credentialFile = path.join(root, '.tmp/course-staff-access-20261016.json');
async function main() {
  if (process.env.COURSE_PROVISION_STAFF !== 'true' || process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') throw new Error('Explicit opt-in and exact target required.');
  const prepare = fs.readFileSync(path.join(__dirname, 'course-release-prepare.cjs'), 'utf8');
  const collection = prepare.slice(prepare.indexOf('  const files = {};'), prepare.indexOf('  const local = dotenv.parse'));
  const context = { fs, path, root };
  vm.runInNewContext(`${collection}\nglobalThis.manifest = Object.fromEntries(Object.entries(files).map(([name, content]) => [name, content]));`, context);
  const hashes = Object.fromEntries(Object.entries(context.manifest).map(([name, content]) => [name, crypto.createHash('sha256').update(content).digest('hex')]));
  const ssh = await connect();
  try {
    const check = String.raw`
const fs=require('fs'),cp=require('child_process'),crypto=require('crypto');
const hashes=__HASHES__;
const active=service=>cp.execFileSync('systemctl',['show',service,'--property=WorkingDirectory','--value'],{encoding:'utf8'}).trim();
const backend=active('vocabjp-backend'),frontend=active('vocabjp-frontend');
if(!/^\/var\/www\/vocabjp\/\.course-releases\/course-\d{8}T\d{9}Z\/apps\/backend$/.test(backend)||frontend!==backend.replace(/backend$/,'frontend'))throw Error('Unexpected active release');
const mismatches=[];for(const [name,expected] of Object.entries(hashes)){const file=name.startsWith('apps/backend/')?backend+'/'+name.slice(13):frontend+'/'+name.slice(14);let content=fs.existsSync(file)?fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n'):null;if(content!==null&&name==='apps/backend/prisma/schema.prisma')content=content.replace('\n  output = '+JSON.stringify(backend.replace(/\/apps\/backend$/,'')+'/node_modules/.prisma/client'),'');if(content===null||crypto.createHash('sha256').update(content).digest('hex')!==expected)mismatches.push(name);}
(async()=>{const pages={};for(const p of ['/api/health','/course-workspace/operator','/course-workspace/reviewer'])pages[p]=(await fetch('https://edujp.uz'+p)).status;process.stdout.write(JSON.stringify({checkedAt:new Date().toISOString(),backend,checkedFiles:Object.keys(hashes).length,mismatches,pages,services:['vocabjp-backend','vocabjp-frontend'].map(s=>cp.execFileSync('systemctl',['is-active',s],{encoding:'utf8'}).trim())}));})().catch(()=>{process.exitCode=1;});
`.replace('__HASHES__', () => JSON.stringify(hashes));
    const checked = await ssh.execCommand('node', { stdin: check });
    if (checked.code !== 0 || !checked.stdout.startsWith('{')) throw new Error('Release verification failed; details suppressed.');
    const report = JSON.parse(checked.stdout);
    fs.writeFileSync(path.join(root, 'artifacts/course-platform/production/current-source-check.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    if (report.mismatches.length || Object.values(report.pages).some(status => status !== 200) || report.services.some(state => state !== 'active')) throw new Error('Active release requires attention before account provisioning.');
    if (process.env.COURSE_STAFF_CHECK_ONLY === 'true') return;
    let accounts;
    if (fs.existsSync(credentialFile)) accounts = JSON.parse(fs.readFileSync(credentialFile, 'utf8'));
    else {
      accounts = [{ username: 'reiwa_admin', role: 'OPERATOR' }, { username: 'reiwa_tekshiruvchi', role: 'REVIEWER' }].map(account => ({ ...account, password: crypto.randomBytes(15).toString('base64url'), marker: crypto.randomUUID() }));
      fs.mkdirSync(path.dirname(credentialFile), { recursive: true });
      fs.writeFileSync(credentialFile, JSON.stringify(accounts, null, 2), { mode: 0o600, flag: 'wx' });
      if (process.platform === 'win32') cp.execFileSync('icacls', [credentialFile, '/inheritance:r', '/grant:r', `${process.env.USERDOMAIN}\\${process.env.USERNAME}:(F)`, 'SYSTEM:(F)'], { stdio: 'pipe' });
    }
    const remote = String.raw`
const fs=require('fs'),cp=require('child_process');const original='/var/www/vocabjp/apps/backend',stage=__STAGE__,accounts=__ACCOUNTS__;
Object.assign(process.env,require(require.resolve('dotenv',{paths:[original]})).parse(fs.readFileSync(stage+'/.env')));
const db=require(stage+'/dist/lib/prisma').default,bcrypt=require(require.resolve('bcryptjs',{paths:[stage,original]})),policy=require(stage+'/dist/course/policy');
(async()=>{try{
const course=await db.course.findUniqueOrThrow({where:{slug:'n5'},select:{id:true}}),owner=await db.user.findUniqueOrThrow({where:{username:'kazokiADMIN'},select:{id:true,role:true}});
if(owner.role!=='ADMIN'||(await db.courseStaff.findUnique({where:{courseId_userId:{courseId:course.id,userId:owner.id}}}))?.role!=='OWNER')throw Error('Owner guard');
for(const a of accounts){const existing=await db.user.findUnique({where:{username:a.username},select:{id:true,role:true,passwordHash:true}});if(existing){const proof=await db.courseAudit.findFirst({where:{courseId:course.id,targetId:existing.id,action:'STAFF',reason:'Requested staff account '+a.marker}});if(!proof||existing.role!=='USER'||!await bcrypt.compare(a.password,existing.passwordHash||''))throw Error('Existing account cannot be reset or taken over');}}
const results=[];
for(const a of accounts){const hash=await bcrypt.hash(a.password,12);const user=await db.$transaction(async tx=>{let user=await tx.user.findUnique({where:{username:a.username},select:{id:true}});if(!user){user=await tx.user.create({data:{username:a.username,passwordHash:hash,role:'USER',profile:{create:{streak:0,lastLoginDate:new Date()}}},select:{id:true}});await tx.courseStaff.create({data:{courseId:course.id,userId:user.id,role:a.role}});await tx.courseAudit.create({data:{courseId:course.id,actorId:owner.id,action:'STAFF',targetId:user.id,reason:'Requested staff account '+a.marker,details:{previous:null,role:a.role,createdFor:'User requested worker and reviewer access'}}});}return user;});
let tokens;try{const response=await fetch('https://edujp.uz/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json','x-timezone-offset':'-300'},body:JSON.stringify({email:a.username,password:a.password})});if(response.status!==200)throw Error('Login failed');tokens=await response.json();if(tokens.user?.role!=='USER'||!tokens.accessToken)throw Error('Unexpected global role');const get=async suffix=>{const r=await fetch('https://edujp.uz/api/courses/'+suffix,{headers:{Authorization:'Bearer '+tokens.accessToken}});return {status:r.status,data:r.status===200?await r.json():null};};const courses=await get('staff/courses'),current=courses.data?.courses?.find(c=>c.id===course.id),lessonId=current?.lessons?.[0]?.id;const lesson=lessonId?await get('staff/'+course.id+'/lessons/'+lessonId):{status:0},members=await get('staff/'+course.id+'/members'),billing=await get('staff/billing');const result={username:a.username,role:a.role,globalRole:tokens.user.role,login:response.status,courses:courses.status,lessons:current?.lessons?.length,courseRole:current?.role,lesson:lesson.status,manageStaff:members.status,billing:billing.status,canReview:policy.canCourseStaff(a.role,'review'),canPublish:policy.canCourseStaff(a.role,'publish')};if(result.courseRole!==a.role||result.lessons!==25||result.lesson!==200||result.manageStaff!==403||result.billing!==403)throw Error('Staff access verification failed');results.push(result);
}finally{if(tokens?.refreshToken){const logout=await fetch('https://edujp.uz/api/auth/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refreshToken:tokens.refreshToken})});if(logout.status!==200)throw Error('Verification logout failed');}}
}
process.stdout.write(JSON.stringify({passed:true,checkedAt:new Date().toISOString(),accounts:results,credentials:'Stored locally in an ignored file with current-user and SYSTEM permissions only; excluded from report.'}));
}finally{await db.$disconnect();}})().catch(()=>{process.stdout.write(JSON.stringify({passed:false,message:'Staff provisioning or verification failed; raw details suppressed to protect credentials. No existing password reset.'}));process.exitCode=1;});
`.replace('__STAGE__', () => JSON.stringify(report.backend)).replace('__ACCOUNTS__', () => JSON.stringify(accounts));
    const result = await ssh.execCommand('node', { stdin: remote });
    if (!result.stdout.startsWith('{')) throw new Error('Provisioning response unavailable; raw output suppressed.');
    const outcome = JSON.parse(result.stdout);
    fs.writeFileSync(path.join(root, 'artifacts/course-platform/production/staff-access-check.json'), JSON.stringify(outcome, null, 2));
    console.log(JSON.stringify(outcome, null, 2));
    if (result.code !== 0 || !outcome.passed) throw new Error('Staff provisioning did not pass.');
  } finally { ssh.dispose(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
