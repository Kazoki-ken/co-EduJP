/**
 * Loads prisma/kanji/kanji-data.json into the kanji tables. Safe to run again:
 * rows are upserted, and learners' progress and saves are never touched.
 *
 *   pnpm --filter backend kanji:import
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaClient, type Prisma } from '@prisma/client';
import type { KanjiCategoryRow, KanjiRow } from '../../src/kanji/data';

const prisma = new PrismaClient();

async function main() {
  const data = JSON.parse(readFileSync(join(__dirname, 'kanji-data.json'), 'utf8')) as { categories: KanjiCategoryRow[]; kanji: KanjiRow[] };
  for (const c of data.categories) {
    await prisma.kanjiCategory.upsert({ where: { id: c.id }, create: c, update: c });
  }
  const chunk = 100;
  for (let i = 0; i < data.kanji.length; i += chunk) {
    await prisma.$transaction(data.kanji.slice(i, i + chunk).map((k) => {
      const row = { ...k, parts: k.parts as unknown as Prisma.InputJsonValue, examples: k.examples as unknown as Prisma.InputJsonValue, strokes: k.strokes as unknown as Prisma.InputJsonValue };
      return prisma.kanji.upsert({ where: { char: k.char }, create: row, update: row });
    }));
  }
  console.log(`${data.categories.length} bo‘lim, ${data.kanji.length} kanji yuklandi.`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
