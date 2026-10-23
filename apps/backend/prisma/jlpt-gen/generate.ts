/**
 * Writes N5 practice papers with Gemini and saves each one as JSON.
 *
 * Nothing here touches the database. Run this, read what it produced, then run
 * import.ts on the files you are happy with.
 *
 *   npx tsx prisma/jlpt-gen/generate.ts --section MOJI_GOI --from 2 --to 16
 *   npx tsx prisma/jlpt-gen/generate.ts --section DOKKAI --from 2 --to 3 --jobs 1
 *
 * Every もんだい goes through the same loop: write it, check its shape, have a
 * second model answer it, and if any of that fails, write it again. A group
 * that fails three times is left out and reported, because a paper with a
 * questionable answer key is worse than a short one.
 */
import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { JlptQuestionType } from '@prisma/client';
import { Group, Paper, THEMES, kanjiSlice, sleep, spentSoFar, usageReport, GEN_MODEL, CHECK_MODEL } from './lib';
import * as gen from './prompts';
import { validateGroup, fingerprint } from './validate';
import { verifyGroup } from './verify';

const OUT_DIR = path.join(__dirname, 'out');

// ─── Instruction lines, as printed on the paper ───────────────────────────────

const INSTRUCTIONS: Record<string, { ja: string; uz: string }> = {
  KANJI_READING: {
    ja: '＿＿＿の ことばは ひらがなで どう かきますか。1・2・3・4から いちばん いい ものを ひとつ えらんで ください。',
    uz: "Chizilgan so'z hiragana bilan qanday yoziladi? 1–4 dan bittasini tanlang.",
  },
  KANJI_WRITING: {
    ja: '＿＿＿の ことばは どう かきますか。1・2・3・4から いちばん いい ものを ひとつ えらんで ください。',
    uz: "Chizilgan so'z qanday yoziladi? 1–4 dan bittasini tanlang.",
  },
  CONTEXT_FILL: {
    ja: '（　）に 何を 入れますか。1・2・3・4から いちばん いい ものを ひとつ えらんで ください。',
    uz: "Qavs ichiga qaysi so'z mos keladi? 1–4 dan bittasini tanlang.",
  },
  PARAPHRASE: {
    ja: 'つぎの 文と だいたい おなじ いみの 文が あります。1・2・3・4から いちばん いい ものを ひとつ えらんで ください。',
    uz: "Berilgan gap bilan deyarli bir xil ma'noli gapni tanlang.",
  },
  GRAMMAR_FILL: {
    ja: '（　）に 何を 入れますか。1・2・3・4から いちばん いい ものを ひとつ えらんで ください。',
    uz: "Qavs ichiga nima qo'yiladi? 1–4 dan bittasini tanlang.",
  },
  SENTENCE_ORDER: {
    ja: '★ に 入る ものは どれですか。1・2・3・4から いちばん いい ものを ひとつ えらんで ください。',
    uz: "Bo'laklarni to'g'ri tartibda joylang va ★ o'rniga tushganini tanlang.",
  },
  // Rewritten in renumber() once the paper's real question numbers are known —
  // this もんだい names the blanks it is asking about.
  CLOZE_PASSAGE: {
    ja: 'つぎの ぶんしょうを 読んで、（　）に 何を 入れますか。',
    uz: "Matnni o'qing va bo'sh joylarga mos javobni tanlang.",
  },
  READING_SHORT: {
    ja: 'つぎの 文を 読んで、しつもんに こたえて ください。こたえは 1・2・3・4から いちばん いい ものを ひとつ えらんで ください。',
    uz: "Matnni o'qing va savolga javob bering.",
  },
  READING_MID: {
    ja: 'つぎの 文を 読んで、しつもんに こたえて ください。こたえは 1・2・3・4から いちばん いい ものを ひとつ えらんで ください。',
    uz: "Matnni o'qing va savollarga javob bering.",
  },
  INFO_SEARCH: {
    ja: 'つぎの ページを 見て、しつもんに こたえて ください。こたえは 1・2・3・4から いちばん いい ものを ひとつ えらんで ください。',
    uz: "E'longa qarab savolga javob bering.",
  },
};

/** Openings for the short-reading texts, rotated so fifteen papers differ. */
const SHORT_KINDS = [
  'a note left on a desk for a housemate',
  'a school or office notice on a wall',
  'a short e-mail between two friends',
  'a message from a teacher to a student',
  'a note from a shop about opening hours',
  'a postcard sent while travelling',
];

// ─── Paper shapes ─────────────────────────────────────────────────────────────

/**
 * `use` is filled in per paper, not declared here: it is the slice of the N5
 * kanji list this もんだい must build its questions from.
 */
type Spec = { type: JlptQuestionType; count: number; use?: string[] };

const SHAPES: Record<Paper['section'], { minutes: number; title: string; specs: Spec[] }> = {
  MOJI_GOI: {
    minutes: 20,
    title: 'Moji · Goi',
    specs: [
      { type: JlptQuestionType.KANJI_READING, count: 7 },
      { type: JlptQuestionType.KANJI_WRITING, count: 5 },
      { type: JlptQuestionType.CONTEXT_FILL, count: 6 },
      { type: JlptQuestionType.PARAPHRASE, count: 3 },
    ],
  },
  BUNPOU: {
    minutes: 20,
    title: 'Bunpou',
    specs: [
      { type: JlptQuestionType.GRAMMAR_FILL, count: 9 },
      { type: JlptQuestionType.SENTENCE_ORDER, count: 4 },
      { type: JlptQuestionType.CLOZE_PASSAGE, count: 4 },
    ],
  },
  DOKKAI: {
    minutes: 20,
    title: 'Dokkai',
    specs: [
      { type: JlptQuestionType.READING_SHORT, count: 1 },
      { type: JlptQuestionType.READING_SHORT, count: 1 },
      { type: JlptQuestionType.READING_SHORT, count: 1 },
      { type: JlptQuestionType.READING_MID, count: 2 },
      { type: JlptQuestionType.INFO_SEARCH, count: 1 },
    ],
  },
};

// ─── Cross-paper memory ───────────────────────────────────────────────────────

/**
 * What earlier papers already used.
 *
 * Loaded from the files on disk rather than kept in memory, so a run that is
 * interrupted and restarted does not start repeating the papers it already
 * wrote.
 */
const loadHistory = () => {
  const stems = new Set<string>();
  const focus: string[] = [];

  if (!fs.existsSync(OUT_DIR)) return { stems, focus };

  for (const file of fs.readdirSync(OUT_DIR).filter((f) => f.endsWith('.json'))) {
    try {
      const paper: Paper = JSON.parse(fs.readFileSync(path.join(OUT_DIR, file), 'utf8'));
      for (const g of paper.groups) {
        for (const q of g.questions) {
          stems.add(fingerprint(q));
          if (q.focus) focus.push(q.focus);
        }
      }
    } catch {
      // A half-written file from an interrupted run is not worth failing over.
    }
  }

  return { stems, focus };
};

// ─── Building one もんだい ────────────────────────────────────────────────────

const build = async (
  section: Paper['section'],
  spec: Spec,
  n: number,
  theme: string,
  avoid: string[],
  seed: number,
): Promise<Group> => {
  const ins = INSTRUCTIONS[spec.type];
  const base = { n, type: spec.type, instruction: ins.ja, instructionUz: ins.uz };

  switch (spec.type) {
    case JlptQuestionType.KANJI_READING:
      return { ...base, questions: await gen.genKanjiReading(theme, avoid, spec.use ?? [], spec.count, seed) };
    case JlptQuestionType.KANJI_WRITING:
      return { ...base, questions: await gen.genKanjiWriting(theme, avoid, spec.use ?? [], spec.count, seed) };
    case JlptQuestionType.CONTEXT_FILL:
      return { ...base, questions: await gen.genContextFill(theme, avoid, spec.count, seed) };
    case JlptQuestionType.PARAPHRASE:
      return { ...base, questions: await gen.genParaphrase(theme, avoid, spec.count, seed) };
    case JlptQuestionType.GRAMMAR_FILL:
      return { ...base, questions: await gen.genGrammarFill(theme, avoid, spec.count, seed) };
    case JlptQuestionType.SENTENCE_ORDER:
      return { ...base, questions: await gen.genSentenceOrder(theme, spec.count, seed) };
    case JlptQuestionType.CLOZE_PASSAGE:
      return { ...base, ...(await gen.genCloze(theme, spec.count, seed)) };
    case JlptQuestionType.READING_SHORT:
      return { ...base, ...(await gen.genReadingShort(theme, SHORT_KINDS[seed % SHORT_KINDS.length], seed)) };
    case JlptQuestionType.READING_MID:
      return { ...base, ...(await gen.genReadingMid(theme, seed)) };
    case JlptQuestionType.INFO_SEARCH:
      return { ...base, ...(await gen.genInfoSearch(theme, seed)) };
    default:
      throw new Error(`qoʻllab-quvvatlanmaydigan tur: ${spec.type}`);
  }
};

const ATTEMPTS = 3;

/** Writes one もんだい and keeps rewriting it until it passes, or gives up. */
const buildChecked = async (
  section: Paper['section'],
  spec: Spec,
  n: number,
  theme: string,
  history: { stems: Set<string>; focus: string[] },
  seed: number,
  log: (s: string) => void,
  kanjiTaken: string[] = [],
): Promise<Group | null> => {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    let group: Group;
    try {
      // Only the most recent focus words are worth sending — the whole list
      // would be thousands of characters of prompt for little extra benefit.
      const avoid = [...history.focus.slice(-90), ...kanjiTaken];
      group = await build(section, spec, n, theme, avoid, seed + attempt * 977);
    } catch (e: any) {
      log(`    ${attempt}-urinish: yozib boʻlmadi — ${e.message}`);
      await sleep(2000);
      continue;
    }

    if (group.questions.length !== spec.count) {
      log(`    ${attempt}-urinish: ${spec.count} ta savol kerak, ${group.questions.length} ta keldi`);
      continue;
    }

    const issues = validateGroup(group);
    if (issues.length) {
      log(`    ${attempt}-urinish: ${issues.length} ta tuzilish xatosi — ${issues[0].message}`);
      continue;
    }

    const repeats = group.questions.filter((q) => history.stems.has(fingerprint(q)));
    if (repeats.length) {
      log(`    ${attempt}-urinish: ${repeats.length} ta savol avvalgi testlarda bor`);
      continue;
    }

    const disagreements = await verifyGroup(group);
    if (disagreements.length) {
      const d = disagreements[0];
      log(
        `    ${attempt}-urinish: tekshiruvchi ${disagreements.length} ta javobga qoʻshilmadi ` +
          `(savol ${d.question}: kalit ${d.expected}, tekshiruvchi ${d.got})`,
      );
      continue;
    }

    for (const q of group.questions) {
      history.stems.add(fingerprint(q));
      if (q.focus) history.focus.push(q.focus);
    }
    log(`    ✓ ${group.questions.length} ta savol (${attempt}-urinishda)`);
    return group;
  }

  log(`    ✗ ${spec.type}: ${ATTEMPTS} urinishdan keyin ham oʻtmadi, tashlab ketildi`);
  return null;
};

// ─── One paper ────────────────────────────────────────────────────────────────

/**
 * Question numbers run across the whole paper, and the cloze passage refers to
 * them by name, so its blanks are renumbered once the paper is assembled.
 */
const renumber = (groups: Group[]) => {
  let n = 0;
  for (const g of groups) {
    const first = n + 1;
    if (g.type === JlptQuestionType.CLOZE_PASSAGE) {
      g.questions.forEach((q, i) => {
        const real = first + i;
        g.passage = (g.passage ?? '').replace(`【${i + 1}】`, `【${real}】`);
        q.stem = `【${real}】`;
      });
      const last = first + g.questions.length - 1;
      g.instruction = `${first} から ${last} に 何を 入れますか。文章の いみを かんがえて、1・2・3・4から いちばん いい ものを ひとつ えらんで ください。`;
      g.instructionUz = `${first}–${last} boʻsh joylarga nima mos keladi? Matnning maʼnosiga qarab tanlang.`;
    }
    n += g.questions.length;
  }
};

const makePaper = async (
  section: Paper['section'],
  number: number,
  history: { stems: Set<string>; focus: string[] },
): Promise<Paper> => {
  const shape = SHAPES[section];
  const theme = THEMES[(number - 2 + THEMES.length) % THEMES.length];

  // Deal this paper its own kanji, and give each もんだい a different part of
  // the deal. Fifteen papers × twelve kanji walks the whole N5 list rather than
  // letting every paper settle on 先生・学校・本.
  const deal = kanjiSlice((number - 2) * 12, 12);
  const specs: Spec[] = shape.specs.map((spec) => {
    if (spec.type === JlptQuestionType.KANJI_READING) return { ...spec, use: deal.slice(0, 7) };
    if (spec.type === JlptQuestionType.KANJI_WRITING) return { ...spec, use: deal.slice(7, 12) };
    return spec;
  });

  console.log(`\n${section} ${number}-test — mavzu: ${theme}${section === 'MOJI_GOI' ? ` · kanji: ${deal.join('')}` : ''}`);

  // The もんだい of one paper are independent, so they are written at the same
  // time — four sequential round trips per paper is most of the wall clock.
  // Each keeps its own log so the output still reads top to bottom.
  const built = await Promise.all(
    specs.map(async (spec, i) => {
      const lines: string[] = [];
      // The vocabulary もんだい must not land on the kanji the other two are
      // already testing, and cannot ask them — so they are told directly.
      const kanjiTaken = spec.use ? [] : deal;
      const group = await buildChecked(
        section,
        spec,
        i + 1,
        theme,
        history,
        number * 1000 + i * 37,
        (s) => lines.push(s),
        kanjiTaken,
      );
      return { group, lines };
    }),
  );

  for (const b of built) console.log(b.lines.join('\n'));

  // Running in parallel means the shared history could not stop two もんだい of
  // this paper from landing on the same sentence. Rare, but it would print a
  // paper that asks the same question twice, so the later one is dropped and
  // the paper reported short rather than shipped with a duplicate.
  const seen = new Set<string>();
  const groups: Group[] = [];
  for (const { group } of built) {
    if (!group) continue;
    if (group.questions.some((q) => seen.has(fingerprint(q)))) {
      console.log(`    ✗ もんだい${group.n}: bu testning boshqa boʻlimi bilan takrorlandi, tashlandi`);
      continue;
    }
    group.questions.forEach((q) => seen.add(fingerprint(q)));
    group.n = groups.length + 1;
    groups.push(group);
  }

  renumber(groups);

  return {
    section,
    number,
    title: `${shape.title} — ${number}-test`,
    minutes: shape.minutes,
    theme,
    groups,
  };
};

// ─── CLI ──────────────────────────────────────────────────────────────────────

const arg = (name: string, fallback?: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
};

const main = async () => {
  const section = (arg('section') ?? '').toUpperCase() as Paper['section'];
  if (!SHAPES[section]) {
    console.error('--section MOJI_GOI | BUNPOU | DOKKAI kerak');
    process.exit(1);
  }

  const from = Number(arg('from', '2'));
  const to = Number(arg('to', '16'));
  const force = process.argv.includes('--force');

  // A hard stop, not a warning. An unattended run that picks the wrong model
  // or hits a retry loop can spend real money before anyone looks at it, which
  // is exactly how the first version of this script emptied a $6 balance.
  const budget = Number(arg('budget', '2'));

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const history = loadHistory();
  console.log(
    `Avvalgi testlardan ${history.stems.size} ta savol yodda — takrorlanmaydi.\n` +
      `${section}: ${from}–${to} testlar yozilmoqda.\n` +
      `Yozuvchi: ${GEN_MODEL} · Tekshiruvchi: ${CHECK_MODEL} · Chegara: $${budget.toFixed(2)}`,
  );

  const expected = SHAPES[section].specs.reduce((a, s) => a + s.count, 0);
  const summary: string[] = [];

  for (let n = from; n <= to; n++) {
    const file = path.join(OUT_DIR, `${section}-${String(n).padStart(2, '0')}.json`);
    if (fs.existsSync(file) && !force) {
      console.log(`\n${section} ${n}-test: fayl bor, oʻtkazib yuborildi (--force bilan qayta yozing)`);
      continue;
    }

    const started = Date.now();
    const before = spentSoFar().usd;
    const paper = await makePaper(section, n, history);
    const got = paper.groups.reduce((a, g) => a + g.questions.length, 0);

    fs.writeFileSync(file, JSON.stringify(paper, null, 2), 'utf8');

    const secs = ((Date.now() - started) / 1000).toFixed(0);
    const spent = spentSoFar();
    const cost = spent.usd - before;
    const line =
      `${section} ${n}-test: ${got}/${expected} savol, ${paper.groups.length} もんだい, ` +
      `${secs}s, $${cost.toFixed(3)}`;
    summary.push(got === expected ? `  ✓ ${line}` : `  ⚠ ${line}`);
    console.log(`  → ${path.basename(file)} saqlandi · $${cost.toFixed(3)} (jami $${spent.usd.toFixed(3)})`);

    if (spent.usd >= budget) {
      console.log(`\n⛔ $${budget.toFixed(2)} chegarasiga yetildi — toʻxtatildi.`);
      console.log(`   Davom ettirish: --budget ${(budget * 2).toFixed(2)}`);
      break;
    }
  }

  console.log(`\n─── Yakun ───\n${summary.join('\n')}`);
  console.log(`\n─── Sarf ───\n${usageReport()}`);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
