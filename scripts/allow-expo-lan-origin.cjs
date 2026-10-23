// Add one explicit Expo web LAN origin without opening CORS to arbitrary hosts.
const {connect,APP_DIR}=require('./lib/ssh');
async function main(){
 const origin=process.argv[2],apply=process.argv.includes('--apply');
 const url=new URL(origin);
 const parts=url.hostname.split('.').map(Number);
 const privateIp=parts.length===4&&parts.every(n=>Number.isInteger(n)&&n>=0&&n<=255)&&
  (parts[0]===10||(parts[0]===192&&parts[1]===168)||(parts[0]===172&&parts[1]>=16&&parts[1]<=31));
 if(!privateIp||url.protocol!=='http:'||url.port!=='8081'||url.origin!==origin)throw Error('Expected an explicit private IPv4 Expo origin on port 8081');
 if(process.env.DEPLOY_HOST!=='13.140.169.200'||APP_DIR!=='/var/www/vocabjp')throw Error('Unexpected deployment target');
 const ssh=await connect();
 try{
  const source=`
const fs=require('node:fs');
const file='/var/www/vocabjp/apps/backend/.env';
const origin=${JSON.stringify(origin)},apply=${JSON.stringify(apply)};
const content=fs.readFileSync(file,'utf8');
const matches=[...content.matchAll(/^FRONTEND_URL=(.*)$/gm)];
if(matches.length!==1)throw Error('Expected one FRONTEND_URL setting');
const previous=matches[0][1].trim().replace(/^(['"])(.*)\\1$/,'$2');
const origins=previous.split(',').map(s=>s.trim()).filter(Boolean);
if(!origins.length)throw Error('Existing origins are empty');
if(origins.includes(origin)){console.log(JSON.stringify({changed:false,origins}));process.exit(0);}
origins.push(origin);
if(!apply){console.log(JSON.stringify({apply:false,origins}));process.exit(0);}
const backup='/var/backups/vocabjp/expo-cors-'+new Date().toISOString().replace(/[:.]/g,'-')+'.env';
fs.copyFileSync(file,backup);fs.chmodSync(backup,0o600);
fs.writeFileSync(file,content.replace(/^FRONTEND_URL=.*$/m,'FRONTEND_URL='+origins.join(',')));
const {spawnSync}=require('node:child_process');
const restart=()=>spawnSync('systemctl',['restart','vocabjp-backend'],{encoding:'utf8'});
const check=()=>spawnSync('curl',['--retry','5','--retry-connrefused','--retry-delay','1','--max-time','10','-fsS','http://127.0.0.1:4000/api/health'],{encoding:'utf8'});
if(restart().status!==0||check().status!==0){fs.copyFileSync(backup,file);restart();throw Error('Backend health failed; restored previous configuration');}
console.log(JSON.stringify({changed:true,origins,backup,healthy:true}));
`;
  const result=await ssh.execCommand('node -',{stdin:source});
  if(result.stdout)console.log(result.stdout);
  if(result.code!==0)throw Error(result.stderr||'Remote origin update failed');
 }finally{ssh.dispose();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
