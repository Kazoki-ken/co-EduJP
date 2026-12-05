const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../src/lib/shorts-model.ts'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const exportsObject = {};
vm.runInNewContext(compiled, { exports: exportsObject, String, Math, Array });
const { activeLineIndex, lineTokens, normalizeJa, speechScore, heardMarks, scoreVerdict, clock } = exportsObject;

const lines = [{ startMs: 0, endMs: 2000 }, { startMs: 2500, endMs: 4000 }, { startMs: 4000, endMs: 6000 }];

test('highlights the line being spoken and keeps the last one during a pause', () => {
  assert.equal(activeLineIndex(lines, 0), 0);
  assert.equal(activeLineIndex(lines, 2200), 0);
  assert.equal(activeLineIndex(lines, 2500), 1);
  assert.equal(activeLineIndex(lines, 4000), 2);
  assert.equal(activeLineIndex(lines, 99999), 2);
  assert.equal(activeLineIndex([{ startMs: 500, endMs: 900 }], 100), -1);
});

test('keeps ruby readings whole and attaches tokens to dictionary words', () => {
  const tokens = lineTokens({
    jp: 'これ、温めてください',
    furigana: [{ text: 'これ、' }, { text: '温', reading: 'あたた' }, { text: 'めてください' }],
    words: [{ surface: '温めて', charStart: 3, charEnd: 6 }],
  });
  assert.deepEqual(JSON.parse(JSON.stringify(tokens)), [
    { text: 'これ、', wordIndex: null },
    { text: '温', reading: 'あたた', wordIndex: 0 },
    { text: 'めて', wordIndex: 0 },
    { text: 'ください', wordIndex: null },
  ]);
});

test('falls back to plain text when furigana does not match the line', () => {
  const tokens = lineTokens({ jp: 'どこ', furigana: [{ text: 'ど' }], words: [] });
  assert.equal(tokens.map(t => t.text).join(''), 'どこ');
  assert.ok(tokens.every(t => !t.reading));
});

test('normalizes katakana, width and punctuation', () => {
  assert.equal(normalizeJa('コンビニは、どこですか？'), 'こんびにはどこですか');
  assert.equal(normalizeJa('ｺｰﾋｰ'), 'こーひー');
});

test('scores against kanji or kana, best alternative wins', () => {
  const line = { jp: 'これ、温めてください', kana: 'これ、あたためてください' };
  assert.equal(speechScore(['これ温めてください'], line), 100);
  assert.equal(speechScore(['これあたためてください'], line), 100);
  assert.equal(speechScore(['ぜんぜんちがう', 'これあたためてくださ'], line), 91);
  assert.equal(speechScore([], line), 0);
  assert.equal(speechScore(['。'], line), 0);
});

test('marks which kana were heard', () => {
  const marks = [...heardMarks('すみません', 'すません')];
  assert.deepEqual(marks, [true, false, true, true, true]);
  assert.deepEqual([...heardMarks('これ、', 'これ')], [true, true, true]);
});

test('verdicts and clock', () => {
  assert.equal(scoreVerdict(90).tone, 'great');
  assert.equal(scoreVerdict(70).tone, 'good');
  assert.equal(scoreVerdict(10).tone, 'retry');
  assert.equal(clock(75.9), '1:15');
});
