# EduJP klientlari — arxitektura va bog‘lanishlar auditi

Sana: 2026-10-07. Manba: ushbu workspace’dagi kod. Bu hisobot ilova kodini o‘zgartirmasdan tayyorlandi; serverga ma’lumot yozilmadi, build yoki deploy bajarilmadi.

`✅` — bo‘limning vazifasi, kod tuzilishi va bog‘lanishi statik o‘rganilgan. Bu belgi har bir ekran real telefonda ishlatib tekshirildi degani emas. Kod manbalari inventarizatsiya qilindi va import/eksport/API aloqalari bo‘yicha skanerlandi; asosiy auth, API, routing, o‘yin, JLPT, premium va media oqimlari batafsil o‘qildi. Generatsiya qilingan build/cache/dependency va maxfiy credential fayllar manba kod tekshiruvidan chiqarildi. Binary assetlar mazmuni emas, turi va vazifasi o‘rganildi.

## 1. Uchta alohida klient

| Klient | Texnologiya | Amaldagi vazifasi | API ulanishi |
|---|---|---|---|
| `apps/frontend` | Next.js 14.2.35, React 18, TypeScript, Tailwind, Axios, Framer Motion | To‘liq web ilova va keng admin panel | `NEXT_PUBLIC_API_URL`, bo‘lmasa `/api`; Next rewrite localhost:4000 |
| `apps/expo-preview` | Expo SDK 57, React 19.2.3, React Native 0.86.3, Expo Router | To‘liq native mobil ilova; papka nomi preview bo‘lsa ham auth, o‘yin, JLPT, premium, Play billing mavjud | `EXPO_PUBLIC_API_URL`; EAS preview/production `https://edujp.uz/api` |
| `apps/mobile` | Vite 7, React 18.3.1, Capacitor 8 | Alohida boshlang‘ich native shell: ommaviy lug‘at qidiruvi va talaffuz | `VITE_API_URL`; browser dev `/api` localhost:4000 ga proxy |
| `packages/shared` | Faqat TypeScript tiplar | User/vocabulary/game/auth shartnomalari | Runtime API klienti yo‘q; hozirgi klientlarda paket importi topilmadi |

Uch klient bir-birining UI kodini import qilmaydi. Ular bir xil backendning `/api` endpointlariga ulanadi. Expo Metro konfiguratsiyasi backend, web, eski Capacitor va native build keshlarini watcher/resolver skaneridan chiqaradi.

## 2. O‘rganilgan klient strukturalari

```text
co/
├── ✅ apps/frontend/                   Next.js web
│   ├── ✅ app/
│   │   ├── ✅ page, layout, globals, error, not-found   kirish nuqtasi/dashboard/shell
│   │   ├── ✅ auth/{login,register}                  email/telefon/Google
│   │   ├── ✅ onboarding/{first-lesson,tour}          boshlang‘ich dars va tur
│   │   ├── ✅ dictionary/                            so‘z/kitob/mavzu/muallif
│   │   │   ├── ✅ words/[wordId], [bookId]
│   │   │   ├── ✅ topics/[topicId]
│   │   │   └── ✅ users/[username]
│   │   ├── ✅ library/{books,topics}                  shaxsiy material CRUD
│   │   ├── ✅ games/{cards,test,match,write,mixed,shooter,blocks}
│   │   ├── ✅ jlpt/                                  bo‘lim/to‘liq test/urinish
│   │   │   ├── ✅ [section], full, test/[testId]
│   │   │   └── ✅ run/[testId], run/set/[setId], result, review
│   │   ├── ✅ profile/, profile/saved/, premium/, leaderboard/, chat/
│   │   ├── ✅ tools/{alifbo,pomodoro}
│   │   └── ✅ admin/{analytics,config,jlpt,topics,upload,users,words}
│   ├── ✅ components/{admin,auth,chat,dictionary,games,jlpt,landing,layout,library,premium,ui}
│   ├── ✅ context/{AuthContext,ThemeContext}
│   ├── ✅ hooks/{useBooks,useDashboard,useGameSession,useGameSubmit,useSafeTimeout,useTopics,useWords}
│   ├── ✅ lib/                                      API/tip/ovoz/baho/o‘yin/JLPT helpers
│   ├── ✅ public/                                   brand va privacy/delete-account HTML
│   └── ✅ next/tailwind/postcss/tsconfig/package      build/runtime konfiguratsiya
├── ✅ apps/expo-preview/                Expo native
│   ├── ✅ src/app/
│   │   ├── ✅ _layout,index,welcome                   himoyalangan routing/auth entry
│   │   ├── ✅ (tabs)/{index,dictionary,actions,games,library}
│   │   ├── ✅ register-phone,complete-google-profile,onboarding,first-lesson
│   │   ├── ✅ search,word/[id],book/[id],topic/[id],saved-words
│   │   ├── ✅ my-book/[id],my-topic/[id],new-topic
│   │   ├── ✅ community-user/[username],community-book/[id],community-topic/[id]
│   │   ├── ✅ game/[type],jlpt,jlpt-test/[id],jlpt-review/[id]
│   │   ├── ✅ profile,profile-appearance,admin-profile-gif
│   │   ├── ✅ premium,leaderboard,chat,change-password,delete-account
│   │   └── ✅ tools,tools/{kana,pomodoro}
│   ├── ✅ src/components/                           UI/auth/tour/profil/topic/premium
│   │   └── ✅ games/                                flashcard/quiz/match/mixed/shooter/blocks
│   ├── ✅ src/lib/                                  auth/API/theme/audio/storage/engines
│   ├── ✅ scripts/                                  testlar, marketing assetlar, local Android build
│   ├── ✅ assets/                                   ikonalar, marketing ekranlar, WAV/SVG
│   └── ✅ app.json,app.config,eas,metro,babel,eslint,tsconfig
├── ✅ apps/mobile/                      Capacitor boshlang‘ich klient
│   ├── ✅ src/{App,api,main,styles}
│   ├── ✅ scripts/native-sync.mjs
│   ├── ✅ android/                                  Gradle/manifest/MainActivity/res/template tests
│   ├── ✅ ios/                                      Xcode/Swift/SPM/storyboard/assets/plist
│   └── ✅ capacitor.config,vite.config,tsconfig,index.html
└── ✅ packages/shared/src/
    ├── ✅ index.ts                                  barrel eksport
    └── ✅ types/{auth,game,user,vocabulary}.ts
```

## 3. Xususiyat → endpoint → kod

| Oqim | Backend endpointlari | Asosiy klient manbasi |
|---|---|---|
| Hisob va sessiya | `/auth/login`, `/register`, `/google`, `/refresh`, `/logout`, `/me` | web `context/AuthContext.tsx`, `lib/api.ts`; Expo `src/lib/auth.tsx`, `api.ts`, `google-signin.ts` |
| Telefon/Telegram tasdiqlash | `/auth/phone/check`, `/start`, `/status/:token` | web `app/auth/{login,register}/page.tsx`; Expo `components/auth-entry.tsx`, `app/register-phone.tsx` |
| Google profilni tugatish/parol | `/auth/set-username`, `/set-password`, `/change-password` | web `SetupProfileModal`, `AuthContext`; Expo `complete-google-profile`, `change-password` |
| Onboarding/dars/turlar | `/auth/onboarding`, `/first-lesson`, `/first-lesson/complete`, `/tour/complete`, `/section-tours` | web `lib/onboarding`, onboarding routes, DashboardTour/SectionTour; Expo `account-entry`, welcome/onboarding/first-lesson/app-tour |
| Dashboard/SRS statistika | `/users/me/progress`, `/words`, `/auth/me` | web `useDashboard`, `app/page.tsx`; Expo `(tabs)/index`, `mastery-stats` |
| Lug‘at | `/words`, `/words/:id`, `/books`, `/books/:id`, `/books/:id/topics`, `/topics` | web `useWords/useBooks/useTopics`, dictionary komponentlari; Expo dictionary/search/detail ekranlari; Capacitor `src/api.ts` |
| Saqlash va izoh | `/words/:id/save`, `/topics/:id/save`, `/books/:id/save`, `/words/:id/note`, `/users/me/saved-*` | web WordDetail/WordCard/TopicCard/BookCard, library/profile; Expo dictionary/topic/book/saved-words/library |
| Shaxsiy kitob/mavzu/kartochka | `/library/summary`, `/books`, `/topics`, `/topics/with-words`, `/topics/:id/words`, `/words/:id` (barchasi `/library` ostida) | web library pages/TopicStudy/Visibility; Expo library/my-book/my-topic/topic-editor/topic-study |
| Shaxsiy kartochka rasmi | `/library/media`, `/library/media/:file` | web PrivateCardImage va topic editor; Expo topic-editor, card-image |
| Community | `/community/users`, `/users/:username`, `/topics/:id/words` (barchasi `/community` ostida) | web dictionary users/topics; Expo community-user/community-book/community-topic |
| Yetti o‘yin | `/games/session?type=...`, `/games/submit` | web useGameSession/useGameSubmit + games routes/components; Expo game/[type] + games komponentlari |
| JLPT bank/urinish | `/jlpt/tests`, `/sets`, `/:id/info`, `/attempts`, `/attempts/:id`, `/answers`, `/finish`, `/review` | web `lib/jlptApi`, ExamRunner/ExamGuard/ListenPlayer va jlpt routes; Expo jlpt/jlpt-test/jlpt-review |
| AI suhbat | `POST /chat`, SSE stream | web chat + SenseiAvatar/SakuraPetals; Expo chat, `expo/fetch` |
| Talaffuz/ovozli AI | `/tts`, `/tts/dialogue` | web speak/senseiVoice/useSpeechRecognition; Expo pronunciation; Capacitor playPronunciation |
| Premium va limitlar | `/premium/plans`, `/me`, `/checkout` | web premium/SubscriptionCard/UpgradeNotice; Expo premium/premium-plan-sheet/game-premium-offer |
| Google Play obuna | `/premium/play/account`, `/play/verify` | Expo `play-premium-sheet.android.tsx`, `expo-iap`; boshqa platformalar `premium-plan-sheet` |
| Profil rasmi/GIF | `/profile/design-access`, `/images/:kind`, `/profile/media/:file`, `/admin/users/:id/profile-gif` | Expo profile-appearance/profile-images/profile-header/avatar/cover/admin-profile-gif |
| Reyting/badge | `/leaderboard`, `/users/me/badges` | web leaderboard/profile; Expo leaderboard |
| Admin | `/admin/stats`, `/users`, `/users/:id/role`, `/users/:id/premium`, `/config`, `/onboarding-analytics`, `/admin/jlpt/*`; books/topics/words CRUD va upload APIlari | web app/admin, AdminGuard/AdminNav; Expo admin-profile-gif |
| Texnik xizmat rejimi | `/config/public`, API `503 maintenance` | web siteConfig/useMaintenance + AppLayoutShell/MaintenanceScreen; Expo umumiy ApiError xabari |
| Hisobni o‘chirish so‘rovi | Email ilovasini ochadi; avtomatik self-delete endpoint chaqirilmaydi | Expo delete-account; web public/delete-account.html |
| Kana/Pomodoro | Jadval/taymer local; talaffuz `/tts` | web tools/alifbo/pomodoro; Expo tools/kana/pomodoro |

## 4. Muhim bog‘liqliklar va holat

### Web

`app/layout → GoogleOAuthProvider → ThemeProvider → AuthProvider → AppLayoutShell → route → hooks/components → Axios API → backend`.

Access token modul xotirasida, refresh token browserning HTTP-only cookie’sida. Sahifa qayta ochilganda `/auth/refresh`, keyin `/auth/me`; 401’da yagona refresh va kutayotgan so‘rovlar navbati ishlaydi. So‘rovga `x-timezone-offset` qo‘shiladi. Axios timeout 15 soniya. Theme localStorage’da saqlanadi; inline script hydrationdan oldin CSS classni o‘rnatadi. Onboarding javoblari localStorage’da vaqtincha turadi va authdan keyin serverga sinxronlanadi.

`useWords` abortable pagination/search + optimistic save/revert + topic completion status. `useDashboard` progress va kun so‘zini parallel oladi; kun so‘zi local kun raqamidan dictionary pagination orqali tanlanadi. `useGameSession` sessiya yaratishdan so‘ng limit holatini yangilaydi. `useGameSubmit` natijani serverda saqlaydi. Frontendda umumiy auth middleware yo‘q: admin guard va ekranlar UX himoyasini beradi, haqiqiy huquqlar backendga tegishli.

`siteConfig` sayt nomini umumiy promise’da keshlaydi; maintenance holatini har 45 soniyada va API 503 eventidan so‘ng yangilaydi. Adminlar maintenance screen’dan o‘tadi. Admin panel statistikani, onboarding analitikasini, user/role/premium boshqaruvini, sozlamalarni, dictionary CSV upload va JLPT savol/media bankini boshqaradi.

### Expo

`expo-router/entry → src/app/_layout → SafeArea/Theme/Auth providers → Stack.Protected → tab/screen → components/lib → fetch API → backend`.

Access token xotirada; native refresh token SecureStore’da, web preview refresh token sessionStorage’da. Cookiega tayanmaydi: `/auth/refresh` va `/logout` body’sida refresh token yuboriladi. Timeout 20 soniya, concurrent refresh bitta promise’da. Hisob tiklanmaguncha protected routes tekshirilmaydi. Google profili tugallanmasa boshqa ekranlar yopiladi. `accountEntryRoute` profilning onboarding/firstLessonCompletedAt holatidan yo‘l tanlaydi. Ulanish xatosi accountdan chiqish sifatida ko‘rsatilmaydi, retry ekrani bor.

Google login native SDKni lazy import qiladi, Expo Go/web/missing client ID holatlarini aniq bildiradi; Android Play Services tekshiriladi; backendga ID token yuboriladi. iOS alohida client ID va URL scheme talab qiladi. Apple login tayyor emas. Telefon oqimi Telegram deep link va status pollingga bog‘liq.

Theme SecureStore/localStorage’da, ketma-ket write bilan saqlanadi; `theme.ts` palette/style cache va eski ranglarni tema rangiga moslash helperini beradi. Search history 5 ta yozuv, maksimal 120 belgi, case-insensitive dedupe va ketma-ket read/write. Welcome ko‘rilgan holati qurilmada turadi. Blocks rekordlari userId bo‘yicha local storage’da; score va combo maksimumlari alohida, concurrent write xavfsiz. Bu rekordlar serverdagi XP yoki reytingning o‘zi emas.

Private card image native’da Bearer header bilan; webda auth fetch → blob URL; unload’da abort/revoke. Public profil rasmlari `/api/profile/media/`dan; GIF animatsiya yashirin ekranda dekodlanmasligi uchun focus guard. JPG/PNG/WebP va GIF uchun alohida picker/size limitlari bor; premium/GIF ruxsatini server tasdiqlaydi.

Pronunciation backend MP3, yangi talaffuz eskisini to‘xtatadi va focus ketganda to‘xtaydi. Game/block effektlari bundled WAV; player pool/rewind/stop/timeout bilan ishlaydi. Bular AI/TTS quota sarflamaydi.

### O‘yinlar

Har bir klient FLASHCARD/TEST/MATCH/WRITE/SHOOTER/BLOCKS/MIXED turlarini biladi. Server sessiyadagi so‘zlarni va MIXED round rejasini beradi; klient tezkor feedback/animatsiya/audio boshqaradi, yakuniy baho/reward/SRS serverda. AnswerCheck NFKC, kana folding, o‘zbek apostrof variantlari, bir nechta tarjima va qavsli izohlarni normalizatsiya qiladi; Japanese direction faqat yozuv/o‘qilishni qabul qiladi. Uchta alohida grading mirrorni birga saqlash zarur.

Web shooter Canvas va shooterRules pure score helpersiga tayangan; Expo shooter native komponent. Web blocks `blockPuzzle` va BlockQuestion; Expo 8×8 blocks-engine, drag/drop, hayot/combo/savol sheet va local record. Expo `blocksAnswerPayload` choice-only UI javobini serverning alternating Japanese/meaning grading shartnomasiga moslaydi. MIXED’da MATCH mashq roundlari scored TEST/WRITE roundlaridan alohida.

### JLPT va AI

Web ExamRunner section/full set uchun umumiy komponent; server deadline’dan qolgan vaqtni oladi, dirty javoblarni 12 soniyada serial flush qiladi, finishdan oldin saqlaydi, qolgan javoblarni finishga ham beradi. ExamGuard Back/reload chiqishini ataylab qilishga yordam beradi. ListenPlayer upload audio bo‘lmasa transcriptni TTS bilan o‘qiydi va full testda once cheklovini qo‘llaydi. Expo runner brief → paper → create/resume attempt → GET state oqimida; choice’dan 800 ms keyin answer batch yuboradi, countdown deadline’dan hisoblanadi, finish barcha savollar uchun chosen/null jo‘natadi.

Web AI chat typed/voice, browser SpeechRecognition, Kon/Yoru sensei va ikki bo‘lakli streaming TTS bilan; Expo chat typed SSE, oxirgi 20 xabar va 90 soniyali timeout. SSE refresh 401’da qayta urinish Expo chatda bor. JS state’dagi suhbat saqlash DB yoki persistent tarix sifatida ko‘rsatilmaydi.

### Capacitor va shared

Capacitor App qidiruvni 250 ms debounce qiladi, bo‘sh query’da natijani tozalaydi, AbortController stale so‘rovni bekor qiladi; 20 compact so‘z qaytaradi. Talaffuz blob URL orqali Audio, yakunda revoke. Auth, premium, o‘yin, JLPT funksiyalari bu klientda yo‘q. `native-sync` HTTPS `/api` manzilini tekshirib build va cap sync bajarish uchun yozilgan; auditda ishga tushirilmadi. Android/iOS kataloglari Capacitor host boilerplate, icon/splash va template testlardan iborat.

Shared paket faqat barrel + to‘rtta type fayl; runtime funksiyasi yo‘q. Klientlar amalda o‘z lokal tiplarini ishlatadi. Shu sabab shared types’ni bugungi backend bilan to‘liq teng deb bo‘lmaydi.

## 5. Koddan tasdiqlangan farqlar va cheklovlar

1. **Web MIXED javob shartnomasi buziladi.** `components/games/MixedGame.tsx:67` `roundIndex` qo‘shadi; `app/games/mixed/page.tsx:58` useGameSubmit’ga yuboradi; `hooks/useGameSubmit.ts:28` uni barcha javoblardan tashlab, faqat `{wordId, answer}` saqlaydi. Backend `src/utils/mixedScoring.ts:26` MATCH’da bor so‘zning roundIndex’siz javobini tashlaydi; `mixedPlan.ts:205` MATCH so‘zlariga keyin TEST round qo‘shadi. Natija: o‘sha to‘g‘ri TEST javoblari recall hisobida noto‘g‘ri/bo‘sh ko‘rinadi. Aynan barcha roundIndex olib tashlangan web holatida bu so‘z uchun `answersByWord` yozuvi bo‘lmaydi, `services/game.service.ts:604`, `:617` faqat shu map yozuvlarini persist qilgani uchun uning SRS upserti bajarilmaydi. Boshqa partial-answer holatida kamida bitta accepted round bor, ammo qolgan recall missing/wrong bo‘lsa, `:637`, `:658` progressni pasaytirishi mumkin. Expo `src/app/game/[type].tsx:131` to‘liq answers jo‘natadi.
2. **JLPT tinglash imkoniyatlari teng emas.** Web `ExamRunner.tsx:401` va `ListenPlayer.tsx:20` transcript/TTS fallback hamda full exam once playback’ni qo‘llaydi. Expo `jlpt-test/[id].tsx:12`, `:22`, `:127` faqat audioUrl playeriga ega; transcript fallback yoki once cheklovi yo‘q. Transcript-only savol mobil ekranda tinglanmaydi.
3. **SHOOTER kirish UX farqi.** Expo `src/lib/games.ts:4` oddiy user uchun SHOOTER’ni vaqtincha qulflaydi. Web games/shooter route va o‘yin ro‘yxatida shu ADMIN cheklovi topilmadi. Bu mobil va webdagi ko‘rinish farqi; backend huquqi alohida tekshiriladi.
4. **Shared shartnomalar eski.** `types/game.ts` GameSession’da rounds/reviewOnly yo‘q; `types/auth.ts` AuthResponse/RefreshResponse’da native refreshToken yo‘q; `types/user.ts` premium/entitlements/avatar/cover/onboarding/GIF holati yo‘q. Hech klient `@vocabjp/shared`ni import qilmaydi. Hozir compile’dan o‘tish shared parity isboti emas.
5. **Auth, media, ovoz va admin imkoniyatlari turlicha.** Keng admin webda; Expo admin GIF ruxsatini boshqaradi. Profil appearance/GIF UI Expo’da; web AuthUser tipida shu profil maydonlari yo‘q. Web typed+voice AI, Expo typed AI. Capacitor faqat search/TTS.
6. **API defaultlari bir xil emas.** Web Axios `/api`ga fallback qiladi, ammo web chat/speak/senseiVoice ayrim helpers `http://localhost:4000/api`ga fallback qiladi (`lib/speak.ts:1`, `lib/senseiVoice.ts:5`, `app/chat/page.tsx:26`). `NEXT_PUBLIC_API_URL` berilmagan deployda bu browser localhostini nishonlash xavfidir. Expo URL bo‘lmasa aniq konfiguratsiya xatosi qaytaradi.
7. **Hisob o‘chirish — so‘rov.** `src/app/delete-account.tsx:15` mailto ochadi; self-service delete API chaqirmaydi. Web public/delete-account ham shu jarayonni tushuntiradi.
8. **README/header izohlari ayrim joyda eskirgan.** Expo README boshida APK/IPA build qilinmaydi deyilgan, keyin local Android/EAS release ish jarayoni mavjud. Web `lib/jlpt.ts` header hali exam bank yo‘q deydi, amaldagi `jlptApi` va runner server bankini ishlatadi. Bunday matnlar kodning hozirgi holatidan ustun qo‘yilmadi.

## 6. Tekshiruvlar

| Tekshiruv | Natija |
|---|---|
| Expo `pnpm exec tsc --noEmit --incremental false` | ✅ exit 0 |
| Capacitor `pnpm exec tsc --noEmit --incremental false` | ✅ exit 0 |
| Expo mavjud Node testlari (account-entry, google-signin, blocks-engine, blocks-record, blocks-answers) | ✅ 22/22, fail 0 |
| Web `pnpm exec tsc --noEmit --incremental false` | ✅ exit 0 |
| Expo `pnpm exec eslint .` (fixsiz) | ✅ exit 0 |

Native Android/iOS build, real qurilma OAuth/billing, browser UX va live API smoke test audit doirasida bajarilmadi. Credentiallar ochilmadi; `.env` qiymatlari hisobotga chiqarilmadi.

### Qo‘shimcha helper va komponent rollari

| Guruh | O‘rganilgan fayllar | Vazifa va bog‘liqlik |
|---|---|---|
| Web umumiy helpers | utils, types, answerCheck | className/son/sana/league yordamchilari, lokal API tiplar, tezkor grading; component va hooklarga import |
| Web ovoz | speak, senseiVoice, useSpeechRecognition, gameAudio | dictionary/JLPT MP3, stream AI dialog MP3, browser STT, Web Audio blocks effektlari/music/mute |
| Web o‘yin pure kod | blockPuzzle, shooterRules | grid collision/line clear/combo/game-over; shooter XP/multiplier/level/bonus hisoblari; UI renderdan ajratilgan |
| Web JLPT | jlpt, jlptApi | section/level metadata va format matni; test/set/attempt API, media URL rebasing |
| Web auth/onboarding | SetupProfileModal, OnboardingQuiz, onboarding | Google username va optional password; maqsad/level/time/style/source savollari; pending javoblar storage sync |
| Web navigation | NavBar, Footer, AppLayoutShell, MobileActionSheet, ThemeToggle | guest/authed desktop/mobile menyu; action modal; theme; route o‘zgarishida sheet yopish |
| Web turlar | SpotlightTour, DashboardTour, SectionTour | DOM target rect/overlay va nav kartalari, server completion flags |
| Web lug‘at UI | BookCard, TopicCard, WordCard, WordResultRow, WordDetail, WordFilters, Pagination | list/detail/filter/paging; save toggles/note/TTS; library/save holatini UI bilan moslash |
| Web library UI | Visibility, TopicStudy, PrivateCardImage | public/private nishon; flip/swipe kartochka va game link; authorization bilan blob image |
| Web mukofot/premium UI | LeagueIcon, BadgeIcon, PremiumBadge, SubscriptionCard, UpgradeNotice | reyting/badge belgilar; tier strip/quota bar/upgrade CTA; server entitlementlar |
| Web AI dekor | SenseiAvatar, SakuraPetals | sensei ovoziga animatsiya, chat fon dekoratsiyasi |
| Web umumiy holatlar | BrandMark, LandingPage, MaintenanceScreen, error/not-found | brend/guest mahsulot tanishtiruvi, service/error holatlari |
| Expo umumiy UI | ui, back-header, brand-mark, app-background, keyboard-sheet | reusable Screen/Card/Field/buttons/notices/loading, safe-area/header, dekor va keyboard-aware sheet |
| Expo auth/tur | auth-entry, privacy-consent, app-tour, account-entry, welcome | auth form va maxfiylik roziligi, target overlay, profile completion routing, qurilma first-open holati |
| Expo theme | theme, theme-provider, premium-theme | light/dark tokenlar, style cache, persistent tanlov, premium palette/day tint moslashuvi |
| Expo profil | profile-images, profile-image-focus, profile-avatar, profile-cover, profile-header | image pick/upload/public URL, focus-based GIF ijro, fallback va header statistikalar |
| Expo o‘quv material | topic-editor, topic-study, card-image, mastery-stats | draft cards va upload; flip cards/game links/toolbar; private media; SRS progress ko‘rsatish |
| Expo o‘yin yordamchilar | games, answer-check, game-answer-stats, blocks-engine | turlar/session contract/lock/blocks answer adapter, grading, MIXED scored-round stats, pure 8×8 engine |
| Expo o‘yin saqlash | blocks-record, blocks-record-storage | validatsiyalangan score/combo maksimum, per-user key, concurrent serial storage |
| Expo ovoz | pronunciation, game-sounds, sound-playback, block-sounds | server MP3, bundled WAV/voice pools, native seek sequencing, focus cleanup |
| Expo premium | premium, premium-icon, premium-plan-sheet, play-premium-sheet, game-premium-offer | plan/limit/tier helpers va purchase UI; Android platform suffix Google Play IAP tanlaydi, qolgan platformalar Telegram checkout sheet |
| Expo game UI | flashcard-game, quiz-game, match-game, mixed-game, shooter-game, blocks-game, wrong-answer-sheet, game-progress-bar | gameplay va feedback; umumiy game/[type] session/result/API oqimiga ulanadi |
| Marketing scripts/assets | create-icons.py; create-feature-graphic/create-play-feature/create-play-screenshots.cjs; marketing PNG/JPG/SVG | app/Play icon/feature/screenshot grafika generatorlari. Store screenshotlar skript bilan chizilgan marketing vizuallar; live telefondan olingan test dalili emas |
| Ovoz generatori/litsenziya | generate-block-sounds.cjs; assets/sounds/* README/LICENSE/WAV | blok effektlari generatori va games effektlarining CC0 manba/litsenziyalari |
| Native build script | build-local-android.cjs | Expo prebuild, SDK-compatible autolinking preflight, Gradle APK/AAB, imzo tekshirish; auditda bajarilmadi |
| Capacitor native host | MainActivity.java, AppDelegate/SceneDelegate.swift, CapApp-SPM, Gradle/Xcode/plist/storyboard | React UIga native WebView bridge, deep-link forwarding, Android/iOS packaging; application domain biznes kodi bu hostlarda yo‘q |

```mermaid
flowchart LR
  W["✅ Next.js web"] --> WA["✅ Axios + AuthContext"]
  E["✅ Expo native"] --> EA["✅ fetch + SecureStore + AuthProvider"]
  C["✅ Capacitor dictionary"] --> CA["✅ public fetch"]
  WA --> B["Backend /api"]
  EA --> B
  CA --> B
  E --> P["Google SDK / Play IAP"]
  P --> B
  W --> V["Browser STT / TTS audio"]
  E --> A["Expo audio / bundled WAV"]
  W --> L["localStorage theme/onboarding"]
  E --> S["SecureStore theme/history/records"]
  T["✅ Shared tiplar"] -. hozir import topilmadi .-> W
  T -. hozir import topilmadi .-> E
```

## 7. Fayl bo‘yicha qamrov

Quyidagi reyestr barcha ochiq klient manbasi/config/docs/asset fayllarini sanaydi. `✅ source` — matn o‘qilib, import/export/API/function tuzilmasi skanerlangan; `✅ text/config` — konfiguratsiya yoki yordamchi matn sifatida tekshirilgan; `✅ asset metadata` — binary turi/hajmi/vazifasi. Build/cache/vendor/credentiallar bu reyestrga kiritilmagan. Birinchi jadval sonlari rg ochiq inventariga tegishli; hidden example/ignore fayllar reyestrda qo‘shimcha sanalishi mumkin.

### apps/frontend

| Holat | Fayl | Qator/hajm |
|---|---|---|
| ✅ text/config | `apps/frontend/README.md` | 36 qator |
| ✅ source | `apps/frontend/app/admin/analytics/page.tsx` | 162 qator |
| ✅ source | `apps/frontend/app/admin/config/page.tsx` | 577 qator |
| ✅ source | `apps/frontend/app/admin/jlpt/[testId]/page.tsx` | 826 qator |
| ✅ source | `apps/frontend/app/admin/jlpt/page.tsx` | 272 qator |
| ✅ source | `apps/frontend/app/admin/layout.tsx` | 19 qator |
| ✅ source | `apps/frontend/app/admin/page.tsx` | 160 qator |
| ✅ source | `apps/frontend/app/admin/topics/page.tsx` | 794 qator |
| ✅ source | `apps/frontend/app/admin/upload/page.tsx` | 483 qator |
| ✅ source | `apps/frontend/app/admin/users/page.tsx` | 545 qator |
| ✅ source | `apps/frontend/app/admin/words/page.tsx` | 1096 qator |
| ✅ source | `apps/frontend/app/auth/login/page.tsx` | 434 qator |
| ✅ source | `apps/frontend/app/auth/register/page.tsx` | 513 qator |
| ✅ source | `apps/frontend/app/chat/page.tsx` | 726 qator |
| ✅ source | `apps/frontend/app/dictionary/[bookId]/page.tsx` | 145 qator |
| ✅ source | `apps/frontend/app/dictionary/page.tsx` | 912 qator |
| ✅ source | `apps/frontend/app/dictionary/topics/[topicId]/page.tsx` | 89 qator |
| ✅ source | `apps/frontend/app/dictionary/users/[username]/page.tsx` | 318 qator |
| ✅ source | `apps/frontend/app/dictionary/words/[wordId]/page.tsx` | 196 qator |
| ✅ source | `apps/frontend/app/dictionary/words/page.tsx` | 211 qator |
| ✅ source | `apps/frontend/app/error.tsx` | 21 qator |
| ✅ asset metadata | `apps/frontend/app/favicon.ico` | 25931 bytes |
| ✅ asset metadata | `apps/frontend/app/fonts/GeistMonoVF.woff` | 67864 bytes |
| ✅ asset metadata | `apps/frontend/app/fonts/GeistVF.woff` | 66268 bytes |
| ✅ source | `apps/frontend/app/games/blocks/page.tsx` | 177 qator |
| ✅ source | `apps/frontend/app/games/cards/page.tsx` | 117 qator |
| ✅ source | `apps/frontend/app/games/match/page.tsx` | 89 qator |
| ✅ source | `apps/frontend/app/games/mixed/page.tsx` | 235 qator |
| ✅ source | `apps/frontend/app/games/page.tsx` | 565 qator |
| ✅ source | `apps/frontend/app/games/shooter/page.tsx` | 98 qator |
| ✅ source | `apps/frontend/app/games/test/page.tsx` | 97 qator |
| ✅ source | `apps/frontend/app/games/write/page.tsx` | 101 qator |
| ✅ text/config | `apps/frontend/app/globals.css` | 385 qator |
| ✅ source | `apps/frontend/app/jlpt/[section]/page.tsx` | 191 qator |
| ✅ source | `apps/frontend/app/jlpt/full/page.tsx` | 219 qator |
| ✅ source | `apps/frontend/app/jlpt/page.tsx` | 354 qator |
| ✅ source | `apps/frontend/app/jlpt/result/[attemptId]/page.tsx` | 212 qator |
| ✅ source | `apps/frontend/app/jlpt/review/[attemptId]/page.tsx` | 390 qator |
| ✅ source | `apps/frontend/app/jlpt/run/[testId]/page.tsx` | 8 qator |
| ✅ source | `apps/frontend/app/jlpt/run/set/[setId]/page.tsx` | 8 qator |
| ✅ source | `apps/frontend/app/jlpt/test/[testId]/page.tsx` | 222 qator |
| ✅ source | `apps/frontend/app/layout.tsx` | 57 qator |
| ✅ source | `apps/frontend/app/leaderboard/page.tsx` | 224 qator |
| ✅ source | `apps/frontend/app/library/books/[bookId]/page.tsx` | 439 qator |
| ✅ source | `apps/frontend/app/library/page.tsx` | 903 qator |
| ✅ source | `apps/frontend/app/library/topics/[topicId]/page.tsx` | 694 qator |
| ✅ source | `apps/frontend/app/library/topics/new/page.tsx` | 139 qator |
| ✅ source | `apps/frontend/app/not-found.tsx` | 9 qator |
| ✅ source | `apps/frontend/app/onboarding/first-lesson/page.tsx` | 251 qator |
| ✅ source | `apps/frontend/app/onboarding/tour/page.tsx` | 6 qator |
| ✅ source | `apps/frontend/app/page.tsx` | 560 qator |
| ✅ source | `apps/frontend/app/premium/page.tsx` | 1018 qator |
| ✅ source | `apps/frontend/app/profile/page.tsx` | 666 qator |
| ✅ source | `apps/frontend/app/profile/saved/page.tsx` | 331 qator |
| ✅ source | `apps/frontend/app/tools/alifbo/page.tsx` | 179 qator |
| ✅ source | `apps/frontend/app/tools/page.tsx` | 80 qator |
| ✅ source | `apps/frontend/app/tools/pomodoro/page.tsx` | 231 qator |
| ✅ source | `apps/frontend/components/admin/AdminGuard.tsx` | 37 qator |
| ✅ source | `apps/frontend/components/admin/AdminNav.tsx` | 52 qator |
| ✅ source | `apps/frontend/components/auth/OnboardingQuiz.tsx` | 497 qator |
| ✅ source | `apps/frontend/components/auth/SetupProfileModal.tsx` | 360 qator |
| ✅ source | `apps/frontend/components/chat/SakuraPetals.tsx` | 57 qator |
| ✅ source | `apps/frontend/components/chat/SenseiAvatar.tsx` | 240 qator |
| ✅ source | `apps/frontend/components/dictionary/BookCard.tsx` | 255 qator |
| ✅ source | `apps/frontend/components/dictionary/TopicCard.tsx` | 127 qator |
| ✅ source | `apps/frontend/components/dictionary/WordCard.tsx` | 187 qator |
| ✅ source | `apps/frontend/components/dictionary/WordDetail.tsx` | 259 qator |
| ✅ source | `apps/frontend/components/dictionary/WordFilters.tsx` | 163 qator |
| ✅ source | `apps/frontend/components/dictionary/WordResultRow.tsx` | 156 qator |
| ✅ source | `apps/frontend/components/games/BlockBlastGame.tsx` | 535 qator |
| ✅ source | `apps/frontend/components/games/BlockQuestion.tsx` | 211 qator |
| ✅ source | `apps/frontend/components/games/FlashcardGame.tsx` | 204 qator |
| ✅ source | `apps/frontend/components/games/GameResults.tsx` | 164 qator |
| ✅ source | `apps/frontend/components/games/GameSetup.tsx` | 325 qator |
| ✅ source | `apps/frontend/components/games/MatchGame.tsx` | 234 qator |
| ✅ source | `apps/frontend/components/games/MixedGame.tsx` | 545 qator |
| ✅ source | `apps/frontend/components/games/ShooterCanvas.tsx` | 634 qator |
| ✅ source | `apps/frontend/components/games/ShooterResults.tsx` | 175 qator |
| ✅ source | `apps/frontend/components/games/TestGame.tsx` | 168 qator |
| ✅ source | `apps/frontend/components/games/WriteGame.tsx` | 195 qator |
| ✅ source | `apps/frontend/components/jlpt/ExamGuard.tsx` | 136 qator |
| ✅ source | `apps/frontend/components/jlpt/ExamRunner.tsx` | 632 qator |
| ✅ source | `apps/frontend/components/jlpt/ListenPlayer.tsx` | 150 qator |
| ✅ source | `apps/frontend/components/jlpt/StartAction.tsx` | 102 qator |
| ✅ source | `apps/frontend/components/jlpt/StartTestButton.tsx` | 97 qator |
| ✅ source | `apps/frontend/components/landing/LandingPage.tsx` | 921 qator |
| ✅ source | `apps/frontend/components/layout/AppLayoutShell.tsx` | 458 qator |
| ✅ source | `apps/frontend/components/layout/DashboardTour.tsx` | 278 qator |
| ✅ source | `apps/frontend/components/layout/Footer.tsx` | 93 qator |
| ✅ source | `apps/frontend/components/layout/MaintenanceScreen.tsx` | 48 qator |
| ✅ source | `apps/frontend/components/layout/MobileActionSheet.tsx` | 114 qator |
| ✅ source | `apps/frontend/components/layout/NavBar.tsx` | 298 qator |
| ✅ source | `apps/frontend/components/layout/SectionTour.tsx` | 51 qator |
| ✅ source | `apps/frontend/components/layout/SpotlightTour.tsx` | 243 qator |
| ✅ source | `apps/frontend/components/layout/ThemeToggle.tsx` | 35 qator |
| ✅ source | `apps/frontend/components/library/PrivateCardImage.tsx` | 25 qator |
| ✅ source | `apps/frontend/components/library/TopicStudy.tsx` | 203 qator |
| ✅ source | `apps/frontend/components/library/Visibility.tsx` | 84 qator |
| ✅ source | `apps/frontend/components/premium/PremiumBadge.tsx` | 80 qator |
| ✅ source | `apps/frontend/components/premium/SubscriptionCard.tsx` | 260 qator |
| ✅ source | `apps/frontend/components/premium/UpgradeNotice.tsx` | 138 qator |
| ✅ source | `apps/frontend/components/ui/BadgeIcon.tsx` | 60 qator |
| ✅ source | `apps/frontend/components/ui/BrandMark.tsx` | 21 qator |
| ✅ source | `apps/frontend/components/ui/LeagueIcon.tsx` | 30 qator |
| ✅ source | `apps/frontend/components/ui/Pagination.tsx` | 110 qator |
| ✅ source | `apps/frontend/context/AuthContext.tsx` | 254 qator |
| ✅ source | `apps/frontend/context/ThemeContext.tsx` | 81 qator |
| ✅ source | `apps/frontend/hooks/useBooks.ts` | 52 qator |
| ✅ source | `apps/frontend/hooks/useDashboard.ts` | 104 qator |
| ✅ source | `apps/frontend/hooks/useGameSession.ts` | 76 qator |
| ✅ source | `apps/frontend/hooks/useGameSubmit.ts` | 52 qator |
| ✅ source | `apps/frontend/hooks/useSafeTimeout.ts` | 35 qator |
| ✅ source | `apps/frontend/hooks/useTopics.ts` | 47 qator |
| ✅ source | `apps/frontend/hooks/useWords.ts` | 100 qator |
| ✅ source | `apps/frontend/lib/answerCheck.ts` | 118 qator |
| ✅ source | `apps/frontend/lib/api.ts` | 143 qator |
| ✅ source | `apps/frontend/lib/blockPuzzle.ts` | 236 qator |
| ✅ source | `apps/frontend/lib/gameAudio.ts` | 184 qator |
| ✅ source | `apps/frontend/lib/jlpt.ts` | 184 qator |
| ✅ source | `apps/frontend/lib/jlptApi.ts` | 134 qator |
| ✅ source | `apps/frontend/lib/onboarding.ts` | 60 qator |
| ✅ source | `apps/frontend/lib/senseiVoice.ts` | 176 qator |
| ✅ source | `apps/frontend/lib/shooterRules.ts` | 100 qator |
| ✅ source | `apps/frontend/lib/siteConfig.ts` | 119 qator |
| ✅ source | `apps/frontend/lib/speak.ts` | 69 qator |
| ✅ source | `apps/frontend/lib/types.ts` | 351 qator |
| ✅ source | `apps/frontend/lib/useSpeechRecognition.ts` | 222 qator |
| ✅ source | `apps/frontend/lib/utils.ts` | 34 qator |
| ✅ source | `apps/frontend/next.config.mjs` | 25 qator |
| ✅ text/config | `apps/frontend/package.json` | 38 qator |
| ✅ source | `apps/frontend/postcss.config.mjs` | 8 qator |
| ✅ asset metadata | `apps/frontend/public/brand-mark.png` | 8561 bytes |
| ✅ text/config | `apps/frontend/public/delete-account.html` | 24 qator |
| ✅ text/config | `apps/frontend/public/privacy.html` | 45 qator |
| ✅ source | `apps/frontend/tailwind.config.ts` | 134 qator |
| ✅ text/config | `apps/frontend/tsconfig.json` | 26 qator |

Qamrov: 136 ochiq fayl; 126 source fayl; 30914 source qator.

✅ `apps/frontend/.gitignore` — nomi/hajmi/roli inventarizatsiya qilindi; maxfiy qiymatlar olinmadi.

### apps/expo-preview

| Holat | Fayl | Qator/hajm |
|---|---|---|
| ✅ asset metadata | `apps/expo-preview/.env.example` | 223 bytes |
| ✅ text/config | `apps/expo-preview/AGENTS.md` | 41 qator |
| ✅ text/config | `apps/expo-preview/CLAUDE.md` | 1 qator |
| ✅ asset metadata | `apps/expo-preview/LICENSE` | 1106 bytes |
| ✅ text/config | `apps/expo-preview/README.md` | 139 qator |
| ✅ source | `apps/expo-preview/app.config.ts` | 16 qator |
| ✅ text/config | `apps/expo-preview/app.json` | 64 qator |
| ✅ text/config | `apps/expo-preview/assets/GOOGLE_SIGNIN_ASSET.md` | 6 qator |
| ✅ asset metadata | `apps/expo-preview/assets/android-icon-background.png` | 6494 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/android-icon-foreground.png` | 41218 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/android-icon-monochrome.png` | 13032 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/edujp-app-icon.png` | 914709 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/edujp-mark.png` | 869281 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/favicon.png` | 3021 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/google-signin-icon.png` | 4900 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/icon.png` | 41160 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/marketing/feature-background.png` | 1500744 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/marketing/phone-screenshots/01-bosh-sahifa.png` | 126362 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/marketing/phone-screenshots/02-lugat.png` | 217702 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/marketing/phone-screenshots/03-oyinlar.png` | 193791 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/marketing/phone-screenshots/04-jlpt.png` | 129231 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/marketing/phone-screenshots/05-blok-oyini.png` | 148075 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/marketing/phone-screenshots/preview-all-five.jpg` | 111416 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/marketing/play-store-feature-graphic-1024x500.png` | 485040 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/play-store-feature-graphic-1024x500.png` | 133033 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/play-store-icon-512.png` | 17315 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/premium-star.svg` | 524 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/sounds/blocks/clear.wav` | 25402 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/sounds/blocks/correct.wav` | 20330 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/sounds/blocks/denied.wav` | 12394 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/sounds/blocks/over.wav` | 36206 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/sounds/blocks/pick.wav` | 4896 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/sounds/blocks/place.wav` | 5778 bytes |
| ✅ text/config | `apps/expo-preview/assets/sounds/games/LICENSE-Interface.txt` | 22 qator |
| ✅ text/config | `apps/expo-preview/assets/sounds/games/LICENSE-Jingles.txt` | 21 qator |
| ✅ text/config | `apps/expo-preview/assets/sounds/games/README.md` | 20 qator |
| ✅ asset metadata | `apps/expo-preview/assets/sounds/games/complete.wav` | 202008 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/sounds/games/correct.wav` | 47584 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/sounds/games/wrong.wav` | 29072 bytes |
| ✅ asset metadata | `apps/expo-preview/assets/splash-icon.png` | 41218 bytes |
| ✅ source | `apps/expo-preview/babel.config.js` | 10 qator |
| ✅ text/config | `apps/expo-preview/eas.json` | 24 qator |
| ✅ source | `apps/expo-preview/eslint.config.js` | 22 qator |
| ✅ asset metadata | `apps/expo-preview/icon.png` | 41160 bytes |
| ✅ source | `apps/expo-preview/metro.config.js` | 32 qator |
| ✅ text/config | `apps/expo-preview/package.json` | 52 qator |
| ✅ source | `apps/expo-preview/scripts/account-entry.test.cjs` | 41 qator |
| ✅ source | `apps/expo-preview/scripts/blocks-answers.test.cjs` | 35 qator |
| ✅ source | `apps/expo-preview/scripts/blocks-engine.test.cjs` | 38 qator |
| ✅ source | `apps/expo-preview/scripts/blocks-record.test.cjs` | 41 qator |
| ✅ source | `apps/expo-preview/scripts/build-local-android.cjs` | 107 qator |
| ✅ source | `apps/expo-preview/scripts/create-feature-graphic.cjs` | 36 qator |
| ✅ source | `apps/expo-preview/scripts/create-icons.py` | 57 qator |
| ✅ source | `apps/expo-preview/scripts/create-play-feature.cjs` | 44 qator |
| ✅ source | `apps/expo-preview/scripts/create-play-screenshots.cjs` | 188 qator |
| ✅ source | `apps/expo-preview/scripts/generate-block-sounds.cjs` | 37 qator |
| ✅ source | `apps/expo-preview/scripts/google-signin.test.cjs` | 88 qator |
| ✅ source | `apps/expo-preview/src/app/(tabs)/_layout.tsx` | 142 qator |
| ✅ source | `apps/expo-preview/src/app/(tabs)/actions.tsx` | 3 qator |
| ✅ source | `apps/expo-preview/src/app/(tabs)/dictionary.tsx` | 151 qator |
| ✅ source | `apps/expo-preview/src/app/(tabs)/games.tsx` | 127 qator |
| ✅ source | `apps/expo-preview/src/app/(tabs)/index.tsx` | 242 qator |
| ✅ source | `apps/expo-preview/src/app/(tabs)/library.tsx` | 124 qator |
| ✅ source | `apps/expo-preview/src/app/_layout.tsx` | 69 qator |
| ✅ source | `apps/expo-preview/src/app/admin-profile-gif.tsx` | 62 qator |
| ✅ source | `apps/expo-preview/src/app/book/[id].tsx` | 49 qator |
| ✅ source | `apps/expo-preview/src/app/change-password.tsx` | 47 qator |
| ✅ source | `apps/expo-preview/src/app/chat.tsx` | 105 qator |
| ✅ source | `apps/expo-preview/src/app/community-book/[id].tsx` | 54 qator |
| ✅ source | `apps/expo-preview/src/app/community-topic/[id].tsx` | 59 qator |
| ✅ source | `apps/expo-preview/src/app/community-user/[username].tsx` | 70 qator |
| ✅ source | `apps/expo-preview/src/app/complete-google-profile.tsx` | 44 qator |
| ✅ source | `apps/expo-preview/src/app/delete-account.tsx` | 62 qator |
| ✅ source | `apps/expo-preview/src/app/first-lesson.tsx` | 72 qator |
| ✅ source | `apps/expo-preview/src/app/game/[type].tsx` | 181 qator |
| ✅ source | `apps/expo-preview/src/app/index.tsx` | 21 qator |
| ✅ source | `apps/expo-preview/src/app/jlpt-review/[id].tsx` | 52 qator |
| ✅ source | `apps/expo-preview/src/app/jlpt-test/[id].tsx` | 136 qator |
| ✅ source | `apps/expo-preview/src/app/jlpt.tsx` | 47 qator |
| ✅ source | `apps/expo-preview/src/app/leaderboard.tsx` | 38 qator |
| ✅ source | `apps/expo-preview/src/app/my-book/[id].tsx` | 85 qator |
| ✅ source | `apps/expo-preview/src/app/my-topic/[id].tsx` | 170 qator |
| ✅ source | `apps/expo-preview/src/app/new-topic.tsx` | 1 qator |
| ✅ source | `apps/expo-preview/src/app/onboarding.tsx` | 69 qator |
| ✅ source | `apps/expo-preview/src/app/premium.tsx` | 142 qator |
| ✅ source | `apps/expo-preview/src/app/profile-appearance.tsx` | 107 qator |
| ✅ source | `apps/expo-preview/src/app/profile.tsx` | 80 qator |
| ✅ source | `apps/expo-preview/src/app/register-phone.tsx` | 68 qator |
| ✅ source | `apps/expo-preview/src/app/saved-words.tsx` | 33 qator |
| ✅ source | `apps/expo-preview/src/app/search.tsx` | 154 qator |
| ✅ source | `apps/expo-preview/src/app/tools.tsx` | 24 qator |
| ✅ source | `apps/expo-preview/src/app/tools/kana.tsx` | 25 qator |
| ✅ source | `apps/expo-preview/src/app/tools/pomodoro.tsx` | 39 qator |
| ✅ source | `apps/expo-preview/src/app/topic/[id].tsx` | 77 qator |
| ✅ source | `apps/expo-preview/src/app/welcome.tsx` | 80 qator |
| ✅ source | `apps/expo-preview/src/app/word/[id].tsx` | 72 qator |
| ✅ source | `apps/expo-preview/src/components/app-background.tsx` | 35 qator |
| ✅ source | `apps/expo-preview/src/components/app-tour.tsx` | 81 qator |
| ✅ source | `apps/expo-preview/src/components/auth-entry.tsx` | 168 qator |
| ✅ source | `apps/expo-preview/src/components/back-header.tsx` | 20 qator |
| ✅ source | `apps/expo-preview/src/components/brand-mark.tsx` | 11 qator |
| ✅ source | `apps/expo-preview/src/components/card-image.tsx` | 54 qator |
| ✅ source | `apps/expo-preview/src/components/game-premium-offer.tsx` | 39 qator |
| ✅ source | `apps/expo-preview/src/components/games/blocks-game.tsx` | 255 qator |
| ✅ source | `apps/expo-preview/src/components/games/flashcard-game.tsx` | 160 qator |
| ✅ source | `apps/expo-preview/src/components/games/game-progress-bar.tsx` | 35 qator |
| ✅ source | `apps/expo-preview/src/components/games/match-game.tsx` | 94 qator |
| ✅ source | `apps/expo-preview/src/components/games/mixed-game.tsx` | 31 qator |
| ✅ source | `apps/expo-preview/src/components/games/quiz-game.tsx` | 98 qator |
| ✅ source | `apps/expo-preview/src/components/games/shooter-game.tsx` | 113 qator |
| ✅ source | `apps/expo-preview/src/components/games/wrong-answer-sheet.tsx` | 53 qator |
| ✅ source | `apps/expo-preview/src/components/keyboard-sheet.tsx` | 46 qator |
| ✅ source | `apps/expo-preview/src/components/mastery-stats.tsx` | 66 qator |
| ✅ source | `apps/expo-preview/src/components/play-premium-sheet.android.tsx` | 151 qator |
| ✅ source | `apps/expo-preview/src/components/play-premium-sheet.tsx` | 1 qator |
| ✅ source | `apps/expo-preview/src/components/premium-icon.tsx` | 9 qator |
| ✅ source | `apps/expo-preview/src/components/premium-plan-sheet.tsx` | 209 qator |
| ✅ source | `apps/expo-preview/src/components/privacy-consent.tsx` | 39 qator |
| ✅ source | `apps/expo-preview/src/components/profile-avatar.tsx` | 15 qator |
| ✅ source | `apps/expo-preview/src/components/profile-cover.tsx` | 32 qator |
| ✅ source | `apps/expo-preview/src/components/profile-header.tsx` | 61 qator |
| ✅ source | `apps/expo-preview/src/components/topic-editor.tsx` | 216 qator |
| ✅ source | `apps/expo-preview/src/components/topic-study.tsx` | 152 qator |
| ✅ source | `apps/expo-preview/src/components/ui.tsx` | 133 qator |
| ✅ source | `apps/expo-preview/src/lib/account-entry.ts` | 16 qator |
| ✅ source | `apps/expo-preview/src/lib/answer-check.ts` | 25 qator |
| ✅ source | `apps/expo-preview/src/lib/api.ts` | 140 qator |
| ✅ source | `apps/expo-preview/src/lib/auth.tsx` | 127 qator |
| ✅ source | `apps/expo-preview/src/lib/block-sounds.ts` | 30 qator |
| ✅ source | `apps/expo-preview/src/lib/blocks-engine.ts` | 59 qator |
| ✅ source | `apps/expo-preview/src/lib/blocks-record-storage.ts` | 11 qator |
| ✅ source | `apps/expo-preview/src/lib/blocks-record.ts` | 40 qator |
| ✅ source | `apps/expo-preview/src/lib/game-answer-stats.ts` | 16 qator |
| ✅ source | `apps/expo-preview/src/lib/game-sounds.ts` | 76 qator |
| ✅ source | `apps/expo-preview/src/lib/games.ts` | 47 qator |
| ✅ source | `apps/expo-preview/src/lib/google-signin.ts` | 48 qator |
| ✅ source | `apps/expo-preview/src/lib/premium-theme.ts` | 60 qator |
| ✅ source | `apps/expo-preview/src/lib/premium.ts` | 37 qator |
| ✅ source | `apps/expo-preview/src/lib/profile-image-focus.ts` | 12 qator |
| ✅ source | `apps/expo-preview/src/lib/profile-images.ts` | 45 qator |
| ✅ source | `apps/expo-preview/src/lib/pronunciation.ts` | 78 qator |
| ✅ source | `apps/expo-preview/src/lib/search-history.ts` | 65 qator |
| ✅ source | `apps/expo-preview/src/lib/sound-playback.ts` | 55 qator |
| ✅ source | `apps/expo-preview/src/lib/theme-provider.tsx` | 50 qator |
| ✅ source | `apps/expo-preview/src/lib/theme.ts` | 183 qator |
| ✅ source | `apps/expo-preview/src/lib/welcome.ts` | 16 qator |
| ✅ text/config | `apps/expo-preview/tsconfig.json` | 12 qator |

Qamrov: 147 ochiq fayl; 104 source fayl; 7588 source qator.

✅ `apps/expo-preview/.env.example` — nomi/hajmi/roli inventarizatsiya qilindi; maxfiy qiymatlar olinmadi.

✅ `apps/expo-preview/.gitignore` — nomi/hajmi/roli inventarizatsiya qilindi; maxfiy qiymatlar olinmadi.

### apps/mobile

| Holat | Fayl | Qator/hajm |
|---|---|---|
| ✅ asset metadata | `apps/mobile/.env.example` | 189 bytes |
| ✅ text/config | `apps/mobile/README.md` | 13 qator |
| ✅ text/config | `apps/mobile/android/app/build.gradle` | 54 qator |
| ✅ text/config | `apps/mobile/android/app/capacitor.build.gradle` | 19 qator |
| ✅ asset metadata | `apps/mobile/android/app/proguard-rules.pro` | 751 bytes |
| ✅ source | `apps/mobile/android/app/src/androidTest/java/com/getcapacitor/myapp/ExampleInstrumentedTest.java` | 26 qator |
| ✅ text/config | `apps/mobile/android/app/src/main/AndroidManifest.xml` | 41 qator |
| ✅ source | `apps/mobile/android/app/src/main/java/com/vocabjp/mobile/MainActivity.java` | 5 qator |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/drawable-land-hdpi/splash.png` | 7705 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/drawable-land-mdpi/splash.png` | 4040 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/drawable-land-xhdpi/splash.png` | 9251 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/drawable-land-xxhdpi/splash.png` | 13984 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/drawable-land-xxxhdpi/splash.png` | 17683 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/drawable-port-hdpi/splash.png` | 7934 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/drawable-port-mdpi/splash.png` | 4096 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/drawable-port-xhdpi/splash.png` | 9875 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/drawable-port-xxhdpi/splash.png` | 13346 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/drawable-port-xxxhdpi/splash.png` | 17489 bytes |
| ✅ text/config | `apps/mobile/android/app/src/main/res/drawable-v24/ic_launcher_foreground.xml` | 34 qator |
| ✅ text/config | `apps/mobile/android/app/src/main/res/drawable/ic_launcher_background.xml` | 170 qator |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/drawable/splash.png` | 4040 bytes |
| ✅ text/config | `apps/mobile/android/app/src/main/res/layout/activity_main.xml` | 12 qator |
| ✅ text/config | `apps/mobile/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml` | 5 qator |
| ✅ text/config | `apps/mobile/android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml` | 5 qator |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-hdpi/ic_launcher.png` | 2786 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png` | 3450 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png` | 4341 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-mdpi/ic_launcher.png` | 1869 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png` | 2110 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png` | 2725 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-xhdpi/ic_launcher.png` | 3981 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png` | 5036 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png` | 6593 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png` | 6644 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png` | 9793 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png` | 10455 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png` | 9441 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png` | 15529 bytes |
| ✅ asset metadata | `apps/mobile/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png` | 15916 bytes |
| ✅ text/config | `apps/mobile/android/app/src/main/res/values/ic_launcher_background.xml` | 4 qator |
| ✅ text/config | `apps/mobile/android/app/src/main/res/values/strings.xml` | 7 qator |
| ✅ text/config | `apps/mobile/android/app/src/main/res/values/styles.xml` | 22 qator |
| ✅ text/config | `apps/mobile/android/app/src/main/res/xml/file_paths.xml` | 5 qator |
| ✅ source | `apps/mobile/android/app/src/test/java/com/getcapacitor/myapp/ExampleUnitTest.java` | 18 qator |
| ✅ text/config | `apps/mobile/android/build.gradle` | 29 qator |
| ✅ text/config | `apps/mobile/android/capacitor.settings.gradle` | 3 qator |
| ✅ text/config | `apps/mobile/android/gradle.properties` | 22 qator |
| ✅ asset metadata | `apps/mobile/android/gradle/wrapper/gradle-wrapper.jar` | 43764 bytes |
| ✅ text/config | `apps/mobile/android/gradle/wrapper/gradle-wrapper.properties` | 7 qator |
| ✅ text/config | `apps/mobile/android/gradlew` | 251 qator |
| ✅ text/config | `apps/mobile/android/gradlew.bat` | 94 qator |
| ✅ text/config | `apps/mobile/android/settings.gradle` | 5 qator |
| ✅ text/config | `apps/mobile/android/variables.gradle` | 16 qator |
| ✅ source | `apps/mobile/capacitor.config.ts` | 10 qator |
| ✅ text/config | `apps/mobile/index.html` | 13 qator |
| ✅ text/config | `apps/mobile/ios/App/App.xcodeproj/project.pbxproj` | 380 qator |
| ✅ text/config | `apps/mobile/ios/App/App.xcodeproj/project.xcworkspace/xcshareddata/IDEWorkspaceChecks.plist` | 8 qator |
| ✅ source | `apps/mobile/ios/App/App/AppDelegate.swift` | 44 qator |
| ✅ asset metadata | `apps/mobile/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png` | 110522 bytes |
| ✅ text/config | `apps/mobile/ios/App/App/Assets.xcassets/AppIcon.appiconset/Contents.json` | 14 qator |
| ✅ text/config | `apps/mobile/ios/App/App/Assets.xcassets/Contents.json` | 6 qator |
| ✅ text/config | `apps/mobile/ios/App/App/Assets.xcassets/Splash.imageset/Contents.json` | 23 qator |
| ✅ asset metadata | `apps/mobile/ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732-1.png` | 41273 bytes |
| ✅ asset metadata | `apps/mobile/ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732-2.png` | 41273 bytes |
| ✅ asset metadata | `apps/mobile/ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png` | 41273 bytes |
| ✅ text/config | `apps/mobile/ios/App/App/Base.lproj/LaunchScreen.storyboard` | 32 qator |
| ✅ text/config | `apps/mobile/ios/App/App/Base.lproj/Main.storyboard` | 19 qator |
| ✅ text/config | `apps/mobile/ios/App/App/Info.plist` | 70 qator |
| ✅ source | `apps/mobile/ios/App/App/SceneDelegate.swift` | 24 qator |
| ✅ source | `apps/mobile/ios/App/CapApp-SPM/Package.swift` | 25 qator |
| ✅ text/config | `apps/mobile/ios/App/CapApp-SPM/README.md` | 5 qator |
| ✅ source | `apps/mobile/ios/App/CapApp-SPM/Sources/CapApp-SPM/CapApp-SPM.swift` | 1 qator |
| ✅ text/config | `apps/mobile/ios/debug.xcconfig` | 1 qator |
| ✅ text/config | `apps/mobile/package.json` | 30 qator |
| ✅ source | `apps/mobile/scripts/native-sync.mjs` | 28 qator |
| ✅ source | `apps/mobile/src/App.tsx` | 108 qator |
| ✅ source | `apps/mobile/src/api.ts` | 41 qator |
| ✅ source | `apps/mobile/src/main.tsx` | 10 qator |
| ✅ text/config | `apps/mobile/src/styles.css` | 66 qator |
| ✅ text/config | `apps/mobile/tsconfig.json` | 14 qator |
| ✅ source | `apps/mobile/vite.config.ts` | 11 qator |

Qamrov: 81 ochiq fayl; 13 source fayl; 351 source qator.

✅ `apps/mobile/.env.example` — nomi/hajmi/roli inventarizatsiya qilindi; maxfiy qiymatlar olinmadi.

### packages/shared

| Holat | Fayl | Qator/hajm |
|---|---|---|
| ✅ text/config | `packages/shared/package.json` | 10 qator |
| ✅ source | `packages/shared/src/index.ts` | 6 qator |
| ✅ source | `packages/shared/src/types/auth.ts` | 32 qator |
| ✅ source | `packages/shared/src/types/game.ts` | 59 qator |
| ✅ source | `packages/shared/src/types/user.ts` | 65 qator |
| ✅ source | `packages/shared/src/types/vocabulary.ts` | 106 qator |

Qamrov: 6 ochiq fayl; 5 source fayl; 268 source qator.
