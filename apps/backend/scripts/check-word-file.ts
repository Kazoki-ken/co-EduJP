/**
 * Checks a word table (CSV or Excel) offline, before it is uploaded in the
 * admin panel («Yangi so‘zlar» → «To‘ldirilgan faylni yuklash», or «Ommaviy
 * yuklash»). Same rules as the server's card check; no database needed.
 *
 *   npx tsx scripts/check-word-file.ts ../../data/words/<nom>.csv
 */
import { readFileSync } from 'node:fs';
import { readWordTable, rowToCard, WORD_COLUMNS } from '../src/shorts/word-file';

const path = process.argv[2];
if (!path) { console.error('Foydalanish: npx tsx scripts/check-word-file.ts <fayl.csv>'); process.exit(2); }

let rows;
try { rows = readWordTable(readFileSync(path)); } catch (e) { console.log(`✗ Fayl o‘qilmadi: ${(e as Error).message}`); process.exit(1); }
if (!rows.length) { console.log('✗ Faylda so‘z qatori yo‘q.'); process.exit(1); }

const columns = new Set(Object.keys(rows[0].cells));
const missing = WORD_COLUMNS.filter(c => c !== 'topic_name' && !columns.has(c));
if (missing.length) { console.log(`✗ Ustunlar yetishmaydi: ${missing.join(', ')}`); process.exit(1); }
const candidates = columns.has('id');

let bad = 0;
const seen = new Map<string, number>();
for (const { row, cells } of rows) {
  const label = `${row}-qator «${cells.japanese_word || '—'}»`;
  const { card, errors, problems } = rowToCard(cells);
  const key = `${cells.japanese_word}|${cells.hiragana}`;
  if (seen.has(key)) errors.push(`${seen.get(key)}-qator bilan bir xil so‘z.`);
  seen.set(key, row);
  if (candidates && !cells.id) errors.push('id bo‘sh: «Yangi so‘zlar» faylidagi id ni o‘zgartirmang.');
  if (!card || errors.length) { bad++; console.log(`✗ ${label}: ${errors.join(' · ')}`); continue; }
  if (problems.length) { bad++; console.log(`! ${label}: ${problems.join(' · ')}`); }
}

if (bad) { console.log(`\n${bad} ta qatorda kamchilik — tuzatib, qayta tekshiring (jami ${rows.length}).`); process.exit(1); }
console.log(`✓ Fayl tayyor: ${rows.length} ta so‘z, hammasi to‘liq karta.${candidates ? ' «Yangi so‘zlar» → «To‘ldirilgan faylni yuklash».' : ' «Ommaviy yuklash» orqali yuklang.'}`);
