# EduJP / VocabJP — o‘rganilgan loyiha tuzilmasi

Sana: 2026-10-07. Ishchi papka: `D:/loyiha/co`.

✅ — loyiha manbasi va vazifasi o‘rganildi. 📦 — fayl/papka inventarizatsiya qilindi, lekin tashqi paket, kesh, kompilyatsiya mahsuloti yoki binar mazmuni sifatida ajratildi. ✅ belgisi «xatosiz» yoki «productionda sinovdan o‘tgan» degani emas.

Uch agent backend, baza va klientlarni alohida tekshirdi; asosiy agent infratuzilma, deployment, yordamchi skriptlar, konfiguratsiya va umumiy bog‘lanishlarni tekshirdi. Ilova kodini o‘zgartirish, serverga deploy, baza migratsiyasi va haqiqiy to‘lov bajarilmadi. Faqat o‘rganish hisobotlari yaratildi.

## Umumiy fayl tuzilmasi

```text
co/
├── ✅ apps/
│   ├── ✅ backend/                 Express REST API, Prisma, botlar, cron
│   │   ├── ✅ src/                 Ishlaydigan server manbasi
│   │   ├── ✅ prisma/              30 model, 13 enum, 26 migratsiya, seed
│   │   ├── ✅ tests/               Mobil answerStats testi
│   │   ├── ✅ *.js, *.sh           Import, tekshirish, eski deploy vositalari
│   │   ├── ✅ package/tsconfig/vitest/.env.example
│   │   └── 📦 dist, uploads, node_modules, .env
│   ├── ✅ frontend/                Next.js 14, React 18, asosiy veb + admin
│   │   ├── ✅ app/                 Sahifalar va layout
│   │   ├── ✅ components/          UI va biznes komponentlari
│   │   ├── ✅ context/             AuthContext, ThemeContext
│   │   ├── ✅ hooks/               API ma’lumotlari va o‘yin submit
│   │   ├── ✅ lib/                 API, tiplash, JLPT, audio, o‘yin utilitalari
│   │   ├── ✅ public/              Privacy/account deletion sahifalari
│   │   ├── ✅ package/next/tailwind/postcss/tsconfig
│   │   └── 📦 .next, node_modules, font/rasm, .env.local
│   ├── ✅ expo-preview/            Faol native Android/iOS ilova
│   │   ├── ✅ src/app/             Expo Router ekranlari
│   │   ├── ✅ src/components/      Native komponentlar va o‘yinlar
│   │   ├── ✅ src/lib/             Auth, API, theme, ovoz, blok mexanikasi
│   │   ├── ✅ scripts/             Mahalliy build, test, marketing vositalari
│   │   ├── ✅ app.config.ts/app.json/eas.json
│   │   ├── ✅ android/              Prebuild konfiguratsiyasi va native starter
│   │   ├── ✅ AGENTS/CLAUDE/README/package/metro/babel/eslint
│   │   └── 📦 assets, .expo, node_modules, .env.local
│   └── ✅ mobile/                  Saqlangan eski Capacitor/Vite varianti
│       ├── ✅ src/                 Lug‘at qidirish va TTS boshlang‘ich klienti
│       ├── ✅ android/ios/         Native konfiguratsiya va starter kod
│       ├── ✅ scripts/native-sync.mjs
│       └── ✅ capacitor/vite/tsconfig/package/README
├── ✅ packages/shared/             Umumiy TypeScript tiplar; faol klientlarda iste’mol qilinmaydi
├── ✅ scripts/                     SSH, deploy, import, Windows vositalari
│   ├── ✅ lib/                     SSH va rang palitrasi transformatsiyasi
│   ├── ✅ lessons/                 JSON/CSV/bundle/plan/import/update/validate
│   └── ✅ windows/                 Dev muhit, Android SDK, lokal PostgreSQL
├── ✅ infra/vps/                   Nginx, systemd, backup, bot/book/lesson vositalari
├── ✅ data/minna-no-nihongo/        01–16 dars; JSON va CSV juftlari
├── ✅ docs/                        Windows qo‘llanmasi + shu audit hisobotlari
├── ✅ .agents/.claude/.vscode/      Mahalliy yordamchi qoidalar va editor/launch sozlamalari
├── ✅ README, MOBILE_APP_PLAN, *_TAHLILI*, checklist
├── ✅ package.json/pnpm-workspace.yaml/.npmrc
├── ✅ docker-compose.yml           Lokal PostgreSQL 16 konteyneri
├── ✅ loadtest.yml                 Productionga ro‘yxatdan o‘tish so‘rovlari yuboradigan ssenariy
├── ✅ mevalar_yapon_sozlari.csv     Alohida lug‘at import kontenti
├── ✅ vocabjp_backup.sql           Eski PostgreSQL dump sxemasi va agregat sonlari
├── 📦 pnpm-lock.yaml/package-lock  Paket rezolyutsiyasi; manba kod emas
├── 📦 artifacts/                   APK/AAB, QA screenshot va hisobot mahsulotlari
├── ✅ brag-output/                 Reklama rejasi, HTML animatsiya/render/audio kod
│   └── 📦 work/frames, stills, *.mp4, *.png, *.wav — yaratilgan media
├── 📦 uploads/                     Yuklangan media
├── 📦 .tmp/                        SDK/JDK, lokal DB, eski nusxalar, browser QA, staging
├── 📦 node_modules/.pnpm-store/.npm-cache
├── 📦 platform-tools/, *.exe, *.zip
├── 📦 .git/                        Git ichki obyektlari va ishchi nusxa metama’lumoti
└── 📦 .env*, *.log                 Maxfiy konfiguratsiya va runtime loglar
```

Maxfiy `.env` fayllarining kalit nomlari va ulanish mosligi tekshirildi; qiymatlar hisobotga chiqarilmadi. SQL dumpdagi foydalanuvchi yozuvlari ham hisobotga ko‘chirilmadi. Binar media uchun nom/tur/joylashuv tekshiruvi bajarildi; har bir rasm, audio yoki videoning mazmuni to‘liq ko‘rilgan deb da’vo qilinmaydi.

## Tizimning ulanish sxemasi

```mermaid
flowchart LR
  Browser[Next.js veb va admin] -->|Axios /api; Bearer + refresh cookie| Nginx[Nginx HTTPS]
  Expo[Expo native ilova] -->|HTTPS API; Bearer; SecureStore refresh| Nginx
  Draft[Eski Capacitor klient] -->|Fetch API| API
  Nginx -->|/ boshqa yo‘llar; 3000| Web[Next.js server]
  Nginx -->|/api/; 4000| API[Express API]
  Web -->|Dev rewrite /api/| API
  API --> Middleware[Auth / admin / maintenance / rate limit / quota]
  Middleware --> Controllers[Routes va controllers]
  Controllers --> Services[Biznes servislar]
  Services --> Prisma[Prisma Client]
  Prisma --> DB[(PostgreSQL)]
  Services --> Files[uploads: profile / library / JLPT media]
  Services --> Google[Google OAuth va Play Developer API]
  Services --> AI[Gemini AI chat]
  Services --> TTS[Microsoft Edge TTS va dialogue audio]
  Telegram[Telegram auth va payment botlari] <--> Services
  Cron[League reset / cleanup / Play sync] --> Services
```

Bu sxema repodagi kod va konfiguratsiyaga asoslangan. VPSdagi hozirgi jarayonlar, DNS, credentiallarning ishlashi yoki barcha remote fayllarning lokal nusxaga tengligi bu auditda tekshirilmadi.

Lokal `.env` tahlili: backend baza manzili lokal; Expo `.env.local` production `edujp.uz` APIga yo‘naltirilgan. Demak lokal backenddagi o‘zgarish yoki kontent telefondagi shu Expo sozlamasiga avtomatik tushmaydi. Vebdagi Google public client ID va lokal backend audience bir-biriga mos.

## Backendning alohida tuzilmasi

```text
apps/backend/
├── ✅ src/index.ts                  Env, async error patch, listen, botlar, jobs
├── ✅ src/app.ts                    Middleware tartibi, 123 explicit handler, media mount
├── ✅ src/lib/prisma.ts             Prisma singleton
├── ✅ src/routes/                   13 router fayli
│   ├── ✅ auth                      Register/login/Google/Telegram/refresh/profile
│   ├── ✅ health                    API va DB health
│   ├── ✅ vocabulary                Words/topics/books/saved/SRS/progress
│   ├── ✅ game                      Sessions/submit + app.ts dagi leaderboard
│   ├── ✅ library/community         Shaxsiy va ommaviy kitob/mavzu/so‘z
│   ├── ✅ profile/profile-gif-admin Avatar, cover, GIF va admin permission
│   ├── ✅ premium                   Entitlement/checkout/Play verify
│   ├── ✅ jlpt/jlptAdmin             Imtihon, attempt, review, import/media
│   ├── ✅ admin                     Kontent/user/config/analytics boshqaruvi
│   └── ✅ utility                   AI stream, TTS, stats
├── ✅ src/controllers/              11 HTTP controller
├── ✅ src/middleware/               6 modul
│   └── auth/admin/premium/maintenance/rateLimiter/error
├── ✅ src/services/                 22 biznes servis
│   ├── auth/googleIdentity/bot/onboarding/streak
│   ├── vocabulary/library/community/learningPool
│   ├── game/game-access
│   ├── jlpt/jlptAdmin
│   ├── entitlement/payment/paymentBot/playSubscription
│   ├── profile-image/profile-gif
│   └── admin/gemini/tts
├── ✅ src/utils/                    Javob grading va MIXED rejalashtirish
│   └── answerCheck/mixedScoring/mixedPlan + legacy/v2/v3
├── ✅ src/jobs/                     Haftalik liga, cleanup, Play refresh
├── ✅ src/**.test.ts + tests/        Unit, mock, integration testlar
└── ✅ prisma/                       Baza sxemasi, migratsiyalar, seed, JLPT generator
```

Aniq endpointlar, eksport funksiyalar, servis→servis bog‘lanishlari va manba havolalari [backend hisobotida](EDUJP_BACKEND_AUDIT_2026_10_07.md).

## Ma’lumotlar bazasining alohida tuzilmasi

```text
PostgreSQL ← Prisma schema.prisma (30 model / 13 enum)
├── ✅ Hisob va xavfsizlik [4]
│   └── User, Profile, RefreshToken, AuthSession
├── ✅ Lug‘at va kutubxona [4]
│   └── Book, Topic, Word, WordTopic
├── ✅ Saqlash va SRS [5]
│   └── SavedWord, SavedBook, SavedTopic, UserWordProgress, UserWordNote
├── ✅ O‘yin, mukofot va liga [6]
│   └── GameSession, WeeklyStat, LeagueLog, Badge, UserBadge, SiteConfiguration
├── ✅ Premium va profil ruxsatlari [4]
│   └── PremiumGrant, PaymentRequest, PlaySubscription, ProfileGifPermissionChange
└── ✅ JLPT [7]
    └── JlptExamSet, JlptTest, JlptQuestionGroup, JlptQuestion,
        JlptChoice, JlptAttempt, JlptAttemptAnswer
```

```mermaid
erDiagram
  User ||--o| Profile : profile
  User ||--o{ RefreshToken : sessions
  User ||--o{ SavedWord : saves
  Word ||--o{ SavedWord : saved_by
  User ||--o{ UserWordProgress : learns
  Word ||--o{ UserWordProgress : progress
  Book ||--o{ Topic : contains
  Topic ||--o{ WordTopic : contains
  Word ||--o{ WordTopic : belongs
  User ||--o{ GameSession : plays
  User ||--o{ WeeklyStat : earns
  User ||--o{ PremiumGrant : grants
  User ||--o{ PaymentRequest : requests
  User ||--o{ PlaySubscription : subscriptions
  JlptExamSet |o--o{ JlptTest : bundles
  JlptTest ||--o{ JlptQuestionGroup : groups
  JlptQuestionGroup ||--o{ JlptQuestion : questions
  JlptQuestion ||--o{ JlptChoice : choices
  User ||--o{ JlptAttempt : attempts
  JlptAttempt ||--o{ JlptAttemptAnswer : answers
  JlptQuestion ||--o{ JlptAttemptAnswer : answered
```

Bu qisqartirilgan ER diagrammasi; barcha FK, unique/index, cascade, optional bog‘lanishlar va har bir maydon [baza hisobotida](EDUJP_DATABASE_AUDIT_2026_10_07.md).

## Funksiyalar qanday bog‘langan

| Foydalanuvchi oqimi | Klientdagi qism | Backend oqimi | Baza yoki tashqi resurs |
|---|---|---|---|
| Hisobga kirish | Web AuthContext / Expo auth + account-entry | auth → googleIdentity/bot → token issue/rotation | User, Profile, RefreshToken, AuthSession, Google/Telegram |
| Bosh sahifa va tour | Dashboard hooks / tabs index / onboarding | getMe + progress + onboarding + entitlement | Profile, UserWordProgress, SavedWord, SiteConfiguration |
| Lug‘at qidirish | Dictionary screens/hooks/API | vocabulary list/detail/filter/search | Word, Topic, Book, WordTopic |
| Shaxsiy kutubxona | Library, topic-editor, topic-study | library ownership/CRUD/media → community visibility | Book, Topic, Word, WordTopic, filesystem |
| So‘zni saqlash/takrorlash | Saved words / topic-study / MIXED review | vocabulary → learningPool → game submit | SavedWord, UserWordProgress, UserWordNote |
| O‘yin natijasi | GameSession → game UI → submit | session plan → answerCheck/mixedScoring → transaction → rewards | GameSession, UserWordProgress, Profile, WeeklyStat, UserBadge |
| Reyting | Leaderboard ekranlari | leaderboard + weekly league reset | WeeklyStat, Profile, LeagueLog |
| JLPT | ExamRunner / jlpt-test / review | startAttempt → saveAnswers → finishAttempt → rewards | 7 JLPT model + Profile/WeeklyStat |
| AI suhbat | Chat, stream reader, audio | utility → entitlement → Gemini SSE stream | Gemini, SiteConfiguration, daily usage Profile |
| Talaffuz | speak/pronunciation/audio | utility → quota → tts synthesise/dialogue | Microsoft Edge TTS/audio va client cache |
| Premium | Web checkout / native play sheet | payment → paymentBot yoki Play verify → grant | PaymentRequest, PlaySubscription, PremiumGrant, User |
| Avatar/banner/GIF | Profile appearance/media | profile route → sharp/image/GIF gate | User, ProfileGifPermissionChange, uploads/profiles |
| Admin | Web AdminGuard + admin pages; Expo GIF admin | admin/JLPT/GIF routes → RBAC → services | User/Word/Book/Topic/JLPT/SiteConfiguration |
| Kana/Pomodoro | Klient ekranlari/utilitalar | Asosan lokal | state, timer, ovoz |

## Infratuzilma va yordamchi fayllarning vazifasi

| Qism | O‘rganilgan vazifa va bog‘lanish |
|---|---|
| `scripts/lib/ssh.js` | `.env.deploy`ni yuklaydi; node-ssh connector; SSH key yoki password; `connect/run/APP_DIR` barcha remote vositalarga asos |
| `deploy.js`, `remote.js` | Eski git/pnpm/Prisma/PM2 deploy; umumiy masofaviy buyruq helperi |
| `deploy-profile-*`, `deploy-kosmik-lock`, `deploy-mixed-*` | VPSda ayrim manba/migratsiya/buildni yangilovchi maxsus skriptlar; umumiy CI pipeline emas |
| `deploy-palette`, `deploy-icons-web` | Stage build, fayllarni solishtirish, backup va swap; ayrim Gemini prompt patchlari |
| `deploy-play-policy-pages`, `deploy-privacy-consent-web` | Privacy/delete policy Nginx aliaslari va veb consent/footer yangilanishi |
| `install-play-billing-key`, `create-play-review-account` | Play service-account credential path va alohida review hisobini sozlash |
| `check-profile-*` | Productionga temporary user/media yaratib sinaydi, keyin tozalaydi; read-only tekshiruv emas |
| `allow-expo-lan-origin` | Aniq private-IP:8081 originni plan/apply qiladi; backend env backup/restart/health/rollback |
| `lessons/source`, `build-lesson`, `vocab-json-to-csv` | Dars kontenti → kengaytirilgan Word JSON → admin CSV; source 11–16 darslarga tegishli |
| `validate-lesson`, `build-bundle`, `preview-plan` | Lug‘at strukturasi tekshiruvi → book/topic bundle → public APIdan import preview |
| `lesson-import-plan`, `import-lessons`, `update-words` | Kana/meaning normallashtirish; LINK/CREATE/REPLACE; undo oldindan yoziladi; Serializable import transaction |
| `migrate-book` | Bitta kitobni export/inspect/import; so‘z IDlari yoki kontenti to‘qnashganda alohida nusxa |
| `verify-bots`, `rotate-default-admin` | Telegram konfiguratsiyasi read va xavfsiz default-admin password almashtirish vositasi |
| Nginx + systemd | HTTPS → Next 3000 va Express 4000; service user va filesystem cheklovlari |
| `backup-vocabjp.sh` + timer | PostgreSQL custom-format dump + uploads tar; 14 kun lokal retention; timer server timezone bo‘yicha 03:30 + 15 daqiqagacha random delay |
| Windows skriptlari | Node/Git/VS Code/PostgreSQL o‘rnatish; JDK/SDK PATH; local-db localhost tekshiruvi va SCRAM |
| `loadtest.yml` | `https://edujp.uz`ga registration va fetch; ishga tushirilsa production foydalanuvchilar yaratadi. Auditda bajarilmadi |
| Oldingi tahlil hujjatlari | Tarixiy reja va tekshiruvlar; joriy kod xulosalariga tenglashtirilmadi |
| `brag-output/work` | EduJP reklama animatsiyasi: HTML `renderAt(t)` → Puppeteer screenshotlar; Lucide icon extraction; Python/numpy 21 soniyali stereo soundtrack. Ilovaning runtime backendiga kirmaydi |
| Expo `android/` | Prebuild qoldirgan RN/Expo host: Gradle autolinking, Hermes/New Architecture, MainActivity/MainApplication, permission/deeplink/SecureStore backup sozlamalari. Local build skripti orqali qayta generatsiya qilinadi |

## Yangi bajarilgan tekshiruvlar

| Tekshiruv | Natija |
|---|---|
| Backend, web, Expo va Capacitor TypeScript | ✅ Har biri exit 0 |
| Expo eslint, fixsiz | ✅ Exit 0 |
| Expo mavjud Node testlari | ✅ 22/22 |
| Backend Vitest, 2 haqiqiy DB suite chiqarilgan | 132/133 o‘tdi; 18 test fayli o‘tdi, 1 fayl yiqildi |
| Backend yiqilgan test | `answerCheck.test.ts:115`: mavjud bo‘lmagan eski `apps/mobile/src/utils/answerCheck.ts`, ENOENT |
| MIXED pure scoring reproduksiya | Tagged to‘g‘ri javoblar 100%; `roundIndex` olib tashlangan ayni javoblar 0% |
| Minna no Nihongo 01–16 validator | ✅ 799 yozuv, 0 error; 10-darsdagi 1 qo‘shimcha misol uchun kana reading warning |
| Baza JLPT report va CSV tekshiruvi | Natijalari baza hisobotida; import/generatsiya bajarilmadi |

Tekshiruvlar real qurilmada ekran ishlatish, Store billing, server deploy yoki jonli bazaning joriy holatini tasdiqlamaydi.

## Aniqlangan muhim nomuvofiqliklar

1. **Toza bazani migratsiya bilan yaratish uziladi.** `SavedTopic` schema’da bor, lekin migrationlarda uning `CREATE TABLE`si yo‘q; `20260806200000_performance_indexes/migration.sql:25` mavjud bo‘lmagan `saved_topics`ga indeks yaratadi. Batafsil baza hisobotida.
2. **Veb MIXED ayrim to‘g‘ri javoblarni yo‘qotadi.** `hooks/useGameSubmit.ts:28` `roundIndex`ni tashlaydi; `mixedScoring.ts:26` MATCHda qatnashgan so‘zning indekssiz recall javobini qabul qilmaydi. Bu score va SRSga ta’sir qiladi; Expo to‘liq payload yuboradi.
3. **JLPT finish yo‘lida deadline tekshiruvi yo‘q.** `saveAnswers` vaqtni tekshiradi; `finishAttempt`dagi `finalAnswers` esa shu tekshiruvsiz yoziladi. Muddati tugagan IN_PROGRESS attemptga yangi javob qo‘shish mumkinligi koddan kelib chiqadi.
4. **Refresh revocation chegarasi zaif.** `auth.service.ts:304` bazada yozuvi yo‘q signed refresh tokenni legacy sifatida qabul qiladi; `:316` revoked token uchun 60 soniya grace revocation sababini ajratmaydi. Server imzosi hali talab qilinadi — bu ixtiyoriy token bilan kirish degani emas.
5. **Eski asosiy deploy joriy VPS tartibiga mos emas.** `deploy.js:20` git pull, `:31` PM2 ishlatadi; `infra/vps/README.md`dagi VPS Git checkout emas va systemd orqali ishlaydi.
6. **Ayrim maxsus deploylar lokal source bilan aynan bir kodni yubormaydi.** `deploy-mixed-games.cjs:14`–`:16` staged source’dan game access tekshiruvlarini olib tashlaydi; alohida kosmik-lock deployga tayanadi. `deploy-mixed-scoring-web` esa `useGameSubmit`ni patch qilmaydi.
7. **Umumiy tiplar yagona amaldagi kontrakt emas.** `packages/shared` klientlarda import qilinmaydi; auth/game/user tiplari alohida nusxalarda farq qiladi.
8. **Eski SQL dump joriy sxemaning to‘liq nusxasi emas.** 18 biznes jadval + Prisma migration jadvali; yangi JLPT/billing/refresh/Play modellarining hammasini o‘z ichiga olmaydi.

Bular o‘rganish natijalari; tuzatishlar ushbu topshiriqda bajarilmadi. Batafsil boshqa topilmalar va yangi tekshiruv natijalari alohida hisobotlarda.

## Hisobotlar

- [Backend: endpointlar, funksiyalar va bog‘lanishlar](EDUJP_BACKEND_AUDIT_2026_10_07.md)
- [Baza: barcha maydonlar, FK/index/enum/migratsiyalar](EDUJP_DATABASE_AUDIT_2026_10_07.md)
- [Frontend va mobil: sahifalar, komponentlar, API ulanishlari](EDUJP_CLIENTS_AUDIT_2026_10_07.md)
- [Fayl inventari: bo‘limlar va metama’lumot](EDUJP_INVENTORY_2026_10_07.json)
- [Barcha inventarizatsiya qilingan fayllarning daraxti](EDUJP_FILE_TREE_2026_10_07.md)
- [Infra/skript/env kalitlari: qiymatlarsiz inventar](EDUJP_MISC_INVENTORY_2026_10_07.json)
