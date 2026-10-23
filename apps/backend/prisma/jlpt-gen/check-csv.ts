/**
 * Checks a hand-made or AI-written question file before it is uploaded.
 *
 *   npx tsx prisma/jlpt-gen/check-csv.ts ~/Downloads/test3.csv
 *
 * The admin panel's importer rejects a file only for the things it cannot
 * survive — a missing option, an answer number out of range. Everything a
 * learner would actually notice — a reading question whose options contain
 * kanji, a word tested twice in one もんだい, an answer key that sits on option
 * 3 nine times out of twenty-one — it accepts without comment.
 *
 * This runs the same checks the generator applies to its own output, so a
 * paper written in a free chat window is held to the same standard as one this
 * repo produced. It reads .csv, .xlsx and .xls — whatever the panel accepts.
 *
 * Nothing is uploaded and nothing is written. It reads the file and reports.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as XLSX from 'xlsx';
import { JlptQuestionType } from '@prisma/client';
import { Group, Q } from './lib';
import { validateGroup, fingerprint } from './validate';

/** Column names the admin importer accepts, mirrored from the controller. */
const COLUMNS: Record<string, string[]> = {
  mondai: ['mondai', 'monday', 'もんだい', 'bolim', "bo'lim", 'guruh'],
  type: ['type', 'tur', 'savol_turi', 'savol turi'],
  instruction: ['instruction', 'yoriqnoma', "yo'riqnoma", 'koрsatma'],
  instructionUz: ['instruction_uz', 'yoriqnoma_uz', 'izoh_yoriqnoma'],
  passage: ['passage', 'matn', 'umumiy_matn', 'umumiy matn'],
  stem: ['stem', 'savol', 'gap'],
  focus: ['focus', 'chizilgan', 'chizilgan_soz', 'tagi_chizilgan'],
  choice1: ['choice1', 'variant1', 'a', '1'],
  choice2: ['choice2', 'variant2', 'b', '2'],
  choice3: ['choice3', 'variant3', 'c', '3'],
  choice4: ['choice4', 'variant4', 'd', '4'],
  answer: ['answer', 'javob', "to'g'ri", 'togri', 'togri_javob'],
  explanationUz: ['explanation', 'izoh', 'izoh_uz'],
};

const norm = (s: string) => s.trim().toLowerCase().replace(/[\s_-]+/g, '');

const pick = (row: Record<string, unknown>, key: keyof typeof COLUMNS): string => {
  const names = COLUMNS[key].map(norm);
  for (const [k, v] of Object.entries(row)) {
    if (names.includes(norm(k))) return String(v ?? '').trim();
  }
  return '';
};

/** How many questions each もんだい of a full paper should hold. */
const SHAPES: Record<string, { label: string; groups: { type: string; count: number }[] }> = {
  MOJI_GOI: {
    label: 'Iyerogliflar & Soʻz',
    groups: [
      { type: 'KANJI_READING', count: 7 },
      { type: 'KANJI_WRITING', count: 5 },
      { type: 'CONTEXT_FILL', count: 6 },
      { type: 'PARAPHRASE', count: 3 },
    ],
  },
  BUNPOU: {
    label: 'Grammatika',
    groups: [
      { type: 'GRAMMAR_FILL', count: 9 },
      { type: 'SENTENCE_ORDER', count: 4 },
      { type: 'CLOZE_PASSAGE', count: 4 },
    ],
  },
  DOKKAI: {
    label: 'Oʻqish',
    groups: [
      { type: 'READING_SHORT', count: 1 },
      { type: 'READING_SHORT', count: 1 },
      { type: 'READING_SHORT', count: 1 },
      { type: 'READING_MID', count: 2 },
      { type: 'INFO_SEARCH', count: 1 },
    ],
  },
};

const main = () => {
  const file = process.argv[2];
  if (!file) {
    console.error('Foydalanish: npx tsx prisma/jlpt-gen/check-csv.ts <fayl.csv>');
    process.exit(1);
  }
  if (!fs.existsSync(file)) {
    console.error(`Fayl topilmadi: ${file}`);
    process.exit(1);
  }

  // The importer strips a UTF-8 BOM and reads as codepage 65001; matching that
  // here means a file that looks fine to this script also looks fine to it.
  let buf = fs.readFileSync(file);
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) buf = buf.subarray(3);

  const wb = XLSX.read(buf, { type: 'buffer', codepage: 65001 });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) {
    console.error('Faylda varaq yoʻq');
    process.exit(1);
  }
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: false });

  console.log(`\n${path.basename(file)} — ${rows.length} ta qator\n`);

  const fatal: string[] = [];
  const warn: string[] = [];

  // ── Rows into もんだい ──
  const byMondai = new Map<number, { type: string; questions: Q[]; instruction: string; passage: string }>();
  const answers = [0, 0, 0, 0];

  rows.forEach((raw, i) => {
    const line = i + 2; // header occupies line 1
    const stem = pick(raw, 'stem');
    if (!stem) return; // the importer skips blank rows too

    const choices = [
      pick(raw, 'choice1'),
      pick(raw, 'choice2'),
      pick(raw, 'choice3'),
      pick(raw, 'choice4'),
    ].filter(Boolean);

    const answer = Number(pick(raw, 'answer'));
    const type = pick(raw, 'type').toUpperCase().replace(/[\s-]+/g, '_');
    const mondai = Number(pick(raw, 'mondai')) || 1;

    // These four are what the panel itself refuses the file for.
    if (choices.length !== 4) fatal.push(`${line}-qator: 4 ta variant kerak, ${choices.length} ta bor`);
    if (!Number.isInteger(answer) || answer < 1 || answer > choices.length) {
      fatal.push(`${line}-qator: javob raqami notoʻgʻri — «${pick(raw, 'answer')}»`);
    }
    if (!(type in JlptQuestionType)) fatal.push(`${line}-qator: savol turi notaʼnish — «${type}»`);
    if (!Number.isInteger(mondai) || mondai < 1) fatal.push(`${line}-qator: もんだい raqami notoʻgʻri`);

    if (answer >= 1 && answer <= 4) answers[answer - 1]++;

    const g = byMondai.get(mondai) ?? {
      type,
      questions: [],
      instruction: pick(raw, 'instruction'),
      passage: pick(raw, 'passage'),
    };
    if (!g.instruction) g.instruction = pick(raw, 'instruction');
    if (!g.passage) g.passage = pick(raw, 'passage');
    if (g.type !== type) {
      fatal.push(`${line}-qator: ${mondai}-もんだい ichida ikki xil tur — «${g.type}» va «${type}»`);
    }

    g.questions.push({
      stem,
      focus: pick(raw, 'focus') || undefined,
      choices,
      answer,
      why: pick(raw, 'explanationUz'),
    });
    byMondai.set(mondai, g);
  });

  if (fatal.length) {
    console.log('─── Yuklab boʻlmaydi ───');
    fatal.slice(0, 25).forEach((f) => console.log(`  ✗ ${f}`));
    if (fatal.length > 25) console.log(`  … va yana ${fatal.length - 25} ta`);
    console.log('\nAdmin panel bu faylni qabul qilmaydi. Yuqoridagilarni tuzating.\n');
    process.exit(1);
  }

  // ── Quality, the part the panel does not check ──
  const seen = new Map<string, number>();
  for (const [n, g] of [...byMondai.entries()].sort((a, b) => a[0] - b[0])) {
    const group: Group = {
      n,
      type: g.type as JlptQuestionType,
      instruction: g.instruction,
      instructionUz: '',
      passage: g.passage || undefined,
      questions: g.questions,
    };

    const issues = validateGroup(group);
    const head = `${n}-もんだい [${g.type}] — ${g.questions.length} ta savol`;
    if (issues.length) {
      console.log(`${head}\n${issues.map((i) => `  ✗ ${i.question ? `${i.question}-savol: ` : ''}${i.message}`).join('\n')}`);
    } else {
      console.log(`${head}  ✓`);
    }
    issues.forEach((i) => warn.push(`${n}-もんだい/${i.question}: ${i.message}`));

    g.questions.forEach((q, i) => {
      const fp = fingerprint(q);
      const prev = seen.get(fp);
      if (prev) warn.push(`${n}-もんだい/${i + 1}: savol ${prev}-もんだい da ham bor`);
      else seen.set(fp, n);
    });
  }

  // ── Paper shape ──
  const guess = Object.entries(SHAPES).find(([, s]) =>
    s.groups.some((sg) => [...byMondai.values()].some((g) => g.type === sg.type)),
  );

  console.log('');
  if (guess) {
    const [section, shape] = guess;
    const want = shape.groups.reduce((a, g) => a + g.count, 0);
    const have = [...byMondai.values()].reduce((a, g) => a + g.questions.length, 0);
    console.log(`Boʻlim: ${shape.label} (${section}) — ${have}/${want} ta savol`);
    if (have !== want) {
      warn.push(`jami ${have} ta savol, toʻliq test uchun ${want} ta kerak`);
    }
    shape.groups.forEach((sg, i) => {
      const g = [...byMondai.entries()].sort((a, b) => a[0] - b[0])[i];
      if (g && g[1].questions.length !== sg.count) {
        warn.push(`${g[0]}-もんだい: ${sg.count} ta savol kutilgan, ${g[1].questions.length} ta bor`);
      }
    });
  }

  // ── Answer spread ──
  const total = answers.reduce((a, b) => a + b, 0);
  console.log(`\nToʻgʻri javob oʻrni:`);
  answers.forEach((c, i) => {
    const pct = total ? ((c / total) * 100).toFixed(0) : '0';
    console.log(`  ${i + 1}-variant: ${String(c).padStart(3)}  ${String(pct).padStart(3)}%  ${'█'.repeat(c)}`);
  });
  const spread = Math.max(...answers) - Math.min(...answers);
  if (total >= 12 && spread > Math.max(3, total * 0.25)) {
    warn.push(`javoblar notekis taqsimlangan (eng koʻp va eng kam oʻrin farqi ${spread})`);
  }

  console.log('');
  if (warn.length) {
    console.log('─── Diqqat ───');
    warn.forEach((w) => console.log(`  ⚠ ${w}`));
    console.log(
      `\n${warn.length} ta kamchilik. Fayl yuklanadi, lekin AI ga qaytib shu ` +
        `kamchiliklarni tuzatishni aytganingiz maʼqul.\n`,
    );
  } else {
    console.log('✓ Hammasi joyida — yuklashingiz mumkin.\n');
  }
};

main();
