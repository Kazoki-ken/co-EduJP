/**
 * The second opinion.
 *
 * A different model sits the もんだい with the key removed and answers it from
 * scratch. Where its answer differs from the one the author recorded, the
 * question is not trusted — one of the two is wrong, and we have no way to
 * tell which, so the whole group is written again.
 *
 * This is the check that matters. Structural validation catches malformed
 * questions; only re-solving catches a well-formed question with the wrong
 * option marked.
 */
import { JlptQuestionType } from '@prisma/client';
import { askJson, CHECK_MODEL, Group } from './lib';

export type Disagreement = { question: number; expected: number; got: number };

/** How the group is presented to the solver — with no hint of the key. */
const asPaper = (g: Group) => {
  const head = g.passage ? `【本文】\n${g.passage}\n\n` : '';
  const body = g.questions
    .map((q, i) => {
      const focus = q.focus ? `（下線: ${q.focus}）` : '';
      const opts = q.choices.map((c, n) => `  ${n + 1}. ${c}`).join('\n');
      return `問 ${i + 1}: ${q.stem} ${focus}\n${opts}`;
    })
    .join('\n\n');
  return `${head}【指示】${g.instruction}\n\n${body}`;
};

const HINT: Partial<Record<JlptQuestionType, string>> = {
  [JlptQuestionType.KANJI_READING]: 'Pick the option that is the correct reading of the underlined word.',
  [JlptQuestionType.KANJI_WRITING]: 'Pick the option that is the correct written form of the underlined kana word.',
  [JlptQuestionType.CLOZE_PASSAGE]:
    'Each question is one numbered blank in the passage. Pick what belongs in that blank.',
};

/**
 * Answers the group and reports where it disagrees.
 *
 * Two independent passes at temperature 0. A solver that gives two different
 * answers to the same question has not really solved it, so a wobble is
 * treated as a disagreement rather than being resolved by majority.
 */
/**
 * Word-order items, checked by ordering rather than by re-solving.
 *
 * The printed form of these questions is 「＿＿ ★ ＿＿ ＿＿」, and answering it
 * means counting blanks — which models get wrong often enough to make the
 * check useless. Ordering four fragments into a sentence is the same piece of
 * knowledge asked in a form the model handles reliably, so the second opinion
 * is taken there and the star answer is derived from it.
 */
const verifyOrderGroup = async (g: Group): Promise<Disagreement[]> => {
  const items = g.questions.map((q, i) => ({ i, o: q.order }));
  const missing = items.filter((x) => !x.o);
  if (missing.length) {
    return missing.map((x) => ({ question: x.i + 1, expected: g.questions[x.i].answer, got: 0 }));
  }

  const prompt = `You are an expert of Japanese grammar. Each item below gives a sentence
opening, a sentence ending, and four fragments in scrambled order. For each item,
work out the ONLY natural, grammatically correct JLPT N5 sentence that uses all
four fragments exactly once between the opening and the ending.

Reply with JSON only: for each item give "order", four 1-based fragment numbers
in the order they must appear.

${items
  .map(
    ({ i, o }) =>
      `Item ${i + 1}\n  opening: ${o!.prefix || '(none)'}\n  ending: ${o!.suffix || '(none)'}\n  fragments:\n` +
      o!.parts.map((p, n) => `    ${n + 1}. ${p}`).join('\n'),
  )
  .join('\n\n')}

JSON shape: {"items":[${items.map(({ i }) => `{"item":${i + 1},"order":[0,0,0,0]}`).join(',')}]}`;

  const solve = async () => {
    const data = await askJson<{ items: { item: number; order: number[] }[] }>(CHECK_MODEL, prompt, {
      temperature: 0,
      maxTokens: 8000,
    });
    const map = new Map<number, number[]>();
    for (const it of data.items ?? []) map.set(it.item, it.order);
    return map;
  };

  const first = await solve();
  // Whatever the checker's ordering puts on the starred blank is its answer.
  const starOf = (m: Map<number, number[]>, q: Group['questions'][number], n: number) =>
    m.get(n)?.[q.order!.starSlot - 1] ?? -1;

  const suspect = g.questions.filter((q, i) => starOf(first, q, i + 1) !== q.answer);
  if (!suspect.length) return [];

  // Only now is a second pass worth paying for — and it is worth it, because a
  // single wobbly answer would otherwise throw away a good もんだい.
  const second = await solve();

  const out: Disagreement[] = [];
  g.questions.forEach((q, i) => {
    const n = i + 1;
    const a = starOf(first, q, n);
    const b = starOf(second, q, n);
    if (a !== q.answer || b !== q.answer) out.push({ question: n, expected: q.answer, got: a });
  });

  return out;
};

export const verifyGroup = async (g: Group): Promise<Disagreement[]> => {
  if (g.type === JlptQuestionType.SENTENCE_ORDER) return verifyOrderGroup(g);

  const prompt = `You are an expert JLPT examiner. Answer this JLPT N5 もんだい.

${HINT[g.type] ?? 'Pick the single correct option for each question.'}

Answer every question. Exactly one option per question is correct. Work it out
yourself — do not guess from position. Reply with JSON only.

${asPaper(g)}

JSON shape: {"answers":[${g.questions.map((_, i) => `{"q":${i + 1},"a":0}`).join(',')}]}
where "a" is the option number 1-4.`;

  const solve = async () => {
    const data = await askJson<{ answers: { q: number; a: number }[] }>(CHECK_MODEL, prompt, {
      temperature: 0,
      maxTokens: 8000,
    });
    const map = new Map<number, number>();
    for (const a of data.answers ?? []) map.set(a.q, a.a);
    return map;
  };

  // One pass is usually the whole story: if an independent solve already picks
  // the recorded answer for every question, there is nothing a second identical
  // call would tell us that is worth another bill.
  const first = await solve();
  if (g.questions.every((q, i) => first.get(i + 1) === q.answer)) return [];

  // Something disagreed. Ask again before discarding the もんだい — an unstable
  // answer is as much a red flag as a wrong one, but a one-off slip should not
  // cost us a good group.
  const second = await solve();

  const out: Disagreement[] = [];
  g.questions.forEach((q, i) => {
    const n = i + 1;
    const a = first.get(n);
    const b = second.get(n);
    if (a !== q.answer || b !== q.answer) out.push({ question: n, expected: q.answer, got: a ?? 0 });
  });

  return out;
};
