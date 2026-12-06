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
vm.runInNewContext(compiled, { exports: exportsObject, String, Math, Array, Set, Object });
const { activeLineIndex, lineTokens, normalizeJa, speechScore, heardMarks, scoreVerdict, clock, videoWords, lineSegments, lineTimeline, karaokeState, kanaToRomaji } = exportsObject;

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

test('lists each dictionary word once and skips words still under review', () => {
  const w = (id) => ({ id, japaneseWord: id, hiragana: null, meaning: 'm', jlptLevel: null, partOfSpeech: null });
  const list = videoWords([
    { idx: 0, words: [{ surface: '温めて', formNote: 'て', word: w('温める') }, { surface: '新', formNote: null, word: null }] },
    { idx: 1, words: [{ surface: '温める', formNote: null, word: w('温める') }, { surface: '袋', formNote: null, word: w('袋') }] },
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(list.map(x => [x.word.id, x.lineIdx, x.surface]))), [['温める', 0, '温めて'], ['袋', 1, '袋']]);
});

test('splits the progress bar at sentence boundaries', () => {
  const parts = lineSegments([{ startMs: 0, endMs: 2000 }, { startMs: 2000, endMs: 6000 }], 3000);
  assert.deepEqual(JSON.parse(JSON.stringify(parts.map(p => [p.weight, p.filled]))), [[2000, 1], [4000, 0.25]]);
});

test('times each word of the line so the spoken one can be lit', () => {
  const line = {
    jp: 'これ、温めてください', startMs: 1000, endMs: 4000,
    furigana: [{ text: 'これ、' }, { text: '温', reading: 'あたた' }, { text: 'めてください' }],
    words: [{ surface: 'これ', charStart: 0, charEnd: 2 }, { surface: '温めて', charStart: 3, charEnd: 6 }, { surface: 'ください', charStart: 6, charEnd: 10 }],
  };
  const parts = lineTimeline(line);
  const plain = JSON.parse(JSON.stringify(parts.map(p => [p.tokens.map(t => t.text).join(''), p.wordIndex, p.punct])));
  assert.deepEqual(plain, [['これ', 0, false], ['、', null, true], ['温めて', 1, false], ['ください', 2, false]]);
  assert.equal(parts[0].startMs, 1000);
  for (let i = 1; i < parts.length; i++) assert.equal(parts[i].startMs, parts[i - 1].endMs);
  assert.ok(parts[3].endMs < 4000 && parts[3].endMs >= 3600, 'keeps a short silence at the end');
  // あたため (4 beats) gets more time than これ (2 beats)
  assert.ok(parts[2].endMs - parts[2].startMs > parts[0].endMs - parts[0].startMs);
  assert.equal(karaokeState(parts[2], parts[2].startMs - 1), 'future');
  assert.equal(karaokeState(parts[2], parts[2].startMs + 1), 'current');
  assert.equal(karaokeState(parts[2], parts[2].endMs), 'past');
});

test('splits plain text at punctuation and keeps it in order', () => {
  const parts = lineTimeline({ jp: 'はい、どうぞ。', startMs: 0, endMs: 2000, furigana: null, words: [] });
  assert.deepEqual(JSON.parse(JSON.stringify(parts.map(p => [p.tokens.map(t => t.text).join(''), p.punct]))), [['はい', false], ['、', true], ['どうぞ', false], ['。', true]]);
});

test('splits plain text where the script changes, so the light moves in small steps', () => {
  const parts = lineTimeline({ jp: 'カップをマシンに置きます。', startMs: 0, endMs: 3000, furigana: null,
    words: [{ surface: '置きます', charStart: 8, charEnd: 12, formNote: null, word: { id: 'w' } }] });
  assert.deepEqual(JSON.parse(JSON.stringify(parts.map(p => p.tokens.map(t => t.text).join('')))), ['カップ', 'を', 'マシン', 'に', '置きます', '。']);
  assert.equal(parts[4].wordIndex, 0);
});

test('writes kana in Hepburn romaji', () => {
  assert.equal(kanaToRomaji('あたためる'), 'atatameru');
  assert.equal(kanaToRomaji('きっぷ'), 'kippu');
  assert.equal(kanaToRomaji('しゃしん'), 'shashin');
  assert.equal(kanaToRomaji('ちょっと'), 'chotto');
  assert.equal(kanaToRomaji('コーヒー'), 'koohii');
  assert.equal(kanaToRomaji('きんえん'), "kin'en");
});

test('follows the times the admin tapped, and fills the gaps between them', () => {
  // 私は名前はサイドです, said word by word with pauses; only 私, 名前 and サイド are timed.
  const parts = lineTimeline({ jp: '私は名前はサイドです', startMs: 1000, endMs: 5000, furigana: null, words: [
    { surface: '私', charStart: 0, charEnd: 1, formNote: null, word: { id: 'w1' }, startMs: 1000, endMs: 1500 },
    { surface: '名前', charStart: 2, charEnd: 4, formNote: null, word: { id: 'w2' }, startMs: 2000, endMs: 2600 },
    { surface: 'サイド', charStart: 5, charEnd: 8, formNote: null, word: null, note: 'ism', startMs: 3200, endMs: 4000 },
  ] });
  const plain = JSON.parse(JSON.stringify(parts.map(p => [p.tokens.map(t => t.text).join(''), p.startMs, p.endMs])));
  assert.deepEqual(plain, [['私', 1000, 1500], ['は', 1500, 2000], ['名前', 2000, 2600], ['は', 2600, 3200], ['サイド', 3200, 4000], ['です', 4000, 5000]]);
  assert.equal(karaokeState(parts[2], 2300), 'current');
  assert.equal(karaokeState(parts[1], 2300), 'past');
});
