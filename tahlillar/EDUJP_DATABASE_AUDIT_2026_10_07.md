# EduJP — ma’lumotlar bazasi va kontent auditi

O‘rganilgan sana: **2026-10-07**. Ishchi katalog: `D:/loyiha/co`.

✅ PostgreSQL/Prisma sxemasi, **30 ta model**, **13 ta enum**, **264 ta scalar maydon**, **39 ta FK munosabat**, **26 ta migratsiya**, ikkala seed, JLPT generatorining barcha manba fayllari, saqlangan JLPT materiallari, Minna no Nihongo kontenti va SQL backup tuzilmasi o‘rganildi.

Bu hujjat repozitoriydagi kod va fayllarning holatini ifodalaydi. Jonli server yoki jonli ma’lumotlar bazasiga ulanilmadi; migratsiya, seed, import va generator ishga tushirilmadi. Faqat ma’lumot yozmaydigan `report.ts` va `check-csv.ts` tekshiruvlari bajarildi. Backupdan shaxsiy yozuvlar, parol hashlar, tokenlar yoki API kalitlari hisobotga ko‘chirilmadi. ✅ belgisi bo‘lim o‘rganilganini bildiradi; xato yo‘qligini yoki productionda sinovdan o‘tganini bildirmaydi.

## 1. Fayllar daraxti

```text
co/
├── apps/backend/ ✅
│   ├── prisma/ ✅ — 46 fayl
│   │   ├── schema.prisma ✅ — PostgreSQL ma’lumotlar modeli
│   │   ├── migrations/ ✅ — 26 migration.sql + migration_lock.toml
│   │   ├── seed.ts ✅ — boshlang‘ich admin, 17 badge, 3 konfiguratsiya
│   │   ├── seed-jlpt-n5.ts ✅ — N5 birinchi to‘plam, 78 savol
│   │   └── jlpt-gen/ ✅
│   │       ├── generate.ts ✅ — JSON test yozish boshqaruvchisi
│   │       ├── prompts.ts ✅ — savol turlari uchun prompt va variantlar
│   │       ├── lib.ts ✅ — Gemini chaqiruvi, limit, narx, N5 kanji, tiplar
│   │       ├── validate.ts ✅ — tuzilish va daraja tekshiruvi
│   │       ├── verify.ts ✅ — mustaqil model orqali javob tekshiruvi
│   │       ├── import.ts ✅ — JSON testlarni Prisma orqali import qilish
│   │       ├── report.ts ✅ — to‘plamning mahalliy hisoboti
│   │       ├── check-csv.ts ✅ — CSV/XLSX/XLS tekshiruvi
│   │       ├── README.md ✅
│   │       ├── PROMPT-moji-goi.md ✅
│   │       ├── csv/ ✅
│   │       │   ├── README.txt ✅
│   │       │   └── MOJI_GOI-03.csv ✅ — 21 savol
│   │       └── out/ ✅
│   │           ├── BUNPOU-02.json ✅ — 17 savol
│   │           ├── BUNPOU-03.json ✅ — 13 savol
│   │           ├── DOKKAI-02.json ✅ — 6 savol
│   │           └── DOKKAI-03.json ✅ — 5 savol
│   └── src/lib/prisma.ts ✅ — umumiy PrismaClient
├── data/minna-no-nihongo/ ✅ — 32 fayl, 16 dars
│   ├── lesson-01…lesson-16.json ✅ — jami 799 kontent yozuvi
│   └── lesson-01…lesson-16.csv ✅ — o‘sha 799 yozuvning import ko‘rinishi
└── vocabjp_backup.sql ✅ — tarixiy dump, 19 jadval, 5 enum
```

## 2. Bazaga ulanish

`schema.prisma`dagi datasource `postgresql`, ulanish manzili `DATABASE_URL` muhit o‘zgaruvchisidan olinadi. `prisma-client-js` generatori TypeScript kod uchun ORM klientini yaratadi. Manba: [schema.prisma](D:/loyiha/co/apps/backend/prisma/schema.prisma:4).

Backend service va joblar [src/lib/prisma.ts](D:/loyiha/co/apps/backend/src/lib/prisma.ts:1)dagi bitta eksportdan foydalanadi. Developmentda klient `globalThis` orqali qayta ishlatiladi va query/error/warn loglanadi; productionda error loglanadi. Seed va JLPT import o‘z `PrismaClient`ini yaratadi va tugaganda disconnect qiladi. Prisma/PrismaClient paketlari backend manifestida `^5.13.0` deb ko‘rsatilgan; bu manifest talabi, o‘rnatilgan aniq versiya haqidagi da’vo emas.

`db:migrate` — develop migratsiyasi; `db:migrate:deploy` — saqlangan migratsiyalarni qo‘llash; `db:seed` — `seed.ts`; `db:generate` — Prisma klientini yaratish; `db:studio` — Studio. Auditing paytida bu buyruqlar bajarilmadi.

## 3. Ma’lumotlar bazasi daraxti

```text
PostgreSQL / schema.prisma ✅ — 30 biznes jadval
├── Auth va profil ✅ — 5 jadval
│   ├── users ✅
│   ├── profiles ✅
│   ├── auth_sessions ✅
│   ├── refresh_tokens ✅
│   └── profile_gif_permission_changes ✅
├── Lug‘at va shaxsiy kutubxona ✅ — 9 jadval
│   ├── books ✅
│   ├── topics ✅
│   ├── words ✅
│   ├── word_topics ✅
│   ├── saved_words ✅
│   ├── saved_books ✅
│   ├── saved_topics ✅ — yaratish migratsiyasi yetishmaydi
│   ├── user_word_progress ✅
│   └── user_word_notes ✅
├── O‘yin, reyting va mukofot ✅ — 5 jadval
│   ├── game_sessions ✅
│   ├── weekly_stats ✅
│   ├── badges ✅
│   ├── user_badges ✅
│   └── league_logs ✅
├── Premium va to‘lov ✅ — 3 jadval
│   ├── premium_grants ✅
│   ├── payment_requests ✅
│   └── play_subscriptions ✅
├── JLPT ✅ — 7 jadval
│   ├── jlpt_exam_sets ✅
│   ├── jlpt_tests ✅
│   ├── jlpt_question_groups ✅
│   ├── jlpt_questions ✅
│   ├── jlpt_choices ✅
│   ├── jlpt_attempts ✅
│   └── jlpt_attempt_answers ✅
└── Sozlamalar ✅ — 1 jadval
    └── site_configurations ✅
```

`_prisma_migrations` — Prisma qo‘llagan migratsiyalar hisobini saqlaydigan texnik jadval; u 30 biznes model soniga kirmaydi.

## 4. Barcha modellar, maydonlar va kalitlar

Belgilash: `?` — null bo‘lishi mumkin; `[]` — massiv; `PK` — primary key; `UQ` — unique; `IDX` — oddiy indeks. Quyidagi ro‘yxatda ORMning qaytish relation maydonlari emas, bazaga yoziladigan barcha **264 scalar maydon** berilgan. Odatdagi `id` maydonlari `String @default(cuid())`; Prisma qiymatni yaratadi. Bu SQLda database-generated UUID defaulti degani emas.

### Auth va profil — ✅

**User → users** — hisob identifikatori va kirish huquqlari. Manba: [schema.prisma:92](D:/loyiha/co/apps/backend/prisma/schema.prisma:92).

- Maydonlar: `id`, `username`, `email?`, `phone?`, `telegramId?`, `passwordHash?`, `googleId?`, `googleProfilePending`, `avatarUrl?`, `coverUrl?`, `profileGifEnabled`, `role`, `createdAt`, `tier`, `premiumUntil?`.
- PK: `id`. UQ: `username`, `email`, `phone`, `telegramId`, `googleId`.
- `passwordHash` social login uchun null bo‘lishi mumkin. `googleProfilePending` Google orqali kirgandan keyin profil yakunlanmaganini bildiradi. `tier` samarali Premium holatining tez o‘qiladigan qiymati; `premiumUntil=null` Premium holatida cheksiz grant bo‘lishi mumkin.
- Relationlar: profil, muallif kontenti, saqlangan kontent, SRS, badge, o‘yin, auth/refresh, note, premium oluvchi/beruvchi, to‘lov xaridori/tasdiqlovchisi, Play subscription, GIF oluvchi/o‘zgartiruvchi va JLPT urinishlari.

**Profile → profiles** — o‘quv jarayoni va kvotalar. Manba: [schema.prisma:271](D:/loyiha/co/apps/backend/prisma/schema.prisma:271).

- Maydonlar: `id`, `userId`, `streak`, `lastLoginDate?`, `coins`, `xp`, `league`, `dailyTestCount`, `dailyMatchCount`, `dailyWriteCount`, `dailyGameCount`, `dailyAiCount`, `dailyTtsCount`, `quotaDate?`, `quotaTimezoneOffset?`, `lastGameDate?`, `learningGoal?`, `learningLevel?`, `dailyLearningMinutes?`, `learningBlocker?`, `learningStyles[]`, `referralSource?`, `onboardingCompletedAt?`, `firstLessonCompletedAt?`, `appTourCompletedAt?`, `sectionToursCompleted`.
- PK: `id`. UQ: `userId`. FK: `userId → users.id`, Cascade. IDX: `onboardingCompletedAt`.
- Kundalik TEST/MATCH/WRITE hisoblagichlari tugallangan o‘yinlarni; `dailyGameCount` boshlangan o‘yinlar kvotasini hisoblaydi. AI va TTS o‘z hisoblagichiga ega. `quotaDate`/`quotaTimezoneOffset` shu kvotalarning mahalliy kuni; `lastGameDate` dashboard maqsadlari kuni.
- `learningStyles` — matn massivi; `sectionToursCompleted` — bo‘lim kalitidan tugatish timestampiga JSON xarita. Kvota timezone uchun SQL migratsiyada `-840…840` CHECK mavjud.

**AuthSession → auth_sessions** — Telegram orqali telefon tasdiqlash sessiyasi. Manba: [schema.prisma:583](D:/loyiha/co/apps/backend/prisma/schema.prisma:583).

- Maydonlar: `id`, `token`, `phone`, `telegramId?`, `status`, `expiresAt`, `createdAt`, `userId?`.
- PK: `id`. UQ: `token`. FK: `userId → users.id`, SetNull. Token foydalanuvchi auth oqimini botdagi tasdiqqa bog‘laydi.

**RefreshToken → refresh_tokens** — serverda qaytarib olish mumkin bo‘lgan refresh sessiyalar. Manba: [schema.prisma:255](D:/loyiha/co/apps/backend/prisma/schema.prisma:255).

- Maydonlar: `id`, `tokenHash`, `userId`, `expiresAt`, `createdAt`, `revokedAt?`, `userAgent?`.
- PK: `id`. UQ: `tokenHash`. FK: `userId → users.id`, Cascade. IDX: `userId`, `expiresAt`.
- Faqat refresh tokenning hashini saqlash mo‘ljallangan; vaqt va revoked holati sessiya nazoratiga xizmat qiladi.

**ProfileGifPermissionChange → profile_gif_permission_changes** — GIF ruxsati audit tarixi. Manba: [schema.prisma:190](D:/loyiha/co/apps/backend/prisma/schema.prisma:190).

- Maydonlar: `id`, `userId`, `enabled`, `changedById?`, `note?`, `createdAt`.
- PK: `id`. FK: `userId → users.id`, Cascade; `changedById → users.id`, SetNull. IDX: `(userId, createdAt)`.
- Joriy ruxsat `users.profileGifEnabled`da, uning kim tomonidan o‘zgargani ushbu jadvalda saqlanadi.

### Lug‘at va shaxsiy kutubxona — ✅

**Book → books** — kitob/kontent kolleksiyasi. Manba: [schema.prisma:330](D:/loyiha/co/apps/backend/prisma/schema.prisma:330).

- Maydonlar: `id`, `title`, `description?`, `imageUrl?`, `authorId?`, `isPublic`, `createdAt`.
- PK: `id`. FK: `authorId → users.id`, Cascade. IDX: `authorId`.
- `authorId=null` — rasmiy kontent; foydalanuvchi muallifi bo‘lsa `isPublic` boshqalarga ko‘rinishni boshqaradi. Kitobda ko‘p topic bo‘lishi mumkin.

**Topic → topics** — dars/mavzu. Manba: [schema.prisma:347](D:/loyiha/co/apps/backend/prisma/schema.prisma:347).

- Maydonlar: `id`, `name`, `description?`, `bookId?`, `authorId?`, `isPublic`.
- PK: `id`. FK: `authorId → users.id`, Cascade; `bookId → books.id`, SetNull. IDX: `authorId`.
- Kitobga bog‘lanmasdan mustaqil topic ham mavjud bo‘lishi mumkin. So‘zlar WordTopic orqali ulanadi.

**Word → words** — yaponcha lug‘at kartasi va kengaytirilgan til ma’lumoti. Manba: [schema.prisma:364](D:/loyiha/co/apps/backend/prisma/schema.prisma:364).

- Maydonlar: `id`, `japaneseWord`, `hiragana?`, `meaning`, `imageUrl?`, `exampleSentence?`, `exampleTranslation?`, `authorId?`, `isUserCreated`, `createdAt`, `partOfSpeech?`, `jlptLevel?`, `frequency?`, `pitchAccent?`, `teForm?`, `taForm?`, `naiForm?`, `masuForm?`, `kanjiInfo?`, `additionalExamples?`, `synonyms[]`, `antonyms[]`, `nuance?`, `compounds?`, `homonyms?`.
- PK: `id`. FK: `authorId → users.id`, SetNull. IDX: `authorId`.
- Kanji, qo‘shimcha misollar, compound va homonym materiallari JSON; sinonim/antonimlar matn massivi. Yaponcha yozilish uchun UQ yo‘q, shu sabab bir xil yozilishli alohida yozuvlar mumkin.
- `isUserCreated` import qilgan admin muallifligini learnerning shaxsiy kartasidan ajratadi. Faqat `authorId`ga qarab rasmiylikni aniqlash yetarli emas.

**WordTopic → word_topics** — word↔topic M:N bog‘lanishi. Manba: [schema.prisma:407](D:/loyiha/co/apps/backend/prisma/schema.prisma:407).

- Maydonlar: `wordId`, `topicId`, `sortOrder`.
- PK: `(wordId, topicId)`. FKlar: `wordId → words.id`, `topicId → topics.id`; ikkisi Cascade.
- IDX: `(topicId, sortOrder)` va `topicId`. Tartib so‘zning yaratilish vaqtida emas, shu bog‘lanishda saqlanadi; bir so‘z turli darslarda har xil o‘rinda kelishi mumkin.

**SavedWord → saved_words** — foydalanuvchining saqlangan kartasi. Manba: [schema.prisma:429](D:/loyiha/co/apps/backend/prisma/schema.prisma:429).

- Maydonlar: `userId`, `wordId`, `savedAt`. PK: `(userId, wordId)`.
- FKlar: `userId → users.id`, `wordId → words.id`; Cascade. IDX: `wordId`.

**SavedBook → saved_books** — saqlangan kitob. Manba: [schema.prisma:442](D:/loyiha/co/apps/backend/prisma/schema.prisma:442).

- Maydonlar: `userId`, `bookId`, `savedAt`. PK: `(userId, bookId)`.
- FKlar: `userId → users.id`, `bookId → books.id`; Cascade. IDX: `bookId`.

**SavedTopic → saved_topics** — saqlangan mavzu. Manba: [schema.prisma:455](D:/loyiha/co/apps/backend/prisma/schema.prisma:455).

- Maydonlar: `userId`, `topicId`, `savedAt`. PK: `(userId, topicId)`.
- FKlar: `userId → users.id`, `topicId → topics.id`; Cascade. IDX: `topicId`.
- Sxema va eski backupda mavjud, ammo repodagi 26 migratsiyaning hech biri uni yaratmaydi. Muhim tafovutlar bo‘limiga qarang.

**UserWordProgress → user_word_progress** — foydalanuvchi/karta kesimidagi SRS. Manba: [schema.prisma:470](D:/loyiha/co/apps/backend/prisma/schema.prisma:470).

- Maydonlar: `userId`, `wordId`, `xp`, `level`, `nextReviewDate`, `lastReviewedAt?`. PK: `(userId, wordId)`.
- FKlar: `userId → users.id`, `wordId → words.id`; Cascade.
- IDX: `(userId, nextReviewDate)`, DB nomi `user_word_progress_due_idx`.
- Level: 1 New, 2 Easy, 3 Good, 4 Great, 5 Master; `xp` joriy level ichidagi rivojlanish. DBda level 1…5 va xp uchun CHECK yo‘q; chegaralar ilova logikasiga bog‘liq.

**UserWordNote → user_word_notes** — shaxsiy karta izohi. Manba: [schema.prisma:598](D:/loyiha/co/apps/backend/prisma/schema.prisma:598).

- Maydonlar: `userId`, `wordId`, `note`, `updatedAt`. PK: `(userId, wordId)`.
- FKlar: user va word; Cascade. `note` PostgreSQL Text; `updatedAt` Prisma `@updatedAt`.

### O‘yin, reyting va mukofot — ✅

**GameSession → game_sessions** — server belgilagan o‘yin tarkibi va natija. Manba: [schema.prisma:536](D:/loyiha/co/apps/backend/prisma/schema.prisma:536).

- Maydonlar: `id`, `userId`, `wordIds[]`, `gameType`, `completed`, `reviewOnly`, `resultJson?`, `expiresAt`, `createdAt`.
- PK: `id`. FK: `userId → users.id`, Cascade. IDX: `userId`, `createdAt`.
- `wordIds` arrayi sessiyadagi kartalarni saqlaydi; har element uchun Word FK yo‘q. `resultJson` retry paytida tugallangan natijani qaytarish uchun; `reviewOnly` SRS mashqini oddiy kvota o‘yinidan ajratadi.

**WeeklyStat → weekly_stats** — haftalik statistika. Manba: [schema.prisma:488](D:/loyiha/co/apps/backend/prisma/schema.prisma:488).

- Maydonlar: `id`, `userId`, `startDate`, `endDate`, `wordsLearned`, `gamesPlayed`, `correctAnswers`, `totalQuestions`, `coinsEarned`, `xpEarned`, `createdAt`.
- PK: `id`. UQ: `(userId, startDate)`. FK: user; Cascade. IDX: `startDate`.
- League job shu haftalik coin/XPdan reyting hisoblaydi. Takror user/hafta yozuvlari tarixiy migratsiyada jamlanib keyin unique invariant kiritilgan.

**Badge → badges** — badge katalogi. Manba: [schema.prisma:508](D:/loyiha/co/apps/backend/prisma/schema.prisma:508).

- Maydonlar: `id`, `name`, `description`, `icon`, `color`, `badgeType`, `threshold`.
- PK: `id`. UQ: `name`. Belgining turi va thresholdi qaysi yutuqda berilishini belgilaydi.

**UserBadge → user_badges** — user↔badge M:N yutug‘i. Manba: [schema.prisma:522](D:/loyiha/co/apps/backend/prisma/schema.prisma:522).

- Maydonlar: `userId`, `badgeId`, `earnedAt`. PK: `(userId, badgeId)`.
- FKlar: user va badge; Cascade. Bir badge bir foydalanuvchiga qayta-qayta alohida berilmaydi.

**LeagueLog → league_logs** — league reset tarixi/idempotency. Manba: [schema.prisma:556](D:/loyiha/co/apps/backend/prisma/schema.prisma:556).

- Maydonlar: `id`, `processedAt`, `weekStart`, `promotionsCount`, `demotionsCount`, `detailsJson?`.
- PK: `id`. UQ: `weekStart`. FK yo‘q. Bir hafta ikki server tomonidan qayta hisoblanishini unique claim to‘sadi.

### Premium va to‘lov — ✅

**PremiumGrant → premium_grants** — Premium berish/bekor qilish ledgeri. Manba: [schema.prisma:203](D:/loyiha/co/apps/backend/prisma/schema.prisma:203).

- Maydonlar: `id`, `userId`, `tier`, `expiresAt?`, `source`, `amount?`, `externalId?`, `note?`, `grantedById?`, `createdAt`, `revokedAt?`.
- PK: `id`. UQ: `externalId`. FK: oluvchi user Cascade; beruvchi user SetNull. IDX: `userId`.
- `externalId` provider qayta yuborgan tranzaksiyani ikki marta hisoblashni cheklaydi. `expiresAt=null` lifetime, `revokedAt` bekor qilingan grant.

**PaymentRequest → payment_requests** — web checkout↔Telegram receipt↔admin approval. Manba: [schema.prisma:150](D:/loyiha/co/apps/backend/prisma/schema.prisma:150).

- Maydonlar: `id`, `userId`, `plan`, `months`, `amount`, `status`, `linkToken`, `telegramUserId?`, `telegramChatId?`, `receiptFileId?`, `reviewedById?`, `reviewedAt?`, `rejectReason?`, `grantId?`, `createdAt`, `expiresAt`.
- PK: `id`. UQ: `linkToken`. FK: xaridor user Cascade; tasdiqlovchi user SetNull. IDX: `userId`, `status`.
- Narx va oylar checkout vaqtida muzlatiladi; `months=0` lifetime. Receiptning o‘zi Telegramda, bazada uning file_id qiymati.
- `grantId` biznes bog‘lanishi sifatida mavjud, ammo Prisma relation yoki database FK emas.

**PlaySubscription → play_subscriptions** — Google Play subscription server yozuvi. Manba: [schema.prisma:229](D:/loyiha/co/apps/backend/prisma/schema.prisma:229).

- Maydonlar: `id`, `userId`, `purchaseToken`, `tokenHash`, `productId`, `basePlanId`, `state`, `expiresAt?`, `checkedAt`, `createdAt`, `updatedAt`.
- PK: `id`. UQ: `tokenHash`. FK: user Cascade. IDX: `userId`, `checkedAt`.
- Token serverda saqlanadi, hash uniquenessni ta’minlaydi; `state` enum emas, matn. `checkedAt` reconciliation vaqti, `updatedAt` Prisma tomonidan yuritiladi.

### JLPT — ✅

**JlptExamSet → jlpt_exam_sets** — to‘liq mock exam to‘plami. Manba: [schema.prisma:667](D:/loyiha/co/apps/backend/prisma/schema.prisma:667).

- Maydonlar: `id`, `level`, `title`, `description?`, `source`, `sourceYear?`, `isPublished`, `sortOrder`, `createdAt`, `updatedAt`.
- PK: `id`. IDX: `(level, isPublished)`. To‘plamda section testlari va full-exam urinishlari bor.

**JlptTest → jlpt_tests** — bitta level/section test. Manba: [schema.prisma:692](D:/loyiha/co/apps/backend/prisma/schema.prisma:692).

- Maydonlar: `id`, `level`, `section`, `number`, `title?`, `minutes`, `source`, `sourceYear?`, `isPublished`, `setId?`, `createdAt`, `updatedAt`.
- PK: `id`. UQ: `(level, section, number)`. FK: `setId → jlpt_exam_sets.id`, SetNull.
- IDX: `(level, section, isPublished)`, `setId`. Number — sectiondagi 1-test, 2-test…; minutes — shu testning vaqt limiti. Draft holat nashrdan ajratilgan.

**JlptQuestionGroup → jlpt_question_groups** — もんだい / umumiy material. Manba: [schema.prisma:719](D:/loyiha/co/apps/backend/prisma/schema.prisma:719).

- Maydonlar: `id`, `testId`, `number`, `type`, `instruction`, `instructionUz?`, `passage?`, `imageUrl?`, `audioUrl?`, `sortOrder`.
- PK: `id`. UQ: `(testId, number)`. FK: test Cascade.
- Bir nechta savol ishlatadigan reading/cloze passage, rasm yoki audio guruhda turadi. `instructionUz` ataylab @map qilinmagan; SQL ustuni ham aynan camelCase nomda.

**JlptQuestion → jlpt_questions** — alohida savol. Manba: [schema.prisma:747](D:/loyiha/co/apps/backend/prisma/schema.prisma:747).

- Maydonlar: `id`, `groupId`, `number`, `stem`, `focus?`, `imageUrl?`, `audioUrl?`, `transcript?`, `points`, `explanationUz?`.
- PK: `id`. UQ: `(groupId, number)`. FK: group Cascade.
- `focus` — tagi chizilgan so‘z; `transcript` — tinglash matni/TTS manbasi; `points` default 1. `explanationUz` SQLda ham camelCase.
- Kommentariy/kod raqamlashni test bo‘ylab tasvirlaydi, ammo database UQ faqat group doirasida; testlararo/guruhlararo raqam invariantini ilova ta’minlaydi.

**JlptChoice → jlpt_choices** — savol varianti. Manba: [schema.prisma:778](D:/loyiha/co/apps/backend/prisma/schema.prisma:778).

- Maydonlar: `id`, `questionId`, `number`, `text`, `isCorrect`.
- PK: `id`. UQ: `(questionId, number)`. FK: question Cascade.
- To‘g‘ri javob kaliti server tomonda. DB aynan 4 variant yoki aynan 1 true qiymat shartini CHECK/constraint bilan ta’minlamaydi.

**JlptAttempt → jlpt_attempts** — foydalanuvchi urinish va natijasi. Manba: [schema.prisma:798](D:/loyiha/co/apps/backend/prisma/schema.prisma:798).

- Maydonlar: `id`, `userId`, `testId?`, `setId?`, `status`, `startedAt`, `finishedAt?`, `score?`, `maxScore?`, `coinsEarned`, `sectionScores?`, `passed?`.
- PK: `id`. FKlar: user, test, set; Cascade. IDX: `(userId, status)`.
- Single section urinishida testId, full-examda setId ishlatiladi. Aynan bittasi null emasligi kodda tekshiriladi; bazada XOR CHECK yo‘q. Bir user/target uchun bitta IN_PROGRESS urinish UQ ham yo‘q.
- `sectionScores` JSONda blok ballari; `coinsEarned` finish retryga bardoshli mukofot qiymati.

**JlptAttemptAnswer → jlpt_attempt_answers** — savolga tanlangan javob. Manba: [schema.prisma:827](D:/loyiha/co/apps/backend/prisma/schema.prisma:827).

- Maydonlar: `id`, `attemptId`, `questionId`, `chosen?`, `isCorrect?`, `answeredAt`.
- PK: `id`. UQ: `(attemptId, questionId)`. FKlar: attempt va question; Cascade.
- `chosen` variant raqami; null — javobsiz. Chosen uchun JlptChoicega bevosita FK yo‘q; shu variant ushbu savolga tegishliligini service tekshiradi.

### Sozlamalar — ✅

**SiteConfiguration → site_configurations** — string key/value konfiguratsiya. Manba: [schema.prisma:567](D:/loyiha/co/apps/backend/prisma/schema.prisma:567).

- Maydonlar: `id`, `key`, `value`. PK: `id`. UQ: `key`. FK yo‘q.
- Entitlement limitlari, sayt sozlamalari, AI konfiguratsiyasi va checkout sozlamalari shu umumiy jadvalga tayanadi. Qiymatlar string, tipga aylantirish/tekshirish servicelarda.

### Kalit va indekslar soni

Sxemada **30 PK**: 23 yakka `id`, 7 composite PK. **20 unique deklaratsiya**: 14 maydon UQ va 6 composite UQ. **25 `@@index`** mavjud. PostgreSQL PK/UQ uchun ham indeks yaratadi, shuning uchun 25 soni bazadagi barcha physical indekslar soni emas.

Migratsiyalarda sxema deklaratsiyasidan tashqari 2 partial index ham bor: `words_is_user_created_idx` (`true` so‘zlar), `topics_is_public_idx` (`true` topiclar). Ular Prisma sxemasida aks etmagan. Kvota offset CHECK ham SQL migratsiyada saqlangan.

## 5. Enumlar — ✅

| Enum | Qiymatlar |
|---|---|
| Role | USER, ADMIN |
| League | BRONZE, SILVER, GOLD, PLATINUM, DIAMOND |
| Tier | FREE, PREMIUM |
| GrantSource | ADMIN, TELEGRAM, PAYME, CLICK, PLAY |
| PaymentStatus | PENDING, AWAITING, SUBMITTED, APPROVED, REJECTED, EXPIRED |
| BadgeType | STREAK, WORDS_SAVED, GAMES_PLAYED, PERFECT_GAME, MASTER_WORDS, COINS_EARNED, WORDS_REVIEWED |
| GameType | FLASHCARD, TEST, MATCH, WRITE, SHOOTER, BLOCKS, MIXED |
| AuthSessionStatus | PENDING, VERIFIED, EXPIRED |
| JlptLevel | N5, N4, N3, N2, N1 |
| JlptSection | MOJI_GOI, BUNPOU, DOKKAI, CHOUKAI |
| JlptQuestionType | KANJI_READING, KANJI_WRITING, CONTEXT_FILL, PARAPHRASE, USAGE, GRAMMAR_FILL, SENTENCE_ORDER, CLOZE_PASSAGE, READING_SHORT, READING_MID, READING_LONG, INFO_SEARCH, LISTEN_TASK, LISTEN_POINT, LISTEN_SPEECH, LISTEN_RESPONSE |
| JlptSource | OFFICIAL_SAMPLE, ORIGINAL |
| JlptAttemptStatus | IN_PROGRESS, COMPLETED, ABANDONED |

## 6. ER bog‘lanish chizmasi — ✅

Bu diagramma sxemadagi **39 FK**ni ko‘rsatadi. `payment_requests.grantId` va `game_sessions.wordIds[]` FK emasligi uchun unga kiritilmadi. SiteConfiguration va LeagueLog alohida mustaqil jadvallar.

```mermaid
erDiagram
  users ||--o| profiles : profile
  users ||--o{ refresh_tokens : sessions
  users |o--o{ auth_sessions : matched_user
  users ||--o{ profile_gif_permission_changes : recipient
  users |o--o{ profile_gif_permission_changes : issuer
  users |o--o{ books : author
  users |o--o{ topics : author
  users |o--o{ words : author
  books |o--o{ topics : contains
  words ||--o{ word_topics : linked_word
  topics ||--o{ word_topics : linked_topic
  users ||--o{ saved_words : saves
  words ||--o{ saved_words : saved_word
  users ||--o{ saved_books : saves
  books ||--o{ saved_books : saved_book
  users ||--o{ saved_topics : saves
  topics ||--o{ saved_topics : saved_topic
  users ||--o{ user_word_progress : studies
  words ||--o{ user_word_progress : progress_word
  users ||--o{ user_word_notes : notes
  words ||--o{ user_word_notes : note_word
  users ||--o{ game_sessions : plays
  users ||--o{ weekly_stats : weekly_totals
  users ||--o{ user_badges : earns
  badges ||--o{ user_badges : achievement
  users ||--o{ premium_grants : recipient
  users |o--o{ premium_grants : issuer
  users ||--o{ payment_requests : buyer
  users |o--o{ payment_requests : reviewer
  users ||--o{ play_subscriptions : subscriber
  jlpt_exam_sets |o--o{ jlpt_tests : groups_tests
  jlpt_tests ||--o{ jlpt_question_groups : mondai
  jlpt_question_groups ||--o{ jlpt_questions : questions
  jlpt_questions ||--o{ jlpt_choices : choices
  users ||--o{ jlpt_attempts : attempts
  jlpt_tests |o--o{ jlpt_attempts : single_test
  jlpt_exam_sets |o--o{ jlpt_attempts : full_exam
  jlpt_attempts ||--o{ jlpt_attempt_answers : submitted_answers
  jlpt_questions ||--o{ jlpt_attempt_answers : answered_question
```

O‘chirishdagi asosiy ta’sir: userga tegishli profil/progress/saved/attempt/payment/ledgerlar Cascade; content word muallifi o‘chirilsa authorId SetNull; kitob o‘chirilsa topic saqlanadi va bookId SetNull; JLPT group/question o‘chirilishi choice va tarixiy attempt_answerlarni ham Cascade qiladi.

## 7. Funksiyalar bazaga qanday bog‘langan — ✅

| Funksiya/bo‘lim | Asosiy DB bog‘liqligi |
|---|---|
| Auth va Telegram bot | users + profiles; auth_sessions; refresh_tokens |
| Profil, onboarding, tour | users + profiles; onboardingda boshlang‘ich saved_words va user_word_progress |
| Lug‘at listing/detail/save | words → word_topics → topics → books; saved_words/books/topics; user_word_notes |
| Shaxsiy kutubxona | authorId va isPublic orqali books/topics; isUserCreated orqali words; avtomatik saved_words/progress |
| Community | User muallif profili; public books/topics va ularning words/saved counts |
| Learning pool | saved word OR o‘z kartasi OR saqlangan topic kartasi OR saqlangan book kartasi; so‘ng SRS createMany skipDuplicates |
| Oddiy o‘yin | game_sessions → WordId array; profiles; user_word_progress; weekly_stats; user_badges |
| SRS qaytarish | user_word_progress.nextReviewDate va saved/learning pool; reviewOnly game session |
| AI va TTS | site_configurations; profiles dailyAiCount/dailyTtsCount; AI kontekst uchun progress |
| Premium huquqi | users.tier/premiumUntil; site_configurationsdagi limit; profilesdagi atomik kvota |
| Telegram checkout | payment_requests linkToken → bot receipt → reviewer → premium_grants + user tier |
| Google Play | play_subscriptions reconciliation → premium_grants + users |
| JLPT ishlash | exam_sets/tests → groups → questions → choices; attempt → answers; profile coins + weekly stats + badge |
| Admin | kontent CRUD/import; users/profiles; site_configurations; statistik aggregate |
| League reset job | profiles + weekly_stats snapshot → league_logs unique week claim + profile league update |
| Cleanup job | refresh_tokens/auth_sessions/game_sessions o‘chirish; Premium/checkout expiry; Play sync |

Manbalar: [learningPool.service.ts](D:/loyiha/co/apps/backend/src/services/learningPool.service.ts:11), [entitlement.service.ts](D:/loyiha/co/apps/backend/src/services/entitlement.service.ts:304), [jlpt.service.ts](D:/loyiha/co/apps/backend/src/services/jlpt.service.ts:570), [leagueReset.job.ts](D:/loyiha/co/apps/backend/src/jobs/leagueReset.job.ts:188), [cleanup.job.ts](D:/loyiha/co/apps/backend/src/jobs/cleanup.job.ts:18).

Kvota consume profile qatorini `FOR UPDATE` bilan qulflaydi; JLPT finish attempt qatorini `FOR UPDATE` bilan qulflab, natija va mukofotni bir transactionda yozadi. JLPTda coin hisoblash `score × 2`; bu son repodagi `JLPT_COINS_PER_POINT=2` konstantasidan. Lecture karta o‘rganishi va o‘yin XP/progressi esa boshqa oqimga tegishli.

## 8. Migratsiyalar — ✅ barcha 26 ta fayl

| Migratsiya katalogi | O‘zgarish |
|---|---|
| 20260507081135_init | 15 jadval, Role/League/BadgeType/GameType, boshlang‘ich FK/UQ |
| 20260620000000_add_extended_word_fields | words kengaytirilgan til maydonlari; user_word_notes |
| 20260801000000_sync_auth_schema_and_refresh_tokens | nullable email/password; phone/Telegram/Google/avatar; homonyms; auth_sessions va refresh_tokens |
| 20260803000000_user_created_library | book/topic author/isPublic; word isUserCreated; partial index |
| 20260803120000_add_blocks_game_type | BLOCKS |
| 20260805000000_add_mixed_game_type | MIXED |
| 20260805120000_add_premium_tier | Tier/GrantSource; user Premium; profile quota; premium_grants |
| 20260805170000_add_payment_requests | Telegram source, PaymentStatus, TTS quota, payment_requests |
| 20260806200000_performance_indexes | junction/saved/stats/SRS/game/author indekslari; public topic partial index |
| 20260810130000_word_topic_sort_order | topicdagi tartib; eski so‘zlar createdAt bo‘yicha backfill |
| 20260814100000_add_jlpt_tests | 5 JLPT enum va 7 JLPT jadval |
| 20260814140000_add_question_transcript | JLPT question transcript |
| 20260915060000_sync_saved_words_srs_review | reviewOnly; saved_wordsdan progress backfill |
| 20260915070000_unique_league_week | league log duplicatesni tozalash; weekStart UQ |
| 20260915080000_idempotent_game_completion | resultJson; weekly duplicate countersni jamlash va user/week UQ |
| 20260915090000_atomic_daily_quota_timezone | quota timezone offset va range CHECK |
| 20260916090000_add_onboarding_profile | learner maqsad/daraja/uslub/referral/onboarding/first lesson |
| 20260917090000_add_app_tour_completion | app tour timestamp |
| 20260917170000_add_section_tour_progress | section tour JSON |
| 20260919090000_add_library_card_media | topic description; word imageUrl |
| 20260921160000_add_flashcard_game | FLASHCARD |
| 20260926090000_jlpt_rewards_and_user_word_equality | attempt coinsEarned; shaxsiy kartalarni save/SRSga backfill |
| 20260928120000_profile_cover | user coverUrl |
| 20260928150000_profile_gif_permission | GIF ruxsati flagi va o‘zgartirish tarixi jadvali |
| 20260930100000_play_subscriptions | PLAY source va play_subscriptions |
| 20261004090000_google_profile_pending | Google profil flagi; legacy placeholder username holatlarining backfilli |

`migration_lock.toml` provider `postgresql`. Ayrim oldingi o‘zgarishlar `prisma db push` bilan qo‘llangani sync migratsiyalar kommentariysida yozilgan; shu sabab ko‘p joyda `IF NOT EXISTS`/duplicate_object handling bor. Bu barcha migratsiyalarni qayta-qayta qo‘llash xavfsiz degani emas: ko‘plab keyingi ALTER/CREATE amallari idempotent emas va ularning qo‘llanishini Prisma migratsiya ledgeri boshqaradi.

## 9. Seed va JLPT yaratish/import oqimi — ✅

`seed.ts`: admin email/username/parolni muhitdan oladi, mavjud adminni email bilan tekshiradi, yo‘q bo‘lsa bcrypt hash va boshlang‘ich profil yaratadi. **17 badge** name UQ bo‘yicha upsert; **3 configuration** key UQ bo‘yicha upsert. Standart site nomi hali `VocabJP`. Seed `WORDS_REVIEWED` enumiga alohida badge kiritmagan.

`seed-jlpt-n5.ts`: N5 number=1 bo‘yicha 4 testni yaratadi yoki almashtiradi; bitta setga bog‘laydi. Kontent: MOJI_GOI 4 guruh/35 savol; BUNPOU 3 guruh/26 savol; DOKKAI 4 guruh/5 savol; CHOUKAI 4 guruh/12 savol; **jami 78 savol**. Listening uchun itemdagi `passage` bazaga `question.transcript` bo‘lib yoziladi. Hammasi `isPublished=true`. Seedning birinchi kommentariysi javob kaliti qo‘lda aniqlanganini aytadi; bu tekshiruv javoblarning til jihatidan barchasi to‘g‘ri ekanini tasdiqlamaydi.

```text
Gemini usuli ✅
generate.ts
  → prompts.ts + lib.ts
  → validateGroup (tuzilish/N5/bo‘shlik/takror)
  → verifyGroup (javob kalitisiz boshqa model yechadi)
  → jlpt-gen/out/*.json
  → report.ts
  → import.ts
  → jlpt_tests → groups → questions → choices

Bepul CSV usuli ✅
PROMPT-moji-goi.md yoki chat/skill
  → csv/*.csv
  → check-csv.ts
  → admin JLPT spreadsheet import
  → jlptAdmin.service.importRows (transaction)
  → jlpt_tests → groups → questions → choices
```

Generator N5 MOJI_GOI/BUNPOU/DOKKAI uchun yozilgan; CHOUKAI avtomatik generator shapeiga kirmaydi. 3 urinishda tekshiruvdan o‘tmagan guruh tashlanadi. Variantlarni kod joylashtiradi, ★ savolda javob fragment tartibidan olinadi. Generator bazaga yozmaydi; alohida import script N5 darajasiga yozadi va default draft holatda saqlaydi. `--publish` nashr qiladi, `--allow-short` kam savolli testni o‘tkazishga ruxsat beradi.

Lib API concurrency va timeout/backoffni boshqaradi; narxlar koddagi taxminiy token jadvalidan hisoblanadi. Budget tekshiruvi test tugagach amalga oshadi, shu sabab u aniq request-level xarajat to‘sig‘i emas. Tashqi API narxi yoki model mavjudligi auditda internet orqali tekshirilmadi va APIga so‘rov yuborilmadi.

### Bajarilgan mahalliy tekshiruvlar

`node --import tsx prisma/jlpt-gen/report.ts` — exit 0. To‘rt JSONda **41 savol**. Strukturaviy xato va fayllar orasida bir xil stem takrori topilmadi. BUNPOU-03: **13/17**, DOKKAI-03: **5/6**; ular oddiy importda skip qilinadi. Javob o‘rinlari jami 1→9, 2→10, 3→15, 4→7; report nomutanosiblikni bildiradi.

`node --import tsx prisma/jlpt-gen/check-csv.ts prisma/jlpt-gen/csv/MOJI_GOI-03.csv` — exit 0. **21/21 savol**, guruhlar **7/5/6/3**, tekshiruvlar o‘tdi. Javob o‘rinlari **5/6/6/4**. Bu avtomatik struktura tekshiruvi; mustaqil model orqali barcha javoblar qayta yechilgani haqidagi da’vo emas.

## 10. Minna no Nihongo datasetlari — ✅ barcha 32 fayl

JSON va CSVlarning hammasi parse qilindi; har darsning qator soni, tartibdagi asosiy `japaneseWord/hiragana/meaning` mosligi va CSVning ichki JSON ustunlari tekshirildi. **0 parse xatosi**, **0 asosiy CSV/JSON nomuvofiqligi**, **0 japaneseWord/meaning bo‘sh yozuv**. Hamma 799 JSON yozuvining `jlptLevel` qiymati N5. Darslar bo‘ylab 17 xil takror yozilish guruhi bor; bir so‘z keyingi darsda qaytishi mumkinligi uchun bu o‘z-o‘zidan xato deb belgilanmadi.

| Dars | JSON yozuv | CSV yozuv |
|---|---:|---:|
| 01 | 46 | 46 |
| 02 | 47 | 47 |
| 03 | 45 | 45 |
| 04 | 60 | 60 |
| 05 | 59 | 59 |
| 06 | 55 | 55 |
| 07 | 48 | 48 |
| 08 | 63 | 63 |
| 09 | 54 | 54 |
| 10 | 48 | 48 |
| 11 | 61 | 61 |
| 12 | 50 | 50 |
| 13 | 40 | 40 |
| 14 | 41 | 41 |
| 15 | 29 | 29 |
| 16 | 53 | 53 |
| **Jami** | **799** | **799** |

JSON camelCase, CSV snake_case header ishlatadi. CSVda yaponcha so‘z/o‘qilish/ma’no, POS, level, frequency, pitch, fe’l shakllari, misol/tarjima, synonyms/antonyms, nuance, kanjiInfo/additionalExamples/compounds ustunlari bor. JSONda fe’l bo‘lmagan ayrim darslar uchun conjugation maydonlari umuman bo‘lmasligi tabiiy; schema ularni nullable qiladi. Kontentning barcha yaponcha-o‘zbekcha tarjimalari yoki pitch-accentlari mustaqil lug‘atga solishtirilib tasdiqlanmadi.

## 11. Tarixiy SQL backup — ✅

[vocabjp_backup.sql](D:/loyiha/co/vocabjp_backup.sql:7) hajmi **9,590,513 byte**; header PostgreSQL va pg_dump versiyasini **16.14** deb bildiradi. Headerning o‘zida ishonchli export sanasi yo‘q. Hozirgi jonli bazaning snapshoti deb qarash mumkin emas.

Dump **18 biznes jadval + `_prisma_migrations` = 19 jadval**, **5 enum** va **2 migration ledger qatori** saqlaydi. Quyidagi sonlar faqat dumpdagi COPY bloklarini sanash orqali olindi, jonli baza sonlari emas:

| Jadval | Dump qatorlari |
|---|---:|
| users | 10 |
| profiles | 10 |
| auth_sessions | 18 |
| badges | 17 |
| books | 0 |
| topics | 51 |
| words | 10,120 |
| word_topics | 11,887 |
| saved_words / saved_books / saved_topics | har biri 0 |
| user_word_progress / user_word_notes | har biri 0 |
| game_sessions | 41 |
| league_logs | 18 |
| weekly_stats | 46 |
| user_badges | 11 |
| site_configurations | 3 |
| _prisma_migrations | 2 |

Hozirgi sxemadagi quyidagi **12 jadval dumpda yo‘q**: payment_requests, profile_gif_permission_changes, premium_grants, play_subscriptions, refresh_tokens, jlpt_exam_sets, jlpt_tests, jlpt_question_groups, jlpt_questions, jlpt_choices, jlpt_attempts, jlpt_attempt_answers.

Mavjud jadvallarda ham yangi Premium, onboarding, library ownership, media, result/review, topic sort va Google pending maydonlari yo‘q. `saved_topics` esa dumpda bor; bu migration history bilan mavjud tarixi allaqachon farqlanganini ko‘rsatadi. Restore strategiyasida eski dumpni zamonaviy schema bilan bir xil deb qabul qilib bo‘lmaydi.

## 12. Aniqlangan tafovut va xavflar

### 12.1. Muhim: SavedTopic yaratish migratsiyasi yo‘q

**Statik tasdiqlangan.** 30 schema modelga qarshi migration fayllarida faqat **29 CREATE TABLE** bor. `saved_topics` uchun CREATE TABLE yoki uning PK/FKlarini yaratadigan birorta migration topilmadi. Ammo [performance_indexes/migration.sql:25](D:/loyiha/co/apps/backend/prisma/migrations/20260806200000_performance_indexes/migration.sql:25) shu jadvalda indeks yaratadi. Mutlaqo bo‘sh bazaga faqat repodagi migrate deploy ketma-ketligi qo‘llansa, mavjud bo‘lmagan saved_topicsga index yaratish amali muvaffaqiyatsiz bo‘ladi. Jonli DBda shu jadval bo‘lishi mumkin; backup ham bunga dalil. Migration rejimini real DBda sinash bajarilmadi.

### 12.2. JLPT kontent almashtirilishi tarixiy javoblarni o‘chiradi

**Statik tasdiqlangan.** [import.ts:44](D:/loyiha/co/apps/backend/prisma/jlpt-gen/import.ts:44), [seed-jlpt-n5.ts:475](D:/loyiha/co/apps/backend/prisma/seed-jlpt-n5.ts:475) va [jlptAdmin.service.ts:287](D:/loyiha/co/apps/backend/src/services/jlptAdmin.service.ts:287) testning eski question grouplarini o‘chiradi. Group→Question→AttemptAnswer FKlari Cascade ([schema.prisma:837](D:/loyiha/co/apps/backend/prisma/schema.prisma:837)). Test va attempt row saqlanib, uning eski javoblari yo‘qolishi mumkin; eski review yangi kontentga ulanib qoladi. Admin import transactionda, ammo tarixni saqlash/versionlash yo‘q.

### 12.3. CLI JLPT import va seed almashtirish bir transaction emas

**Statik tasdiqlangan.** CLI import/seed avval guruhlarni o‘chiradi, keyin testni update/create va guruhlarni ketma-ket create qiladi. Shu oralig‘ida xato chiqsa, test bo‘sh yoki qisman qayta yozilgan qolishi mumkin. Manbalar yuqoridagi writer funksiyalari. Admin spreadsheet importning transaction himoyasi bu CLI scriptlarga avtomatik tatbiq etilmaydi.

Shuningdek [jlptAdmin.service.ts:223](D:/loyiha/co/apps/backend/src/services/jlptAdmin.service.ts:223) savolni tahrirlashda avval choicelarni o‘chiradi, keyingi update bilan qayta yaratadi; u ham bir umumiy transaction bilan o‘ralmagan.

### 12.4. Seed qayta ishlatilganda konfiguratsiyalarni standartga qaytaradi

**Statik tasdiqlangan.** [seed.ts:201](D:/loyiha/co/apps/backend/prisma/seed.ts:201)dagi default configlar [seed.ts:210](D:/loyiha/co/apps/backend/prisma/seed.ts:210)da `update: { value: config.value }` bilan upsert qilinadi. Demak qayta seed mavjud `site_name` va `max_daily_games`ni standartga, DBdagi `gemini_api_key`ni esa bo‘sh qiymatga qaytaradi. ENV fallback mavjud bo‘lsa AI ishlab turishi mumkin; DB konfiguratsiyasiga tayanadigan holatga ta’sir qiladi.

### 12.5. Seedda admin paroli uchun koddagi tayyor fallback bor

**Statik tasdiqlangan.** [seed.ts:12](D:/loyiha/co/apps/backend/prisma/seed.ts:12) `ADMIN_PASSWORD` bo‘lmasa tayyor matnli standart parolga tushadi. Qiymat bu hisobotda qayta yozilmadi. ENV berilmagan yangi deployda admin shu oldindan ma’lum fallback bilan yaratilishi mumkin.

### 12.6. JLPT source metadata seed izohlariga mos emas

**Statik tasdiqlangan.** [seed-jlpt-n5.ts:118](D:/loyiha/co/apps/backend/prisma/seed-jlpt-n5.ts:118) BUNPOU gaplari ilova uchun yozilganini bildiradi. Biroq [seed-jlpt-n5.ts:481](D:/loyiha/co/apps/backend/prisma/seed-jlpt-n5.ts:481) writeri hamma sectionni `OFFICIAL_SAMPLE` deb yozadi. ORIGINAL/OFFICIAL_SAMPLE metadata farqi yo‘qoladi. Bu xulosa manba kommentariysi va yozish kodining nomuvofiqligiga oid; tashqi copyright yoki rasmiy javob kaliti auditi bajarilmadi.

### 12.7. Ayrim invariantlar faqat ilova logikasida

**Sxema bo‘yicha kuzatuv.** PaymentRequest.grantIdda FK yo‘q; GameSession.wordIds[] elementlarida Word FK yo‘q; JLPT attemptda aynan test/set bittasi sharti uchun CHECK yo‘q; chosen uchun choice FK yo‘q; exactly one correct choice yoki 4 variant uchun constraint yo‘q; savol raqami UQ faqat group ichida. SRS level va ko‘plab counter/points uchun nonnegative/range CHECK yo‘q. Bular har biri alohida tasdiqlangan nosozlik degani emas, DB darajasidagi kafolat chegarasi.

`startAttempt` avval findFirst, keyin create qiladi ([jlpt.service.ts:474](D:/loyiha/co/apps/backend/src/services/jlpt.service.ts:474)); user/target IN_PROGRESS UQ bo‘lmagani sabab parallel startlar takror urinish yaratishi ehtimoli bor. Bu race statik ehtimol, concurrency reproduksiyasi bajarilmadi.

### 12.8. Saqlangan generator to‘plami qisman to‘liq

**Mahalliy tekshiruv bilan tasdiqlangan.** BUNPOU-03 va DOKKAI-03 kutilgan savol soniga yetmaydi; CLI default import ularni skip qiladi. Report javob o‘rinlarining jami nomutanosibligini ham qayd etdi. MOJI_GOI-03 CSV esa strukturaviy tekshiruvdan to‘liq o‘tdi.

### 12.9. Migration va Prisma sxemasidagi qo‘shimcha tafovutlar

Migration-only partial indexlar [user_created_library/migration.sql:47](D:/loyiha/co/apps/backend/prisma/migrations/20260803000000_user_created_library/migration.sql:47) va [performance_indexes/migration.sql:48](D:/loyiha/co/apps/backend/prisma/migrations/20260806200000_performance_indexes/migration.sql:48)da. Kvota range CHECK [atomic_daily_quota_timezone/migration.sql:10](D:/loyiha/co/apps/backend/prisma/migrations/20260915090000_atomic_daily_quota_timezone/migration.sql:10)da. Prisma sxema bu SQL xususiyatlarini to‘liq tasvirlamaydi; schema faylining o‘zi butun physical DB ta’rifi emas.

### 12.10. Eski backup hozirgi model bilan bir xil emas

**Dump tuzilmasi bilan tasdiqlangan.** 19 dump jadvali va 5 enum hozirgi 30 biznes model/13 enumdan farq qiladi. Eski backupga qarab billing, JLPT yoki hozirgi user progress qamrovi mavjud degan xulosa chiqarib bo‘lmaydi. Backup restore yoki migrate amali auditda bajarilmadi.

## 13. O‘rganilgan manbalar qamrovi

- ✅ `apps/backend/prisma/schema.prisma` — to‘liq model/enum/scalar/constraint/relation inventari.
- ✅ `apps/backend/prisma/migrations/*/migration.sql` — barcha 26 fayl; yuqorida har biri alohida sanaldi.
- ✅ `apps/backend/prisma/migrations/migration_lock.toml`.
- ✅ `apps/backend/prisma/seed.ts`, `seed-jlpt-n5.ts` — yozish oqimi va saqlangan seed kontenti.
- ✅ `apps/backend/prisma/jlpt-gen/{generate,prompts,lib,validate,verify,import,report,check-csv}.ts` — barcha 8 script.
- ✅ `apps/backend/prisma/jlpt-gen/README.md`, `PROMPT-moji-goi.md`, `csv/README.txt`.
- ✅ `apps/backend/prisma/jlpt-gen/csv/MOJI_GOI-03.csv` — o‘qildi va mahalliy tekshiruv bajarildi.
- ✅ `apps/backend/prisma/jlpt-gen/out/{BUNPOU-02,BUNPOU-03,DOKKAI-02,DOKKAI-03}.json` — barcha payloadlar parse va validator orqali tekshirildi.
- ✅ `data/minna-no-nihongo/lesson-01…16.{json,csv}` — barcha 32 fayl parse, core moslik va ichki JSON tekshiruvi.
- ✅ `vocabjp_backup.sql` — DDL/enum/table/column/FK/index metama’lumotlari va COPY blok qator sonlari; shaxsiy yozuvlar hisobotdan chiqarilgan.
- ✅ `apps/backend/src/lib/prisma.ts`, `apps/backend/package.json` — DB ulanish va buyruqlar.
- ✅ `learningPool.service.ts`, `jlpt.service.ts`ning DB write/attempt/score qismlari, `jlptAdmin.service.ts`, `jlptAdmin.controller.ts`ning spreadsheet qismi, `cleanup.job.ts`, `leagueReset.job.ts`; qolgan service/controller/middlewarelar DB model foydalanish xaritasi orqali tekshirildi.

Qamrov: 46 Prisma katalog fayli + 32 dataset + 1 dump, shuningdek tegishli backend ulanish/DB ishlatish manbalari. Bu audit ilova kodini yoki ma’lumotlar bazasini o‘zgartirmadi; faqat ushbu Markdown hisobot yaratildi.
