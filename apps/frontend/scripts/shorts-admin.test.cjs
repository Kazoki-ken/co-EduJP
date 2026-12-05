// node --test apps/frontend/scripts/shorts-admin.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../lib/shortsAdmin.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const exportsObject = {};
vm.runInNewContext(compiled, { exports: exportsObject, Date, Number, String, Math });
const { parseSubtitles, parseMarked, toMarked, kanaFromMarked, formatMs, parseTime, locate } = exportsObject;
const plain = value => JSON.parse(JSON.stringify(value));

test('imports SRT and VTT cues in time order', () => {
  const srt = '2\n00:00:03,500 --> 00:00:06,000\nすみません\n\n1\n00:00:00,000 --> 00:00:03,200\nいらっしゃい<i>ませ</i>\n';
  const lines = parseSubtitles(srt);
  assert.deepEqual(plain(lines.map(l => [l.startMs, l.endMs, l.marked])), [[0, 3200, 'いらっしゃいませ'], [3500, 6000, 'すみません']]);
  const vtt = 'WEBVTT\n\n00:01.000 --> 00:02.5\nどこですか\n';
  assert.deepEqual(plain(parseSubtitles(vtt).map(l => [l.startMs, l.endMs])), [[1000, 2500]]);
});

test('reads inline furigana and writes it back', () => {
  const parsed = parseMarked('これ、温[あたた]めてください');
  assert.equal(parsed.jp, 'これ、温めてください');
  assert.deepEqual(plain(parsed.furigana), [{ text: 'これ、' }, { text: '温', reading: 'あたた' }, { text: 'めてください' }]);
  assert.equal(toMarked(parsed.jp, parsed.furigana), 'これ、温[あたた]めてください');
  assert.equal(parseMarked('少々[しょうしょう]お待[ま]ち').jp, '少々お待ち');
  assert.equal(parseMarked('すみません').furigana, null);
});

test('derives kana only when every kanji has a reading', () => {
  assert.equal(kanaFromMarked('まっすぐ行[い]って右[みぎ]です'), 'まっすぐいってみぎです');
  assert.equal(kanaFromMarked('右です'), '');
  assert.equal(kanaFromMarked('すみません'), 'すみません');
});

test('times and word offsets', () => {
  assert.equal(formatMs(65432), '1:05.4');
  assert.equal(parseTime('1:05.4'), 65400);
  assert.equal(parseTime('3.25'), 3250);
  assert.equal(parseTime('x'), null);
  assert.deepEqual(plain(locate('コンビニはどこですか', 'どこ')), { charStart: 5, charEnd: 7 });
  assert.equal(locate('すみません', 'どこ'), null);
});
