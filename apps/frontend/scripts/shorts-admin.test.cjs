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
const { parseSubtitles, parseTranscript, parseMarked, toMarked, kanaFromMarked, formatMs, parseTime, locate, youtubeIdFrom, placeWords, freeSpot, timesFromTaps, pieceKind } = exportsObject;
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

test('reads text copied from the YouTube transcript panel', () => {
  const panel = '0:04\n4 seconds\nこれ、温めてください\n0:08\n8 seconds\n袋は\nいりますか\n1:02:03\n[音楽]\n0:12 ありがとうございました\n';
  const lines = parseTranscript(panel, 2000);
  assert.deepEqual(plain(lines.map(l => [l.startMs, l.endMs, l.marked])), [
    [4000, 8000, 'これ、温めてください'],
    [8000, 12000, '袋は いりますか'],
    [12000, 14000, 'ありがとうございました'],
  ]);
  assert.equal(parseTranscript('hech narsa yo‘q').length, 0);
});

test('finds the YouTube id in usual links', () => {
  assert.equal(youtubeIdFrom('https://youtube.com/shorts/pt8q4ybD1pQ?si=x'), 'pt8q4ybD1pQ');
  assert.equal(youtubeIdFrom('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3'), 'dQw4w9WgXcQ');
  assert.equal(youtubeIdFrom('vimeo.com/1'), null);
});

test('pieces keep their own place, so two は stay apart', () => {
  const jp = '私は名前はサイドです';
  const words = [{ surface: 'は', charStart: 4 }, { surface: '私', charStart: 0 }, { surface: 'は', charStart: 1 }];
  assert.deepEqual(plain(placeWords(jp, words).placed.map(w => [w.surface, w.charStart, w.charEnd])), [['私', 0, 1], ['は', 1, 2], ['は', 4, 5]]);
  // The text changed: a piece moves to the next free occurrence, or is reported missing.
  const moved = placeWords('ぼくは名前は', [{ surface: 'は', charStart: 1 }, { surface: '私', charStart: 0 }]);
  assert.deepEqual(plain(moved.placed.map(w => w.charStart)), [2]);
  assert.deepEqual(plain(moved.missing.map(w => w.surface)), ['私']);
  assert.equal(freeSpot(jp, [{ surface: 'は', charStart: 1 }], 'は'), 4);
  assert.equal(freeSpot(jp, [{ surface: 'は', charStart: 1 }, { surface: 'は', charStart: 4 }], 'は'), null);
});

test('tap timing: each piece runs until the next tap, inside the line', () => {
  const line = { startMs: 1000, endMs: 5000 };
  assert.deepEqual(plain(timesFromTaps([1100, 1900, 2600], 3, line, 3400)), [{ startMs: 1100, endMs: 1900 }, { startMs: 1900, endMs: 2600 }, { startMs: 2600, endMs: 3400 }]);
  // Early or late taps are pulled into the line; the last piece ends with the line.
  assert.deepEqual(plain(timesFromTaps([500, 6000], 2, line)), [{ startMs: 1000, endMs: 4999 }, { startMs: 4999, endMs: 5000 }]);
  // A tap that goes backwards waits for the one before it.
  assert.deepEqual(plain(timesFromTaps([2000, 1500], 2, line, 3000)), [{ startMs: 2000, endMs: 2001 }, { startMs: 2000, endMs: 3000 }]);
});

test('piece kinds', () => {
  assert.equal(pieceKind({ wordId: 'w', candidateId: null, note: '' }), 'word');
  assert.equal(pieceKind({ wordId: null, candidateId: 'c', note: '' }), 'pending');
  assert.equal(pieceKind({ wordId: null, candidateId: null, note: 'ism' }), 'note');
  assert.equal(pieceKind({ wordId: null, candidateId: null, note: ' ' }), 'plain');
});
