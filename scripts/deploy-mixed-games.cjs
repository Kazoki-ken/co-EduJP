const fs = require('node:fs');
const path = require('node:path');
const { connect, run, APP_DIR } = require('./lib/ssh');

async function main() {
  if (APP_DIR !== '/var/www/vocabjp') throw Error('Unexpected deployment directory');
  const ssh = await connect();
  const backend = APP_DIR + '/apps/backend';
  const backup = '/var/backups/vocabjp/mixed-games-' + new Date().toISOString().replace(/[:.]/g, '-') + '.tar.gz';
  const stage = path.resolve(__dirname, '../.tmp/game.service.deploy.ts');
  // The access-lock change belongs to a separate deployment; preserve the
  // production service's existing access policy in this focused update.
  const source = fs.readFileSync(path.resolve(__dirname, '../apps/backend/src/services/game.service.ts'), 'utf8')
    .replace("import { assertGameAccess } from './game-access.service';\n", '')
    .replace('  await assertGameAccess(opts.userId, opts.gameType);\n', '')
    .replace('  await assertGameAccess(userId, session.gameType);\n', '');
  fs.writeFileSync(stage, source);
  try {
    const currentPath = path.resolve(__dirname, '../.tmp/remote-game.service.current.ts');
    await ssh.getFile(currentPath, backend + '/src/services/game.service.ts');
    if (!fs.readFileSync(currentPath).equals(fs.readFileSync(path.resolve(__dirname, '../.tmp/remote-game.service.ts')))) throw Error('Production changed since preflight');
    await run(ssh, `mkdir -p /var/backups/vocabjp && tar -czf '${backup}' src/services/game.service.ts src/controllers/game.controller.ts src/utils dist`, { cwd: backend });
    console.log('Rollback backup: ' + backup);
    try {
      for (const [local, remote] of [
        [stage, 'src/services/game.service.ts'],
        [path.resolve(__dirname, '../apps/backend/src/utils/mixedPlan.ts'), 'src/utils/mixedPlan.ts'],
        [path.resolve(__dirname, '../apps/backend/src/utils/mixedScoring.ts'), 'src/utils/mixedScoring.ts'],
        [path.resolve(__dirname, '../apps/backend/src/utils/mixedPlan.legacy.ts'), 'src/utils/mixedPlan.legacy.ts'],
        [path.resolve(__dirname, '../apps/backend/src/utils/mixedPlan.v2.ts'), 'src/utils/mixedPlan.v2.ts'],
        [path.resolve(__dirname, '../apps/backend/src/utils/mixedPlan.v3.ts'), 'src/utils/mixedPlan.v3.ts'],
        [path.resolve(__dirname, '../apps/backend/src/controllers/game.controller.ts'), 'src/controllers/game.controller.ts'],
      ]) await ssh.putFile(local, backend + '/' + remote);
      await run(ssh, 'chown vocabjp:vocabjp src/services/game.service.ts src/controllers/game.controller.ts src/utils/mixedScoring.ts src/utils/mixedPlan.ts src/utils/mixedPlan.legacy.ts src/utils/mixedPlan.v2.ts src/utils/mixedPlan.v3.ts', { cwd: backend });
      await run(ssh, 'runuser -u vocabjp -- pnpm build', { cwd: backend });
      const verification = `
        const assert=require('node:assert/strict');
        const {buildMixedPlan,buildReviewPlan}=require('./dist/utils/mixedPlan');
        const {mixedPlanForSession,SRS_INTERVALS}=require('./dist/services/game.service');
        assert.equal(SRS_INTERVALS[1],10*60*1000);
        const {scoreMixedRecall}=require('./dist/utils/mixedScoring');
        const gradePlan={writeWordIds:[],rounds:[{index:0,kind:'MATCH',wordIds:['a']},{index:1,kind:'TEST',wordIds:['a']},{index:2,kind:'TEST',wordIds:['a']}]};
        const grade=scoreMixedRecall(gradePlan,[{wordId:'a',answer:'wrong',roundIndex:0},{wordId:'a',answer:'kitob',roundIndex:1},{wordId:'a',answer:'kitob',roundIndex:2}],new Map([['a',{japaneseWord:'本',meaning:'kitob'}]]));
        assert.deepEqual(grade.answerStats,{total:2,correct:2,wrong:0,accuracy:100});
        assert.equal(grade.correctByWord.get('a'),true);
        for(const size of [6,20,25,40]) {
          const wordIds=Array.from({length:size},(_,i)=>'w'+i);
          const plan=buildMixedPlan(wordIds);
          assert.equal(plan.rounds.length,Math.min(size,20));
          assert.ok(plan.rounds.filter(r=>r.kind==='MATCH').length<=3);
        }
        let matchingReviews=0;
        for(const size of [1,3,6,20]) for(let seed=0;seed<100;seed++) {
          const wordIds=Array.from({length:size},(_,i)=>'review-'+seed+'-'+i);
          const plan=buildReviewPlan(wordIds);
          const recall=plan.rounds.filter(r=>r.kind!=='MATCH').flatMap(r=>r.wordIds);
          assert.equal(recall.length,size);
          assert.deepEqual([...recall].sort(),[...wordIds].sort());
          assert.ok(plan.rounds.length<=20);
          for(const round of plan.rounds.filter(r=>r.kind==='MATCH')) {
            matchingReviews++;
            for(const id of round.wordIds) assert.ok(plan.rounds.some(r=>r.kind==='TEST'&&r.wordIds.includes(id)));
          }
        }
        assert.ok(matchingReviews>0);
        const wordIds=Array.from({length:6},(_,i)=>'w'+i);
        assert.equal(mixedPlanForSession({wordIds,reviewOnly:false}).rounds.length,20);
        for(const version of [2,3,4]) assert.equal(mixedPlanForSession({wordIds,reviewOnly:false,resultJson:{mixedPlanVersion:version}}).rounds.length,6);
        console.log('Production review coverage, round limits and legacy-session checks passed');
      `;
      const check = await ssh.execCommand('node -', { cwd: backend, stdin: verification });
      console.log(check.stdout);
      if (check.code !== 0) throw Error(check.stderr || 'Production verification failed');
      await run(ssh, 'systemctl restart vocabjp-backend && systemctl is-active vocabjp-backend');
      await run(ssh, 'curl --retry 5 --retry-connrefused --retry-delay 1 --max-time 10 -fsS http://127.0.0.1:4000/api/health');
      console.log('\nMixed games deployment completed');
    } catch (error) {
      await run(ssh, `tar -xzf '${backup}' && systemctl restart vocabjp-backend`, { cwd: backend });
      throw error;
    }
  } finally { ssh.dispose(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
