/**
 * Corrects content fields of existing official words, by id.
 *
 *   node update-words.cjs plan     <patch.json>              # read-only
 *   node update-words.cjs apply    <patch.json> <undo.json>  # one transaction
 *   node update-words.cjs rollback <undo.json>
 *
 * patch.json: { version: 1, updates: [{ id, japaneseWord, set: { field: value } }] }
 *
 * Only the content fields the lesson importer owns can be set. Each update
 * names the word it expects at that id, so a stale or mistyped id fails
 * instead of rewriting the wrong card. The undo file holds the previous value
 * of every field that is about to change and is written before any update.
 */
const fs = require('node:fs');
const path = require('node:path');
const { CONTENT_FIELDS } = require('./lesson-import-plan.cjs');

// The live backend: release layout (current/) first, the old single-checkout layout second.
const remoteRoot = ['/var/www/vocabjp/current/apps/backend', '/var/www/vocabjp/apps/backend'].find((dir) => fs.existsSync(`${dir}/.env`));
const remote = Boolean(remoteRoot);
// Dependencies are hoisted to the workspace root, so resolve them from the backend upwards.
const dependency = (name) => require(remote ? require.resolve(name, { paths: [remoteRoot] }) : name);
dependency('dotenv').config({ path: remote ? `${remoteRoot}/.env` : path.resolve('apps/backend/.env') });
const { PrismaClient, Prisma } = dependency('@prisma/client');
const prisma = new PrismaClient();

const JSON_FIELDS = new Set(['kanjiInfo', 'additionalExamples', 'compounds']);
// imageUrl is not lesson content (the importer leaves it alone) but card
// illustrations are set through this script, one word at a time. japaneseWord
// fixes a misspelled headword; the patch still names the old spelling, so the
// id check below keeps guarding against rewriting the wrong card.
const EDITABLE_FIELDS = [...CONTENT_FIELDS, 'imageUrl', 'japaneseWord'];
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const forWrite = (set) => Object.fromEntries(
  Object.entries(set).map(([f, v]) => [f, JSON_FIELDS.has(f) && (v === null || v === undefined) ? Prisma.DbNull : v]),
);

async function load(db, patch) {
  if (patch.version !== 1 || !Array.isArray(patch.updates)) throw new Error('Unsupported patch format.');
  const rows = [];
  for (const u of patch.updates) {
    const bad = Object.keys(u.set ?? {}).filter((f) => !EDITABLE_FIELDS.includes(f));
    if (bad.length) throw new Error(`${u.japaneseWord}: fields not allowed: ${bad.join(', ')}`);
    const word = await db.word.findUnique({ where: { id: u.id } });
    if (!word) throw new Error(`${u.id} not found.`);
    if (word.japaneseWord !== u.japaneseWord) throw new Error(`${u.id} is "${word.japaneseWord}", patch expects "${u.japaneseWord}".`);
    if (word.isUserCreated) throw new Error(`${u.id} is a learner's word; refusing.`);
    const changes = Object.entries(u.set)
      .filter(([f, v]) => JSON.stringify(word[f] ?? null) !== JSON.stringify(v ?? null))
      .map(([field, after]) => ({ field, before: word[field] ?? null, after }));
    rows.push({ id: u.id, japaneseWord: u.japaneseWord, changes });
  }
  return rows;
}

function print(rows) {
  for (const r of rows) {
    if (!r.changes.length) console.log(`${r.japaneseWord}  (already up to date)`);
    for (const c of r.changes) {
      console.log(`${r.japaneseWord}  ${c.field}\n   before: ${JSON.stringify(c.before)}\n   after:  ${JSON.stringify(c.after)}`);
    }
  }
}

async function apply(patch, undoPath) {
  const rows = await load(prisma, patch);
  print(rows);
  const undo = {
    version: 1,
    createdAt: new Date().toISOString(),
    restore: rows.filter((r) => r.changes.length).map((r) => ({
      id: r.id, japaneseWord: r.japaneseWord,
      set: Object.fromEntries(r.changes.map((c) => [c.field, c.before])),
    })),
  };
  fs.writeFileSync(undoPath, JSON.stringify(undo), { mode: 0o600, flag: 'wx' });
  console.log(`Undo file written: ${undoPath}`);

  await prisma.$transaction(async (tx) => {
    const fresh = await load(tx, patch);
    if (JSON.stringify(fresh) !== JSON.stringify(rows)) throw new Error('Database changed since planning; nothing written.');
    for (const r of rows) {
      if (!r.changes.length) continue;
      await tx.word.update({
        where: { id: r.id },
        data: forWrite(Object.fromEntries(r.changes.map((c) => [c.field, c.after]))),
      });
    }
  }, { maxWait: 10000, timeout: 60000, isolationLevel: 'Serializable' });

  console.log(`UPDATED=true WORDS=${undo.restore.length}`);
}

async function rollback(undoPath) {
  const undo = readJson(undoPath);
  await prisma.$transaction(async (tx) => {
    for (const r of undo.restore) await tx.word.update({ where: { id: r.id }, data: forWrite(r.set) });
  });
  console.log(`ROLLED_BACK=true WORDS=${undo.restore.length}`);
}

async function main() {
  const [mode, file, second] = process.argv.slice(2);
  if (mode === 'rollback') return rollback(file);
  const patch = readJson(file);
  if (mode === 'plan') return print(await load(prisma, patch));
  if (mode === 'apply') {
    if (!second) throw new Error('apply needs an undo file path.');
    return apply(patch, second);
  }
  throw new Error('Use plan, apply or rollback.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
