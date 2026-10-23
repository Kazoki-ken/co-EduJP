const {connect,APP_DIR}=require('./lib/ssh');
const source=String.raw`
const fs=require('fs'),{execFileSync}=require('child_process');
const file='/etc/nginx/sites-enabled/vocabjp',original=fs.readFileSync(file,'utf8');
const marker='    server_name edujp.uz;';
if(original.split(marker).length!==2)throw Error('Unexpected Nginx server blocks');
const section=original.slice(original.indexOf(marker));
if(!section.includes('proxy_hide_header X-Content-Type-Options;')){
 const backup='/var/backups/vocabjp/nginx-profile-media-'+Date.now()+'.conf';
 fs.copyFileSync(file,backup);
 // Nginx already adds nosniff. Hide the duplicate upstream value for this host.
 fs.writeFileSync(file,original.replace(marker,marker+'\n    proxy_hide_header X-Content-Type-Options;'));
 try{execFileSync('nginx',['-t'],{stdio:'inherit'});execFileSync('systemctl',['reload','nginx']);}
 catch(error){fs.writeFileSync(file,original);throw error;}
 console.log('Nginx media header fixed. Backup:',backup);
}
`;
(async()=>{
 if(process.env.DEPLOY_HOST!=='13.140.169.200'||APP_DIR!=='/var/www/vocabjp')throw Error('Unexpected server');
 const ssh=await connect();try{const r=await ssh.execCommand('node -',{stdin:source});console.log(r.stdout);if(r.stderr)console.log(r.stderr);if(r.code!==0)throw Error('Nginx header update failed');}finally{ssh.dispose();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
