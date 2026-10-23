// Scoped deployment: preserve unrelated production source and the web frontend.
const path = require('node:path');
const { connect, run, APP_DIR } = require('./lib/ssh');
const localRoot = path.resolve(__dirname, '..');
const patchSource = String.raw`
const fs = require('fs');
const root = process.argv[2];
const update = (file, transform) => { const p=root+'/'+file; fs.writeFileSync(p,transform(fs.readFileSync(p,'utf8'))); };
update('src/app.ts',s=>{
 if(!s.includes("import profileRoutes"))s=s.replace("import communityRoutes from './routes/community.routes';","import communityRoutes from './routes/community.routes';\nimport profileRoutes from './routes/profile.routes';");
 if(!s.includes("app.use('/api/profile'"))s=s.replace("app.use('/api/community', communityRoutes);","app.use('/api/community', communityRoutes);\napp.use('/api/profile', profileRoutes);");
 if(!s.includes("app.use('/api/profile'"))throw Error('Profile route anchor missing');return s;
});
update('src/services/auth.service.ts',s=>s.replace(/(^\s*avatarUrl: true,\r?\n)(?!\s*coverUrl: true,)/gm,'$1      coverUrl: true,\n').replaceAll('avatarUrl: picture ?? user.avatarUrl',"avatarUrl: user.avatarUrl?.startsWith('/api/profile/media/') ? user.avatarUrl : picture ?? user.avatarUrl"));
update('src/services/community.service.ts',s=>{
 s=s.replace(/(^\s*avatarUrl: true,\r?\n)(?!\s*coverUrl: true,)/gm,'$1  coverUrl: true,\n');
 s=s.replace(/(^\s*avatarUrl: user.avatarUrl,\r?\n)(?!\s*coverUrl: user.coverUrl,)/gm,'$1      coverUrl: user.coverUrl,\n');
 if(!s.includes('coverUrl: user.coverUrl'))throw Error('Public profile anchor missing');return s;
});
update('prisma/schema.prisma',s=>s.includes('@map("cover_url")')?s:s.replace(/(^\s*avatarUrl\s+String\?[^\n]*\n)/m,'$1  coverUrl     String?  @map("cover_url")\n'));
const schema=fs.readFileSync(root+'/prisma/schema.prisma','utf8');if(!schema.includes('@map("cover_url")'))throw Error('Cover field anchor missing');
`;

async function main() {
 if(process.env.DEPLOY_HOST && process.env.DEPLOY_HOST!=='13.140.169.200')throw Error('Unexpected server');
 if(APP_DIR!=='/var/www/vocabjp')throw Error('Unexpected project directory');
 const ssh=await connect();
 const stamp=new Date().toISOString().replace(/[:.]/g,'-');
 const backup=`/var/backups/vocabjp/profile-design-${stamp}.tar.gz`;
 const backend=APP_DIR+'/apps/backend';
 try {
  await run(ssh,`mkdir -p /var/backups/vocabjp && tar -czf '${backup}' --exclude=.env apps/backend/src apps/backend/dist apps/backend/prisma apps/backend/package.json package.json pnpm-lock.yaml`);
  console.log('Backup:',backup);
  await run(ssh,`mkdir -p '${backend}/prisma/migrations/20260928120000_profile_cover'`);
  for(const file of ['src/routes/profile.routes.ts','src/services/profile-image.service.ts','prisma/migrations/20260928120000_profile_cover/migration.sql']) {
   await ssh.putFile(path.join(localRoot,'apps/backend',file),backend+'/'+file);
  }
  const temp=backend+'/.profile-design-patch.cjs';
  await ssh.execCommand('cat > '+temp,{stdin:patchSource});
  await run(ssh,`node '${temp}' '${backend}' && chown -R vocabjp:vocabjp '${backend}/src' '${backend}/prisma' '${temp}'`);
  await run(ssh,`runuser -u vocabjp -- pnpm --filter backend add sharp@^0.35.5 multer@^2.4.0 --ignore-scripts`);
  await run(ssh,'runuser -u vocabjp -- pnpm exec prisma generate',{cwd:backend});
  await run(ssh,'runuser -u vocabjp -- pnpm build',{cwd:backend});
  await run(ssh,'runuser -u vocabjp -- pnpm exec prisma migrate deploy',{cwd:backend});
  await run(ssh,'systemctl restart vocabjp-backend && systemctl is-active vocabjp-backend');
  await run(ssh,"curl --retry 5 --retry-connrefused --retry-delay 2 -fsS http://127.0.0.1:4000/api/health");
  console.log('Profile image deployment complete');
 } finally {ssh.dispose();}
}
module.exports={patchSource};
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1;});
