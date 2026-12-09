/**
 * Reads the kanji prototype (data.js, levels.js, strokes.js) and writes
 * prisma/kanji/kanji-data.json, the file `kanji:import` loads into the database.
 *
 *   pnpm --filter backend kanji:build -- C:/Users/acer/kanji
 *
 * The JSON is committed so a server without the prototype folder can import it.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { buildKanjiData, type ProtoGlobals } from '../../src/kanji/data';

const dir = process.argv[2] ?? process.env.KANJI_SOURCE ?? 'C:/Users/acer/kanji';
const ctx: { window: Record<string, unknown> } = { window: {} };
vm.createContext(ctx);
for (const file of ['data.js', 'levels.js', 'strokes.js']) {
  vm.runInContext(readFileSync(join(dir, file), 'utf8'), ctx, { filename: file });
}
const w = ctx.window as unknown as ProtoGlobals;
const out = buildKanjiData(w);
const target = join(__dirname, 'kanji-data.json');
writeFileSync(target, JSON.stringify({ source: 'kanji prototype · KANJIDIC (CC BY-SA 4.0) · KanjiVG (CC BY-SA 3.0)', ...out }));
const byLevel = out.kanji.reduce<Record<string, number>>((acc, k) => ({ ...acc, [k.level]: (acc[k.level] ?? 0) + 1 }), {});
console.log(`${out.categories.length} bo‘lim, ${out.kanji.length} kanji →`, target, byLevel);
