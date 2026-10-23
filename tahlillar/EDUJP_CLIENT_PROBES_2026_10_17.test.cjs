// Audit reproductions of CURRENT defects, not desired-behaviour regression tests.
// Runs actual source through TypeScript; React/network/audio are in-memory doubles.
// Does not connect to any database, microphone, production API, or AI provider.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');

function load(relative, mocks = {}, globals = {}) {
  const filename = path.resolve(root, relative);
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    fileName: filename,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const module = { exports: {} };
  const requireMock = name => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name.startsWith('.')) return load(path.relative(root, path.resolve(path.dirname(filename), name + '.ts')), mocks, globals);
    throw new Error('Unexpected dependency: ' + name);
  };
  vm.runInNewContext(source, { module, exports: module.exports, require: requireMock, console, URL, ...globals }, { filename });
  return module.exports;
}
function hooks() {
  const slots = []; let cursor = 0;
  return {
    render(component, props) { cursor = 0; return component(props); },
    react: {
      useState(initial) { const id = cursor++; if (!(id in slots)) slots[id] = typeof initial === 'function' ? initial() : initial; return [slots[id], value => { slots[id] = typeof value === 'function' ? value(slots[id]) : value; }]; },
      useRef(initial) { const id = cursor++; if (!(id in slots)) slots[id] = { current: initial }; return slots[id]; },
      useCallback(fn) { return fn; }, useEffect() {},
    },
  };
}
function find(node, predicate) {
  if (!node || typeof node !== 'object') return undefined;
  if (predicate(node)) return node;
  for (const child of [node.props?.children].flat(Infinity)) { const found = find(child, predicate); if (found) return found; }
}
const jsx = (type, props) => ({ type, props });

test('actual web submit drops roundIndex and loses correct answers from an actual server review plan', async () => {
  const h = hooks(); let payload;
  const { useGameSubmit } = load('apps/frontend/hooks/useGameSubmit.ts', {
    react: h.react, '@/lib/api': { default: { post: async (_url, body) => { payload = body; return { data: {} }; } } },
  });
  const { buildReviewPlan } = load('apps/backend/src/utils/mixedPlan.ts');
  const ids = Array.from({ length: 8 }, (_, i) => 'word-' + i);
  const plan = buildReviewPlan(ids);
  assert.ok(plan.rounds.some(round => round.kind === 'MATCH'), 'fixture must include real matching warm-up');
  const words = new Map(ids.map(id => [id, { japaneseWord: '猫', hiragana: 'ねこ', meaning: 'mushuk' }]));
  const recall = plan.rounds.filter(round => round.kind !== 'MATCH');
  const answers = recall.map(round => ({ wordId: round.wordIds[0], answer: round.kind === 'WRITE' ? 'ねこ' : 'mushuk', roundIndex: round.index, timeMs: 100 }));
  await h.render(useGameSubmit).submit('session', answers);
  const { scoreMixedRecall } = load('apps/backend/src/utils/mixedScoring.ts');
  assert.equal(scoreMixedRecall(plan, answers, words).accuracy, 100);
  assert.equal(payload.answers[0].roundIndex, undefined);
  assert.ok(scoreMixedRecall(plan, payload.answers, words).answeredCount < recall.length);
  assert.ok(scoreMixedRecall(plan, payload.answers, words).accuracy < 100);
});

test('full JLPT player disables retry after a failed recording despite its retry message', async () => {
  const h = hooks();
  class AudioFailure { addEventListener() {} play() { return Promise.reject(new Error('autoplay blocked')); } pause() {} }
  const { ListenPlayer } = load('apps/frontend/components/jlpt/ListenPlayer.tsx', {
    react: h.react, 'react/jsx-runtime': { jsx, jsxs: jsx }, 'lucide-react': {},
    '@/lib/speak': { speak: async () => {} }, '@/lib/jlptApi': { mediaUrl: value => value }, '@/lib/utils': { cn: (...items) => items.join(' ') },
  }, { Audio: AudioFailure });
  const props = { audioUrl: '/test.mp3', once: true, autoPlay: false };
  await find(h.render(ListenPlayer, props), n => n.type === 'button').props.onClick();
  const tree = h.render(ListenPlayer, props);
  assert.equal(find(tree, n => n.type === 'button').props.disabled, true);
  assert.ok(JSON.stringify(tree).includes('tugmani qayta bosing'));
});

test('JLPT fallback displays done before actual TTS playback ends', async () => {
  const h = hooks(); let sound; let ended = false;
  class AudioSuccess { constructor() { sound = this; } play() { return Promise.resolve(); } pause() {} }
  const { speak } = load('apps/frontend/lib/speak.ts', {}, {
    process: { env: { NEXT_PUBLIC_API_URL: '/api' } }, Audio: AudioSuccess,
    fetch: async () => ({ ok: true, blob: async () => ({}) }),
    URL: { createObjectURL: () => 'blob:audit', revokeObjectURL: () => { ended = true; } },
  });
  const { ListenPlayer } = load('apps/frontend/components/jlpt/ListenPlayer.tsx', {
    react: h.react, 'react/jsx-runtime': { jsx, jsxs: jsx }, 'lucide-react': {},
    '@/lib/speak': { speak }, '@/lib/jlptApi': { mediaUrl: () => null }, '@/lib/utils': { cn: (...items) => items.join(' ') },
  });
  const props = { text: 'こんにちは', once: true, autoPlay: false };
  await find(h.render(ListenPlayer, props), n => n.type === 'button').props.onClick();
  assert.equal(ended, false);
  const tree = h.render(ListenPlayer, props);
  assert.ok(JSON.stringify(tree).includes('Audio tugadi'));
  sound.onended();
  assert.equal(ended, true);
});

test('current Expo, web and backend grading agree across representative answer normalization cases', () => {
  const graders = ['apps/backend/src/utils/answerCheck.ts', 'apps/frontend/lib/answerCheck.ts', 'apps/expo-preview/src/lib/answer-check.ts'].map(file => load(file));
  const word = { japaneseWord: 'コーヒー', hiragana: 'こーひー', meaning: "qahva; kofe (ichimlik)" };
  const answers = ['コーヒー', 'ｺｰﾋｰ', 'こーひー', 'qahva', 'Kofe', 'kofe (ichimlik)', '', 'xato'];
  for (const direction of ['toMeaning', 'toJapanese']) for (const answer of answers) {
    const expected = graders[0].isAnswerCorrect(word, answer, direction);
    for (const grader of graders.slice(1)) assert.equal(grader.isAnswerCorrect(word, answer, direction), expected);
  }
});
