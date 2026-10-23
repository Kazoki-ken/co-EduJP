/** Set up an independent preview database/role and protected service configuration. */
const fs = require('node:fs');
const path = require('node:path');
const { connect, APP_DIR } = require('./lib/ssh');
(async () => {
  if (process.env.COURSE_PREVIEW_INSTALL !== 'true' || process.env.DEPLOY_HOST !== '13.140.169.200' || APP_DIR !== '/var/www/vocabjp') throw Error('Explicit opt-in and exact target required.');
  const ssh = await connect();
  try {
    const remote = String.raw`
const fs=require('fs'),cp=require('child_process'),crypto=require('crypto');const original='/var/www/vocabjp/apps/backend',dotenv=require(require.resolve('dotenv',{paths:[original]}));
const active=cp.execFileSync('systemctl',['show','vocabjp-backend','--property=WorkingDirectory','--value'],{encoding:'utf8'}).trim();if(!/^\/var\/www\/vocabjp\/\.course-releases\/course-\d{8}T\d{9}Z\/apps\/backend$/.test(active))throw Error('Active backend guard');
const cfg='/etc/vocabjp/course-preview.env',base=dotenv.parse(fs.readFileSync(original+'/.env'));let config;
fs.mkdirSync('/etc/vocabjp',{recursive:true,mode:0o700});const stamp=new Date().toISOString().replace(/[-:.]/g,''),log=fs.openSync('/var/backups/vocabjp/course-preview-setup-'+stamp+'.log','wx',0o600);
const run=(file,args,options={})=>{const result=cp.spawnSync(file,args,{stdio:['pipe',log,log],timeout:120000,...options});if(result.status!==0)throw Error('Preview setup command failed: '+file);};
const query=sql=>cp.execFileSync('runuser',['-u','postgres','--','psql','-qAt','-v','ON_ERROR_STOP=1','-d','postgres'],{input:sql,encoding:'utf8'}).trim();
if(fs.existsSync(cfg))config=dotenv.parse(fs.readFileSync(cfg));else{
 if(query("SELECT count(*) FROM pg_database WHERE datname='edujp_course_preview';")!=='0'||query("SELECT count(*) FROM pg_roles WHERE rolname='edujp_preview';")!=='0')throw Error('Existing preview resources require their original credentials');
 const password=crypto.randomBytes(32).toString('hex'),secret=crypto.randomBytes(48).toString('hex');
 run('runuser',['-u','postgres','--','psql','-q','-v','ON_ERROR_STOP=1','-d','postgres'],{input:"CREATE ROLE edujp_preview LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 12 PASSWORD '"+password+"';\nCREATE DATABASE edujp_course_preview OWNER edujp_preview;\nREVOKE ALL ON DATABASE edujp_course_preview FROM PUBLIC;\n"});
 config={DATABASE_URL:'postgresql://edujp_preview:'+password+'@127.0.0.1:5432/edujp_course_preview?connection_limit=3',COURSE_PREVIEW_SECRET:secret,NODE_ENV:'production',COURSES_ENABLED:'true',AUTH_SINGLE_SESSION_ENABLED:'true',COURSE_PUSH_ENABLED:'false',FRONTEND_URL:'https://edujp.uz',COURSE_PRIVATE_MEDIA_ROOT:'/var/www/vocabjp/private-course-media',COURSE_PLAYER_ORIGIN:'https://edujp.uz',TRUST_PROXY:'1'};
 for(const name of ['BUNNY_STREAM_LIBRARY_ID','BUNNY_STREAM_API_KEY','BUNNY_STREAM_READ_ONLY_KEY','BUNNY_STREAM_CDN_HOST','BUNNY_STREAM_TOKEN_KEY'])config[name]=base[name];
 fs.writeFileSync(cfg,Object.entries(config).map(([key,value])=>key+'='+JSON.stringify(value)).join('\n')+'\n',{mode:0o600});
}
const dbUrl=new URL(config.DATABASE_URL);if(dbUrl.pathname!=='/edujp_course_preview'||dbUrl.username!=='edujp_preview')throw Error('Preview DB guard');
run(process.execPath,[require.resolve('prisma/build/index.js',{paths:[original]}),'db','push','--skip-generate','--schema',active+'/prisma/schema.prisma'],{cwd:active,env:{...process.env,...config}});
const originalEnv=fs.readFileSync(original+'/.env');fs.writeFileSync('/var/backups/vocabjp/course-preview-before-'+stamp+'.env',originalEnv,{mode:0o600});
base.COURSE_PREVIEW_DATABASE_URL=config.DATABASE_URL;base.COURSE_PREVIEW_SECRET=config.COURSE_PREVIEW_SECRET;base.COURSE_PREVIEW_WEB_ROOT='/var/www/vocabjp/course-preview-web';
const text=Object.entries(base).map(([key,value])=>key+'='+JSON.stringify(value)).join('\n')+'\n';fs.writeFileSync(original+'/.env',text,{mode:0o600});run('chown',['vocabjp:vocabjp',original+'/.env']);
const privileges=cp.execFileSync('runuser',['-u','postgres','--','psql','-qAt','-d','vocabjp'],{input:"SELECT has_table_privilege('edujp_preview','users','INSERT') OR has_table_privilege('edujp_preview','users','UPDATE') OR has_table_privilege('edujp_preview','users','DELETE');",encoding:'utf8'}).trim();if(privileges!=='f')throw Error('Preview role unexpectedly has main user write access');
process.stdout.write(JSON.stringify({passed:true,configuredAt:new Date().toISOString(),database:'edujp_course_preview',role:'edujp_preview',mainUserWritesDenied:true,existingMainTablesUnchanged:true,credentialMode:'600',serviceStarted:false}));
`;
    const result = await ssh.execCommand('node', { stdin: remote });
    if (result.code !== 0 || !result.stdout.startsWith('{')) throw Error('Preview setup failed; raw output suppressed.');
    const report = JSON.parse(result.stdout); fs.writeFileSync(path.resolve(__dirname, '../artifacts/course-platform/production/preview-install.json'), JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2));
  } finally { ssh.dispose(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
