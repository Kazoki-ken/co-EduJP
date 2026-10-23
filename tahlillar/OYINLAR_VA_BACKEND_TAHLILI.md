# O'yinlar bo'limi va backend ball tizimi auditi

**Audit sanasi:** 2026-09-24  
**Holat:** joriy workspace kodiga asoslangan statik va test/build tahlili  
**Qamrov:** `apps/frontend`, `apps/mobile`, `apps/mobile2`, `apps/backend`, Prisma sxemasi va migratsiyalar, `packages/shared`

## 1. Qisqa xulosa

O'yin tizimining asosiy server arxitekturasi yaxshi yo'nalishda qurilgan:

- sessiya foydalanuvchiga tegishliligi tekshiriladi;
- muddati o'tgan va takror yuborilgan sessiyalar himoyalangan;
- submit idempotent qilingan va natija `resultJson` ichida saqlanadi;
- oddiy o'yin kvotasi sessiya yaratilishi bilan bir tranzaksiyada sarflanadi;
- javob tekshirish `exact match + normalizatsiya` asosida ishlaydi;
- aniqlik mijoz yuborgan javoblar soniga emas, server belgilagan savollar soniga hisoblanadi;
- MIXED rejasi serverda deterministik tuziladi;
- haftalik statistika va liga resetida takror bajarilishdan himoya mavjud.

Lekin productionga ta'sir qiladigan bir nechta jiddiy kamchilik ham bor. Eng muhimlari:

1. `dueOnly=true` bilan MATCH/SHOOTER/BLOCKS ochilsa kvota sarflanmaydi, SRS muddati o'zgarmaydi, ammo XP, tanga va haftalik ball beriladi. Bu cheksiz ball farm qilish imkonini beradi.
2. Webdagi endless SHOOTER/BLOCKS va 200 so'zli MATCH sessiyalari 30 daqiqadan keyin server tomonidan rad qilinadi; foydalanuvchi uzoq o'ynab, natijasini yo'qotishi mumkin.
3. Web sahifasiga kirishning o'zi TEST/MATCH/WRITE/FLASHCARD sessiyasini avtomatik boshlaydi va bepul kvotani sarflaydi. Sozlash ekrani amalda odatiy oqimda ko'rinmaydi.
4. Mobil “Mixed” va “Shooter” serverga mos ravishda `MIXED` va `SHOOTER` emas, `TEST` yuboradi. Natijada mobil Shooter SRSni o'zgartiradi, web Shooter esa o'zgartirmaydi.
5. Parallel ikki sessiya turli tranzaksiyalarda bir xil eski SRS holatidan hisoblab, progress yangilanishlaridan birini yo'qotishi mumkin.
6. Sessiyaga tegishli bo'lmagan `wordId` javoblari xato bilan rad etilmaydi; ular jim tashlab yuborilib, sessiya “completed” bo'ladi. Bu streak va “games played”ni haqiqiy o'yinsiz oshirishga yo'l ochadi.
7. `Perfectionist — 10 ta perfect game` badge'i hozir hech qachon berilmaydi.

Tavsiya: avval ball iqtisodiyoti va sessiya yaxlitligini tuzatish, keyin web/mobile oqimlarini birlashtirish, undan so'ng SRS algoritmini takomillashtirish kerak.

---

## 2. Hozirgi arxitektura

### 2.1. Asosiy API

| Endpoint | Vazifasi | Himoya |
| --- | --- | --- |
| `GET /api/games/session` | O'yin sessiyasi va so'zlarni yaratadi | JWT, Zod, kvota, 30 daqiqa TTL |
| `POST /api/games/submit` | Javoblarni tekshiradi, XP/tanga/SRS/statistika/badge beradi | JWT, sessiya egasi, TTL, idempotency |
| `GET /api/leaderboard` | Joriy haftalik reytingni qaytaradi | Global rate limit; foydalanuvchi autentifikatsiyasi shart emas |

Asosiy fayllar:

- `apps/backend/src/controllers/game.controller.ts`
- `apps/backend/src/services/game.service.ts`
- `apps/backend/src/services/entitlement.service.ts`
- `apps/backend/src/utils/answerCheck.ts`
- `apps/backend/src/utils/mixedPlan.ts`
- `apps/backend/prisma/schema.prisma`

### 2.2. Sessiya boshlash oqimi

1. Klient `gameType`, `topicId`, `bookId`, `limit`, `dueOnly` yuboradi.
2. Server foydalanuvchining saqlangan so'zlarini yoki o'z shaxsiy mavzusidagi so'zlarni aniqlaydi.
3. Avval muddati kelgan SRS so'zlari olinadi.
4. Qolgan joylar yangi/qo'shimcha so'zlar bilan to'ldiriladi.
5. `dueOnly=false` bo'lsa kvota sarflanadi va sessiya yaratiladi.
6. `dueOnly=true` bo'lsa kvota sarflanmaydi; bir xil ochiq review sessiyasi qayta ishlatilishi mumkin.
7. Sessiya 30 daqiqadan keyin tugaydi.

Dalil: `apps/backend/src/services/game.service.ts:136-411`.

### 2.3. Submit va mukofot oqimi

1. Sessiya mavjudligi, egasi, `completed` va `expiresAt` tekshiriladi.
2. Javoblar so'z bo'yicha guruhlanadi.
3. Bitta so'z uchun yuborilgan javoblarning bittasi xato bo'lsa, butun so'z xato hisoblanadi.
4. To'g'ri noyob so'z uchun `+5 XP` va `+2 tanga` beriladi.
5. TEST, WRITE, FLASHCARD va MIXED SRSni o'zgartiradi.
6. MATCH, SHOOTER va BLOCKS SRSni o'zgartirmaydi, lekin XP/tanga beradi.
7. Profil, SRS, haftalik statistika, badge va yakuniy JSON bitta submit tranzaksiyasida yoziladi.

Dalil: `apps/backend/src/services/game.service.ts:423-769`.

### 2.4. Ball tizimlari

Hozir ilovada bir-biridan farq qiladigan uchta ball tushunchasi mavjud:

| Tizim | Qayerda saqlanadi | Formula | Qayerda ishlatiladi |
| --- | --- | --- | --- |
| Profil XP/tanga | PostgreSQL `Profile` | har bir to'g'ri noyob so'zga `5 XP + 2 tanga` | profil, badge, natija |
| Haftalik reyting balli | PostgreSQL `WeeklyStat` | `weeklyCoins + weeklyXp * 2`; amalda 1 to'g'ri so'z = 12 ball | leaderboard, liga |
| Shooter arcade XP | brauzer `localStorage` | streak multiplier va level bonuslari | faqat shu qurilmadagi rekord |
| Blocks balli | brauzer `localStorage` | katak, qator, combo, perfect clear | faqat shu qurilmadagi rekord |

Shooter va Blocks rekordlari serverdagi XP emas. Lekin Shooter UI lokal ballni ham “XP” deb ataydi. Bu foydalanuvchiga bir xil nomdagi ikki xil valyuta ko'rsatadi.

### 2.5. Rejimlar bo'yicha amaldagi siyosat

| Rejim | Web hajmi/oqimi | Mobil holati | SRS | Server mukofoti | Kunlik maqsad hisoblagichi |
| --- | --- | --- | --- | --- | --- |
| FLASHCARD | 30 tagacha, avtomatik start | yo'q | ha, self-rating | ha | yo'q |
| TEST | web 20, mobil 10 | bor | ha | ha | `dailyTestCount` |
| MATCH | web 200, mobil 8 | bor | yo'q | ha | `dailyMatchCount` |
| WRITE | web 20, mobil 10 | bor | ha | ha | `dailyWriteCount` |
| SHOOTER | web endless, 8–12 so'zlik pool | mobil boshqa o'yin, 15 savol | webda yo'q; mobilda `TEST` bo'lgani uchun ha | ha | yo'q; mobil serverda TEST sifatida sanaladi |
| BLOCKS | endless, 30 tagacha pool | yo'q | yo'q | ha | yo'q |
| MIXED | server bergan 20 raund, 40 so'zlik pool | mobil `TEST`, 25 savol | ha | ha | yo'q; mobil serverda TEST sifatida sanaladi |

---

## 3. To'g'ri ishlangan qismlar

### 3.1. Submit idempotency

`gameSession.updateMany(... completed:false ...)` birinchi submitni atomik “claim” qiladi. Keyingi retry saqlangan `resultJson`ni qaytaradi va qayta mukofot bermaydi. Bu tarmoq retrylari va double-click uchun to'g'ri yechim.

Dalil: `apps/backend/src/services/game.service.ts:698-766`, migratsiya `20260915080000_idempotent_game_completion`.

### 3.2. Kvotaning atomik sarflanishi

Profil qatori `FOR UPDATE` bilan qulflanadi. Sessiya yaratish va kvota sarflash bitta tranzaksiyada bajariladi. Shuning uchun oddiy parallel start so'rovlari bir xil eski counterdan foydalanmaydi.

Dalil: `apps/backend/src/services/entitlement.service.ts`, `consumeDaily` va `consumeGameQuota`.

### 3.3. Javob normalizatsiyasi

Bo'sh javob noto'g'ri hisoblanadi, apostroflar, registr, tinish belgilari va katakana/hiragana farqi normalizatsiya qilinadi. Eski substring usuliga qaraganda ancha xavfsiz.

Dalil: `apps/backend/src/utils/answerCheck.ts`.

### 3.4. Accuracy denominator

Mijoz faqat bitta to'g'ri javob yuborib 100% ola olmaydi. Maxraj server sessiyasidagi yoki MIXED rejasida haqiqatan so'ralgan noyob so'zlar sonidan olinadi.

Dalil: `apps/backend/src/services/game.service.ts:566-679`.

### 3.5. MIXED rejasining serverda tiklanishi

Klient raund turini o'zi tanlamaydi. Reja `wordIds`dan deterministik qayta tuziladi, WRITE yo'nalishi ham serverda tekshiriladi.

Dalil: `apps/backend/src/utils/mixedPlan.ts` va `game.service.ts:481-518`.

---

## 4. Kritik va yuqori ustuvor muammolar

### G-01 — `dueOnly` orqali cheksiz XP/tanga/reyting farm qilish

**Daraja: KRITIK**

Oddiy o'yin `dueOnly=true` bo'lsa `consumeGameQuota` chaqirilmaydi. Shu bilan birga MATCH, SHOOTER va BLOCKS SRSni o'zgartirmaydi, ammo to'g'ri javob uchun XP va tanga beradi.

Natija:

- foydalanuvchi kamida bitta due so'zga ega bo'lsa, `type=MATCH&dueOnly=true`ni qayta-qayta ochishi mumkin;
- MATCH tugagach so'z hali ham due bo'lib qoladi;
- yangi review sessiyasi darhol yaratiladi;
- kvota sarflanmaydi;
- profil XP, tanga va haftalik score oshadi.

Dalil:

- kvota faqat `dueOnly=false`da: `apps/backend/src/services/game.service.ts:375-395`;
- MATCH/SHOOTER/BLOCKS SRSga ta'sir qilmaydi: `game.service.ts:535-538`;
- baribir reward beriladi: `game.service.ts:627-632`.

**Tavsiya:**

1. Serverda `dueOnly`ni faqat SRSni yangilaydigan maxsus review rejimiga ruxsat bering. Eng sodda variant: faqat `MIXED`.
2. Agar TEST/WRITE review ham qolsa, allowlist ishlating: `FLASHCARD | TEST | WRITE | MIXED`.
3. `reviewOnly && !affectsSrs` kombinatsiyasini `400` bilan rad eting.
4. Review mukofotiga kunlik ranked-XP cap yoki kamayuvchi reward qo'ying; o'rganish cheksiz, leaderboard mukofoti esa cheklangan bo'lsin.
5. Ushbu holat uchun integration test qo'shing.

### G-02 — Endless o'yin 30 daqiqadan keyin natijani yo'qotadi

**Daraja: YUQORI**

Barcha sessiyalar uchun TTL bir xil: 30 daqiqa. Web UI esa SHOOTER va BLOCKSni “yutqazguncha cheksiz”, MATCHni esa 200 so'zgacha taklif qiladi.

30 daqiqadan uzoq o'ynagan foydalanuvchi submit qilganda `410 Session expired` oladi. Lokal arcade natijasi ko'rinishi mumkin, ammo profil XP/tanga, haftalik statistika va badge yozilmaydi.

Dalil:

- TTL: `apps/backend/src/services/game.service.ts:41`, `:371`;
- submit expiry check: `game.service.ts:438`;
- endless ta'rifi: `apps/frontend/components/games/GameSetup.tsx:97-109`.

**Tavsiya:**

- game type bo'yicha TTL kiriting: oddiy quiz 30–60 daqiqa, endless 2–4 soat;
- yoki `POST /games/session/:id/heartbeat` bilan faqat faol o'yinni uzaytiring;
- sessionda `lastActivityAt` saqlang;
- UIda qolgan vaqtni ko'rsating;
- expiry yuz bersa javoblarni saqlab, yangi sessiyaga xavfsiz ko'chirish yoki retry imkonini bering.

### G-03 — Sahifaga kirish avtomatik ravishda pullik kvotani sarflaydi

**Daraja: YUQORI**

Webdagi TEST, MATCH va WRITE sahifalari mount bo'lishi bilan `quickStart()`ni chaqiradi. FLASHCARD ham avtomatik start qiladi. Shuning uchun foydalanuvchi faqat rejim kartasini bosib, keyin ortga qaytsa ham kunlik o'yin limiti kamayadi.

Bundan tashqari `GameSetup`da qiyinchilik, kitob, mavzu va due-only tanlovlari bor, lekin normal muvaffaqiyatli oqimda setup ko'rinmaydi; u faqat auto-start muvaffaqiyatsiz bo'lsa chiqadi.

Dalil:

- TEST: `apps/frontend/app/games/test/page.tsx:35-53`;
- MATCH: `apps/frontend/app/games/match/page.tsx:28-46`;
- WRITE: `apps/frontend/app/games/write/page.tsx:30-48`;
- FLASHCARD: `apps/frontend/app/games/cards/page.tsx:46-63`.

**Tavsiya:**

- oddiy `/games/...` tashrifida avval setup/intro ko'rsating;
- faqat `?autostart=1` yoki dashboard review CTA orqali aniq avtomatik start qiling;
- “Boshlash” bosilganda idempotency key yuboring;
- bir foydalanuvchi + gameType + filter uchun ochiq oddiy sessiyani qisqa muddat qayta ishlatishni ko'rib chiqing, shunda refresh yana kvota sarflamaydi.

### G-04 — Mobil Mixed va Shooter backendga noto'g'ri game type yuboradi

**Daraja: YUQORI**

Mobil `MixedScreen` `type: 'TEST'`, `limit:25` yuboradi. U server bergan MIXED rejasini ishlatmaydi, MATCH raundi yo'q va yozish raundida yaponcha emas, ma'no yoziladi.

Mobil `SpaceShooterScreen` ham `type:'TEST'` yuboradi. Natijada:

- mobil Shooter serverda TEST sifatida baholanadi;
- mobil Shooter javoblari SRS darajasini o'zgartiradi;
- `dailyTestCount` oshadi;
- natija `gameType: TEST` bo'ladi;
- web Shooter esa `SHOOTER` bo'lib, SRSga ta'sir qilmaydi.

Dalil:

- mobil Mixed: `apps/mobile/src/screens/MixedScreen.tsx:226-228`, `:262-274`;
- mobil Shooter: `apps/mobile/src/screens/SpaceShooterScreen.tsx:148-170`;
- web/server rejim siyosati: `apps/backend/src/services/game.service.ts:535-538`.

**Tavsiya:**

- mobil Mixed `type:MIXED` yuborsin va server qaytargan `rounds`ni render qilsin;
- mobil Shooter `type:SHOOTER` yuborsin;
- `packages/shared` ichiga `reviewOnly` va `rounds` kontraktlarini qo'shing;
- har platforma uchun bir xil contract test yarating;
- analyticsda `clientPlatform`, `clientVersion`, `requestedGameType`, `storedGameType`ni kuzating.

### G-05 — Parallel sessiyalarda SRS update yo'qolishi mumkin

**Daraja: YUQORI**

`existingProgress` submit tranzaksiyasidan oldin o'qiladi. Keyin mutatsiyalar eski `oldLevel/oldXp`dan hisoblanib, tranzaksiyada absolute qiymat bilan `upsert` qilinadi.

Misol:

1. A va B sessiya bir xil so'z uchun `level=1, xp=1`ni o'qiydi.
2. Ikkalasi ham to'g'ri javobdan `xp=2` hisoblaydi.
3. A `xp=2` yozadi.
4. B ham `xp=2` yozadi.
5. Ikki muvaffaqiyatdan faqat bittasi saqlanadi.

**Tavsiya:**

- progressni idempotency claimdan keyin aynan submit tranzaksiyasi ichida o'qing;
- tegishli `user_word_progress` qatorlarini `FOR UPDATE` bilan qulflang;
- yoki `version` ustuni bilan optimistic concurrency va retry ishlating;
- parallel ikki turli sessiya bir xil so'zni submit qiladigan integration test qo'shing.

### G-06 — Sessiyaga tegishli bo'lmagan javoblar sessiyani yakunlay oladi

**Daraja: YUQORI**

Server `askedWords`ga kirmagan `wordId`ni rad etmaydi, shunchaki `continue` qiladi. `answersByWord` bo'sh qolsa ham sessiya `completed=true` bo'ladi, streak va `gamesPlayed` yangilanadi.

Natija: haqiqiy savolga javob bermasdan sessiyani yakunlash, streakni saqlash va games-played badge'larini farm qilish mumkin.

Dalil:

- begona ID jim tashlanadi: `apps/backend/src/services/game.service.ts:573-579`;
- sessiya completed qilinadi: `game.service.ts:702-709`;
- `gamesPlayed:1`: `game.service.ts:744-751`.

**Tavsiya:**

- kamida bitta `wordId` `askedWords`ga tegishli bo'lishini talab qiling;
- barcha yuborilgan IDlar sessiyaga tegishli bo'lmasa `400` qaytaring;
- mode bo'yicha answer cardinality qoidalarini tekshiring;
- 0 attempted sessiyani “abandoned/failed” sifatida saqlang, “completed” va streakga qo'shmang.

### G-07 — “Anti-cheat” amalda cheklangan

**Daraja: YUQORI (reyting adolati uchun)**

Server answer stringni o'zi tekshirishi yaxshi, lekin klientga `japaneseWord`, `hiragana` va `meaning` birga qaytadi. O'zgartirilgan klient barcha to'g'ri javoblarni session responsedan olib submit qilishi mumkin. `timeMs` frontendda yig'iladi, lekin web uni submitdan olib tashlaydi va backend sxemasi uni qabul qilmaydi.

Dalil:

- javob ma'lumotlari sessionda: `SessionWord` kontrakti;
- `timeMs` olib tashlanadi: `apps/frontend/hooks/useGameSubmit.ts:25-29`;
- backend `AnswerSchema` faqat `wordId`, `answer` qabul qiladi.

**Muhim izoh:** to'liq client-side quizni mutlaq cheat-proof qilish mumkin emas. Lekin leaderboard iqtisodiyotini himoyalash mumkin.

**Tavsiya:**

- sessiyada server yaratgan `questionId`, `direction`, option IDs va signed challenge saqlang;
- `startedAt`, `lastActivityAt`, `submittedAt`, real response timesni saqlang;
- imkonsiz tezlik, haddan tashqari submit tezligi va doimiy 100% patternlarni flag qiling;
- review XP bilan ranked XPni ajrating;
- haftalik ranked rewardga server-side cap kiriting;
- leaderboard uchun anomaliya audit logi yarating.

### G-08 — Submit muvaffaqiyatsiz bo'lsa natijani qayta yuborish UX'i yo'q

**Daraja: YUQORI**

Web TEST/MATCH/WRITE submit xatosida `step` play holatida qoladi, lekin o'yin komponenti allaqachon tugagan bo'ladi. Aniq “qayta yuborish” tugmasi yo'q.

Mobil esa submit xatosida sintetik 0 XP/0 tanga natija yaratib, Result sahifasiga o'tadi. Server so'rovni qabul qilib, faqat response yo'qolgan bo'lishi ham mumkin; idempotent retry imkoniyati mavjud bo'lsa-da, klient undan foydalanmaydi.

Dalil:

- web submit hook: `apps/frontend/hooks/useGameSubmit.ts`;
- mobil sintetik natijalar: `QuizScreen.tsx:162-190`, `MixedScreen.tsx:262-276`, `WriteScreen.tsx:61-69`, `MatchScreen.tsx:65-73`, `SpaceShooterScreen.tsx:159-181`.

**Tavsiya:**

- yakuniy answersni lokal vaqtinchalik storage/state'da submit tasdiqlanguncha saqlang;
- `Qayta yuborish` tugmasi qo'shing;
- network timeoutdan keyin shu `sessionId` bilan avtomatik idempotent retry qiling;
- mobil klientda server tasdiqlamagan natijani “saqlanmadi” deb aniq belgilang, 0 natija sifatida ko'rsatmang.

---

## 5. O'rta ustuvor muammolar

### G-09 — `Perfectionist` badge'i imkonsiz

Seedda `PERFECT_GAME threshold=10` mavjud, lekin evaluator faqat joriy o'yin perfect va `threshold <= 1` bo'lsa badge beradi. Perfect game tarixi yoki counteri yo'q.

Dalil:

- seed: `apps/backend/prisma/seed.ts:134-144`;
- evaluator: `apps/backend/src/services/game.service.ts:891-894`.

**Tavsiya:** `WeeklyStat` emas, umumiy `perfectGamesCount` yoki `GameSession` natijalaridan ishonchli counter yuriting. Badge evaluator `count >= threshold` ishlatsin.

### G-10 — Timezone streak uchun normalizatsiya qilinmaydi

Kvota servisi offsetni `-840..840` oralig'ida normalizatsiya va pin qiladi. `submitSession` streak hisobida esa raw header qiymatini ishlatadi.

Dalil: `apps/backend/src/services/game.service.ts:446-455` va `entitlement.service.ts`dagi `normalizeTimezoneOffset`.

**Tavsiya:** kvota va streak bir xil ishonchli timezone manbasidan foydalansin. Profilga IANA timezone (`Asia/Tashkent`) saqlash offsetdan yaxshiroq, chunki DSTni ham to'g'ri boshqaradi.

### G-11 — Daily goals yetti rejimdan faqat uchtasini sanaydi

Profil faqat `dailyTestCount`, `dailyMatchCount`, `dailyWriteCount` saqlaydi. FLASHCARD, MIXED, SHOOTER va BLOCKS tugatilsa dashboard kunlik maqsadlari o'zgarmaydi.

Dalil: `apps/backend/src/services/game.service.ts:736-738`, `apps/frontend/app/page.tsx:58-70`.

**Tavsiya:** maqsadlarni hardcoded ustunlardan ajrating. `DailyActivity(userId, localDate, activityType, count)` jadvali yoki umumiy event aggregation ishlating.

### G-12 — SRS review count olish uchun sessiya yaratiladi

Mobil Games/Home ekranlari due count bilish uchun `GET /games/session?type=TEST&limit=50&dueOnly=true` chaqiradi. Bu read-only count emas, 30 kun saqlanadigan game session yaratadi yoki qayta ishlatadi. Count 50da kesiladi.

Dalil: `apps/mobile/src/screens/GamesScreen.tsx:172-181`, `apps/mobile/src/screens/HomeScreen.tsx:266-273`.

**Tavsiya:** mavjud `/users/me/progress` yoki yangi `/games/review-summary`dan `{ dueCount, newCount, reviewCount }` qaytaring. Count olish sessiya yaratmasin.

### G-13 — Kam due so'zlarda test sifati past

Backend helper distractorlarni faqat `dueOnly + MIXED` uchun qo'shadi. `dueOnly TEST`da bitta so'z qaytsa:

- web uchta `—` placeholder qo'shadi;
- mobil faqat bitta variant ko'rsatadi;
- savol real bilimni tekshirmaydi.

Dalil: `game.service.ts:338-363`, web `TestGame.tsx:11-26`, mobile `QuizScreen.tsx:18-29`.

**Tavsiya:** barcha multiple-choice review rejimlariga `supportWords` yuboring va ularni `wordIds`/SRS denominatoriga kiritmang.

### G-14 — Review navbati 40 so'z bilan yashirin cheklanadi

Web MIXED review “navbatdagi har bir so'z bir marta” deydi, lekin `MIXED_POOL_TARGET=40` va due query `take:limit` qiladi. 40 dan ortiq due so'z bo'lsa foydalanuvchi bitta sessiyada hammasini olmaydi, UI esa buni aytmaydi.

**Tavsiya:** “keyingi 40 ta” deb ko'rsating yoki review uchun alohida 20–40lik batch va “yana N qoldi” oqimini yarating.

### G-15 — Ball terminlari chalkash

Shooter lokal `scoreXp`ni “XP” deb ko'rsatadi, server esa o'sha o'yin uchun boshqa miqdorda profil XP beradi. Blocks “ball” alohida. Leaderboard sarlavhasi score formulasini aytadi, lekin qatorlarda hisoblangan `score` ko'rsatilmaydi; faqat XP va tanga ko'rinadi.

**Tavsiya:** nomlarni ajrating:

- `Profil XP` — account progression;
- `Haftalik reyting balli` — liga;
- `Arcade balli` — Shooter/Blocks run score;
- UIda “XP” so'zini faqat profil XP uchun ishlating.

### G-16 — Lokal rekordlar serverga sinxronlanmaydi

Shooter va Blocks high score `localStorage`da saqlanadi. U oson o'zgartiriladi, qurilmalar orasida ko'chmaydi va brauzer storage tozalansa yo'qoladi.

Dalil: `ShooterCanvas.tsx:254-272`, `BlockBlastGame.tsx:170-185`.

**Tavsiya:** agar rekord faqat shaxsiy funksiya bo'lsa “shu qurilmadagi rekord” deb yozing. Global yoki profil rekordi bo'lsa serverda alohida, validatsiyalangan arcade result saqlang.

### G-17 — Mobil result SRS qatorlarida so'z o'rniga CUID chiqadi

`ResultScreen` `japaneseWord`ni kutadi, backend `srsUpdates`da uni qaytarmaydi. Natijada `wordId`ning dastlabki 8 belgisi ko'rsatiladi.

**Tavsiya:** result DTOga `japaneseWord` qo'shing yoki klient session word map orqali IDni so'zga aylantirsin.

### G-18 — `packages/shared` server kontraktini to'liq ifodalamaydi

Shared `GameSession`da `reviewOnly` va MIXED `rounds` yo'q. Web esa alohida nusxadagi type ichida ularni qo'shgan. `SrsUpdate` ham server qaytaradigan `oldXp`, `newXp`, `nextReviewDate`ni ifodalamaydi.

Dalil: `packages/shared/src/types/game.ts` va `apps/frontend/lib/types.ts:265-333`.

**Tavsiya:** o'yin DTOlarini bitta shared paketga ko'chiring va backend response'larini shu type yoki Zod schema bilan derive qiling.

### G-19 — So'z tanlash eski so'zlarga nisbatan tarafkash

Qo'shimcha so'zlar avval `createdAt desc` bo'yicha `remaining * 3` dona olinadi, keyin faqat shu kichik pool random qilinadi. Katta lug'atda eski saqlangan so'zlar oddiy o'yinga juda kam tushadi. `sort(() => Math.random() - 0.5)` ham unbiased shuffle emas.

Dalil: `apps/backend/src/services/game.service.ts:232-266`.

**Tavsiya:** SRS prioritet + least-recently-seen + server seedlangan Fisher–Yates sampling ishlating. Har bir sessiya uchun selection reason saqlash debuggingni osonlashtiradi.

### G-20 — Oddiy o'yin tugashi streak uchun natija sifatiga bog'liq emas

0 ta to'g'ri javobli, lekin kamida bitta valid javob yuborgan sessiya ham streakni davom ettiradi va `gamesPlayed`ni oshiradi. Bu mahsulot qarori bo'lishi mumkin, lekin “o'rganish streaki” sifatida zaif signal.

**Tavsiya:** streak uchun minimal mezonni aniq belgilang: masalan `answeredCount >= 3` yoki `accuracy >= 20%`, reviewda esa barcha due batchni tugatish.

---

## 6. Past ustuvor va texnik qarzlar

### G-21 — Komment va implementatsiya mos emas

`game.service.ts` kommentida reward “flat per game + per-correct” deyiladi, lekin flat reward yo'q. Bu kelajakdagi o'zgarishlarda noto'g'ri tushunishga olib keladi.

### G-22 — O'yin matnlari bir xil til standartida emas

Uzbek interfeys ichida “Click a Japanese word, then its English meaning”, “Choose the correct meaning”, “New Badges Unlocked” kabi inglizcha matnlar qolgan. Ayrim joylarda `English` deyiladi, ma'lumot esa o'zbekcha `meaning`.

### G-23 — MATCH web va mobil qoidalari keskin farq qiladi

Webda 5 ta umumiy jon va raundlar bor; mobilda jon chegarasi yo'q. Bir xil rejim ikki platformada boshqa qiyinchilik va reward samaradorligiga ega.

### G-24 — `apps/mobile2`da o'yinlar hali yo'q

README bo'yicha `mobile2` erta scaffold. Agar u kelajakdagi asosiy mobil klient bo'lsa, o'yin kontrakti va parity rejasini hozirdan belgilash kerak.

### G-25 — Game-specific observability yetarli emas

Hozir HTTP loglar bor, ammo quyidagilar uchun structured metric ko'rinmadi:

- start → submit conversion;
- expiry va abandonment;
- submit retry/idempotent replay;
- gameType bo'yicha accuracy/reward;
- dueOnly abuse;
- platformlar o'rtasidagi farq;
- bir daqiqada g'ayritabiiy XP.

---

## 7. SRS tizimi bo'yicha baho

Hozirgi algoritm sodda va tushunarli:

- level 1: 1 daqiqa;
- level 2: 1 kun;
- level 3: 3 kun;
- level 4: 7 kun;
- level 5: 14 kun;
- har 3 ta to'g'ri javobda level oshadi;
- xato javobda level bittaga tushadi, XP 0 bo'ladi va 1 daqiqadan keyin qaytadi.

Bu MVP uchun ishlaydi, ammo uzoq muddatli yodlash uchun kamchiliklari bor:

- response time ishlatilmaydi;
- “qiyin / yaxshi / oson” baholari yo'q;
- lapse soni saqlanmaydi;
- 5-level mastered interval 14 kunda qolib ketadi;
- bir xil so'zning tarixiy stability/difficulty parametrlari yo'q;
- self-rated FLASHCARD “bilaman” to'g'ridan-to'g'ri to'g'ri javobga teng;
- testdagi taxminiy to'g'ri javob bilan yozib eslash bir xil `+1 SRS xp` beradi.

### Tavsiya etiladigan SRS siyosati

Qisqa muddatda:

| Rejim | SRS weight |
| --- | ---: |
| WRITE | 1.0 |
| MIXED WRITE | 1.0 |
| TEST | 0.7 |
| MIXED TEST | 0.7 |
| FLASHCARD “bilaman” | 0.5 |
| MATCH | 0 |
| SHOOTER | 0 |
| BLOCKS | 0 |

O'rta muddatda FSRS yoki SM-2ga yaqin modelga o'tish mumkin. Buning uchun `review_history` jadvali kerak:

- `userId`, `wordId`, `sessionId`, `mode`;
- `direction`;
- `result`;
- `responseTimeMs`;
- `reviewedAt`;
- `oldState`, `newState`;
- `clientPlatform`, `clientVersion`.

Bu tarix keyinchalik algoritmni almashtirish, A/B test va xato tahlilini imkonli qiladi.

---

## 8. Ball iqtisodiyoti bo'yicha taklif

Hozir profil XP va tanga bir xil eventdan qat'iy nisbatda keladi. Haftalik formula yana ikkisini qo'shib, bir xil signalni ikki marta hisoblaydi:

`1 correct = 5 XP + 2 coin = 12 leaderboard score`.

Taklif etiladigan ajratish:

### Profil XP

- o'rganish progressioni uchun;
- correct unique word asosida;
- qiyinroq recall rejimlariga koeffitsiyent;
- kunlik cheklov shart emas, lekin bir so'zni takroriy farm qilish kamayuvchi reward bersin.

### Tanga

- sessiyani yakunlash, daily goal, streak va badge uchun;
- har bir correctga emas, completion va qualityga bog'lash foydaliroq;
- masalan: `base 5 + accuracy bonus + first-completion-of-day bonus`.

### Haftalik ranked score

- alohida server counter bo'lsin;
- unlimited reviewdan olinadigan ranked score kunlik limitlangan bo'lsin;
- anti-cheat signaliga tushgan sessiya ranked score bermasin;
- formulani versiyalang: `scoreVersion`.

### Arcade score

- profil XPdan boshqa nom va rangda ko'rsatilsin;
- serverga yuborilsa, game-specific eventlardan qayta hisoblash yoki imzolangan run ishlatish kerak;
- global leaderboard bo'lmasa lokal rekord sifatida ochiq belgilansin.

---

## 9. Tavsiya etiladigan yangi sessiya modeli

`GameSession`ga quyidagilarni qo'shish foydali:

```text
status: CREATED | ACTIVE | COMPLETED | EXPIRED | ABANDONED
startedAt
lastActivityAt
completedAt
clientPlatform
clientVersion
timezone
selectionPolicyVersion
scorePolicyVersion
questionPlanJson
attemptedCount
correctCount
rankedXpEarned
```

Muhim invariantlar:

1. Kvota faqat haqiqiy yangi ordinary session uchun bir marta sarflanadi.
2. Bitta idempotency key bir nechta session yaratmaydi.
3. Submitdagi barcha question/word IDlar session planiga tegishli bo'lishi kerak.
4. `COMPLETED` sessiya rewardini faqat bir marta oladi.
5. `ABANDONED` va 0-attempt sessiya streak/gamesPlayed bermaydi.
6. Review session ranked reward siyosati oddiy sessiyadan alohida.
7. Endless session faol bo'lsa heartbeat bilan uzayadi, cheksiz passiv holda ochiq qolmaydi.

---

## 10. Amalga oshirish yo'l xaritasi

### 0-bosqich — 1–2 kun: eksploit va data yaxlitligi

1. `dueOnly + non-SRS game`ni serverda bloklash.
2. Submitda begona `wordId`larni `400` bilan rad etish.
3. Raw timezone offsetni normalizatsiya/pin qilish.
4. `PERFECT_GAME threshold=10` counterini tuzatish yoki badge'ni vaqtincha olib tashlash.
5. Endless rejim TTLini oshirish.
6. Quyidagi regression testlarni yozish.

### 1-bosqich — 3–5 kun: start/submit UX

1. Web auto-startni olib tashlab, normal setup → start oqimini tiklash.
2. `review-summary` read-only endpoint yaratish.
3. Submit retry va pending-result state qo'shish.
4. Mobil synthetic 0-resultni olib tashlash.
5. 30 daqiqalik expiry UXini ko'rsatish.

### 2-bosqich — 1 hafta: web/mobile parity

1. Mobil Mixedni haqiqiy `MIXED`ga o'tkazish.
2. Mobil Shooterni `SHOOTER`ga o'tkazish.
3. Shared `GameSession/GameResult` kontraktini yagona qilish.
4. Rejimlar qoidasi, limit, lives, SRS policy va labelni bir konfiguratsiyadan olish.
5. Mobile resultdagi raw IDlarni yo'qotish.

### 3-bosqich — 1–2 hafta: concurrency va iqtisodiyot

1. SRS qatorlarini submit tranzaksiyasi ichida lock qilish.
2. Review XP va ranked XPni ajratish.
3. Leaderboardda real score ustunini ko'rsatish.
4. Arcade score terminlarini ajratish.
5. Game event observability va abuse alertlar qo'shish.

### 4-bosqich — keyingi iteratsiya: SRS sifati

1. Review history jadvali.
2. Mode/direction weight.
3. FSRS/SM-2 evaluation.
4. A/B test va retention/recall metrikalari.

---

## 11. Majburiy test matritsasi

### Backend

- har bir game type uchun start → submit happy path;
- sessiya boshqa userga tegishli bo'lsa `403`;
- expired session `410`;
- duplicate submit aynan bir xil result va bitta reward;
- sessionga tegishli bo'lmagan barcha/ayrim answer IDlar `400`;
- 0 attempted sessiya reward/streak bermasligi;
- `dueOnly + MATCH/SHOOTER/BLOCKS` rad etilishi;
- parallel quota start limitni oshirmasligi;
- parallel ikki sessiya bir word SRS updateini yo'qotmasligi;
- 1, 10, 25, 100 games badges;
- 1 va 10 perfect games badges;
- timezone boundary va forged offset;
- 40 dan katta review backlog batching;
- weekly score va liga tie boundary.

### Web

- sahifaga kirish kvotani sarflamasligi;
- Start double-click bitta session yaratishi;
- submit timeout → retry → stored result;
- 1–3 due word uchun 4 ta haqiqiy option;
- endless 30+ daqiqa oqimi;
- quota `402` va oddiy `400/404/410` xatolarining turli UX'i.

### Mobil

- har ekran to'g'ri game type yuborishi;
- Mixed server roundsga mosligi;
- Shooter SRSga ta'sir qilmasligi;
- network lossdan keyin idempotent retry;
- server tasdiqlamagan natija “saqlangan” ko'rinmasligi;
- web bilan reward parity.

---

## 12. Tekshiruv natijalari

Audit vaqtida quyidagilar ishga tushirildi:

- `pnpm --filter backend build` — muvaffaqiyatli;
- `pnpm --filter frontend build` — muvaffaqiyatli, 39 static page yaratildi;
- backend testlari — 10 ta test fayli muvaffaqiyatli, 59 test o'tdi;
- 2 ta DBga bog'liq suite (`vocabulary.saved` va `entitlement.quota.integration`) root test muhitida `DATABASE_URL` yuklanmagani sabab bajarilmadi: 2 suite failed, 12 test skipped.

O'yinga bevosita tegishli mavjud testlar:

- session generation — 5 test, o'tdi;
- answer check — 16 test, o'tdi;
- mixed plan — 12 test, o'tdi;
- submit idempotency — 1 test, o'tdi;
- quota unit testlari — 5 test, o'tdi;
- league reset — 5 test, o'tdi.

Build muvaffaqiyatli bo'lishi business-logic muammolari yo'qligini anglatmaydi. Yuqoridagi kritik holatlarning aksariyati uchun hozir regression test yo'q.

---

## 13. Yakuniy tavsiya

Eng yaxshi keyingi qadam — birdaniga SRS algoritmini almashtirish emas. Avval quyidagi to'rtta invariantni mustahkamlash kerak:

1. **Kvotani chetlab o'tib ranked reward olish mumkin bo'lmasin.**
2. **Boshlangan va tugatilgan o'yinlar platformadan qat'i nazar bir xil game type va SRS siyosatiga ega bo'lsin.**
3. **Uzoq o'yin yoki tarmoq xatosi foydalanuvchining natijasini yo'qotmasin.**
4. **Parallel submitlar SRS progressini yo'qotmasin.**

Shular bajarilgach, ball iqtisodiyotini soddalashtirish va SRSni FSRS/SM-2 darajasiga olib chiqish xavfsiz bo'ladi.
