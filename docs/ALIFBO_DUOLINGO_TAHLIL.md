# Alifbo bo'limi — Duolingo tahlili (2-versiya, chuqurroq)

Sana: 2026-12-09. Manbalar:
- Duolingo web (duolingo.com/characters, yapon kursi, mehmon profil): 5 ta dars o'tildi
  (`hiragana_1_1_0`, `hiragana_1_1_1`, `hiragana_1_2_0`, `generated_after_hiragana_1_1_1`, `hiragana_1_2_1`).
- Duolingo serveri bergan ma'lumotlar: alifbo ro'yxati (`/2017-06-30/alphabets/courses/ja/en`), maslahat
  sahifalari (JSON), dars ichidagi mashqlar ro'yxati (`POST /2023-05-23/sessions`).
- Duolingo blogi: [learning to read japanese characters](https://blog.duolingo.com/learning-to-read-japanese-characters),
  [japanese writing systems](https://blog.duolingo.com/japanese-writing-systems),
  [learning other writing systems](https://blog.duolingo.com/ko/learning-other-writing-systems).

Maqsad: Darslar tabidagi qulfli "Video kurs" (`FEATURES.videoCourseTeaser`, `src/app/(tabs)/darslar.tsx:165`)
o'rniga hiragana/katakana o'rgatadigan "Alifbo" bo'limi.

> Duolingo'dan faqat **o'qitish usuli** olinadi. Dizayn, personajlar, ranglar, matnlar, ovoz fayllari va brend
> olinmaydi — hammasi KitsuGO'ning o'zi bo'ladi.

---

## 1. Umumiy tuzilish

- **"Characters" sahifasi**: Hiragana / Katakana tablari (ilovada Kanji tabi ham bor).
  Tepada "Tips" va bitta katta **"Learn the characters"** tugmasi. O'quvchi dars tanlamaydi — tizim keyingisini beradi.
- Pastda **to'liq jadval** (a-i-u-e-o tartibida), 5 bo'lim: asosiy 46 harf → Dakuon/Handakuon → Combo (きゃ…)
  → Kichik っ (っ+k → kk) → Cho'ziq unlilar (ああ, えい, おう).
- Har katakda: harf, romaji, **kuch chizig'i** (strength). Katakka bosilsa harf ovozi chiqadi.
- Blogga ko'ra: hamma harf o'tilgach jadvalga qaytsa, mashqlar **qiyinroq** bo'ladi; romajini o'chirib qo'yish mumkin.
- Asosiy kurs bilan aloqa: hiragana avval, katakana 1-bo'limda aralashib keladi, kanji keyin va **so'z ichida**
  o'rgatiladi (so'zda birinchi uchragan kanji Kanji tabida ochiladi).

## 2. Serverdagi ma'lumot tuzilishi

Har bir harf yozuvi:
```
{ character: "あ", transliteration: "a", ttsUrl: "...", state: "AVAILABLE", strength: 0.17 }
```
- `strength` 0…1. Kuzatilgan qiymatlar:
  - guruhning 1-darsidan keyin — **0.17** (≈1/6);
  - 2-darsdan keyin — **0.33**;
  - avtomatik takrorlash darsidan keyin — **0.50**.
  ⇒ har dars ≈ +1/6; harf to'liq o'zlashtirilishi uchun ~6 marta mashq kerak.
- Darslar **oldindan yozilgan** (static): `hiragana_<bo'lim>_<guruh>_<dars>`, masalan `hiragana_1_2_0`.
  Bo'limlar: 1 (3 guruh), 2 (4 guruh), 3 (4 guruh) + dakuten (5) + kichik kana (6) + imlo (5).
- Statik darslar orasiga **avtomatik yaratilgan takrorlash** qo'shiladi: `generated_after_hiragana_1_1_1` —
  oldingi guruhdan 8 ta mashq (bizda: 2-guruhni boshlaganda 1-guruh yana takrorlandi).
- Har mashqda `targetCharacterIds` (masalan `["あ_a","か_ka","さ_sa","い_i"]`) — qaysi harflarning kuchi oshishini bildiradi.

## 3. Harflar tartibi — gojūon emas

4 tadan (oxirgilari 5 tadan) guruh. Har guruhdan **darrov haqiqiy so'z** yasaladi:

| Kod | Hiragana | So'z (maslahatdan) | Katakana guruhi |
|---|---|---|---|
| 1_1 | す し う こ | うし sigir, すし | イ カ ア サ |
| 1_2 | あ か さ い | あか qizil | コ ス シ ウ |
| 1_3 | え み ち わ | えみ tabassum | チ ワ エ ミ |
| 2_1 | き ん お た | きん oltin | タ キ ン オ |
| 2_2 | り ら つ ゆ | (r tovushi izohi) | リ ラ ツ ユ |
| 2_3 | は そ ま て | はは ona | テ ハ ソ マ |
| 2_4 | く も せ な | くも bulut | ク モ セ ナ |
| 3_1 | ふ け ね に | (ふ izohi) | フ ケ ネ ニ |
| 3_2 | ぬ ひ ほ る | | ル ヌ ヒ ホ |
| 3_3 | へ や の む れ | へや xona | ム ノ ヘ ヤ レ |
| 3_4 | を よ め と ろ | (を izohi) | ヲ メ ヨ ト ロ |
| dakuten 1–5 | が / ざ / だ / ば / ぱ qatorlari | そば (ば da) | xuddi shunday |
| small kana 1–6 | ゃ, ゅ, ょ birikmalari (7, 7, 7, 5, 5, 5 ta) | | xuddi shunday |
| spelling 1–5 | kichik っ (4 dars), cho'ziq unlilar | はっぴ, だって, いっこ | ッ, ー |

Katakana tartibi hiraganadan farq qiladi (イカアサ bilan boshlanadi) — o'xshash shakllar bir-biridan uzoqlashtirilgan.

## 4. Maslahat sahifalari (Tips)

Har guruh oldidan bitta sahifa (dars boshida avtomatik chiqadi, "Tips" ro'yxatida ham bor):
- Sarlavha ("Hiragana 101/201") + 1–3 jumla matn.
- **Matndagi bosiladigan so'zlar**: masalan "syllable" bosilsa izoh chiqadi, うし bosilsa "(ushi)".
- Har harf uchun karta: katta harf + ovoz tugmasi + romaji + **"qaysi so'zdagi tovush"**: su — "super", ka — "cot".
  Tovush aniq bo'lmasa "orasida" deyiladi: ra — "dock va lock orasida".
- Oxirida **kichik savol**: "あか qizil degani. Qanday o'qiladi?"
- Qiyin tovushlarga alohida izoh: r (tilni tanglayga yengil tekkizish), ふ (labni tishga tekkizmay, sham
  o'chirgandek), を (yozilishi wo, o'qilishi o), dakuten ("qo'shtirnoqqa o'xshash belgi — k → g"),
  handakuten ("kichik doira — h → p"), kichik ゃ ("きゃ bitta bo'g'in, きや esa ikkita"),
  っ ("keyingi tovushni ushlab turing: さか / さっか").

## 5. Dars ichi — mashq turlari

Server mashq nomlari va ekrandagi ko'rinishi:

| Server nomi | Ekranda | Mazmuni |
|---|---|---|
| `characterTrace` | Trace the character | Harf kulrang, ustida o'qli yo'l. Chiziqlar **tartib va yo'nalish** bilan chiziladi. |
| `characterIntro` | What sound does this make? | Harf (+ovoz) → 3 romaji variant. Yangi harfni tanishtirish. |
| `characterSelect` | Select the correct character(s) for "su" | Romaji → 4 harf kartasi. |
| `selectTranscription` | What do you hear? | Faqat ovoz → 4 harf variant (2×2). |
| `characterMatch` | Select the matching pairs | 4–5 juft romaji ↔ harf/bo'g'in. |
| `listenTap` | Tap what you hear | So'z ovozi (oddiy + **sekin** ovoz) → harf plitkalaridan so'zni yig'ish (chalg'ituvchi plitkalar bilan). |
| (yozish) `characterWrite` | — | So'rovda bor, lekin biz ko'rgan darslarda chiqmadi (blogga ko'ra kanjida yo'riqsiz yozish bor). |

Chalg'ituvchi variantlar: o'sha guruh harflari + oldingi guruhdan 1–2 ta (masalan あかさい darsida こ, す).

### Bitta dars ketma-ketligi (haqiqiy ma'lumot)

**Tanishtirish darsi `hiragana_1_2_0` (20 mashq):**
```
Trace あ → Intro あ → Trace か → Intro か → Select "a" → Hear か →
Trace さ → Intro さ → Select "ka" → Hear さ → Select "sa" →
Trace い → Intro い → Hear さ → TapHear あか → Match(4+) →
[ovozsiz qism] Select "i"* → Hear あ* → Match* → TapHear かさ*
```
Qoida: **yangi harf = chizish → tanish**, so'ng darrov oldingi yangi harflar aralashtiriladi;
oxirida so'z yig'ish va juftlar; oxirgi to'rtlik ovozsiz (*).

**Mustahkamlash darsi `hiragana_1_2_1` (15 mashq, maslahatsiz, chizishsiz):**
```
Intro あ → TapHear あか → Select "i" → Hear か → Match(あかしこさ) → TapHear あさ →
Intro さい → Select "shika" → Hear うさ → Match(あか, かさ, さい, しか, うさ) → TapHear いす →
Hear いか* → Select "sasa"* → Match* → TapHear さい*
```
Yakka harflardan → 2 bo'g'inli so'zlarga (しか, うさ, いす) o'tadi, eski guruh harflari aralashadi.

**Avtomatik takrorlash `generated_after_hiragana_1_1_1` (8 mashq):** oldingi guruhdan bo'g'inlar:
shisu, しす, usu, こす, sushi, うす, TapHear こし, Match(5 juft).

## 6. Chizish mashqi — batafsil

- Chiziq ma'lumoti: har chiziq **SVG yo'li** (markaziy chiziq), 210×210 maydonda. Masalan あ = 3 chiziq.
- Ekranda: harf kulrang soya; **faqat navbatdagi chiziq** ko'k uzuk chiziq + boshida o'q belgisi bilan ko'rsatiladi.
- Chizilgan chiziq qabul qilinsa oq bo'lib qoladi, keyingi chiziq yo'li chiqadi.
- **Tekshiruv**: yo'nalish (teskari chizish qabul qilinmaydi), shakl (to'g'ri chiziq bilan egri chiziq o'rnini bosib
  bo'lmaydi), joy — ~4% (8/210) siljish o'tadi, ~7% (15/210) siljish o'tmaydi.
- Noto'g'ri chiziq **jarimasiz** o'chib ketadi; 4 marta xato qilganda ham qo'shimcha yordam chiqmadi.
- Hamma chiziq tugasa **o'zi tekshiradi** ("Excellent!"), Check bosish shart emas.
- Keyingi "What sound" mashqida harf o'quvchining **o'zi chizgan ko'rinishda** ko'rsatiladi.
- "Skip" yurak olmaydi, lekin mashq dars oxirida qaytadi.

## 7. Qiyinlik, javob, rag'bat

- **Yordamni kamaytirish**: bir necha to'g'ri javobdan keyin personaj: "Endi kamroq ovoz bilan qiyinlashtiramiz"
  → keyingi mashqlar ovozsiz (`isOptionTtsDisabled`) va "HARD EXERCISE" belgili.
- Javob paneli: ✓ yashil + maqtov (Nice, Great, Amazing, Excellent…) yoki ✗ qizil + "Correct solution: す".
- **Xato/o'tkazilgan mashq dars oxirida qaytadi.**
- **Yuraklar**: 3 ta, har xato −1. Tugasa: "You ran out of hearts! — Refill (450 olmos) / Super / No thanks";
  "No thanks" → "chiqsangiz progress yo'qoladi" → sessiya tugaydi. (Bizda bu kerak emas.)
- Ketma-ketlik: "2 IN A ROW" … "11 IN A ROW"; 5–6 dan keyin progress chizig'i oltin.
- "Can't listen now": eshitish mashqlari 15 daqiqa o'chadi, xato hisoblanmaydi.
- Har javobda "Too easy / Too difficult / Report".
- Klaviatura: 1–9 variant, Enter — tekshirish/davom.
- Dars oxiri: "Lesson Complete!", XP (11–15), aniqlik % (94% Great, 100% Amazing), "Review lesson".
  So'ng seriya (streak) ekrani, 3-darsdan keyin "Profil yarating" taklifi.

---

## 8. KitsuGO uchun tavsiya

### Olinadigan usul
1. **Guruhlar va tartib**: 4–5 tadan, birinchi guruhdan so'z yasaladigan tartib (3-bo'limdagi jadval).
   Har guruhga o'zbekcha ma'noli **so'z misollari** tanlanadi (すし, あか qizil, えみ tabassum…).
2. **Har guruhga 2 statik dars**: (A) tanishtirish ~20 mashq, (B) mustahkamlash ~15 mashq.
   Orasiga **avtomatik takrorlash** (8 mashq) — kuchi past harflardan yasaladi.
3. **6 mashq turi**: chizish, harf→tovush, tovush→harf, eshitib tanlash, juftlar, eshitib so'z yig'ish.
4. **Har harfga kuch (0–1)**, har dars +1/6 atrofida; jadvalda chiziq. Mavjud so'z SRS mantig'iga ulash mumkin.
5. Ovozni bosqichma-bosqich olib tashlash; xato mashqni dars oxirida qaytarish; "eshita olmayman" tugmasi.
6. Har guruh oldidan bitta **maslahat sahifasi** + oxirida kichik savol.

### KitsuGO'da tayyor turgan narsalar
- **Chizish**: `src/lib/kanji-geometry.ts` (KanjiVG yo'llari, 109×109, nuqtalarga bo'lib solishtirish) va
  `src/components/kanji/writing-pads.tsx` (`StrokeDemoPad`, `PracticePad`). **KanjiVG'da hiragana va katakana
  chiziqlari ham bor** — alifbo uchun shu pad'ni qayta ishlatsa bo'ladi; faqat "keyingi chiziq yo'lini o'q bilan
  ko'rsatish" rejimi kerak bo'lishi mumkin.
- **Dars ichidagi tugmalar va javob paneli**: Darslar/Shorts va kanji o'yinlaridagi komponentlar.

### O'zimizcha qilinadigan
- **O'zbekcha talaffuz misollari** — eng katta afzallik: su — "**su**v", shi — "**shi**rin", ko — "**ko**'z",
  ka — "**ka**lit", ra — "r va l orasida, tilni bir urib"… (har harf uchun ro'yxat tuziladi).
- Yuraklar/olmos o'rniga **jarimasiz** rejim (bepul versiya, Premium o'chiq).
- Personaj o'rniga KitsuGO uslubidagi xabarlar.

### Hal qilinadigan savollar
1. Faqat hiragana bilan boshlaymizmi, katakana ham birga?
2. Harf ovozlari: o'zimiz yozdiramizmi yoki TTS?
3. Bo'lim nomi "Alifbo" bo'lib, Darslar tabidagi qulfli "Video kurs" tugmasi o'rnigami?
4. Progress serverda saqlanadimi (boshqa qurilmada ham davom etish) yoki faqat telefonda?

## 9. Hali ko'rilmaganlar
- Katakana, dakuten, kichik kana va っ darslarining ichki tuzilishi (maslahatlari o'qildi, darslari o'tilmadi —
  yuraklar tugadi; taxminan hiragana bilan bir xil).
- `characterWrite` (yo'riqsiz yozish) qachon chiqishi; harf kuchi 1.0 ga yetganda nima o'zgarishi.
- Telefon ilovasining web'dan farqlari; ovozlarning o'zi (eshitilmadi).
