const {connect,run,APP_DIR}=require('./lib/ssh');
const source=String.raw`
require('dotenv/config');
const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),fs=require('node:fs/promises'),path=require('node:path');
const sharp=require('sharp'),jwt=require('jsonwebtoken'),{PrismaClient}=require('@prisma/client');
const db=new PrismaClient(),base='https://edujp.uz/api';
let admin,user,adminToken,userToken;
const prefix='gifqa_'+randomUUID().replaceAll('-','').slice(0,12);
async function permission(enabled,token=adminToken){return fetch(base+'/admin/users/'+user.id+'/profile-gif',{method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({enabled,note:'Temporary deployment check'})});}
async function upload(kind,gif){const form=new FormData();form.append('file',new Blob([gif],{type:'image/gif'}),'qa.gif');return fetch(base+'/profile/images/'+kind,{method:'POST',headers:{Authorization:'Bearer '+userToken},body:form});}
async function main(){
 try{
  admin=await db.user.create({data:{username:prefix+'_admin',role:'ADMIN'}});
  user=await db.user.create({data:{username:prefix+'_user',tier:'PREMIUM',profile:{create:{}}}});
  adminToken=jwt.sign({id:admin.id},process.env.JWT_ACCESS_SECRET,{expiresIn:'5m'});userToken=jwt.sign({id:user.id},process.env.JWT_ACCESS_SECRET,{expiresIn:'5m'});
  const pixels=Buffer.alloc(32*32*3*3);for(let f=0;f<3;f++)for(let p=f*32*32*3;p<(f+1)*32*32*3;p+=3)pixels[p+f]=220;
  const gif=await sharp(pixels,{raw:{width:32,height:96,channels:3,pageHeight:32}}).gif({delay:[100,100,100],loop:0}).toBuffer();
  assert.equal((await upload('avatar',gif)).status,403);
  await db.user.update({where:{id:user.id},data:{tier:'FREE'}});
  assert.equal((await permission(true,userToken)).status,403);
  assert.equal((await permission(true)).status,200);
  const commentBlock=Buffer.concat([Buffer.from([255]),Buffer.alloc(255)]);
  const threeMbGif=Buffer.concat([gif.subarray(0,-1),Buffer.from([0x21,0xfe]),...Array(12_288).fill(commentBlock),Buffer.from([0,0x3b])]);
  assert.ok(threeMbGif.length>3*1024*1024&&threeMbGif.length<4*1024*1024);
  assert.equal((await upload('avatar',Buffer.concat([gif,Buffer.alloc(4*1024*1024)]))).status,413);
  for(const kind of ['avatar','cover']){const response=await upload(kind,threeMbGif);assert.equal(response.status,201);const images=await response.json();const file=kind==='avatar'?images.avatarUrl:images.coverUrl;
   assert.ok(file.endsWith('.gif'));const visible=await fetch('https://edujp.uz'+file);assert.equal(visible.status,200);assert.match(visible.headers.get('content-type'),/image\/gif/);
   const metadata=await sharp(Buffer.from(await visible.arrayBuffer()),{animated:true}).metadata();assert.equal(metadata.pages,3);assert.equal(metadata.width,kind==='avatar'?384:960);
  }
  const access=await fetch(base+'/profile/design-access',{headers:{Authorization:'Bearer '+userToken}}).then(r=>r.json());assert.equal(access.isPremium,false);assert.equal(access.profileGifEnabled,true);
  const grants=await fetch(base+'/admin/users/'+user.id+'/profile-gif',{headers:{Authorization:'Bearer '+adminToken}}).then(r=>r.json());assert.equal(grants.data[0].changedBy.username,admin.username);assert.equal(grants.data[0].enabled,true);
  const old=access.coverUrl;assert.equal((await permission(false)).status,200);assert.equal((await fetch('https://edujp.uz'+old)).status,404);assert.equal((await upload('avatar',gif)).status,402);
  console.log('PASS deployed GIF API: 3 MB GIF accepted for avatar/banner, over 4 MB rejected, admin-only permission, animation, audit and revocation');
 }finally{
  if(user){
   if(adminToken)await permission(false).then(r=>r.arrayBuffer()).catch(()=>{});
   const stored=await db.user.findUnique({where:{id:user.id},select:{username:true,avatarUrl:true,coverUrl:true}});assert.equal(stored.username,prefix+'_user');assert.equal(stored.avatarUrl,null);assert.equal(stored.coverUrl,null);
   const root=path.resolve('uploads/profiles'),folder=path.resolve(root,user.id);assert.ok(/^[a-zA-Z0-9_-]{1,80}$/.test(user.id)&&folder.startsWith(root+path.sep));await fs.rmdir(folder).catch(e=>{if(e.code!=='ENOENT')throw e;});
   await db.user.delete({where:{id:user.id}});
  }
  if(admin){const stored=await db.user.findUnique({where:{id:admin.id},select:{username:true}});assert.equal(stored.username,prefix+'_admin');await db.user.delete({where:{id:admin.id}});}
  await db.$disconnect();console.log('Temporary users, GIF files and their audit records removed');
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
`;
(async()=>{
 if(process.env.DEPLOY_HOST!=='13.140.169.200'||APP_DIR!=='/var/www/vocabjp')throw Error('Unexpected server');
 const ssh=await connect(),backend=APP_DIR+'/apps/backend',file=backend+'/.profile-gif-check.cjs';
 try{const r=await ssh.execCommand('cat > '+file,{stdin:source});if(r.code!==0)throw Error('Cannot upload check');await run(ssh,`chmod 644 '${file}' && runuser -u vocabjp -- node '${file}'`,{cwd:backend});}
 finally{await ssh.execCommand('rm -f '+file);ssh.dispose();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
