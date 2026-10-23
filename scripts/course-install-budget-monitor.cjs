/** Install the authorized read-only billing job as a separate Unix identity. */
const fs=require('node:fs'),path=require('node:path');
const {connect,APP_DIR}=require('./lib/ssh');
(async()=>{
 if(process.env.COURSE_INSTALL_BUDGET_MONITOR!=='true'||process.env.DEPLOY_HOST!=='13.140.169.200'||APP_DIR!=='/var/www/vocabjp')throw new Error('Exact monitor installation opt-in required.');
 const source=fs.readFileSync(path.resolve(__dirname,'course-bunny-budget-monitor.cjs'),'utf8');
 const remote=String.raw`
const fs=require('fs'),cp=require('child_process'),source=__SOURCE_JSON__;
const run=(file,args)=>{const r=cp.spawnSync(file,args,{encoding:'utf8',timeout:45000});if(r.status!==0)throw new Error('Monitor provisioning step failed: '+file);return r.stdout.trim();};
(async()=>{
 if(!fs.existsSync('/etc/vocabjp/bunny-billing.env')||(fs.statSync('/etc/vocabjp/bunny-billing.env').mode&0o777)!==0o600)throw new Error('Authorized protected billing configuration required');
 const user=cp.spawnSync('getent',['passwd','edujp-billing'],{encoding:'utf8'});
 if(user.status!==0)run('useradd',['--system','--no-create-home','--home-dir','/var/lib/edujp-billing','--shell','/usr/sbin/nologin','--gid','vocabjp','edujp-billing']);
 const uid=Number(run('id',['-u','edujp-billing']));if(!uid)throw new Error('Billing identity must not be root');
 fs.mkdirSync('/usr/local/lib/edujp-billing',{recursive:true,mode:0o755});fs.writeFileSync('/usr/local/lib/edujp-billing/monitor.cjs',source,{mode:0o755});
 fs.mkdirSync('/var/lib/edujp-billing',{recursive:true,mode:0o750});run('chown',['edujp-billing:vocabjp','/var/lib/edujp-billing']);fs.chmodSync('/var/lib/edujp-billing',0o750);
 const service='[Unit]\nDescription=EduJP Bunny read-only billing monitor\nAfter=network-online.target\nWants=network-online.target\n\n[Service]\nType=oneshot\nUser=edujp-billing\nGroup=vocabjp\nEnvironmentFile=/etc/vocabjp/bunny-billing.env\nEnvironment=COURSE_BILLING_STATUS_FILE=/var/lib/edujp-billing/status.json\nExecStart=/usr/bin/node /usr/local/lib/edujp-billing/monitor.cjs\nUMask=0027\nNoNewPrivileges=true\nPrivateTmp=true\nPrivateDevices=true\nProtectHome=true\nProtectSystem=strict\nReadWritePaths=/var/lib/edujp-billing\nTimeoutStartSec=40\nMemoryMax=128M\n';
 const timer='[Unit]\nDescription=Check EduJP Bunny costs every five minutes\n\n[Timer]\nOnCalendar=*-*-* *:0/5:00\nRandomizedDelaySec=15\nPersistent=true\nUnit=edujp-bunny-budget.service\n\n[Install]\nWantedBy=timers.target\n';
 for(const [name,text]of [['edujp-bunny-budget.service',service],['edujp-bunny-budget.timer',timer]])fs.writeFileSync('/etc/systemd/system/'+name,text,{mode:0o644});
 run('systemd-analyze',['verify','/etc/systemd/system/edujp-bunny-budget.service','/etc/systemd/system/edujp-bunny-budget.timer']);run('systemctl',['daemon-reload']);run('systemctl',['start','edujp-bunny-budget.service']);run('systemctl',['enable','--now','edujp-bunny-budget.timer']);
 const status=JSON.parse(fs.readFileSync('/var/lib/edujp-billing/status.json','utf8'));
 const timerState=run('systemctl',['is-active','edujp-bunny-budget.timer']),exitStatus=Number(run('systemctl',['show','edujp-bunny-budget.service','--property=ExecMainStatus','--value']));
 const report={installedAt:new Date().toISOString(),passed:status.status==='READY'&&!status.stale&&timerState==='active'&&exitStatus===0,identity:'edujp-billing',credentialMode:'600',statusMode:(fs.statSync('/var/lib/edujp-billing/status.json').mode&0o777).toString(8),timerState,exitStatus,checkedAt:status.checkedAt,chargesUSD:status.chargesUSD,couponUsageUSD:status.couponUsageUSD,couponBalanceUSD:status.couponBalanceUSD,billingEnabled:status.billingEnabled,alerts:status.alerts,scope:'Fixed GET billing only; full account key available only to dedicated monitor, not the backend. Owner panel reads numeric status. No payments, recharge, messages or playback restriction.'};
 process.stdout.write(JSON.stringify(report));
})().catch(()=>{process.stdout.write(JSON.stringify({passed:false,message:'Monitor installation failed; raw configuration and provider output suppressed.'}));process.exitCode=1;});
`.replace('__SOURCE_JSON__',()=>JSON.stringify(source));
 new(require('node:vm').Script)(remote);
 const ssh=await connect();try{const result=await ssh.execCommand('node',{stdin:remote});if(!result.stdout.startsWith('{'))throw new Error('Monitor report unavailable');const report=JSON.parse(result.stdout);fs.writeFileSync(path.resolve(__dirname,'../artifacts/course-platform/bunny/budget-monitor.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;}finally{ssh.dispose();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
