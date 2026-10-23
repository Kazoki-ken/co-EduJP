/**
 * Loads the generated papers into the database as drafts.
 *
 *   npx tsx prisma/jlpt-gen/import.ts                  # every complete paper
 *   npx tsx prisma/jlpt-gen/import.ts --section DOKKAI
 *   npx tsx prisma/jlpt-gen/import.ts --publish        # and make them visible
 *
 * Papers arrive unpublished. Someone has to look at them first, and that is a
 * decision for a person, not for this script.
 *
 * Re-running replaces rather than duplicates: a test is matched on
 * (level, section, number) and its もんだい are deleted before the new ones are
 * written, so a corrected file can simply be imported again.
 */
import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaClient, JlptLevel, JlptSection, JlptSource } from '@prisma/client';
import { Paper, clean } from './lib';
import { validateGroup } from './validate';

/** Passages are cleaned a line at a time — only the context line tends to be quoted. */
const cleanPassage = (s: string) => s.split('\n').map(clean).join('\n').trim();

const prisma = new PrismaClient();
const OUT_DIR = path.join(__dirname, 'out');

const EXPECTED: Record<string, number> = { MOJI_GOI: 21, BUNPOU: 17, DOKKAI: 6 };

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
};

const writePaper = async (paper: Paper, publish: boolean) => {
  const level = JlptLevel.N5;
  const section = paper.section as JlptSection;

  const existing = await prisma.jlptTest.findUnique({
    where: { level_section_number: { level, section, number: paper.number } },
  });

  if (existing) {
    await prisma.jlptQuestionGroup.deleteMany({ where: { testId: existing.id } });
  }

  const data = {
    minutes: paper.minutes,
    title: paper.title,
    isPublished: publish,
    source: JlptSource.ORIGINAL,
  };

  const test = existing
    ? await prisma.jlptTest.update({ where: { id: existing.id }, data })
    : await prisma.jlptTest.create({
        data: { level, section, number: paper.number, ...data },
      });

  let n = 0;
  for (const g of paper.groups) {
    await prisma.jlptQuestionGroup.create({
      data: {
        testId: test.id,
        number: g.n,
        sortOrder: g.n,
        type: g.type,
        instruction: g.instruction,
        instructionUz: g.instructionUz,
        passage: g.passage ? cleanPassage(g.passage) : null,
        questions: {
          create: g.questions.map((q) => ({
            number: ++n,
            stem: clean(q.stem),
            focus: q.focus ?? null,
            explanationUz: q.why,
            choices: {
              create: q.choices.map((text, i) => ({
                number: i + 1,
                text: clean(text),
                isCorrect: i + 1 === q.answer,
              })),
            },
          })),
        },
      },
    });
  }

  return n;
};

const main = async () => {
  const only = arg('section')?.toUpperCase();
  const publish = process.argv.includes('--publish');
  const allowShort = process.argv.includes('--allow-short');

  if (!fs.existsSync(OUT_DIR)) {
    console.error('out/ papkasi yoʻq — avval generate.ts ni ishga tushiring');
    process.exit(1);
  }

  const files = fs
    .readdirSync(OUT_DIR)
    .filter((f) => f.endsWith('.json'))
    .filter((f) => !only || f.startsWith(only))
    .sort();

  if (!files.length) {
    console.error('Import qiladigan fayl topilmadi');
    process.exit(1);
  }

  let imported = 0;
  let skipped = 0;
  let questions = 0;

  for (const file of files) {
    const paper: Paper = JSON.parse(fs.readFileSync(path.join(OUT_DIR, file), 'utf8'));
    const count = paper.groups.reduce((a, g) => a + g.questions.length, 0);

    // A paper that came up short lost a もんだい to the checks. Importing it
    // silently would quietly ship a thinner test than the section promises.
    if (count < EXPECTED[paper.section] && !allowShort) {
      console.log(`  ⚠ ${file}: ${count}/${EXPECTED[paper.section]} savol — oʻtkazib yuborildi (--allow-short bilan majburlang)`);
      skipped++;
      continue;
    }

    // Cheap insurance against a hand-edited file: re-run the shape checks.
    const bad = paper.groups.flatMap((g) => validateGroup(g).map((i) => `もんだい${g.n}/${i.question}: ${i.message}`));
    if (bad.length) {
      console.log(`  ✗ ${file}: ${bad.length} ta xato — ${bad[0]}`);
      skipped++;
      continue;
    }

    const written = await writePaper(paper, publish);
    console.log(`  ✓ ${file} → ${paper.section} ${paper.number}-test, ${written} ta savol`);
    imported++;
    questions += written;
  }

  console.log(
    `\n${imported} ta test (${questions} ta savol) bazaga yozildi` +
      (skipped ? `, ${skipped} ta oʻtkazib yuborildi` : '') +
      (publish ? ', nashr qilingan holda.' : ', qoralama (draft) holida.'),
  );
};

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
