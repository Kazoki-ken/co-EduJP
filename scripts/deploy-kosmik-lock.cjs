const fs=require('node:fs'),path=require('node:path');
const {connect,run,APP_DIR}=require('./lib/ssh');
const apply=process.argv.includes('--apply');
const patch=String.raw`
const fs=require('node:fs');
const file='/var/www/vocabjp/apps/backend/src/services/game.service.ts';
let source=fs.readFileSync(file,'utf8');
const edits=[
 ["import prisma from '../lib/prisma';", "import prisma from '../lib/prisma';\nimport { assertGameAccess } from './game-access.service';", "import { assertGameAccess } from './game-access.service';"],
 ['export const generateSession = async (opts: GenerateSessionOptions) => {', 'export const generateSession = async (opts: GenerateSessionOptions) => {\n  await assertGameAccess(opts.userId, opts.gameType);', 'await assertGameAccess(opts.userId, opts.gameType);'],
 ["if (session.userId !== userId) throw createError('Forbidden', 403);", "if (session.userId !== userId) throw createError('Forbidden', 403);\n  await assertGameAccess(userId, session.gameType);", 'await assertGameAccess(userId, session.gameType);'],
];
for(const [anchor,replacement,installed] of edits){
 if(source.includes(installed))continue;
 if(source.split(anchor).length!==2)throw Error('Game access patch anchor missing or ambiguous');
 source=source.replace(anchor,replacement);
}
if(APPLY)fs.writeFileSync(file,source);
console.log(APPLY?'Kosmik access checks installed':'Kosmik access patch ready');
`;
async function main(){
 if(process.env.DEPLOY_HOST!=='13.140.169.200'||APP_DIR!=='/var/www/vocabjp')throw Error('Unexpected deployment target');
 const ssh=await connect(),backend=APP_DIR+'/apps/backend';
 const executePatch=async save=>{
  const r=await ssh.execCommand('node -',{stdin:patch.replace('if(APPLY)',`if(${save})`).replace('console.log(APPLY?',`console.log(${save}?`)});
  if(r.code!==0)throw Error(r.stderr||'Patch failed');
  console.log(r.stdout);
 };
 try{
  await executePatch(false);
  if(!apply)return;
  const backup='/var/backups/vocabjp/kosmik-lock-'+new Date().toISOString().replace(/[:.]/g,'-')+'.tar.gz';
  await run(ssh,`tar -czf '${backup}' src/services/game.service.ts dist`,{cwd:backend});
  try{
   await ssh.putFile(path.resolve(__dirname,'../apps/backend/src/services/game-access.service.ts'),backend+'/src/services/game-access.service.ts');
   await executePatch(true);
   await run(ssh,`chown vocabjp:vocabjp '${backend}/src/services/game.service.ts' '${backend}/src/services/game-access.service.ts'`);
   await run(ssh,'runuser -u vocabjp -- pnpm build',{cwd:backend});
   await run(ssh,'systemctl restart vocabjp-backend && systemctl is-active vocabjp-backend');
   await run(ssh,'curl --retry 5 --retry-connrefused --retry-delay 1 --max-time 10 -fsS http://127.0.0.1:4000/api/health');
   console.log('Kosmik admin-only lock deployed');
  }catch(error){
   await run(ssh,`tar -xzf '${backup}' && systemctl restart vocabjp-backend`,{cwd:backend});
   throw error;
  }
 }finally{ssh.dispose();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
