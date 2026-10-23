# EduJP backend — o‘rganilgan tuzilma va bog‘lanishlar

Sana: 2026-10-07. Qamrov: `apps/backend/src`, testlar, konfiguratsiyalar va backend yordamchi skriptlari. Prisma sxemasi, migratsiyalar va `prisma/jlpt-gen` alohida baza hisobotiga tegishli. ✅ belgisi kod o‘qilib, vazifasi va bog‘lanishi kuzatilganini bildiradi; productionda barcha oqimlar ishlayotganini bildirmaydi.

Ilova kodi o‘zgartirilmadi. Production server, haqiqiy baza, Telegram, Google Play, Gemini yoki TTS xizmatlariga amallar yuborilmadi. `.env` maxfiy qiymatlari hisobotga chiqarilmadi. Deployment/seed/check_users/testdb skriptlari faqat o‘qildi.

## ✅ Backend daraxti

```text
apps/backend/ ✅
├── package.json / tsconfig.json / vitest.config.ts / .env.example ✅
├── src/ ✅
│   ├── index.ts ✅ — HTTP server, cron va botlarni ishga tushirish
│   ├── app.ts ✅ — Express, xavfsizlik, CORS, marshrutlar, xatolar
│   ├── controllers/ ✅ — 11 ta: HTTP kirish/chiqish va validatsiya
│   ├── routes/ ✅ — 13 ta: 122 ta route deklaratsiyasi
│   ├── middleware/ ✅ — 6 ta: JWT, admin, premium, limit, maintenance, error
│   ├── services/ ✅ — 22 ta biznes xizmat va ularning testlari
│   ├── utils/ ✅ — javob tekshirish, MIXED planner 4 versiya, scoring
│   ├── jobs/ ✅ — leagueReset va cleanup
│   └── lib/prisma.ts ✅ — yagona Prisma klient
├── tests/mobile-game-answer-stats.test.ts ✅
├── deploy.sh / update-server.sh ✅
├── check_users.js / testdb.js ✅
├── seed-json.js / seed-topic-1.js / seed-book-lesson.js ✅
├── generate-vocab.js / core-50.json ✅
└── prisma/ → alohida ma’lumotlar bazasi auditida
```

## ✅ Asosiy oqim

```mermaid
flowchart LR
  C[Frontend / Expo] --> A[Express app]
  A --> M[Auth / limits / premium / maintenance]
  M --> R[Routes]
  R --> H[Controllers: validation]
  H --> S[Services: biznes qoidalari]
  S --> P[Prisma singleton]
  P --> DB[(PostgreSQL)]
  S --> F[uploads: profile / library / JLPT]
  S --> G[Google identity / Play]
  S --> AI[Gemini SSE]
  S --> TTS[Microsoft Edge TTS]
  B[Telegram bots] --> S
  J[Cron: liga / cleanup / Play sync] --> S
```

`src/index.ts` haqiqiy entrypoint: dotenv va async error patch, port 4000, productionda 127.0.0.1, boshqa muhitda 0.0.0.0; SIGTERM/SIGINT serverni yopadi. `app.ts` middleware tartibi: Helmet → CORS → compression → cookie-parser → 10 MB JSON/form → development Morgan → umumiy IP limit → maintenance → route → 404 → error handler. Production trust proxy odatda 1. CORS `FRONTEND_URL`, Capacitor, localhost va ngrok tunnel originlarini qabul qiladi; tunnel istisnosi productionda ham faol (`src/app.ts:42`, `:90`, `:125`, `:131`, `:138`).

`src/lib/prisma.ts` developmentda global singleton; development loglarida query/error/warn, productionda error. Socket.io yoki Redis ish navbati yo‘q; AI chat SSE orqali oqadi.

Auth middleware JWTdagi rolga ko‘r-ko‘rona ishonmaydi: har requestda User borligi va hozirgi rol DBdan qayta o‘qiladi. `optionalAuth` invalid JWTni public caller sifatida davom ettiradi. `requireAdmin` shu DB roli bilan 403 beradi; `requirePremium` expiryga qarab effective tierni tekshiradi. Maintenance konfiguratsiyasi 5 soniyali cache; admin config yozishi cache’ni invalid qiladi, auth/admin/health/public-config ochiq qoladi, boshqa oddiy requestlar 503 va Retry-After oladi; DBdagi vaqtinchalik xatoda gate ochiq qoladi. Rate limiter productionda auth 20/15 min, polling 400/15 min, refresh 100/15 min; utility/profile route limitlari alohida. Bu limitlar process memoryda, Redisga ulanmagan.

## ✅ HTTP bo‘limlari

Quyidagi hisob bitta method/path deklaratsiyasini bitta handler deb oladi. 13 routerdagi 122 handlerga `app.ts:158` dagi leaderboard qo‘shilib **123 ta explicit handler** chiqadi. `/api/jlpt-media` qo‘shimcha static mount bo‘lib, bu hisobga qo‘shilmagan.

| Prefix | Soni | Xizmatlar / vazifa | Kirish |
|---|---:|---|---|
| `/api/auth` | 19 | Register/login/refresh/logout/me, Google, telefon bot oqimi, parol/username, onboarding/tour | Public va JWT aralash |
| `/api` vocabulary | 24 | Rasmiy kitob/mavzu/so‘z CRUD, saqlash, note, progress/badge | O‘qish optional auth; yozish admin yoki JWT |
| `/api/games` | 2 | Session yaratish va submit | JWT; SHOOTER faqat admin |
| `/api/library` | 16 | Shaxsiy kitob/mavzu/so‘z, topic+words transaction, card media | JWT va ownership; share/media premium |
| `/api/community` | 3 | Mualliflar, public profil, public topic words | Optional auth |
| `/api/profile` | 4 | Design access, media o‘qish, avatar/cover upload/delete | Media public; mutation JWT |
| `/api/premium` | 7 | Plan, entitlement, history/payments, checkout, Play account/verify | Plans public; qolgan JWT |
| `/api/admin` asosiy | 16 | Bulk upload, users/role, premium grant, to‘lov review, config/stats | JWT + admin |
| `/api/admin` GIF | 2 | GIF ruxsati va audit tarixi | JWT + admin |
| `/api/jlpt` | 10 | Level/test/set ma’lumoti, paper, attempt/autosave/finish/review | Info public; attempt/paper premium |
| `/api/admin/jlpt` | 13 | Test/group/question CRUD, CSV import, media upload | JWT + admin |
| `/api` utility | 5 | AI chat, TTS/dialogue/voices, public config | Aralash |
| `/api/health` | 1 | DB `SELECT 1`: 200 yoki 503 | Public |
| `/api/leaderboard` | 1 | Haftalik reyting | Public |

## ✅ Funksiyalar va xizmatlarning bog‘liqligi

| Xizmat | Muhim funksiyalar | Bog‘liqlik va yon ta’sir |
|---|---|---|
| auth | `registerUser`, `loginUser`, `refreshTokens`, `issueTokens`, `getMe`, `googleAuth`, `googleLoginOnlyService`, `setPasswordService`, `changePasswordService`, `setUsernameService`, phone start/status/check | User/Profile/RefreshToken/AuthSession, bcrypt, JWT, GoogleIdentity, streak va entitlement |
| googleIdentity | `verifyGoogleIdentity` | Google ID token audience yoki access token tokenInfo/userinfo tekshiruvi; verified email va subject mosligi |
| bot | Telegram start/contact/username/password oqimi | Phone AuthSession, User/Profile yaratish; polling primary PM2 instance; xabarlarni imkon boricha tozalash |
| onboarding | `saveOnboarding`, `getFirstLesson`, `completeFirstLesson`, app/section tour funksiyalari | Profile sozlamalari, rasmiy Word, SavedWord va UserWordProgress |
| vocabulary | Book/Topic/Word CRUD, `toggleSaveWord/Book/Topic`, saved list, `getUserProgress`, `getUserBadges`, `upsertWordNote` | Rasmiy katalog; WordTopic tartibi, SavedWord/Book/Topic, WordNote, quota, learningPool |
| library | MyBook/MyTopic/MyWord CRUD, `createMyTopicWithWords`, `addWordToMyTopic`, `getMyLibrarySummary` | Author ownership, premium share, topic/word/save limit; transactionda avtomatik save/progress |
| community | `listPublicAuthors`, `listPopularAuthors`, `getPublicProfile`, `getPublicTopicWords` | Faqat public mavzular; popular saved-topic agregati; email/telefon/role yashiriladi |
| learningPool | `getLearningWordIds`, `ensureLearningProgress` | SavedWord ∪ o‘zining user-created Word ∪ SavedTopic words ∪ SavedBook words; progress yetishmasa yaratadi |
| game-access | `assertGameAccess` | SHOOTER uchun DBdagi haqiqiy admin roli; generate va submitda bir xil tekshiruv |
| game | `generateSession`, `submitSession`, `mixedPlanForSession`, `updateWeeklyStats`, `evaluateBadges`, `getLeaderboard` | Learning pool, quota, DB reference answer, planner/scoring, SRS, Profile/WeeklyStat/Badge/GameSession |
| answerCheck | `normaliseAnswer`, `acceptedAnswers`, `isAnswerCorrect` | NFKC/kana normalizatsiyasi, ma’no alternativlari; reference answerdan aniq baholash |
| mixedPlan | `buildMixedPlan`, `buildReviewPlan`, `askedWordIds` | Deterministic seed/roundlar; legacy/v2/v3 eski sessionlar uchun; hozirgi version 4 |
| mixedScoring | `scoreMixedRecall` | Faqat TEST/WRITE roundlar; roundIndex, sessiondagi word va DB answer tekshiriladi |
| entitlement | `effectiveTier`, `getLimits`, `getEntitlements`, consumeGame/Chat/TtsQuota, assertCanSave/Create/Add/Share, grant/revoke/expire | SiteConfiguration, Profile daily counters, PostgreSQL FOR UPDATE, PremiumGrant va User tier |
| streak | `syncStreakAndDailyCounts`, `updateStreakOnLogin` | Timezonega mos kun o‘zgarishi, streak va daily counters |
| payment | `createCheckout`, token lookup, awaiting/attachReceipt, `approvePayment`, `rejectPayment`, history/expiry | PaymentRequest state machine, narx snapshot, PremiumGrant; approval transaction va idempotency |
| paymentBot | Telegram start/receipt/admin callbacks, `notifyApproved` | Payment service; receipt Telegram file ID; adminlar tasdiqlaydi/rad etadi |
| playSubscription | `syncPlayPurchase`, `syncUserPlaySubscriptions`, `syncAllPlaySubscriptions`, `playAccountId` | Google Android Publisher, account binding, PlaySubscription, PremiumGrant, acknowledgement |
| jlpt | test/set/paper/info, `startAttempt`, `saveAnswers`, `finishAttempt`, `getAttempt`, `getReview`, `buildScoringSections`, `isPass` | Question/Choice/Attempt/Answer; server marking, coin/profile/weekly/badge transaction |
| jlptAdmin | Test/group/question CRUD, `importRows` | JLPT kontentni boshqarish; CSV import test guruhlarini transactionda almashtiradi |
| admin | `parseSpreadsheet`, `bulkUploadWords`, `bulkUploadBookWords`, users/roles, config CRUD, stats/onboarding analytics | XLSX/CSV, WordTopic, User, SiteConfiguration; premium/payment xizmatlari controller orqali |
| gemini | `resolveGeminiApiKey/Model`, `buildLearnerContext`, `streamChat` | SiteConfiguration → env fallback, progress konteksti, Gemini stream/SSE |
| tts | `synthesise`, `segmentByLanguage`, `synthesiseDialogue`, `getJapaneseVoices` | MsEdge TTS, MP3, 24 soat/500 entry in-memory cache; JA/UZ segmentlar |
| profile-image | `profileMediaPath`, `encodeProfileImage/Gif`, `changeProfileImage`, `removeOwnedProfileImage` | Sharp, uploads, User row lock; DB/fayl replace rollback/old unlink |
| profile-gif | `setProfileGifPermission`, `profileGifHistory` | Admin ruxsati, audit record; revoke qilinganda lokal GIF olib tashlanadi |
| leagueReset | `getLeagueWeekBounds`, `buildLeagueDecisions`, `processLeagueReset`, register | Oldingi UTC hafta snapshot, coin+2×XP score, liga ko‘tarish/tushirish, unique week log |
| cleanup | `runCleanup`, register | Expired/revoked tokens, auth/game sessions, premium/checkout expiry; hourly Play sync |

## ✅ Muhim biznes qoidalari

**Auth.** bcrypt 12; access token odatda 15 daqiqa, refresh 7 kun. Refresh DBda SHA256 hash, `jti` randomUUID, rotation 60 soniya grace. Login email, username yoki telefon orqali. Google ID token audience va access token tokenInfo/userinfo subject tekshiriladi; tasdiqlangan email majburiy. Email orqali avtomatik bog‘lash Gmail yoki Google hosted-domain hisobiga cheklangan. Google onboardingda tasodifiy username va pending profil flag bor. Parolni almashtirish user row lock bilan, boshqa refresh sessiyalar revoke bo‘ladi.

**Telefon.** Faqat +998 va 12 raqam formati; start token random 32 byte, 5 daqiqa. Telegram kontakt o‘z user_idsi bilan mos bo‘lishi shart. Ro‘yxatdan o‘tishda username/parol tanlanadi, session 15 daqiqagacha uzayadi. Bor telefon uchun bot parol orqali login qilishni ko‘rsatadi; mavjud hisobni passwordless kirgizmaydi. VERIFIED status token beradi va AuthSession o‘chadi.

**Kutubxona va lug‘at.** Rasmiy Book/Topic `authorId=null`, rasmiy Word `isUserCreated=false`. Shaxsiy CRUD author ownershipni tekshiradi. O‘zgarishdagi word/topic save bilan SRS progress ham yaratiladi. Kitobni unsave qilish o‘sha kitobdan alohida SavedWord sifatida saqlangan so‘zlarni o‘chirmaydi. Shaxsiy kitob o‘chirilganda mavzularning bookIdsi null bo‘ladi; mavzu o‘chirish faqat unga yolg‘iz bog‘langan o‘z user-created so‘zlarini tozalaydi.

**O‘yin.** 7 tur: FLASHCARD, TEST, MATCH, WRITE, SHOOTER, BLOCKS, MIXED. SHOOTER admin-only. Session 30 daqiqa; odatda 200 so‘z maksimal, FLASHCARD 30, MIXED pool 20 va 20 round. Due-only review kunlik game quota sarflamaydi; bir xil ochiq review qayta ishlatiladi. Ordinary non-flashcard kamida 4 so‘z; reviewda oz so‘z bo‘lsa distractor yordamchi so‘zlar grading pooliga kirmaydi.

Submit ownership, expiry/completed, accessni tekshiradi. Noma’lum word IDlar hisobga olinmaydi; javob DB referencega ko‘ra baholanadi. Bir so‘zga takror javoblarda barchasi to‘g‘ri bo‘lishi kerak. MIXED MATCH hech qachon score/SRS bermaydi; TEST/WRITE roundlar beradi. Sessionni conditional claim + resultJSON + profile/weekly/progress/badge bitta transactionda: aynan shu sessionni qayta submit qilish ikkinchi reward bermaydi (`game.service.ts:449`).

**SRS/reward.** TEST/WRITE/MIXED recall SRSni o‘zgartiradi; FLASHCARD/MATCH/SHOOTER/BLOCKS o‘zgartirmaydi. Har 3 to‘g‘ri recall level oshadi; 1–5 level interval 10 daqiqa, 1/3/7/14 kun. Xato levelni 1ga kamaytiradi, XP reset, due 10 daqiqa. Profile XP faqat SHOOTER/BLOCKSda 5/fully-correct unique word; o‘yinlar coin bermaydi. JLPT correct point uchun 2 coin. Badge streak/save/game/perfect/master/coin/review mezonlari bilan.

**Entitlement.** Quyidagilar default, admin konfiguratsiyasi almashtirishi mumkin (`entitlement.service.ts:53`). Limit buzilishi HTTP 402. Daily game/chat/TTS sarfi profilni FOR UPDATE lock qilgan transactionda; kun/tz almashganda uch counter birga reset. Timezone offset ±840 daqiqa chegaralanadi. Static saved/topic/word count tekshiruvlari transactiondan tashqarida.

| Limit | FREE | PREMIUM |
|---|---:|---:|
| Kunlik game | 5 | Cheksiz |
| Kunlik AI xabar | 10 | 100 |
| Mavzular | 3 | 30 |
| Mavzudagi so‘zlar | 50 | 200 |
| SavedWord | 500 | Cheksiz |
| Kunlik TTS | 50 | Cheksiz |
| Public share | Yo‘q | Bor |

**Premium/to‘lov.** Monthly 1 oy/yearly 12 oy/lifetime 0 oy. Grant ledger paid vaqtni joriy expiryga qo‘shadi; lifetime qisqartirilmaydi. Expired tier darhol FREE sifatida hisoblanadi. Telegram checkout 60 daqiqa, random token, price snapshot; PENDING → AWAITING_RECEIPT → SUBMITTED → APPROVED/REJECTED yoki EXPIRED. Approval conditional status va unique external grant ID bilan bir marta. Koddagi Payme/Click nomlariga qaramay ularning real webhook oqimi yo‘q.

Google Play package `uz.edujp.app`, product `edujp_premium`, monthly/yearly base plan. Google xizmat hisobidan verification: product/status/expiry va sha256 user obfuscated account binding. Purchase token hash ownership tekshiriladi; sync uchun token DBda saqlanadi. Acknowledge qilinadi, muvaffaqiyatsizlik keyingi syncga qoladi. Premium/me stale bo‘lsa 15 daqiqadan keyin sync; barcha Play subscriptionlar har soatda.

**JLPT.** Public info va premium paper/attempt; premium middleware admin rolini avtomatik exempt qilmaydi. Answer identity/choice tekshiriladi; autosave vaqt tugaganda yozmaydi. Finish row lock bilan idempotent va yakuniy javob snapshotini transactionda saqlaydi. Raw point yig‘indisi va sectionlar, N1–N5 overall threshold hamda 19/60 section floor; rasmiy IRT-scaled JLPT emas. Coin, weekly va badge shu transactionda beriladi. Admin import CSV/XLSX question group/choice kontentini boshqaradi.

**AI/TTS.** Gemini key/model DB override, key bo‘lmasa env; default `gemini-2.5-flash-lite`, output 512 token, 20 xabargacha tarix, so‘nggi 12 progress va 6 zaif so‘z konteksti, Uzbek tutor prompt. SSE chunk/DONE/error; user 30 request/15 min va daily quota. TTS key talab qilmaydi, JA ovozlar va Uzbek Madina dialogue segmentlari, 400 belgigacha service sanitize. Anonymous TTS daily user quota sarflamaydi, IP limiter bor.

**Media.** Avatar/cover JPG/PNG/WebP sharp bilan qayta kodlanadi; kirish 5 MB/16 MP, chiqish WebP 512×512 yoki 1440×600. Premium upload; delete premium tugagandan keyin ham mumkin. GIF alohida admin ruxsati: 4 MB, 60 frame, 8 soniya, jami 24 MP, avatar 384×384/cover 960×400. Useriga 20 upload/soat va bir processda 2 concurrent slot. Path ownership, magic-format validation, row lock va fayl cleanup bor. Library/JLPT uploadlari alohida route/controllerlarda.

**Cron.** League reset dushanba 00:00 UTC (Moscow 03:00): BRONZE → SILVER → GOLD → PLATINUM → DIAMOND, min 5 a’zo, top/bottom 20%, teng score chegarada ajratilmaydi. Cleanup har kuni 03:15 UTC (Moscow 06:15): tokens/auth expiry, 30 kundan eski games, premium/payments. Play sync har soat UTC minute 0.

## Kodda aniqlangan, tuzatilmagan masalalar

Bu bo‘lim foydalanuvchi so‘ragan o‘rganish natijasi. Production exploitation yoki haqiqiy DB tajribasi o‘tkazilmagan. Quyidagi holatlar kod oqimida kuzatilgan; MIXED pure funksiyada alohida qayta ishlab ko‘rilgan.

| Masala | Dalil | Natija / tekshiruv chegarasi |
|---|---|---|
| Revoke bo‘lgan refresh token yana qabul qilinishi mumkin | `auth.service.ts:304` storeda yo‘q tokenni legacy deb qabul qiladi; `cleanup.job.ts:23` revoked tokenni 24 soatdan keyin o‘chiradi; JWT 7 kun | Cleanupdan keyin hali valid revoked refresh yangi tokenlarga almashtirilishi mumkin. Grace `auth.service.ts:314` revoke sababini ajratmaydi: logout/password revoke ham 60 soniya davomida access olishi mumkin. Static tasdiqlangan; real login testi qilinmagan |
| Web MIXED roundIndex yo‘qoladi | `apps/frontend/hooks/useGameSubmit.ts:28`; backend `utils/mixedScoring.ts:26`; review `utils/mixedPlan.ts:205`; persistence `game.service.ts:604` | MATCHda qatnashgan so‘zning indicesiz recall javobi tashlab ketiladi: scoreda xato, ammo shu so‘zga tanlangan javob qolmasa SRS update ham bo‘lmaydi. Pure 3-so‘z review: to‘g‘ri tagged answers 100%, indicesiz 0%, matched so‘zlar progressi saqlanmaydi. Expo to‘liq payload saqlaydi |
| JLPT finish deadline’ni tekshirmaydi | `jlpt.service.ts:518` autosave deadline; `:570` finish boshlanishi; `:618` finalAnswers upsert | Vaqt tugaganidan keyin final snapshotdagi yangi/o‘zgargan javoblar qabul qilinadi; UI timer server enforcement o‘rnini bosmaydi. Static, haqiqiy DBda sinov yo‘q |
| Leaderboard boshqa formula bo‘yicha sort | `game.service.ts:997` coins desc, XP desc; `:1013` display score coin+2×XP | Coin 1/XP0 odam coin0/XP10 odamdan tepada chiqishi mumkin, score 1<20. 100 ta limit ham noto‘g‘ri sortdan keyin; league reset combined score ishlatadi |
| Question update atomik emas | `jlptAdmin.service.ts:223` choice delete; keyingi question update | Update muvaffaqiyatsiz bo‘lsa eski choices allaqachon o‘chgan bo‘ladi; transaction yo‘q |
| Rasmiy bulk import personal wordni dedup qiladi | `admin.service.ts:225` candidate lookupda `isUserCreated:false` yo‘q | Bir xil Japanese word user-librarydan tanlanib rasmiy mavzuga link bo‘lishi mumkin; rasmiy word filtri sabab lug‘atda ko‘rinmasligi mumkin. Bitta file yangi dubllar mapga qo‘shilmaydi |
| Eski update script entrypoint noto‘g‘ri | `update-server.sh:86`, `:100`, `:107`; `package.json:7`; `index.ts` | tsc --noEmitdan keyin `ts-node src/app.ts`; ts-node package dependency emas, app.ts listen qilmaydi. Normal package/deploy.sh `dist/index.js`ni ishlatadi |
| Update script envni loglaydi | `update-server.sh:71` PASSWORD/SECRET/KEY nomlarini filtrlab .envni chiqaradi | DATABASE_URL satri filterdan o‘tadi va ichida DB credential bo‘lishi mumkin. Hech qanday secret qiymati bu hisobotga ko‘chirilmagan |
| Ayrim invalid inputlar 500 bo‘ladi | `vocabulary.controller.ts:79`, `:250`, `jlpt.controller.ts:94`, `:144`, `:160`; `error.middleware.ts:27` | Zod `.parse` throw; global error handler ZodErrorni 400ga tarjima qilmaydi. CRUDdagi ayrim safeParse validatsiyalari bundan mustasno |
| Static quota concurrent overshoot xavfi | `entitlement.service.ts:480`, `:498`, `:514` | Count/read va create/save bitta lockli transactionda emas; parallel so‘rov count limitdan oshishi mumkin. Concurrency real DBda sinov qilinmagan |
| Answer drift testi eski mobile pathga bog‘langan | `utils/answerCheck.test.ts:115` | `apps/mobile/src/utils/answerCheck.ts` yo‘q; hozir Expo boshqa joyda. Test shu ENOENT sabab yiqiladi |

## ✅ Yangi tekshiruv natijalari

1. `pnpm exec tsc --noEmit` — **PASS, exit 0**, TypeScript xatosi yo‘q.
2. `pnpm exec vitest run --exclude src/services/entitlement.quota.integration.test.ts --exclude src/services/vocabulary.saved.test.ts` — **18 file PASS, 1 file FAIL; 132/133 test PASS**. Bitta fail eski `apps/mobile` pathi sabab yuqoridagi ENOENT. 120.49 soniya. Pure/mocked auth/game/access/quota/payment/JLPT/library/league/util testlar bajarildi. Profile HTTP testi mocked DB va vaqtinchalik media fayllari bilan bajarildi; botlar/tashqi xizmatlar ishga tushirilmadi.
3. MIXED pure `buildReviewPlan` + `scoreMixedRecall` — MATCH/TEST/TEST/TEST review uchun barcha to‘g‘ri javoblar `roundIndex` bilan 3/3 (100%), shu payload indicesiz 0/3 (0%).
4. Haqiqiy DBga tegadigan `entitlement.quota.integration.test.ts` va `vocabulary.saved.test.ts` **faqat o‘qildi, ishga tushirilmadi**. Shu sabab real migratsiya/schema, transactionlar, production config, Google/Telegram/Gemini/TTS networking ishlashi bu audit bilan tasdiqlanmaydi.

## ✅ Yordamchi skriptlar

`deploy.sh` archive/install/Docker/.env/migrate/seed/build/PM2 ketma-ketligi; `.env` bo‘lsa saqlaydi, bo‘lmasa envdan DB/admin ma’lumotlari va random JWT secret yaratadi. `update-server.sh` eski remote update/hard reset/migrate/PM2 yo‘li va yuqorida aytilgan nomuvofiqliklar. `check_users.js` userlarni DBdan tekshirish; `testdb.js` test ulanishi. Bu to‘rttasi bajarilmadi.

`seed-json.js`, `seed-topic-1.js` JSONdan word/topic kontent kiritadi; `seed-book-lesson.js` official book/topicni topadi/yasaydi, official word dedup va WordTopic sortOrderni fayldagi tartibga keltiradi. `generate-vocab.js` Gemini bilan topic/batch generation, progress fayli, JSON parsing/word linking va 8-soniyali throttle; kredit/baza o‘zgartiradi, shu sabab bajarilmadi. `core-50.json` nomiga qaramay joriy faylda **bitta Word obyekti**: Japanese/hiragana/meaning, examples, verb forms, synonyms/antonyms, kanji/compounds/homonyms/topic metadata. Bu import/generation yordamchi kontent.

## ✅ O‘qilgan fayllar inventari

Quyidagi ro‘yxat source/config/helper/test fayllari uchun. `node_modules`, `dist`, `.env` maxfiy qiymatlari va alohida agentdagi `prisma/` bunga kiritilmagan. Test oldidagi ✅ o‘qilganini bildiradi; ishga tushirish holati yuqorida alohida berilgan.

- ✅ `apps/backend/.env.example`
- ✅ `apps/backend/check_users.js`
- ✅ `apps/backend/core-50.json`
- ✅ `apps/backend/deploy.sh`
- ✅ `apps/backend/generate-vocab.js`
- ✅ `apps/backend/package.json`
- ✅ `apps/backend/seed-book-lesson.js`
- ✅ `apps/backend/seed-json.js`
- ✅ `apps/backend/seed-topic-1.js`
- ✅ `apps/backend/src/app.ts`
- ✅ `apps/backend/src/controllers/admin.controller.ts`
- ✅ `apps/backend/src/controllers/auth.controller.ts`
- ✅ `apps/backend/src/controllers/community.controller.ts`
- ✅ `apps/backend/src/controllers/game.controller.ts`
- ✅ `apps/backend/src/controllers/jlpt.controller.ts`
- ✅ `apps/backend/src/controllers/jlptAdmin.controller.ts`
- ✅ `apps/backend/src/controllers/library.controller.ts`
- ✅ `apps/backend/src/controllers/onboarding.controller.ts`
- ✅ `apps/backend/src/controllers/premium.controller.ts`
- ✅ `apps/backend/src/controllers/utility.controller.ts`
- ✅ `apps/backend/src/controllers/vocabulary.controller.ts`
- ✅ `apps/backend/src/index.ts`
- ✅ `apps/backend/src/jobs/cleanup.job.ts`
- ✅ `apps/backend/src/jobs/leagueReset.job.test.ts`
- ✅ `apps/backend/src/jobs/leagueReset.job.ts`
- ✅ `apps/backend/src/lib/prisma.ts`
- ✅ `apps/backend/src/middleware/admin.middleware.ts`
- ✅ `apps/backend/src/middleware/auth.middleware.ts`
- ✅ `apps/backend/src/middleware/error.middleware.ts`
- ✅ `apps/backend/src/middleware/maintenance.middleware.ts`
- ✅ `apps/backend/src/middleware/premium.middleware.ts`
- ✅ `apps/backend/src/middleware/rateLimiter.middleware.ts`
- ✅ `apps/backend/src/routes/admin.routes.ts`
- ✅ `apps/backend/src/routes/auth.routes.ts`
- ✅ `apps/backend/src/routes/community.routes.ts`
- ✅ `apps/backend/src/routes/game.routes.ts`
- ✅ `apps/backend/src/routes/health.routes.ts`
- ✅ `apps/backend/src/routes/jlpt.routes.ts`
- ✅ `apps/backend/src/routes/jlptAdmin.routes.ts`
- ✅ `apps/backend/src/routes/library.routes.ts`
- ✅ `apps/backend/src/routes/premium.routes.ts`
- ✅ `apps/backend/src/routes/profile-gif-admin.routes.ts`
- ✅ `apps/backend/src/routes/profile.images.test.ts`
- ✅ `apps/backend/src/routes/profile.routes.ts`
- ✅ `apps/backend/src/routes/utility.routes.ts`
- ✅ `apps/backend/src/routes/vocabulary.routes.ts`
- ✅ `apps/backend/src/services/admin.service.ts`
- ✅ `apps/backend/src/services/auth.google.test.ts`
- ✅ `apps/backend/src/services/auth.password.test.ts`
- ✅ `apps/backend/src/services/auth.service.ts`
- ✅ `apps/backend/src/services/bot.service.ts`
- ✅ `apps/backend/src/services/community.service.ts`
- ✅ `apps/backend/src/services/entitlement.quota.integration.test.ts`
- ✅ `apps/backend/src/services/entitlement.quota.test.ts`
- ✅ `apps/backend/src/services/entitlement.service.ts`
- ✅ `apps/backend/src/services/game-access.service.ts`
- ✅ `apps/backend/src/services/game-access.test.ts`
- ✅ `apps/backend/src/services/game.service.ts`
- ✅ `apps/backend/src/services/game.session-generation.test.ts`
- ✅ `apps/backend/src/services/game.submit-idempotency.test.ts`
- ✅ `apps/backend/src/services/gemini.service.ts`
- ✅ `apps/backend/src/services/googleIdentity.service.ts`
- ✅ `apps/backend/src/services/googleIdentity.test.ts`
- ✅ `apps/backend/src/services/jlpt.attempt.test.ts`
- ✅ `apps/backend/src/services/jlpt.service.ts`
- ✅ `apps/backend/src/services/jlptAdmin.service.ts`
- ✅ `apps/backend/src/services/learningPool.service.test.ts`
- ✅ `apps/backend/src/services/learningPool.service.ts`
- ✅ `apps/backend/src/services/library.service.ts`
- ✅ `apps/backend/src/services/library.word-study.test.ts`
- ✅ `apps/backend/src/services/onboarding.service.ts`
- ✅ `apps/backend/src/services/payment.service.test.ts`
- ✅ `apps/backend/src/services/payment.service.ts`
- ✅ `apps/backend/src/services/paymentBot.service.ts`
- ✅ `apps/backend/src/services/playSubscription.service.ts`
- ✅ `apps/backend/src/services/profile-gif.service.ts`
- ✅ `apps/backend/src/services/profile-image.service.ts`
- ✅ `apps/backend/src/services/streak.service.ts`
- ✅ `apps/backend/src/services/tts.service.ts`
- ✅ `apps/backend/src/services/vocabulary.book-study.test.ts`
- ✅ `apps/backend/src/services/vocabulary.progress.test.ts`
- ✅ `apps/backend/src/services/vocabulary.saved.test.ts`
- ✅ `apps/backend/src/services/vocabulary.service.ts`
- ✅ `apps/backend/src/utils/answerCheck.test.ts`
- ✅ `apps/backend/src/utils/answerCheck.ts`
- ✅ `apps/backend/src/utils/mixedPlan.legacy.ts`
- ✅ `apps/backend/src/utils/mixedPlan.test.ts`
- ✅ `apps/backend/src/utils/mixedPlan.ts`
- ✅ `apps/backend/src/utils/mixedPlan.v2.ts`
- ✅ `apps/backend/src/utils/mixedPlan.v3.ts`
- ✅ `apps/backend/src/utils/mixedScoring.test.ts`
- ✅ `apps/backend/src/utils/mixedScoring.ts`
- ✅ `apps/backend/testdb.js`
- ✅ `apps/backend/tests/mobile-game-answer-stats.test.ts`
- ✅ `apps/backend/tsconfig.json`
- ✅ `apps/backend/update-server.sh`
- ✅ `apps/backend/vitest.config.ts`

Qamrovdagi source/config/helper/test fayllari soni: **97**.

## ✅ Barcha endpoint deklaratsiyalari

| Method | Full path | Source line |
|---|---|---|
| POST | `/api/admin/upload/words` | `src/routes/admin.routes.ts:82` |
| POST | `/api/admin/upload/book-words` | `src/routes/admin.routes.ts:94` |
| GET | `/api/admin/users` | `src/routes/admin.routes.ts:108` |
| PUT | `/api/admin/users/:id/role` | `src/routes/admin.routes.ts:109` |
| DELETE | `/api/admin/users/:id` | `src/routes/admin.routes.ts:110` |
| POST | `/api/admin/users/:id/premium` | `src/routes/admin.routes.ts:124` |
| DELETE | `/api/admin/users/:id/premium` | `src/routes/admin.routes.ts:125` |
| GET | `/api/admin/users/:id/premium` | `src/routes/admin.routes.ts:126` |
| GET | `/api/admin/payments` | `src/routes/admin.routes.ts:139` |
| POST | `/api/admin/payments/:id/approve` | `src/routes/admin.routes.ts:140` |
| POST | `/api/admin/payments/:id/reject` | `src/routes/admin.routes.ts:141` |
| GET | `/api/admin/config` | `src/routes/admin.routes.ts:150` |
| PUT | `/api/admin/config` | `src/routes/admin.routes.ts:151` |
| DELETE | `/api/admin/config/:key` | `src/routes/admin.routes.ts:152` |
| GET | `/api/admin/stats` | `src/routes/admin.routes.ts:159` |
| GET | `/api/admin/onboarding-analytics` | `src/routes/admin.routes.ts:160` |
| POST | `/api/auth/register` | `src/routes/auth.routes.ts:38` |
| POST | `/api/auth/login` | `src/routes/auth.routes.ts:44` |
| POST | `/api/auth/refresh` | `src/routes/auth.routes.ts:50` |
| POST | `/api/auth/logout` | `src/routes/auth.routes.ts:56` |
| GET | `/api/auth/me` | `src/routes/auth.routes.ts:62` |
| PUT | `/api/auth/onboarding` | `src/routes/auth.routes.ts:65` |
| GET | `/api/auth/onboarding/first-lesson` | `src/routes/auth.routes.ts:66` |
| POST | `/api/auth/onboarding/first-lesson/complete` | `src/routes/auth.routes.ts:67` |
| POST | `/api/auth/onboarding/tour/complete` | `src/routes/auth.routes.ts:68` |
| GET | `/api/auth/onboarding/section-tours` | `src/routes/auth.routes.ts:69` |
| POST | `/api/auth/onboarding/section-tours/:tour/complete` | `src/routes/auth.routes.ts:70` |
| POST | `/api/auth/google` | `src/routes/auth.routes.ts:76` |
| POST | `/api/auth/google-login-only` | `src/routes/auth.routes.ts:83` |
| PATCH | `/api/auth/set-username` | `src/routes/auth.routes.ts:89` |
| PATCH | `/api/auth/set-password` | `src/routes/auth.routes.ts:95` |
| PATCH | `/api/auth/change-password` | `src/routes/auth.routes.ts:98` |
| POST | `/api/auth/phone/start` | `src/routes/auth.routes.ts:107` |
| POST | `/api/auth/phone/check` | `src/routes/auth.routes.ts:108` |
| GET | `/api/auth/phone/status/:token` | `src/routes/auth.routes.ts:115` |
| GET | `/api/community/users` | `src/routes/community.routes.ts:20` |
| GET | `/api/community/users/:username` | `src/routes/community.routes.ts:23` |
| GET | `/api/community/topics/:id/words` | `src/routes/community.routes.ts:26` |
| GET | `/api/games/session` | `src/routes/game.routes.ts:20` |
| POST | `/api/games/submit` | `src/routes/game.routes.ts:29` |
| GET | `/api/health` | `src/routes/health.routes.ts:6` |
| GET | `/api/jlpt/levels/:level` | `src/routes/jlpt.routes.ts:24` |
| GET | `/api/jlpt/tests/:id/info` | `src/routes/jlpt.routes.ts:27` |
| GET | `/api/jlpt/sets/:id/info` | `src/routes/jlpt.routes.ts:28` |
| GET | `/api/jlpt/tests/:id` | `src/routes/jlpt.routes.ts:31` |
| GET | `/api/jlpt/sets/:id` | `src/routes/jlpt.routes.ts:32` |
| POST | `/api/jlpt/attempts` | `src/routes/jlpt.routes.ts:33` |
| GET | `/api/jlpt/attempts/:id` | `src/routes/jlpt.routes.ts:34` |
| PATCH | `/api/jlpt/attempts/:id/answers` | `src/routes/jlpt.routes.ts:35` |
| POST | `/api/jlpt/attempts/:id/finish` | `src/routes/jlpt.routes.ts:36` |
| GET | `/api/jlpt/attempts/:id/review` | `src/routes/jlpt.routes.ts:37` |
| GET | `/api/admin/jlpt/tests` | `src/routes/jlptAdmin.routes.ts:30` |
| POST | `/api/admin/jlpt/tests` | `src/routes/jlptAdmin.routes.ts:31` |
| GET | `/api/admin/jlpt/tests/:id` | `src/routes/jlptAdmin.routes.ts:32` |
| PATCH | `/api/admin/jlpt/tests/:id` | `src/routes/jlptAdmin.routes.ts:33` |
| DELETE | `/api/admin/jlpt/tests/:id` | `src/routes/jlptAdmin.routes.ts:34` |
| POST | `/api/admin/jlpt/tests/:id/groups` | `src/routes/jlptAdmin.routes.ts:36` |
| PATCH | `/api/admin/jlpt/groups/:id` | `src/routes/jlptAdmin.routes.ts:37` |
| DELETE | `/api/admin/jlpt/groups/:id` | `src/routes/jlptAdmin.routes.ts:38` |
| POST | `/api/admin/jlpt/groups/:id/questions` | `src/routes/jlptAdmin.routes.ts:40` |
| PATCH | `/api/admin/jlpt/questions/:id` | `src/routes/jlptAdmin.routes.ts:41` |
| DELETE | `/api/admin/jlpt/questions/:id` | `src/routes/jlptAdmin.routes.ts:42` |
| POST | `/api/admin/jlpt/tests/:id/import` | `src/routes/jlptAdmin.routes.ts:51` |
| POST | `/api/admin/jlpt/media` | `src/routes/jlptAdmin.routes.ts:92` |
| GET | `/api/library/summary` | `src/routes/library.routes.ts:46` |
| GET | `/api/library/books` | `src/routes/library.routes.ts:54` |
| POST | `/api/library/books` | `src/routes/library.routes.ts:55` |
| PATCH | `/api/library/books/:id` | `src/routes/library.routes.ts:56` |
| DELETE | `/api/library/books/:id` | `src/routes/library.routes.ts:57` |
| GET | `/api/library/topics` | `src/routes/library.routes.ts:65` |
| POST | `/api/library/topics/with-words` | `src/routes/library.routes.ts:66` |
| POST | `/api/library/topics` | `src/routes/library.routes.ts:67` |
| POST | `/api/library/media` | `src/routes/library.routes.ts:70` |
| GET | `/api/library/media/:filename` | `src/routes/library.routes.ts:95` |
| PATCH | `/api/library/topics/:id` | `src/routes/library.routes.ts:107` |
| DELETE | `/api/library/topics/:id` | `src/routes/library.routes.ts:108` |
| GET | `/api/library/topics/:id/words` | `src/routes/library.routes.ts:114` |
| POST | `/api/library/topics/:id/words` | `src/routes/library.routes.ts:115` |
| PATCH | `/api/library/words/:id` | `src/routes/library.routes.ts:121` |
| DELETE | `/api/library/words/:id` | `src/routes/library.routes.ts:122` |
| GET | `/api/premium/plans` | `src/routes/premium.routes.ts:19` |
| GET | `/api/premium/me` | `src/routes/premium.routes.ts:28` |
| GET | `/api/premium/me/history` | `src/routes/premium.routes.ts:31` |
| GET | `/api/premium/me/payments` | `src/routes/premium.routes.ts:34` |
| POST | `/api/premium/checkout` | `src/routes/premium.routes.ts:43` |
| GET | `/api/premium/play/account` | `src/routes/premium.routes.ts:45` |
| POST | `/api/premium/play/verify` | `src/routes/premium.routes.ts:46` |
| PUT | `/api/admin/users/:id/profile-gif` | `src/routes/profile-gif-admin.routes.ts:9` |
| GET | `/api/admin/users/:id/profile-gif` | `src/routes/profile-gif-admin.routes.ts:14` |
| GET | `/api/profile/design-access` | `src/routes/profile.routes.ts:47` |
| GET | `/api/profile/media/:userId/:filename` | `src/routes/profile.routes.ts:52` |
| POST | `/api/profile/images/:kind` | `src/routes/profile.routes.ts:60` |
| DELETE | `/api/profile/images/:kind` | `src/routes/profile.routes.ts:75` |
| POST | `/api/chat` | `src/routes/utility.routes.ts:62` |
| GET | `/api/tts` | `src/routes/utility.routes.ts:78` |
| GET | `/api/tts/dialogue` | `src/routes/utility.routes.ts:87` |
| GET | `/api/tts/voices` | `src/routes/utility.routes.ts:94` |
| GET | `/api/config/public` | `src/routes/utility.routes.ts:101` |
| GET | `/api/books` | `src/routes/vocabulary.routes.ts:39` |
| POST | `/api/books` | `src/routes/vocabulary.routes.ts:40` |
| GET | `/api/books/:id` | `src/routes/vocabulary.routes.ts:47` |
| PUT | `/api/books/:id` | `src/routes/vocabulary.routes.ts:48` |
| DELETE | `/api/books/:id` | `src/routes/vocabulary.routes.ts:49` |
| POST | `/api/books/:id/save` | `src/routes/vocabulary.routes.ts:54` |
| GET | `/api/books/:bookId/topics` | `src/routes/vocabulary.routes.ts:59` |
| GET | `/api/topics` | `src/routes/vocabulary.routes.ts:67` |
| POST | `/api/topics` | `src/routes/vocabulary.routes.ts:68` |
| PUT | `/api/topics/:id` | `src/routes/vocabulary.routes.ts:74` |
| DELETE | `/api/topics/:id` | `src/routes/vocabulary.routes.ts:75` |
| POST | `/api/topics/:id/save` | `src/routes/vocabulary.routes.ts:80` |
| GET | `/api/words` | `src/routes/vocabulary.routes.ts:89` |
| POST | `/api/words` | `src/routes/vocabulary.routes.ts:90` |
| GET | `/api/words/:id` | `src/routes/vocabulary.routes.ts:97` |
| PUT | `/api/words/:id` | `src/routes/vocabulary.routes.ts:98` |
| DELETE | `/api/words/:id` | `src/routes/vocabulary.routes.ts:99` |
| POST | `/api/words/:id/save` | `src/routes/vocabulary.routes.ts:105` |
| POST | `/api/words/:id/note` | `src/routes/vocabulary.routes.ts:106` |
| GET | `/api/users/me/saved-words` | `src/routes/vocabulary.routes.ts:117` |
| GET | `/api/users/me/saved-books` | `src/routes/vocabulary.routes.ts:118` |
| GET | `/api/users/me/saved-topics` | `src/routes/vocabulary.routes.ts:119` |
| GET | `/api/users/me/progress` | `src/routes/vocabulary.routes.ts:120` |
| GET | `/api/users/me/badges` | `src/routes/vocabulary.routes.ts:121` |
| GET | `/api/leaderboard` | `src/app.ts:158` |
