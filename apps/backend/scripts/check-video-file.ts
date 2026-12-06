/**
 * Checks a video file offline, before it is uploaded in the admin panel
 * (Darslar → Claude paketi). Same rules as the server: times, furigana, pieces
 * covering every line, grammar notes, questions. Matching words to the
 * dictionary is the server's job, so no database is needed.
 *
 *   npx tsx scripts/check-video-file.ts ../../data/videos/<nom>.json
 */
import { readFileSync } from 'node:fs';
import { fileToInput, readFile } from '../src/shorts/import';

const path = process.argv[2];
if (!path) { console.error('Foydalanish: npx tsx scripts/check-video-file.ts <fayl.json>'); process.exit(2); }

let raw: unknown;
try { raw = JSON.parse(readFileSync(path, 'utf8')); } catch (e) { console.log(`✗ JSON o‘qilmadi: ${(e as Error).message}`); process.exit(1); }

const { file, errors: shape } = readFile(raw);
if (!file) { shape.forEach(e => console.log(`✗ ${e}`)); process.exit(1); }
const { input, words, errors, warnings, counts } = fileToInput(file);
errors.forEach(e => console.log(`✗ ${e}`));
warnings.forEach(w => console.log(`! ${w}`));
if (errors.length || !input) { console.log(`\n${errors.length} ta xato — tuzatib, qayta tekshiring.`); process.exit(1); }

const pieces = input.lines.reduce((n, l) => n + l.words.length, 0);
console.log(`✓ Fayl tayyor: ${input.lines.length} gap, ${pieces} bo‘lak (${words.length} lug‘at so‘zi, ${counts.grammarPieces} grammatika, ${counts.notePieces} izoh, ${counts.timedPieces} vaqtli), ${input.questions.length} savol.`);
