/**
 * Reads every generated paper and reports on the batch as a whole.
 *
 *   npx tsx prisma/jlpt-gen/report.ts            # the numbers
 *   npx tsx prisma/jlpt-gen/report.ts --print MOJI_GOI-05   # one paper, readable
 *
 * The per-question checks already ran during generation. What this catches is
 * what only shows up across a batch: the same sentence appearing in two
 * papers, or the answer sitting in position 3 far more often than chance,
 * which a learner would notice long before they finished fifteen tests.
 */
import * as fs from 'fs';
import * as path from 'path';
import { Paper } from './lib';
import { fingerprint, validateGroup } from './validate';

const OUT_DIR = path.join(__dirname, 'out');
const EXPECTED: Record<string, number> = { MOJI_GOI: 21, BUNPOU: 17, DOKKAI: 6 };

const load = () =>
  fs
    .readdirSync(OUT_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => ({ file: f, paper: JSON.parse(fs.readFileSync(path.join(OUT_DIR, f), 'utf8')) as Paper }));

/** One paper, laid out the way it would be read on screen. */
const print = (paper: Paper) => {
  console.log(`\n${'═'.repeat(70)}\n${paper.section} ${paper.number}-test — ${paper.title}\nMavzu: ${paper.theme}\n${'═'.repeat(70)}`);

  let n = 0;
  for (const g of paper.groups) {
    console.log(`\n── もんだい${g.n} [${g.type}] ──\n${g.instruction}\n(${g.instructionUz})`);
    if (g.passage) console.log(`\n${g.passage}\n`);
    for (const q of g.questions) {
      n++;
      console.log(`\n${n}. ${q.stem}${q.focus ? `   [${q.focus}]` : ''}`);
      q.choices.forEach((c, i) => console.log(`   ${i + 1 === q.answer ? '✔' : ' '} ${i + 1}. ${c}`));
      console.log(`   → ${q.why}`);
    }
  }
};

const main = () => {
  const printIdx = process.argv.indexOf('--print');
  if (printIdx !== -1) {
    const want = process.argv[printIdx + 1];
    const hit = load().find((x) => x.file.startsWith(want));
    if (!hit) {
      console.error(`«${want}» topilmadi`);
      process.exit(1);
    }
    print(hit.paper);
    return;
  }

  const papers = load();
  if (!papers.length) {
    console.error('out/ boʻsh');
    process.exit(1);
  }

  // ── Per paper ──
  const bySection: Record<string, { papers: number; questions: number; short: string[] }> = {};
  const answerCounts = [0, 0, 0, 0];
  const seen = new Map<string, string>();
  const collisions: string[] = [];
  const broken: string[] = [];

  for (const { file, paper } of papers) {
    const s = (bySection[paper.section] ??= { papers: 0, questions: 0, short: [] });
    s.papers++;

    let count = 0;
    for (const g of paper.groups) {
      for (const issue of validateGroup(g)) {
        broken.push(`${file} もんだい${g.n}/${issue.question}: ${issue.message}`);
      }
      for (const q of g.questions) {
        count++;
        if (q.answer >= 1 && q.answer <= 4) answerCounts[q.answer - 1]++;

        const fp = fingerprint(q);
        const prev = seen.get(fp);
        if (prev && prev !== file) collisions.push(`${prev} ↔ ${file}: ${q.stem.slice(0, 34)}`);
        else seen.set(fp, file);
      }
    }

    s.questions += count;
    if (count < EXPECTED[paper.section]) s.short.push(`${paper.number}-test (${count}/${EXPECTED[paper.section]})`);
  }

  console.log('─── Testlar ───');
  for (const [section, s] of Object.entries(bySection)) {
    console.log(`  ${section.padEnd(9)} ${s.papers} ta test, ${s.questions} ta savol` + (s.short.length ? `  ⚠ kam: ${s.short.join(', ')}` : ''));
  }

  // ── Answer position ──
  //
  // A generator that quietly favours one slot teaches the learner to guess it.
  // Every option list is shuffled, so the four counts should sit close to even.
  const total = answerCounts.reduce((a, b) => a + b, 0);
  console.log(`\n─── Toʻgʻri javob oʻrni (jami ${total} ta savol) ───`);
  answerCounts.forEach((c, i) => {
    const pct = ((c / total) * 100).toFixed(1);
    console.log(`  ${i + 1}-variant: ${String(c).padStart(4)}  ${pct.padStart(5)}%  ${'█'.repeat(Math.round(c / (total / 60)))}`);
  });
  const spread = Math.max(...answerCounts) - Math.min(...answerCounts);
  console.log(spread > total * 0.06 ? `  ⚠ nomutanosib (farq ${spread})` : '  ✓ mutanosib');

  // ── Repeats and leftovers ──
  console.log('\n─── Takrorlar ───');
  console.log(collisions.length ? collisions.map((c) => `  ⚠ ${c}`).join('\n') : '  ✓ testlar orasida takroriy savol yoʻq');

  console.log('\n─── Tuzilish xatolari ───');
  console.log(broken.length ? broken.slice(0, 20).map((b) => `  ✗ ${b}`).join('\n') : '  ✓ xato yoʻq');
};

main();
