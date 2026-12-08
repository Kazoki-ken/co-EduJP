# Kanji API (`/api/kanji`)

Backend: `apps/backend/src/kanji/` (routes.ts, service.ts). Data: 2212 kanji, N5–N1, 86 themed categories,
imported from the kanji prototype (`pnpm --filter backend kanji:import`). Stroke order from KanjiVG (CC BY-SA 3.0),
readings from KANJIDIC (CC BY-SA 4.0) — every kanji card must show a small credit line:
`Chiziqlar: KanjiVG (CC BY-SA 3.0) · O‘qilishlar: KANJIDIC (CC BY-SA 4.0)`.

Reads work signed out (optional auth: send the Bearer token when there is one, so learner state comes back);
writes need auth (401 otherwise). Errors: `{ error: string }` in Uzbek.

## Shapes

```ts
type KanjiLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
type KanjiState = 'new' | 'learning' | 'learned';   // learning = one writing exercise done; learned = both done
interface KanjiBrief {
  char: string; meaning: string; romaji: string;     // romaji like "kyuu · yasumu"
  level: KanjiLevel; categoryId: string; categoryName: string;
  state: KanjiState; srsLevel: number | null;        // 1–5 once learned, else null
  due: boolean;                                      // learned and nextReviewDate <= now
  saved: boolean;
}
interface KanjiPart { char: string; meaning: string; target: string | null }   // target: kanji to open, or null
interface KanjiExample { word: string; kana: string; romaji: string; meaning: string }
interface KanjiStrokes {
  paths: string[];                                   // SVG path d, viewBox "0 0 109 109", in stroke order
  nums: { x: number; y: number; n: number }[];       // stroke number label positions
  comps: [string, string, number[]][];               // [part, original kanji, stroke indexes] — draw a part from its strokes
}
interface KanjiDetail extends KanjiBrief {
  onyomi: string; kunyomi: string; strokeCount: number; note: string | null;
  parts: KanjiPart[]; examples: KanjiExample[]; strokes: KanjiStrokes;
  category: { id: string; level: KanjiLevel; name: string; icon: string };
  position: { index: number; total: number };        // place inside its category, 1-based
  prev: string | null; next: string | null;          // neighbour kanji in the category
  progress: { guidedDone: boolean; recallDone: boolean; learnedAt: string | null; level: number; nextReviewDate: string | null } | null;
}
```

## Endpoints

| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | `/kanji/summary` | – | `{ levels: {level,title,total,learned,categories}[], learned, saved, due, today: { level, newChars: {char,meaning}[] (≤5), reviewDue } }` |
| GET | `/kanji/levels/:level` | level `N5`…`N1` (any case) | `{ level, title, total, learned, categories: {id,name,icon,total,learned,preview}[] }` (preview = first 8 kanji) |
| GET | `/kanji/categories/:id` | e.g. `n5-harakatlar` | `{ category: {id,level,name,icon,total}, kanji: KanjiBrief[] }` (course order) |
| GET | `/kanji/search` | `q`, `limit` (≤60, default 30) | `{ results: KanjiBrief[] }` — kanji typed in q, kana readings (やす), romaji (yasu), Uzbek meaning (tog‘) |
| GET | `/kanji/lookup` | `text` (≤400 chars) | `{ results: KanjiBrief[] }` — the catalog kanji found in a word/sentence, in order. Use it for a word page ("Kanjilar"), for "Bugungi so‘z", and to show kanji of dictionary search results (e.g. search "yasumi" → words 休み… → lookup → 休) |
| GET | `/kanji/:char` | URL-encode the char | `KanjiDetail` (404 `Kanji topilmadi.`) |
| POST | `/kanji/:char/practice` | `{ mode: 'guided' \| 'recall' }` | `{ learnedNow: boolean, progress }` — guided = "Mashq 1 · andoza bilan", recall = "Mashq 2 · xotiradan". Both done → learned, enters SRS at level 1 (review in 10 min) |
| PUT / DELETE | `/kanji/:char/save` | – | `{ saved: boolean }` (idempotent) |
| GET | `/kanji/saved` | `filter=all\|due\|new` | `{ results: KanjiBrief[], counts: {all,due,new} }` (new = saved but not learned) |
| GET | `/kanji/set` | `source=saved\|due\|level\|category`, `value` (N5… or category id), `limit` (≤50) | `{ results: (KanjiBrief & {onyomi,kunyomi})[] }` — for flashcard / match games (level & category: weakest first) |
| GET | `/kanji/quiz` | `type=reading\|meaning` + the set query (`limit` ≤30, default 10) | `{ type, questions: { char, meaning, prompt, options: string[] }[] }` — options are hiragana readings (reading) or Uzbek meanings (meaning); the answer is not sent |
| POST | `/kanji/quiz/submit` | `{ type, answers: {char, answer}[] }` | `{ results: {char, correct, correctAnswer, oldLevel, newLevel}[], correct, total }` — learned kanji move through the SRS exactly like words (3 correct → next level; wrong → one level down, again in 10 min). Not-learned kanji: practice only (levels null) |

SRS levels and intervals are the words' (`game.service` SRS_INTERVALS): 1=10 min, 2=1 day, 3=3 days, 4=7 days, 5=14 days.

## Product decisions (from the owner)

- Main entry: the Home screen (mobile: Tezkor kirish card + "Bugungi kanji" widget; web: sidebar item "Kanji" under Lug‘at + dashboard card).
- No emoji pictures anywhere.
- Kanji use the same SRS as words; review count shows next to words ("+ 3 ta kanji").
- Dictionary (Lug‘at): kanji only appear in search (and on the word page); no separate kanji browser inside Lug‘at.
- Library (Lug‘atlarim / Shaxsiy lug‘atim): a "Kanjilar" tab with saved kanji.
- Games work with kanji too (source switch So‘zlar | Kanji).
- A test screen is wanted. Web is wanted too.
