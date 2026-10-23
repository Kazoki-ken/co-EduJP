const fs = require('node:fs');
const path = require('node:path');
const { connect, run, APP_DIR } = require('./lib/ssh');

async function main() {
  if (APP_DIR !== '/var/www/vocabjp') throw Error('Unexpected deployment directory');
  const ssh = await connect();
  const frontend = APP_DIR + '/apps/frontend';
  const stageDir = path.resolve(__dirname, '../.tmp/mixed-scoring-web');
  fs.mkdirSync(stageDir, { recursive: true });
  const patches = [
    ['components/games/MixedGame.tsx', [
      ['answersRef.current = [...answersRef.current, ...answers];', 'answersRef.current = [...answersRef.current, ...answers.map(answer => ({ ...answer, roundIndex }))];'],
      ['if (wasClean) setCorrectRounds((n) => n + 1);', "if (wasClean && rounds[roundIndex]?.kind !== 'MATCH') setCorrectRounds((n) => n + 1);"],
      ['[roundIndex, rounds.length, onComplete],', '[roundIndex, rounds, onComplete],'],
    ]],
    ['lib/types.ts', [
      ['export interface GameAnswer {', 'export interface GameAnswer {\n  roundIndex?: number;'],
    ]],
    ['components/games/GameResults.tsx', [
      ["import { Home, RotateCcw, Star, Zap, Target, Trophy } from 'lucide-react';", "import { Home, RotateCcw, Zap, Target, Trophy } from 'lucide-react';"],
      ["import { cn, leagueIcon } from '@/lib/utils';", "import { cn } from '@/lib/utils';"],
      ["{result.totalCorrect}/{result.totalQuestions} to'g'ri", "{result.totalCorrect}/{result.totalQuestions} to‘g‘ri"],
      ["!['MATCH', 'SHOOTER', 'BLOCKS'].includes(result.gameType)", "!['FLASHCARD', 'MATCH', 'SHOOTER', 'BLOCKS'].includes(result.gameType)"],
    ]],
  ];
  const staged = [];
  try {
    for (const [file, edits] of patches) {
      const local = path.join(stageDir, path.basename(file));
      await ssh.getFile(local, frontend + '/' + file);
      const original = fs.readFileSync(local);
      let source = original.toString('utf8');
      for (const [before, after] of edits) {
        if (source.includes(after)) continue;
        if (source.split(before).length !== 2) throw Error('Missing or ambiguous patch anchor: ' + file);
        source = source.replace(before, after);
      }
      fs.writeFileSync(local + '.stage', source);
      staged.push({ file, local, original });
    }
    console.log('Focused web patches prepared');
    if (!process.argv.includes('--apply')) return;
    const backup = '/var/backups/vocabjp/mixed-scoring-web-' + new Date().toISOString().replace(/[:.]/g, '-') + '.tar.gz';
    await run(ssh, `tar -czf '${backup}' components/games/MixedGame.tsx components/games/GameResults.tsx lib/types.ts .next`, { cwd: frontend });
    console.log('Rollback backup: ' + backup);
    try {
      for (const { file, local, original } of staged) {
        await ssh.getFile(local + '.current', frontend + '/' + file);
        if (!original.equals(fs.readFileSync(local + '.current'))) throw Error('Production web source changed: ' + file);
        await ssh.putFile(local + '.stage', frontend + '/' + file);
      }
      await run(ssh, 'chown vocabjp:vocabjp components/games/MixedGame.tsx components/games/GameResults.tsx lib/types.ts', { cwd: frontend });
      await run(ssh, 'runuser -u vocabjp -- pnpm exec next lint --file components/games/MixedGame.tsx --file components/games/GameResults.tsx --file lib/types.ts', { cwd: frontend });
      await run(ssh, 'runuser -u vocabjp -- pnpm build', { cwd: frontend });
      await run(ssh, 'systemctl restart vocabjp-frontend && systemctl is-active vocabjp-frontend');
      await run(ssh, 'curl --retry 5 --retry-connrefused --retry-delay 1 --max-time 15 -fsS -o /dev/null -w "HTTP %{http_code}\\n" http://127.0.0.1:3000/games');
      console.log('Mixed scoring web deployment completed');
    } catch (error) {
      await run(ssh, `tar -xzf '${backup}' && systemctl restart vocabjp-frontend`, { cwd: frontend });
      throw error;
    }
  } finally { ssh.dispose(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
