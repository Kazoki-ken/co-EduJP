# One game engine for words and kanji

Owner decision (2026-12-08): kanji games must not be separate games. Every game is one game with a
**source**: words or kanji. Same screens, same top bar, same end screen, same sounds, same limits, same
daily goals/streak/leaderboard, same SRS rules (FLASHCARD and MATCH = practice, TEST/WRITE/MIXED recall = SRS).

## Backend (done)

`GET /api/games/session` takes, in addition to `type`, `limit`, `topicId`, `bookId`, `dueOnly`:

| param | values | meaning |
|---|---|---|
| `source` | `words` (default) \| `kanji` | what to play with |
| `set` | `saved` (default) \| `due` \| `level` \| `category` | kanji set (source=kanji only) |
| `value` | `N5`…`N1` or a category id | for set=level / category |
| `kanjiMode` | `meaning` (default) \| `reading` | what a kanji TEST asks |

Kanji works with `type` = `FLASHCARD`, `TEST`, `MATCH` (400 otherwise). Response = the normal `GameSession`
plus `source: 'kanji'`, `kanjiMode`, and `distractors: SessionWord[]` (other kanji of the same level, same shape —
pass them as extra answer options to the TEST game). For kanji each `SessionWord` is:
- `id` = the kanji character, `japaneseWord` = the kanji;
- FLASHCARD: `hiragana` = readings line "キュウ · やす(む)", `meaning` = full Uzbek meaning, `exampleTranslation` = romaji;
- TEST meaning / MATCH: `hiragana` = readings line, `meaning` = the first meaning (the expected answer);
- TEST reading: `hiragana` = the kanji itself (so no reading is printed under the question), `meaning` = the reading
  in hiragana (the expected answer), `exampleTranslation` = the Uzbek meaning.
So the existing game components work unchanged: the right option is always `word.meaning`.

`POST /api/games/submit` is unchanged (answers `{ wordId, answer, timeMs }`; for kanji `wordId` = the kanji).
FLASHCARD "don't know" answer stays `__FLASHCARD_UNKNOWN__`. The result is the normal `GameResult`; every
`srsUpdates[]` item now also has `srs: boolean` (true = this answer moved the SRS; then show `SRS old → new`).
Kanji results count towards daily goals (TEST → dailyTestCount, MATCH → dailyMatchCount), streak, weekly stats
and the daily game quota exactly like words. A set=`due` kanji session is unlimited like dueOnly words.

The old per-kanji endpoints `/api/kanji/quiz`, `/api/kanji/quiz/submit`, `/api/kanji/set` still exist but the
games must not use them any more.

## UI: one top bar for every game (owner's chosen design)

Reference implementation: the kanji test header in `apps/expo-preview/src/app/kanji/quiz.tsx` (before removal).

```
[ × ]  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  [ ★ 3 ]
```
- Left: round close button (the shared `CloseButton`, 44 pt circle, border) — leaves the game.
- Middle: one progress line, flex, 8 pt high, fully rounded, track = surfaceSoft, fill = primary, animated.
- Right: one chip, 32 pt high, radius 17, surfaceSoft background, 1 pt border, icon + bold 13 pt number:
  - answer games (TEST, WRITE, MIXED, SHOOTER, BLOCKS): `★` (star, primary colour) + correct answers so far;
  - MATCH: `⏱` (time-outline) + elapsed time `m:ss`;
  - FLASHCARD: `★` + "Bilaman" count.
- Sound toggle: a second chip of the same size left of the score chip, icon volume-high / volume-mute only.
- No game title in the bar. No separate per-game progress rows inside the games any more (hide them).

## UI: one end screen for every game (owner's chosen design)

Reference: the finished view of `apps/expo-preview/src/app/kanji/quiz.tsx` (screenshot "Test tugadi").
Top to bottom, centred:
1. The top bar stays (progress full).
2. Fox mascot image ~120 pt: `fox-celebrate-v1.png` when every answer is right, else `fox-encourage-v1.png`.
3. Title 20 pt black-weight: "Barakalla!" when all right, else "<Game> tugadi" with the game's short name
   (Flashcard / Test / Mos juftliklar / Yozish / Aralash mashq / Blok jumboq / Kosmik otishma).
4. Score, primary colour, 26 pt: "<correct> / <total> to‘g‘ri".
5. Subtitle 12 pt secondary: "<set> · <mode>" — kanji: "Saqlangan kanjilar · o‘qilish", "N5 · ma’no", "Takrorlash";
   words: "Saqlangan so‘zlar", "Mavzu: <name>", "Kitob: <name>", "Takrorlash". Append " · +N XP" when xpEarned > 0.
6. Arcade games only: the score/combo and the record card, in the same card style, under the subtitle.
7. A card list (rounded 20, border) with one row per asked item, divider lines between rows:
   - left: 44 pt rounded tile with the kanji or the word, background ok-green when right / error-red when wrong;
   - middle: the expected answer (bold 15) and under it "to‘g‘ri" / "xato", plus " · SRS a → b" when `srs` is true;
   - right: check-circle (green) or close-circle (red); the row opens the kanji card / word page.
   - MIXED with answerStats: keep the "Juftlik moslash natijaga va SRSga ta’sir qilmaydi." note under the list.
8. Primary button "Yana bir marta" (refresh icon) — starts the same game again with the same source/set.
9. Ghost button "Yopish" — back to the games list.
Badges earned (if any): chips between the list and the buttons.

## Words to use everywhere (one name per thing)

| thing | text |
|---|---|
| games | Flashcard · Variantli test · Mos juftliklar · Yozish amaliyoti · Aralash mashq · Blok jumboq · Kosmik otishma |
| kanji TEST cards in the list | O‘qilishni top · Ma’noni top (both open Variantli test with kanjiMode) |
| flashcard buttons | Bilaman / Bilmayman |
| restart | Yana bir marta |
| leave | Yopish |
| question (TEST, words) | Bu so‘z nimani anglatadi? |
| question (TEST, kanji meaning / reading) | Bu kanji nimani anglatadi? / Bu kanji qanday o‘qiladi? |
| list subtitle under "O‘yinlar" | O‘yin tanlang va darhol boshlang. (both sources) |
| apostrophes | always ‘ for o‘/g‘ and ’ elsewhere (web word-game texts still use ' — fix them) |
