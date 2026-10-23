const fs=require('node:fs'),path=require('node:path');
const {connect,run,APP_DIR}=require('./lib/ssh');
const root=path.resolve(__dirname,'..');
const schema=fs.readFileSync(path.join(root,'apps/backend/prisma/schema.prisma'),'utf8');
const model=schema.match(/model ProfileGifPermissionChange \{[\s\S]*?\n\}/)?.[0];
if(!model)throw Error('GIF permission model missing');
const patch=String.raw`
const fs=require('fs');const root=process.argv[2];
const edit=(file,transform)=>{const p=root+'/'+file;fs.writeFileSync(p,transform(fs.readFileSync(p,'utf8')));};
edit('src/app.ts',s=>{
 if(!s.includes('import profileGifAdminRoutes'))s=s.replace("import profileRoutes from './routes/profile.routes';","import profileRoutes from './routes/profile.routes';\nimport profileGifAdminRoutes from './routes/profile-gif-admin.routes';");
 if(!s.includes("app.use('/api/admin', profileGifAdminRoutes)"))s=s.replace("app.use('/api/profile', profileRoutes);","app.use('/api/profile', profileRoutes);\napp.use('/api/admin', profileGifAdminRoutes);");
 if(!s.includes('import profileGifAdminRoutes')||!s.includes("app.use('/api/admin', profileGifAdminRoutes)"))throw Error('GIF route anchor missing');return s;
});
edit('src/services/auth.service.ts',s=>s.replace(/(^\s*coverUrl: true,\r?\n)(?!\s*profileGifEnabled: true,)/gm,'$1      profileGifEnabled: true,\n'));
edit('src/services/admin.service.ts',s=>s.replace(/(^\s*premiumUntil: true,\r?\n)(?!\s*profileGifEnabled: true,)/gm,'$1        profileGifEnabled: true,\n'));
edit('prisma/schema.prisma',s=>{
 if(!s.includes('@map("profile_gif_enabled")'))s=s.replace(/(^\s*coverUrl\s+String\?[^\n]*\n)/m,'$1  profileGifEnabled Boolean @default(false) @map("profile_gif_enabled")\n  profileGifChanges ProfileGifPermissionChange[] @relation("ProfileGifRecipient")\n  profileGifChangesIssued ProfileGifPermissionChange[] @relation("ProfileGifIssuer")\n');
 if(!s.includes('@map("profile_gif_enabled")'))throw Error('GIF permission field anchor missing');
 if(!s.includes('model ProfileGifPermissionChange'))s+='\n'+MODEL+'\n';
 return s;
});
`.replace('MODEL',JSON.stringify(model));
async function main(){
 if(process.env.DEPLOY_HOST!=='13.140.169.200'||APP_DIR!=='/var/www/vocabjp')throw Error('Unexpected deployment target');
 const ssh=await connect(),backend=APP_DIR+'/apps/backend';
 try{
  const backup='/var/backups/vocabjp/profile-gif-'+new Date().toISOString().replace(/[:.]/g,'-')+'.tar.gz';
  await run(ssh,`tar -czf '${backup}' --exclude=.env apps/backend/src apps/backend/dist apps/backend/prisma`);
  const migration='prisma/migrations/20260928150000_profile_gif_permission/migration.sql';
  await run(ssh,`mkdir -p '${backend}/prisma/migrations/20260928150000_profile_gif_permission'`);
  for(const file of ['src/services/profile-image.service.ts','src/services/profile-gif.service.ts','src/routes/profile.routes.ts','src/routes/profile-gif-admin.routes.ts',migration])await ssh.putFile(path.join(root,'apps/backend',file),backend+'/'+file);
  const file=backend+'/.profile-gif-patch.cjs';const result=await ssh.execCommand('cat > '+file,{stdin:patch});if(result.code!==0)throw Error('Cannot upload patch');
  await run(ssh,`node '${file}' '${backend}' && chown -R vocabjp:vocabjp '${backend}/src' '${backend}/prisma'`);
  await run(ssh,'runuser -u vocabjp -- pnpm exec prisma generate',{cwd:backend});
  await run(ssh,'runuser -u vocabjp -- pnpm build',{cwd:backend});
  await run(ssh,'runuser -u vocabjp -- pnpm exec prisma migrate deploy',{cwd:backend});
  await run(ssh,'systemctl restart vocabjp-backend && systemctl is-active vocabjp-backend');
  await run(ssh,'curl --retry 5 --retry-connrefused --retry-delay 2 -fsS http://127.0.0.1:4000/api/health');
  console.log('Admin-controlled profile GIF deployment complete');
 }finally{ssh.dispose();}
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
