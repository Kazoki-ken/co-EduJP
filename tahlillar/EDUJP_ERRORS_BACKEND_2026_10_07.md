# EduJP backend va baza: xatolar, nomuvofiqliklar, optimizatsiya

Sana: 2026-10-07. Tekshirilgan manba: `D:/loyiha/co`ning joriy ishchi nusxasi, shu jumladan commit qilinmagan o‘zgarishlar. Bu avvalgi auditning nusxasi emas: avvalgi topilmalar joriy servislar, controllerlar, schema va 26 migratsiya bo‘yicha qayta tekshirildi.

Ilova kodi o‘zgartirilmadi. Jonli baza/server, migratsiya, seed, deploy, bot, Gemini, TTS, Google Play xizmatlari ishga tushirilmadi. Hisobotga maxfiy qiymatlar yozilmadi. Testdagi Prisma to‘liq xotira mocki bilan almashtirilgan.

**P1** — hisob xavfsizligi, yopiq ma’lumot yoki yangi baza/deployni to‘xtatadigan muammo; **P2** — aniq funksional/natija/adolatlilik xatosi. **Mockda takrorlandi** — joriy servis bajarilib, DB o‘rnida mock ishlatildi; PostgreSQL yoki productiondagi takrorlash degani emas. **Statik** — kod/sxema oqimi dalili, real muhitdagi ta’sir miqdori noma’lum.

## Birinchi navbatdagi backend/baza muammolari

### B01 — P1: cleanupdan so‘ng bekor qilingan refresh token qayta ishlaydi

- **Trigger:** 7 kunlik refresh token logout/parol almashtirish orqali revoke bo‘ladi. Cleanup 24 soatdan oshgan revoke yozuvini JWT hali yaroqli bo‘lsa ham o‘chiradi. Token yana yuboriladi.
- **Kod:** [auth.service.ts:304](/D:/loyiha/co/apps/backend/src/services/auth.service.ts:304) store yozuvi yo‘q tokenni legacy deb qabul qiladi. [cleanup.job.ts:23](/D:/loyiha/co/apps/backend/src/jobs/cleanup.job.ts:23) `revokedAt < oneDayAgo` yozuvlarini o‘chiradi. [auth.service.ts:54](/D:/loyiha/co/apps/backend/src/services/auth.service.ts:54) odatiy refresh muddati 7 kun.
- **Ta’sir:** revoke himoyasi qolgan JWT muddati davomida chetlab o‘tiladi; yangi access va refresh token yaratiladi. Legacy yo‘li asl tokenni storega yozmaydi, shu sabab bu fallback o‘zi ham «faqat bir marta» emas.
- **Yo‘nalish:** zamonaviy `jti` token uchun storeda yozuv bo‘lmasa 401; legacy migratsiyani aniq vaqt/payload bilan chegaralash yoki olib tashlash. Revoke yozuvini tokenning expiry muddatigacha saqlash.
- **Dalil:** zamonaviy `jti`li token + yo‘q store row bilan yangi juftlik berilishi **mockda takrorlandi**. Cleanup zanjiri statik tekshirildi.

### B02 — P1: logout/parol revokesi rotation grace bilan aralashadi

- **Trigger:** logout yoki boshqa sessiyalarni revoke qilgan parol almashinuvidan so‘ng eski token 60 soniya ichida qayta yuboriladi.
- **Kod:** [auth.service.ts:316](/D:/loyiha/co/apps/backend/src/services/auth.service.ts:316) istalgan `revokedAt`ni rotation deb qabul qilib access beradi; [auth.service.ts:120](/D:/loyiha/co/apps/backend/src/services/auth.service.ts:120) logout va [auth.service.ts:473](/D:/loyiha/co/apps/backend/src/services/auth.service.ts:473) password yo‘li bir xil revoke maydonini ishlatadi.
- **Ta’sir:** sessiya tugatilgan bo‘lsa ham yangi access token olinadi; access tokenning odatiy 15 daqiqalik muddati bu 60 soniyadan keyin ham amal qiladi.
- **Yo‘nalish:** `revocationReason`/`rotatedTo` ajratilsin; grace faqat muvaffaqiyatli rotation retry uchun. Logout/password revoke darhol refreshni rad etsin.
- **Dalil:** 30 soniya oldin revoked token access olishi **mockda takrorlandi**.

### B03 — P1: `saved_topics`ni yaratadigan migratsiya yo‘q

- **Trigger:** bo‘sh PostgreSQL bazaga faqat repozitoriydagi `prisma migrate deploy` ishlatiladi.
- **Kod:** [schema.prisma:455](/D:/loyiha/co/apps/backend/prisma/schema.prisma:455) `SavedTopic` modeli bor. 26 `migration.sql` ichida `saved_topics` faqat [20260806200000_performance_indexes/migration.sql:25](/D:/loyiha/co/apps/backend/prisma/migrations/20260806200000_performance_indexes/migration.sql:25)dagi indeks yaratishda uchraydi; jadvalni yaratish SQLi yo‘q.
- **Ta’sir:** yangi baza indeks yaratishda to‘xtaydi; save/topic/learningPool oqimlari bu jadvalga tayangan. Hozirgi productionda jadval qo‘lda/db push orqali bor-yo‘qligi tekshirilmadi.
- **Yo‘nalish:** fresh-install va mavjud bazani alohida hisobga oladigan to‘g‘ri migration tarixi kerak. Mavjud migratsiyalar/checksumlarni tekshirmasdan shunchaki eski SQLni tahrirlash xavfli; staging nusxada toza zanjir sinovi zarur.
- **Dalil:** **statik**, barcha migratsiya fayllari bo‘yicha qidiruv; real migratsiya bajarilmadi.

### B04 — P1: public kitobni saqlash private mavzu so‘zlarini ham ko‘chiradi

- **Trigger:** A foydalanuvchi public kitobda private mavzu saqlaydi; B foydalanuvchi shu kitobni save qiladi. Kitob va mavzuda mustaqil `isPublic` bayroqlari mavjud.
- **Kod:** [vocabulary.service.ts:650](/D:/loyiha/co/apps/backend/src/services/vocabulary.service.ts:650) barcha child topicsni visibility filtrisiz yuklaydi; [vocabulary.service.ts:656](/D:/loyiha/co/apps/backend/src/services/vocabulary.service.ts:656) faqat parent book ruxsatini tekshiradi; [vocabulary.service.ts:669](/D:/loyiha/co/apps/backend/src/services/vocabulary.service.ts:669) ularning hamma so‘zlarini oladi. Shaxsiy mavzuning o‘zi uchun [vocabulary.service.ts:746](/D:/loyiha/co/apps/backend/src/services/vocabulary.service.ts:746) access himoyasi bor.
- **Ta’sir:** private topicdagi word Bning `SavedWord` va progressiga kiradi; `getSavedWords` yoki o‘yin orqali mazmun o‘qiladi. `learningPool`ning SavedBook branchi ham barcha child mavzularni oladi ([learningPool.service.ts:23](/D:/loyiha/co/apps/backend/src/services/learningPool.service.ts:23)).
- **Yo‘nalish:** kitob egasidan boshqa caller uchun child mavzular `isPublic=true` bilan cheklansin; shu qoida save va learningPoolda bir xil qo‘llansin. Oldin noto‘g‘ri ko‘chgan yozuvlar uchun alohida ma’lumot tekshiruvi kerak.
- **Dalil:** public book + private child word Bning save payloadiga kirishi **mockda takrorlandi**. Bu synthetic ma’lumot bilan sinov; real foydalanuvchi ma’lumoti o‘qilmadi.

## Natija va biznes oqimlari

### B05 — P2: JLPT finish muddati o‘tgan yangi javoblarni baholaydi

- **Trigger:** timer + 10 soniyalik grace o‘tgandan so‘ng finish payloadiga yangi/o‘zgargan javob qo‘shiladi.
- **Kod:** autosave [jlpt.service.ts:518](/D:/loyiha/co/apps/backend/src/services/jlpt.service.ts:518) deadline tekshiradi. [jlpt.service.ts:570](/D:/loyiha/co/apps/backend/src/services/jlpt.service.ts:570)dagi finish deadline tekshirmaydi va [jlpt.service.ts:618](/D:/loyiha/co/apps/backend/src/services/jlpt.service.ts:618) final snapshotni upsert qiladi.
- **Ta’sir:** vaqt cheklovi chetlab o‘tiladi, kech kelgan yangi javob score va coin oladi.
- **Yo‘nalish:** finish transactionda ham shu server timing qoidasini tekshirish; grace o‘tgach faqat o‘z vaqtida saqlangan javoblarni score qilish. Frontend pending submit holati alohida ko‘rsatilsin.
- **Dalil:** startdan 24 soat keyingi yangi to‘g‘ri javob uchun score=1, coins=2 **mockda takrorlandi**.

### B06 — P2: kechikkan autosave yakunlangan JLPT javobini almashtiradi

- **Trigger:** autosave IN_PROGRESS holatini o‘qiydi, keyin uning question querysi sekinlashadi. Finish final javobni yozib score/coinni saqlaydi. Eski autosave keyin davom etadi.
- **Kod:** [jlpt.service.ts:509](/D:/loyiha/co/apps/backend/src/services/jlpt.service.ts:509) autosave holat/deadlineni transactiondan oldin tekshiradi; [jlpt.service.ts:541](/D:/loyiha/co/apps/backend/src/services/jlpt.service.ts:541) writes uchun alohida array transaction ochiladi. Finishning row locki [jlpt.service.ts:575](/D:/loyiha/co/apps/backend/src/services/jlpt.service.ts:575) autosave bilan umumiy emas.
- **Ta’sir:** COMPLETED attempt score/coin to‘g‘ri javobdan, reviewning chosen/isCorrect maydonlari esa eski noto‘g‘ri javobdan bo‘lib qolishi mumkin.
- **Yo‘nalish:** save va finish attempt rowga bir xil `FOR UPDATE` tartibi; holat/deadlineni lock olingach qayta tekshirish. Autosave tartibi uchun revision/sequence ham foydali.
- **Dalil:** boshqarilgan Promise interleaving bilan COMPLETED/score=1, lekin saved chosen=1/isCorrect=false **mockda takrorlandi**. Real PostgreSQLdagi vaqt/rejalash o‘lchanmadi.

### B07 — P2: JLPT qayta import tarixiy javoblarni yo‘qotadi

- **Trigger:** oldin yechilgan yoki hozir yechilayotgan test CSV bilan qayta import qilinadi.
- **Kod:** [jlptAdmin.service.ts:287](/D:/loyiha/co/apps/backend/src/services/jlptAdmin.service.ts:287) eski barcha guruhlarni o‘chiradi. [schema.prisma:770](/D:/loyiha/co/apps/backend/prisma/schema.prisma:770) group→question va [schema.prisma:837](/D:/loyiha/co/apps/backend/prisma/schema.prisma:837) question→attempt answer `onDelete: Cascade`. Review [jlpt.service.ts:150](/D:/loyiha/co/apps/backend/src/services/jlpt.service.ts:150) joriy guruhlarni qayta o‘qiydi.
- **Ta’sir:** eski attemptning score/coin snapshoti qoladi, tanlangan javoblar yo‘qoladi; review yangi savollardan tashkil topadi. Faol learner eski IDsni yuborsa save/finish validation yiqiladi. Oddiy question edit ham oldingi `isCorrect` snapshot va yangi answer keyni nomuvofiq qiladi.
- **Yo‘nalish:** nashr qilingan testning immutable versiyasi/attempt paper snapshoti. Tuzatish yangi versiya yaratsin yoki faol/tarixiy urinish bor testni destructive replace qilish cheklansin.
- **Dalil:** **statik schema va servis oqimi**.

### B08 — P2: rasmiy import shaxsiy so‘z/mavzuga noto‘g‘ri ulanadi

- **Trigger:** admin importdagi Japanese word shaxsiy kutubxonada ham bor yoki rowsdagi `topic_name` boshqa foydalanuvchining booksiz private mavzusi bilan bir xil.
- **Kod:** [admin.service.ts:225](/D:/loyiha/co/apps/backend/src/services/admin.service.ts:225) dedup queryda `isUserCreated:false` yo‘q; [admin.service.ts:280](/D:/loyiha/co/apps/backend/src/services/admin.service.ts:280) booksiz topic lookupda `authorId:null` yo‘q. Map [admin.service.ts:229](/D:/loyiha/co/apps/backend/src/services/admin.service.ts:229) yangi create natijalari bilan to‘ldirilmaydi.
- **Ta’sir:** official import private library word/topicni qayta ishlatadi; official dictionary shaxsiy wordni yashirsa ham save/topic oqimi uni olishi mumkin. Bir upload ichidagi takror yangi rows alohida duplicate words yaratadi; qaysi bir meaning qolishi noaniq.
- **Yo‘nalish:** official word/topic scope uchun explicit filtrlar; yangi create IDni dedup mapga yozish; Japanese reading/meaning bo‘yicha dedup biznes qoidasini aniqlashtirish.
- **Dalil:** **statik**; import bajarilmadi.

### B09 — P2: leaderboardning tartibi ko‘rsatilgan balldan farq qiladi

- **Trigger:** coin=1/xp=0 va coin=0/xp=10 kabi ikki weeklyStat.
- **Kod:** [game.service.ts:997](/D:/loyiha/co/apps/backend/src/services/game.service.ts:997) coins desc→xp desc bo‘yicha sort va take=100; [game.service.ts:1013](/D:/loyiha/co/apps/backend/src/services/game.service.ts:1013) score=coin+2×xp.
- **Ta’sir:** score 1 birinchi, score 20 ikkinchi bo‘ladi. Top-100 tanlash ham shu noto‘g‘ri tartibda; faqat qaytgan 100ta natijani frontendda sort qilish yetmaydi. League reset kombinatsiyalangan score ishlatadi.
- **Yo‘nalish:** score expression bo‘yicha DB sort/limit yoki yagona materialized score; tie qoidasini leaderboard va league resetda bir xil qilish.
- **Dalil:** query `orderBy`ni xotirada bajaruvchi mock bilan [1,20] score tartibi **takrorlandi**.

### B10 — P2: savol tahriri xatosida eski variantlar allaqachon o‘chgan bo‘ladi

- **Trigger:** choices o‘chirilgandan keyin savol update/create bosqichi vaqtinchalik DB xatosiga uchraydi.
- **Kod:** [jlptAdmin.service.ts:223](/D:/loyiha/co/apps/backend/src/services/jlptAdmin.service.ts:223) `deleteMany` alohida; keyingi update transaction ichida emas.
- **Ta’sir:** save form xato ko‘rsatadi, lekin savolning oldingi variantlari yo‘qolgan; test vaqtincha buziladi.
- **Yo‘nalish:** replacement delete+update bitta transaction; tegishli savolni lock/versiya bilan himoya qilish.
- **Dalil:** majburiy mock write failureda delete bajarilib, rollback transaction ishlatilmasligi **takrorlandi**.

### B11 — P2: har xil parallel o‘yinlar SRS o‘zgarishini yo‘qotadi

- **Trigger:** bitta word ikkita turli sessionda parallel submit qilinadi; ikkisi ham oldingi xp=1ni o‘qiydi.
- **Kod:** [game.service.ts:571](/D:/loyiha/co/apps/backend/src/services/game.service.ts:571) progress transactiondan oldin o‘qiladi; [game.service.ts:690](/D:/loyiha/co/apps/backend/src/services/game.service.ts:690) oldingi natijadan hisoblangan mutlaq `xp/newLevel` yoziladi. [game.service.ts:734](/D:/loyiha/co/apps/backend/src/services/game.service.ts:734) session idempotency bir sessionni himoya qiladi, turli sessionlar uchun umumiy progressni himoya qilmaydi.
- **Ta’sir:** ikki correct javobning yakuni xp=2 bo‘lib qolishi mumkin, ketma-ket hisobda level-up bo‘lishi kerak edi. Correct/wrong parallel javoblarda oxirgi writer oldingi SRS qarorini bekor qiladi.
- **Yo‘nalish:** progress holatini umumiy user/profile yoki tartiblangan word locklari olingandan so‘ng o‘qib hisoblash; optimistic version + retry yoki serializable transaction.
- **Dalil:** **statik concurrency oqimi**, real DB testi bajarilmadi.

### B12 — P2: mavzu/word/save kvotalari parallel yaratishda oshib ketadi

- **Trigger:** foydalanuvchida limitdan 1 joy kam; ikki yaratish/save requesti countni bir vaqtda o‘qiydi va ikkalasi yaratadi.
- **Kod:** [entitlement.service.ts:480](/D:/loyiha/co/apps/backend/src/services/entitlement.service.ts:480), [:498](/D:/loyiha/co/apps/backend/src/services/entitlement.service.ts:498), [:514](/D:/loyiha/co/apps/backend/src/services/entitlement.service.ts:514) count checklarida umumiy mutation locki yo‘q; [library.service.ts:136](/D:/loyiha/co/apps/backend/src/services/library.service.ts:136), [:172](/D:/loyiha/co/apps/backend/src/services/library.service.ts:172), [:315](/D:/loyiha/co/apps/backend/src/services/library.service.ts:315) check create transactiondan tashqarida.
- **Ta’sir:** maxTopics/maxWordsPerTopic/maxSavedWords limitlari oshadi. Daily quota bu muammodan alohida: unda profile `FOR UPDATE` bor.
- **Yo‘nalish:** check va create/save bitta transaction va shu user uchun umumiy lock bilan.
- **Dalil:** **statik**; jonli parallel so‘rov yuborilmadi.

### B13 — P2: «Perfectionist — 10 marta 100%» badge hech qachon berilmaydi

- **Trigger:** learner 10 yoki undan ko‘p perfect game tugatadi.
- **Kod:** [seed.ts:138](/D:/loyiha/co/apps/backend/prisma/seed.ts:138) Perfectionist threshold=10. [game.service.ts:924](/D:/loyiha/co/apps/backend/src/services/game.service.ts:924) PERFECT_GAME faqat `threshold <= 1`ni qabul qiladi va perfect game count saqlamaydi.
- **Ta’sir:** ko‘rsatilgan yutuq erishib bo‘lmaydigan bo‘lib qoladi.
- **Yo‘nalish:** completed resultJson accuracy/perfect counter asosida jami perfect gamesni sanash; threshold bilan solishtirish.
- **Dalil:** **statik** default seed va evaluator.

### B14 — P2: raqamlardan iborat ruxsat etilgan username orqali login ishlamaydi

- **Trigger:** register/setUsername `12345` kabi username qabul qiladi; learner keyin username bilan login qiladi.
- **Kod:** [auth.controller.ts:32](/D:/loyiha/co/apps/backend/src/controllers/auth.controller.ts:32) `[a-zA-Z0-9_]+` digits-onlyni qabul qiladi. [auth.service.ts:211](/D:/loyiha/co/apps/backend/src/services/auth.service.ts:211) username lookup uchun harf/underscore talab qiladi; qolgan identifier phone deb olinadi.
- **Ta’sir:** username haqiqiy bo‘lsa ham `phone:+12345` qidiriladi va 401 qaytadi. Email/telefon yo‘li bor hisob boshqa identifier bilan kira oladi.
- **Yo‘nalish:** identifier qoidalarini register/edit/login bo‘ylab bir xil qilish; mavjud numeric usernames uchun mos lookup saqlash.
- **Dalil:** username bor synthetic foydalanuvchi uchun faqat phone lookup va 401 **mockda takrorlandi**.

### B15 — P2: Zod validatsiya xatolari 500ga aylantiriladi

- **Trigger:** `.parse()` ishlatadigan JLPT/vocabulary/admin endpointga noto‘g‘ri ID/query/body yuboriladi.
- **Kod:** [jlpt.controller.ts:94](/D:/loyiha/co/apps/backend/src/controllers/jlpt.controller.ts:94), [:144](/D:/loyiha/co/apps/backend/src/controllers/jlpt.controller.ts:144), [:160](/D:/loyiha/co/apps/backend/src/controllers/jlpt.controller.ts:160). [error.middleware.ts:27](/D:/loyiha/co/apps/backend/src/middleware/error.middleware.ts:27) ZodErrorning statusCodesizligini 500ga aylantiradi.
- **Ta’sir:** foydalanuvchi tushunarli input xatosi o‘rniga «Internal server error» oladi; monitoringda noto‘g‘ri server incidentlari ko‘payadi.
- **Yo‘nalish:** markaziy ZodError→400 mapping va izchil xato body; zarur joylarda safeParse.
- **Dalil:** haqiqiy ZodError + errorHandler mock Response bilan 500 **takrorlandi**.

### B16 — P2: AI sozlanmagan bo‘lsa ham chat kvotasi sarflanadi

- **Trigger:** Gemini API key mavjud emas; foydalanuvchi odatdagi chat requestini yuboradi va 503 olgach qayta urinadi.
- **Kod:** [utility.controller.ts:81](/D:/loyiha/co/apps/backend/src/controllers/utility.controller.ts:81) `consumeChatQuota` bajaradi; keyin [utility.controller.ts:93](/D:/loyiha/co/apps/backend/src/controllers/utility.controller.ts:93) `resolveGeminiApiKey` xatosini 503 bilan qaytaradi. Shu return yo‘lida kvota kompensatsiyasi yo‘q.
- **Ta’sir:** hech qanday AI javobi yaratilmagan va providerga request yuborilmagan bo‘lsa ham kundalik limit kamayadi; takror urinishlar keyinchalik 402ga olib kelishi mumkin.
- **Yo‘nalish:** API konfiguratsiyasini kvota sarflashdan oldin tekshirish; provider/transport xatolarida kvota qaytarish siyosatini alohida belgilash. TTS ham consume-before-synth ketma-ketligida, ammo provider failure uchun charge qoidasi mahsulot qarorini talab qiladi.
- **Dalil:** **statik**, ildiz audit agenti topilmasi kod bilan qayta tekshirildi. API key yoki tashqi AI chaqiruvi ishlatilmadi.

## Deploy yordamchi skriptlaridagi qolgan muammolar

Bu skriptlar audit vaqtida ishga tushirilmadi; ular faqat foydalanilganda ta’sir qiladi.

| ID | Daraja | Trigger / natija | Dalil / tuzatish yo‘nalishi |
|---|---|---|---|
| O01 | P1 | Eski update-server.sh `.env`ni loglaydi. `DATABASE_URL` nomida PASSWORD/SECRET/KEY yo‘q, credentialli URL logga chiqishi mumkin. | [update-server.sh:71](/D:/loyiha/co/apps/backend/update-server.sh:71). Allowlist asosida faqat xavfsiz non-secret konfiguratsiyani ko‘rsatish. Maxfiy qiymat auditda o‘qib chiqarilmadi. |
| O02 | P2 | Skript `tsc --noEmit` qiladi, keyin yangi processni `ts-node src/app.ts` bilan ochadi; ts-node dependency emas, app.ts server listen qilmaydi. Mavjud PM2 `dist/index.js` ishlatsa yangi kod build qilinmagan bo‘ladi. | [update-server.sh:86](/D:/loyiha/co/apps/backend/update-server.sh:86), [:100](/D:/loyiha/co/apps/backend/update-server.sh:100), [:107](/D:/loyiha/co/apps/backend/update-server.sh:107). `pnpm build` va yagona `dist/index.js` entrypoint; migration/build failureda restartni to‘xtatish. |

## Backenddan web/mobilga ta’sir qiladigan optimizatsiya

Bu qism statik query/algoritm tahlili. Hozirgi production latency, CPU, DB query plan yoki yuklamasi o‘lchanmagan; ms/foiz foyda da’vo qilinmaydi.

| Joy | Hozirgi ortiqcha ish | Maqsadli yaxshilash / tekshiruv |
|---|---|---|
| JLPT katalogi | [jlpt.service.ts:72](/D:/loyiha/co/apps/backend/src/services/jlpt.service.ts:72) barcha darajalardagi questionlarni groupBy qiladi; [:82](/D:/loyiha/co/apps/backend/src/services/jlpt.service.ts:82) har kerakli group uchun linear `.find` ishlatadi. | Selected test/group IDs bilan scope; keyed Map yoki relation `_count`. So‘ng staging query vaqtini va result tengligini o‘lchash. |
| FLASHCARD session | [game.service.ts:296](/D:/loyiha/co/apps/backend/src/services/game.service.ts:296) barcha eligible cards/progressni o‘qib xotirada sort qiladi, [:338](/D:/loyiha/co/apps/backend/src/services/game.service.ts:338) faqat ≤30ni oladi. | DBda stable ordering + limit; legacy progress default/unseen prioritization saqlansin. Katta premium pool bilan o‘lchash. |
| /auth/me | [streak.service.ts:86](/D:/loyiha/co/apps/backend/src/services/streak.service.ts:86) har profil refreshda `lastLoginDate` update qiladi, hatto kundalik study holati o‘zgarmasa ham. | `lastSeenAt`/`lastLoginDate` semantikasini ajratish, yozish intervali; stats freshness talabi saqlansin. Pollingdagi DB write countni o‘lchash. |
| Library upload | [library.routes.ts:89](/D:/loyiha/co/apps/backend/src/routes/library.routes.ts:89), [:91](/D:/loyiha/co/apps/backend/src/routes/library.routes.ts:91) sync mkdir/write Node event loopni bloklaydi; bytes asl holida saqlanadi. | Async fs va decoded-image dimension limit/re-encode; bounded concurrency; p95 boshqa endpoint latencysiga ta’sirini o‘lchash. Profil uploadining Sharp oqimidan umumiy yordamchi foydalanish mumkin. |
| SavedTopic sync | [vocabulary.service.ts:579](/D:/loyiha/co/apps/backend/src/services/vocabulary.service.ts:579) har related topic uchun 2 count + upsert/delete alohida qilinadi. | Related topicsni batch aggregate qilib bitta mutation transaction; overlapping topic holatlari uchun saqlash bayrog‘i bir xil bo‘lsin. |
| Quiz distractors | [game.service.ts:273](/D:/loyiha/co/apps/backend/src/services/game.service.ts:273) recent `remaining*3` candidate cheklovi, [:289](/D:/loyiha/co/apps/backend/src/services/game.service.ts:289) random comparator. | Recent biasni aniq mahsulot qarori sifatida belgilash; haqiqiy shuffle uchun Fisher–Yates. To‘liq poolni DB `ORDER BY random()` bilan o‘qish avtomatik foydali deb olinmasin. |

## Izolyatsiyalangan tekshiruv natijasi

[EDUJP_BACKEND_PROBES_2026_10_07.test.ts](/D:/loyiha/co/docs/EDUJP_BACKEND_PROBES_2026_10_07.test.ts) faqat audit dalili sifatida `docs/`ga qo‘shildi. Bu **xatolar hozir mavjudligini tasdiqlovchi assertions**; muvaffaqiyatli test natijasi «ilovada bu xatolar yo‘q» degani emas.

```powershell
pnpm exec vitest run --root docs --config ../apps/backend/vitest.config.ts EDUJP_BACKEND_PROBES_2026_10_07.test.ts
```

Natija: **1 file passed, 9/9 probes passed**, Vitest 2.1.9, duration 10.22 s, test execution 18 ms. Qamrov: B01/B02/B04/B05/B06/B09/B10/B14/B15. Real DB/prod takrorlash bajarilmadi. Oldingi to‘liq backend suite bu safar qayta yuritilmadi: tasdiqlanayotgan xatolar uchun izolyatsiyalangan maqsadli probes ishlatildi.

Root katalogdan boshlagan dastlabki probe run fayllarni qidirish bosqichida uzoq turdi va to‘xtatildi; `--root docs` bilan tor qamrovda barcha probes yakunlandi. Interrupted run uchun pass/fail mahsulot xulosasi chiqarilmadi.

Oldingi web MIXED `roundIndex` muammosi backend `scoreMixedRecall` bilan bog‘liq; frontend/mobil agent ushbu client payload farqini qayta tekshiradi. Bu hujjat uni yana alohida backend xatosi sifatida sanamaydi.

Tuzatish tavsiya etiladigan tartib: B01/B02/B04 xavfsizlik → B03 stagingda schema/migration → B05/B06/B07 exam integrity → B09/B11/B12 natija/limit → import/admin/badge/identifier/validation → profil/query/media optimizatsiyalari. Ushbu audit hech qanday tuzatish yoki deploymentni amalga oshirmadi.
