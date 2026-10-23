// Exercise the deployed API with one temporary fixture; never edit real profiles.
const {connect, run, APP_DIR}=require('./lib/ssh');
const source=String.raw`
require('dotenv/config');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs/promises');
const path=require('node:path');
const sharp=require('sharp');
const jwt=require('jsonwebtoken');
const {PrismaClient}=require('@prisma/client');
const prisma=new PrismaClient();
const base='https://edujp.uz/api';
let fixture,token;
async function upload(kind,png,authorized=true){
 const form=new FormData();form.append('file',new Blob([png],{type:'image/png'}),'qa.png');
 return fetch(base+'/profile/images/'+kind,{method:'POST',headers:authorized?{Authorization:'Bearer '+token}:{},body:form});
}
async function remove(kind){return fetch(base+'/profile/images/'+kind,{method:'DELETE',headers:{Authorization:'Bearer '+token}});}
async function main(){
 const name='profileqa_'+randomUUID().replaceAll('-','').slice(0,16);
 try{
  fixture=await prisma.user.create({data:{username:name,email:name+'@example.invalid',profile:{create:{}}}});
  token=jwt.sign({id:fixture.id},process.env.JWT_ACCESS_SECRET,{expiresIn:'5m'});
  const png=await sharp({create:{width:800,height:800,channels:3,background:'#D8AA65'}}).png().toBuffer();
  assert.equal((await upload('avatar',png,false)).status,401);
  assert.equal((await upload('avatar',png)).status,402);
  await prisma.user.update({where:{id:fixture.id},data:{tier:'PREMIUM',premiumUntil:new Date(Date.now()+300000)}});
  const first=await upload('avatar',png);assert.equal(first.status,201);const avatar=await first.json();
  const second=await upload('cover',png);assert.equal(second.status,201);const images=await second.json();
  assert.equal(images.avatarUrl,avatar.avatarUrl);assert.ok(images.coverUrl);
  const image=await fetch('https://edujp.uz'+images.coverUrl);assert.equal(image.status,200);assert.match(image.headers.get('content-type'),/image\/webp/);assert.equal(image.headers.get('x-content-type-options'),'nosniff');
  assert.deepEqual(((await sharp(Buffer.from(await image.arrayBuffer())).metadata()).width),1440);
  const meResponse=await fetch(base+'/auth/me',{headers:{Authorization:'Bearer '+token}});assert.equal(meResponse.status,200);const me=await meResponse.json();assert.equal(me.user.coverUrl,images.coverUrl);
  const publicResponse=await fetch(base+'/community/users/'+name);assert.equal(publicResponse.status,200);const publicProfile=await publicResponse.json();assert.equal(publicProfile.user.coverUrl,images.coverUrl);
  await prisma.user.update({where:{id:fixture.id},data:{tier:'FREE'}});
  for(const kind of ['avatar','cover'])assert.equal((await remove(kind)).status,200);
  console.log('PASS deployed API: authentication, Premium gate, upload, public media, own/author profiles, expired-tier removal');
 }finally{
  if(fixture){
   for(const kind of ['avatar','cover'])await remove(kind).then(r=>r.arrayBuffer()).catch(()=>{});
   const stored=await prisma.user.findUnique({where:{id:fixture.id},select:{username:true,avatarUrl:true,coverUrl:true}});
   assert.equal(stored.username,name);assert.equal(stored.avatarUrl,null);assert.equal(stored.coverUrl,null);
   const root=path.resolve('uploads/profiles'),folder=path.resolve(root,fixture.id);
   assert.ok(/^[a-zA-Z0-9_-]{1,80}$/.test(fixture.id)&&folder.startsWith(root+path.sep));
   await fs.rmdir(folder).catch(e=>{if(e.code!=='ENOENT')throw e;});
   await prisma.user.delete({where:{id:fixture.id}});
   console.log('Temporary fixture and files removed');
  }
  await prisma.$disconnect();
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
`;
async function main(){
 if(process.env.DEPLOY_HOST!=='13.140.169.200'||APP_DIR!=='/var/www/vocabjp')throw Error('Unexpected deployment target');
 const ssh=await connect(),backend=APP_DIR+'/apps/backend',file=backend+'/.profile-images-check.cjs';
 try{
  const result=await ssh.execCommand('cat > '+file,{stdin:source});if(result.code!==0)throw Error('Unable to upload check');
  await run(ssh,`chmod 644 '${file}' && runuser -u vocabjp -- node '${file}'`,{cwd:backend});
 }finally{await ssh.execCommand('rm -f '+file);ssh.dispose();}
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
