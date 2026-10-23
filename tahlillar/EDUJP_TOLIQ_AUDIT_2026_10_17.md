# EduJP — web, Expo va backend auditi

Sana: 2026-10-17, Asia/Tashkent. Tekshiruv 16-oktabrda boshlanib, 17-oktabrda yakunlandi. Manba: joriy ishchi papka, amaldagi production manbalari, jonli web, Expo web preview va ajratilgan lokal PostgreSQL bazalari.

**Xulosa:** asosiy ilova build bo‘ladi, lekin tayyorlik bir xil emas. Aralash mashqning web natijasi, JLPT javoblari/audio, ayrim maxfiylik va sessiya holatlari tuzatishni talab qiladi. JLPT banki productionda bo‘sh. Video kurs infratuzilmasi mavjud, kontent hali nashr qilinmagan. Yashil build foydalanuvchi oqimlari to‘liq ishlayotganini anglatmaydi.

Bu audit tuzatish yoki deploy emas. Productionda hisob yaratish, o‘yin natijasi yuborish, kontent tahrirlash, to‘lov, AI generatsiya yoki migratsiya bajarilmadi. Serverda faqat holat, sanog‘lar va tanlangan dastur fayllari o‘qildi. Ilovaning biznes kodi o‘zgartirilmadi; audit hujjati va xavfsiz tekshiruv fayli qo‘shildi.

## Dalil darajalari

- **Jonli:** brauzer, HTTP yoki serverdagi faqat o‘qish tekshiruvi.
- **Bajarilgan probe:** haqiqiy manba funksiyasi bajarildi, tashqi xizmatlar mock qilindi. Bu production akkauntida xatoni ishlatish degani emas.
- **Statik:** fayldagi bajarilish oqimi tasdiqlangan, qurilmada takrorlanmagan.
- **Ochiq qabul sinovi:** kerakli qurilma yoki tashqi xizmatdagi yakuniy sinov bajarilmagan.

P1 — ma’lumot maxfiyligi, natija yo‘qolishi/noto‘g‘ri hisoblanishi yoki yangi o‘rnatishni to‘xtatish. P2 — muayyan holatda funksiya, tiklash yoki foydalanish buzilishi. P3 — tushuntirish va mahsulotning qulaylik kamchiligi. Bu raqamlar foydalanuvchilar sonini yoki productionda xatodan foydalanilganini bildirmaydi.

## Productionning aniq holati

Server tekshiruvi: **17-oktabr 00:30, Toshkent vaqti**. Maxfiy qiymatlar chiqarilmadi.

| Tekshirilgan narsa | Natija | Talqin |
| --- | --- | --- |
| Backend va frontend xizmatlari | active, har birida NRestarts=0 | Hozir xizmatlar turib qolmagan |
| API health | HTTP 200, database connected | Asosiy ulanish ishlaydi |
| So‘zlar / mavzular | 11 140 / 90 | Butun bazaning sanog‘i; public lug‘at sonidan farq bo‘lishi tabiiy |
| JLPT testlari / to‘liq to‘plamlari | **0 / 0** | Namuna raqamlar haqiqiy savollar soni emas |
| Kurs / darslar | 1 / 25 | Xarita va qoralamalar bor |
| Nashr qilingan kurslar | **0** | O‘quvchiga tayyor video kurs hali chiqarilmagan |
| READY holatidagi kurs video assetlari | 4 | Bu 75 ta video yoki 25 ta tugallangan dars bor degani emas |
| `COURSE_PUSH_ENABLED` | false | Hozir push yuborilmaydi |
| `AUTH_SINGLE_SESSION_ENABLED` | true | Eski auth yo‘lidagi L01/L02 productionda faol yo‘l emas |
| `COURSES_ENABLED` | true | Kurs infratuzilmasi yoqilgan, lekin kontent nashr qilinmagan |
| Tugallanmagan migratsiyalar | 0 | Mavjud server bazasining holati; fresh install baribir yiqildi |
| `saved_topics` | Jadval mavjud, 17 yozuv | Mavjud server ishlashi yangi bazaga migratsiya to‘g‘riligini isbotlamaydi |

Webda bosh sahifa, lug‘at va kitoblar, JLPT, shaxsiy lug‘at hamda o‘yinlar sahifasi ko‘rildi. Expo previewda kirish ekrani, Google tanlovining birinchi bosqichi va 390×844 ekran ko‘rildi. Brauzer boshqaruvi ayrim o‘tishlarda timeout berdi; ularning o‘zi mahsulot xatosi deb sanalmadi.

**Production va lokal kod bir xil emas:** tekshirilgan backend `auth`, `jlpt`, `ai/service`, `course/media` manbalari hash bo‘yicha mos. `game.service` va `vocabulary.service` farq qiladi: serverda yangi `assertGameAccess` chaqiruvlari yo‘q; vocabulary farqi dars tartiblashidagi o‘zgarishlar. Tanlangan web fayllaridan `useGameSubmit`, `AuthContext`, `ListenPlayer`, `speak`, `chat` mos; `games/page` mos emas. Barcha fayllar yoki o‘rnatilgan APK mosligi tekshirilgan deb talqin qilinmasin.

## Birinchi tuzatiladigan muammolar

### F01 — P1. Web aralash mashqda to‘g‘ri javoblarni yo‘qotadi

[useGameSubmit.ts:28](/D:/loyiha/co/apps/frontend/hooks/useGameSubmit.ts:28) payloadni faqat `wordId, answer`ga qisqartiradi. [MixedGame.tsx:67](/D:/loyiha/co/apps/frontend/components/games/MixedGame.tsx:67) bergan `roundIndex` yo‘qoladi. [mixedScoring.ts:26](/D:/loyiha/co/apps/backend/src/utils/mixedScoring.ts:26) MATCHda qatnashgan so‘zning raqamsiz recall javobini qabul qilmaydi.

Trigger: bir so‘z MATCH va TEST raundlarida qatnashishi, jumladan SRS review warm-up. Natija: barcha tanlovlar to‘g‘ri bo‘lsa ham aniqlik kamayadi, tashlangan javob uchun SRS yangilanmaydi. Expo javob obyektini to‘liq yuboradi. **Haqiqiy server `buildReviewPlan`i va haqiqiy web hook bilan probe o‘tdi.** Ushbu web hook production manbasi bilan ham mos. Tuzatish: `roundIndex`ni saqlash, real rejani to‘liq to‘g‘ri ishlab 100% chiqishini tekshirish.

### F02 — P1. JLPT vaqti tugagach yangi javobni qabul qiladi

[jlpt.service.ts:570](/D:/loyiha/co/apps/backend/src/services/jlpt.service.ts:570) `finishAttempt` final javoblarni yozishdan oldin deadline’ni tekshirmaydi. Autosave tekshiradi, finish esa chetlab o‘tadi. **Mock probe** 24 soat avval boshlangan testga yangi to‘g‘ri javob bilan ball va tanga berilishini tasdiqladi.

Productionda hozir JLPT savollari yo‘q; bu bank to‘ldirilishidan oldingi muhim to‘siq. Tuzatish: kech finish’da faqat deadline’dan oldin saqlangan javoblarni baholash. Yangi kurs imtihoni boshqa modul; unda ayni xato tasdiqlanmadi.

### F03 — P1. Kechikkan JLPT autosave yakuniy javobni o‘zgartira oladi

[saveAnswers:504](/D:/loyiha/co/apps/backend/src/services/jlpt.service.ts:504) urinish holatini tranzaksiyadan tashqarida o‘qiydi; finish bilan bir xil attempt qulfini olmaydi. **Mock probe:** finish to‘g‘ri javobni baholab yopadi, avval boshlangan autosave keyin noto‘g‘ri javobni yozadi. Saqlangan ball bilan sharhdagi javob mos kelmaydi.

Expo finish ham [saveChain’ni:99](/D:/loyiha/co/apps/expo-preview/src/app/jlpt-test/[id].tsx:99) kutmaydi. Tuzatish: autosave va finish’ni bir qulf/tranzaksiya tartibiga olish; yopilgan urinishga kech yozuvni rad qilish. Faqat klientni kutdirish server poygasini to‘liq yopmaydi.

### F04 — P1. Ochiq kitobni saqlash yopiq ichki mavzu so‘zlarini ham ko‘chiradi

[vocabulary.service.ts:648](/D:/loyiha/co/apps/backend/src/services/vocabulary.service.ts:648) kitobning ochiqligini tekshiradi, lekin uning `topics`ini viewer huquqi bo‘yicha filtrlamaydi. Keyin barcha ichki `wordIds`ni foydalanuvchining saqlanganlariga qo‘shadi. [getSavedWords:605](/D:/loyiha/co/apps/backend/src/services/vocabulary.service.ts:605) bu so‘zlarni qaytaradi.

**Mock probe** ochiq kitob ichidagi yopiq mavzu so‘zi boshqa hisobga saqlanishini tasdiqladi. Production vocabulary farqlari ayni shu funksiyaga tegishli emas. Haqiqiy foydalanuvchining yopiq materiali o‘qilmadi. Tuzatish: kitobni ko‘rish va saqlash uchun bir xil ichki mavzu access filtri.

### F05 — P1. Yangi bazaga migratsiya ishlamaydi

[20260806200000_performance_indexes:25](/D:/loyiha/co/apps/backend/prisma/migrations/20260806200000_performance_indexes/migration.sql:25) hali yaratilmagan `saved_topics`ga indeks qo‘yadi. 33 migratsiya ichida jadvalni yaratadigan SQL topilmadi.

**Bo‘sh `127.0.0.1:5439/edujp_migration_audit_20261017` bazada amalda takrorlandi:** `prisma migrate deploy` → `P3018`, PostgreSQL `42P01 relation saved_topics does not exist`. Production bazaga tegilmadi. Tuzatish: mavjud migratsiya checksumlarini hisobga olgan fresh-install va upgrade yo‘li; ikkala yo‘lni sinash. `db push` bu tarixning tuzalishi emas.

### F06 — P1. Expo JLPT transcriptdan audio yaratmaydi

[jlpt-test/[id].tsx:12](/D:/loyiha/co/apps/expo-preview/src/app/jlpt-test/[id].tsx:12) Question tipida transcript yo‘q; [audio ko‘rsatish:127](/D:/loyiha/co/apps/expo-preview/src/app/jlpt-test/[id].tsx:127) faqat `audioUrl`ga bog‘liq. Webda [ListenPlayer:83](/D:/loyiha/co/apps/frontend/components/jlpt/ListenPlayer.tsx:83) TTS fallback bor.

Trigger: audio fayli yo‘q, transcripti bor CHOUKAI savoli. Natija: bir xil savol webda tinglanadi, Expo’da tinglash tugmasi yo‘q. **Statik.** Tuzatish: transcript fallback yoki nashrdan oldin barcha listening savollarga majburiy audio.

### F07 — P1. Expo JLPT’dan tez qaytish oxirgi javobni yo‘qotadi

[jlpt-test/[id].tsx:83](/D:/loyiha/co/apps/expo-preview/src/app/jlpt-test/[id].tsx:83) unmount’da 800 ms autosave timerini bekor qiladi; dirty snapshotni saqlamaydi, chiqish to‘sig‘i yo‘q.

Trigger: variant tanlab 800 ms ichida Back bosish. Serverga yuborilmagan tanlov qayta kirganda yo‘q. **Statik, telefon sinovi bajarilmagan.** Tuzatish: chiqishda serial flush yoki lokal attempt draft, saqlanmagan javobni ko‘rsatish.

## Webdagi ishlash va foydalanish kamchiliklari

| ID | Daraja | Muammo, trigger va ta’sir | Dalil va tuzatish |
| --- | --- | --- | --- |
| F08 | P2 | Natija submit’i timeout/500 bo‘lsa, test/write/match/mixed o‘yinlari qayta boshlangandek qolishi mumkin. Oldingi javoblarni qayta yuborish yo‘li yo‘q. | [test/page:91](/D:/loyiha/co/apps/frontend/app/games/test/page.tsx:91): submitLoading o‘yin komponentini unmount qiladi. Hook pending answers saqlamaydi. Expo’da pending snapshot/retry bor. Statik. Natijani saqlash va shu sessiyaga retry kerak. |
| F09 | P2 | Vaqtinchalik `/auth/me` 500 yoki tarmoq xatosi hisobni anonim ko‘rsatadi. | [AuthContext:108](/D:/loyiha/co/apps/frontend/context/AuthContext.tsx:108) barcha xatolarda user=null. O‘yin sessiyasidan keyingi refresh ham shunga tushadi. 401 bilan vaqtinchalik xatoni ajratish kerak. |
| F10 | P2 | Token refresh javobi osilsa, unga navbatga kirgan so‘rovlar cheksiz kutishi mumkin. | [api.ts:118](/D:/loyiha/co/apps/frontend/lib/api.ts:118) raw `axios.post` instance’ning 15 s timeout’idan tashqarida; o‘z timeout’i yo‘q. Refresh uchun ham vaqt chegarasi va transient retry kerak. |
| F11 | P2 | Dashboard progress yuklash xatosini 0 ta so‘z/0 ta takrorlash deb ko‘rsatadi. | [useDashboard:44](/D:/loyiha/co/apps/frontend/hooks/useDashboard.ts:44): catch=null, sonlar `?? 0`. Foydalanuvchi taraqqiyot yo‘qoldi deb o‘ylaydi. Oldingi data, “—” va qayta urinish holati kerak. |
| F12 | P2 | To‘liq JLPT’da autoplay yoki audio ochish muvaffaqiyatsiz bo‘lsa ham qayta tinglash bloklanadi. Matn “qayta bosing” deydi, tugma disabled. | [ListenPlayer:59](/D:/loyiha/co/apps/frontend/components/jlpt/ListenPlayer.tsx:59) tinglash sanog‘ini muvaffaqiyatdan oldin oshiradi; [101](/D:/loyiha/co/apps/frontend/components/jlpt/ListenPlayer.tsx:101) qulf qo‘yadi. Bajarilgan klient probe bilan tasdiqlandi. Faqat boshlangan/muvaffaqiyatli ijroni sanash kerak. |
| F13 | P2 | Transcript TTS’i hali gapirayotganida UI “Audio tugadi”ga o‘tadi; keyingi savolga o‘tilganda fallback ovozni to‘xtatadigan handle yo‘q. | [speak:53](/D:/loyiha/co/apps/frontend/lib/speak.ts:53) `play()` boshlanishini kutadi; [ListenPlayer:90](/D:/loyiha/co/apps/frontend/components/jlpt/ListenPlayer.tsx:90) uni tugash deb qabul qiladi. Erta “done” probe bilan tasdiqlandi; overlap xavfi statik. Ijro tugashi va cancel’ni alohida boshqarish kerak. |
| F14 | P2 | API env berilmagan buildda umumiy so‘rov `/api`ga, talaffuz va ayrim media esa foydalanuvchining `localhost:4000`iga ketadi. | [speak:1](/D:/loyiha/co/apps/frontend/lib/speak.ts:1), WordCard/WordResultRow/profile/alifbo’da ham shu default. Muayyan konfiguratsiyadagi xato; mavjud productionda aynan shu fallback ishlayotgani tasdiqlanmadi. Bitta API/media URL helper kerak. |
| F26 | P2 | Web Pomodoro background’da brauzer timerlarni sekinlatganda real vaqtdan ortda qoladi. | [pomodoro/page:46](/D:/loyiha/co/apps/frontend/app/tools/pomodoro/page.tsx:46) har callback’da 1 s kamaytiradi. Expo deadline asosida hisoblaydi. Statik; real background kechikishi o‘lchanmadi. Webda ham deadline va resume recalculation kerak. |
| F28 | P3 | SRS tushuntirish matni server qoidasi bilan mos emas: “1 daqiqa”, “har to‘g‘ri javob daraja ko‘taradi”, “darhol” deyiladi. | [games/page:563](/D:/loyiha/co/apps/frontend/app/games/page.tsx:563) vs [game.service:25](/D:/loyiha/co/apps/backend/src/services/game.service.ts:25): 1-daraja 10 min, ko‘tarilish uchun 3 to‘g‘ri javob; barcha o‘yinlar SRS’ni o‘zgartirmaydi. Matnni haqiqiy qoidaga moslash kerak. |
| F31 | P2 | Bo‘lim tanishtiruvidan chiqish server javobiga qattiq bog‘langan. Completion POST yiqilsa overlay sahifani bosishni to‘sib qoladi. | [SpotlightTour:112](/D:/loyiha/co/apps/frontend/components/layout/SpotlightTour.tsx:112), [SectionTour:39](/D:/loyiha/co/apps/frontend/components/layout/SectionTour.tsx:39). “O‘tkazib yuborish” ham shu save’ni kutadi. Statik. Lokal yopish va fonda completion retry kerak. |

## Expo’dagi kamchiliklar

| ID | Daraja | Muammo, trigger va ta’sir | Dalil va tuzatish |
| --- | --- | --- | --- |
| F16 | P2 | Ilova qayta ochilganda refresh/me 500, 503 yoki 429 bersa kirish ekraniga qaytadi; retry restore faqat status=0 uchun. | [auth.tsx:78](/D:/loyiha/co/apps/expo-preview/src/lib/auth.tsx:78). Refresh token saqlangan bo‘lishi mumkin. Vaqtinchalik server xatosiga ham alohida retry holati kerak. |
| F17 | P2 | JLPT darajalari tez almashtirilsa kech kelgan N5 javobi N4 tanlovi ostiga yozilishi mumkin. | [jlpt.tsx:23](/D:/loyiha/co/apps/expo-preview/src/app/jlpt.tsx:23): request generation/abort yo‘q, har request setCatalogue qiladi. Statik. Faqat oxirgi tanlov javobini apply qilish kerak. |
| F18 | P2 | Native private kartochka rasmi access token eskirganida ochilmaydi va yangilanmaydi. | [card-image:23](/D:/loyiha/co/apps/expo-preview/src/components/card-image.tsx:23): mavjud token expiry tekshiruvisiz native Image headeriga qo‘yiladi; onError faqat error state. Web branch refresh/retry qiladi. Native token refresh/retry kerak. |
| F19 | P2 | Saqlangan so‘z detail’da olib tashlansa, Back’dan keyin oldingi ro‘yxat va profil sanog‘i eskicha qoladi. | [saved-words:28](/D:/loyiha/co/apps/expo-preview/src/app/saved-words.tsx:28) mount-only load; [word detail:36](/D:/loyiha/co/apps/expo-preview/src/app/word/[id].tsx:36) local update, umumiy count invalidation yo‘q. Focus refresh/shared cache kerak. |
| F20 | P2 | “Yana ko‘rsatish” tez ikki bosilsa bir xil sahifa ikki marta qo‘shiladi. | [saved-words:21](/D:/loyiha/co/apps/expo-preview/src/app/saved-words.tsx:21): page+1, in-flight/disabled guard va id dedupe yo‘q. Statik. LoadingMore ref va dedupe kerak. |
| F27 | P2 | Kursdagi private audio 5 daqiqadan keyin eski ticket bilan qayta ochilishi mumkin; ruxsat muddati hisobga olinmaydi. | [backend media:122](/D:/loyiha/co/apps/backend/src/course/media.ts:122) ticket=300 s. [CourseAsset:26](/D:/loyiha/co/apps/expo-preview/src/components/course-asset.tsx:26) faqat URLni saqlaydi; PrivateAudio’da expiry/onError orqali yangilash yo‘q. Statik; player oldindan yuklagan bo‘lsa xato ko‘rinmasligi mumkin. Play oldidan lease tekshiruvi, audio xatosida yangilash kerak. |

## Ikki klient va backend o‘rtasidagi farqlar

| ID | Daraja | Muammo | Dalil va kerakli qaror |
| --- | --- | --- | --- |
| F15 | P2 | Lug‘at talaffuzi va AI ovozida bir xil “kunlik talaffuz” soni turlicha yuradi. | [web speak:33](/D:/loyiha/co/apps/frontend/lib/speak.ts:33) va [Expo pronunciation:58](/D:/loyiha/co/apps/expo-preview/src/lib/pronunciation.ts:58) auth header yubormaydi. [utility.controller:38](/D:/loyiha/co/apps/backend/src/controllers/utility.controller.ts:38) quota’ni faqat req.user bo‘lsa sarflaydi. Ikkala klientdagi common nomutanosiblik. Public talaffuz bepul bo‘lsa labelni ajratish, aks holda auth/quota yuborish kerak. |
| F21 | P2 | To‘liq JLPT’da tinglash qoidasi teng emas. | Web ExamRunner `once` beradi; [Expo AudioButton:27](/D:/loyiha/co/apps/expo-preview/src/app/jlpt-test/[id].tsx:27) har safar boshidan ijro qiladi. Statik. Imtihon/practice playback qoidasini birlashtirish kerak. Webdagi komponent state’ini server darajasidagi kafolat deb bo‘lmaydi. |
| F22 | P2 | Reytingdagi tartib ko‘rsatilgan score formulasiga mos emas. | [game.service:1003](/D:/loyiha/co/apps/backend/src/services/game.service.ts:1003) avval coin, keyin XP bo‘yicha saralaydi; [score:1019](/D:/loyiha/co/apps/backend/src/services/game.service.ts:1019) coin+XP×2. Mockda score=1 rank1, score=20 rank2. Formula bo‘yicha DB sort, keyin top100 kerak. Faqat olingan 100 qatorni keyin saralash to‘liq tuzatmaydi. |
| F23 | P2 | Admin JLPT savolini yangilashda ikkinchi DB yozuvi yiqilsa variantlar o‘chib qoladi. | [jlptAdmin:219](/D:/loyiha/co/apps/backend/src/services/jlptAdmin.service.ts:219): deleteMany alohida, question.update alohida. Mock probe tasdiqladi. Bitta transaction kerak. |
| F24 | P2 | Ayrim noto‘g‘ri input server nosozligidek 500 bo‘lib qaytadi. | [error.middleware:26](/D:/loyiha/co/apps/backend/src/middleware/error.middleware.ts:26) ZodError’ni 400ga o‘girmaydi. `parse`ni to‘g‘ridan ishlatgan yo‘llarga ta’sir qiladi; barcha routelar shunday emas. Mock probe tasdiqladi. Zod/known DB xatolari uchun aniq response mapping kerak. |
| F25 | P2 | Faqat raqamdan iborat ruxsatli username bilan login telefon deb talqin qilinadi. | [auth.service:216](/D:/loyiha/co/apps/backend/src/services/auth.service.ts:216) username’da harf yoki `_` talab qiladi, aks holda phone qidiradi. `12345` username probe’da topilmadi. Username validator va login ajratishi bir xil bo‘lsin. |
| F29 | P2 | Kosmik o‘yinning ruxsati klient va muhitlar bo‘yicha mos emas. | [Expo games.ts:4](/D:/loyiha/co/apps/expo-preview/src/lib/games.ts:4) oddiy userga qulf qo‘yadi. Lokal [assertGameAccess](/D:/loyiha/co/apps/backend/src/services/game-access.service.ts:6) ham rad etadi, web kartalari esa `Hozir o‘ynash` havolasini beradi. Serverdagi game.service’da bu yangi access chaqiruvlari hali yo‘q. Bu production’da backend 403 beradi degan xulosa emas. Bitta release qarori va klientda bir xil holat kerak. |
| F30 | P2 | Web lint ishlamaydi va production build uni tekshirmaydi. | `pnpm --filter frontend lint` rule yuklashda yiqildi: `@typescript-eslint/no-unused-expressions`, `allowShortCircuit`. [next.config.mjs:20](/D:/loyiha/co/apps/frontend/next.config.mjs:20) ignoreDuringBuilds=true. Bu ilova sahifasi crash bo‘ldi degani emas; sifat tekshiruvi ishlamayapti. ESLint/rule mosligini tiklash va CI’da alohida majburiy lint kerak. |

## Shartli qolgan eski sessiya muammolari

**L01 — P1, faqat `AUTH_SINGLE_SESSION_ENABLED=false`:** [auth.service:310](/D:/loyiha/co/apps/backend/src/services/auth.service.ts:310) store’da topilmagan zamonaviy tokenni legacy deb qayta qabul qiladi. [cleanup:26](/D:/loyiha/co/apps/backend/src/jobs/cleanup.job.ts:26) revoked yozuvni 24 soatda o‘chiradi, tokenning JWT muddati esa davom etishi mumkin. Mockda yo‘q row bilan yangi token jufti olindi.

**L02 — P1, xuddi shu eski rejim:** [auth.service:322](/D:/loyiha/co/apps/backend/src/services/auth.service.ts:322) har qanday yaqinda revoked tokenni rotation grace deb qabul qiladi; logout/password revoke bilan rotation ajratilmagan. Mockda 30 s oldin revoked token yangi access oldi.

**Hozirgi productionda ikkala yo‘l faol emas:** flag=true, yangi single-session servisi yo‘q row’ni rad qiladi va `ROTATED` sababini alohida tekshiradi. Ularni “saytdan chiqilgach hozir ham login qilish mumkin” deb taqdim etish noto‘g‘ri. Eski rejimga rollback qilinmasin yoki legacy yo‘l olib tashlansin. `.env.example`da flag default=false ekanligi yangi muhit uchun hisobga olinsin.

## Nimalar chala yoki ochiq qolgan

Bu bandlar yuqoridagi xatolar bilan aralashtirilmasin: ayrimlari ataylab hali chiqarilmagan imkoniyatlar.

| Band | Hozirgi holat | Tugallanish mezoni |
| --- | --- | --- |
| JLPT kontent banki | Productionda 0 test, 0 exam set. Web namunaviy 30/24/18/20 kabi sonlar chiqaradi va namuna ekanini yozadi. Expo bo‘sh ro‘yxat chiqaradi. | Haqiqiy savol/audio banki, nashr va ikkala klientda bir xil mavjudlik; bo‘sh kontent uchun Premium taklifini aniq chegaralash. |
| N5 video kurs | 25 dars, 0 published course, 4 READY video asset. [Sotuv ekrani](/D:/loyiha/co/apps/expo-preview/src/app/video-course.tsx:15) “tez orada”; checkout yo‘q. | Kontent → reviewer → release, kurs sotuv/kirish oqimi, pilot. 25 node mavjudligi 25 tayyor dars emas. |
| Push eslatmalar | UI va backend kod bor, production jo‘natish flag’i false. UI “har kuni yuboriladi” deyishi mumkin, server delivery holatini ko‘rsatmaydi. | Haqiqiy FCM/APNs tokeni, send/receipt, opt-out, bildirishnomadan darsga o‘tish va operatsion holatni UI’da tushuntirish. |
| Parolni unutish | Kirish va parolni o‘zgartirish bor, forgot/reset oqimi topilmadi. | Hisob egaligini tekshirib recovery; ayniqsa faqat email/parol hisoblari uchun. O‘zgartirish recovery o‘rnini bosmaydi. |
| Apple va iOS Google | Apple tugmasi ataylab disabled. iOS Google uchun `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` kerak; repodagi EAS envlarda u yo‘q. Cloud EAS env alohida tekshirilmadi. | iOS client/scheme va haqiqiy iPhone login sinovi. Android Google oqimi mavjud; Expo Go’da ishlamasligi o‘z-o‘zidan native bug emas. |
| Multiplayer va avto qo‘shish | Dual, kanji poygasi, guruhli viktorina hamda [TopicEditor:205](/D:/loyiha/co/apps/frontend/components/library/TopicEditor.tsx:205) auto-add “tez orada”. | Roadmapda aniq chiqarish yoki namoyishdan olib turish. Ishlayotgan funksiya sifatida sanamaslik. |
| Qayd/reja va profil imkoniyatlari | Expo qaydlari/rejasi [faqat lokal storage](/D:/loyiha/co/apps/expo-preview/src/lib/personal-study-storage.ts:25), server/web sync yo‘q. Profil rasmini tahrirlash Expo’da, asosiy web profilida unga teng oqim yo‘q. | Lokal saqlanishni tushuntirish, eksport/sync qarori, qaysi imkoniyat qaysi klientga tegishli ekanini aniq ko‘rsatish. Bu farqning o‘zi serverda data corruption emas. |
| Native qabul va yangi APK | [Qabul jadvali](/D:/loyiha/co/docs/EDUJP_NATIVE_QABUL_SINOVI.md:27) to‘liq yopilmagan; ADB’da qurilma yo‘q. Eski generated Android manifestda RECORD_AUDIO remove, yangi app.json’da recording=true. Saqlangan preview build qaydi 15-oktabrdan. | CNG orqali yangi build va uning haqiqiy manifestini tekshirish; mikrofon, audio/video background, capture, PDF, Google va billingni qurilmada sinash. Eski generated papkani qo‘lda yamash kerak emas. |

Foydalanishni yaxshilash bo‘yicha qo‘shimcha takliflar: saqlash/xato/offline holatlari uchun ikkala klientda bir xil tushunarli matn va retry; barcha “namuna/tez orada/admin sinovi” kartalarida bir xil belgi; sekin tarmoqda eski sonni nolga almashtirmaslik; modal va tanishtirishlarda keyboard focus/escape qaytishini alohida tekshirish. Ular uchun o‘lchanmagan accessibility yoki tezlik ballari berilmadi.

## Nimalar qayta tekshirilib xato deb olinmadi

- Oldingi Expo “token o‘chdi, user ochiq qoldi” muammosi hozirgi kodda `onSessionEnded` bilan bog‘langan. Eski auditdan qayta ko‘chirilmadi. Kechikkan eski 401 yangi akkauntni chiqarmasligi bo‘yicha mavjud sinovlar o‘tdi.
- Backend admin rolini faqat JWTdan olmaydi, DB user rolini tekshiradi. Ushbu auditda “forged admin claim” bilan o‘tish tasdiqlanmadi; AI HTTP testi uni rad etdi.
- Backend/web/Expo javob normalizatsiyasi vakillik misollarida mos. Mavjud parity testning yiqilishi eski `apps/mobile` yo‘li sabab; bu graderlar haqiqatan turlicha baholayapti degani emas.
- Android Premium uchun alohida `.android.tsx` komponenti va `expo-iap` oqimi bor. Oddiy `.tsx`dagi Telegram exportiga qarab “Android billing yozilmagan” deyish noto‘g‘ri. Haqiqiy Play xaridi sinovdan o‘tkazilmadi.
- AI token limiti suhbat modeli uchun; TTS alohida hisoblanishi hujjatlashtirilgan. TTS sanog‘i admin UI’da alohida ko‘rsatiladi. Bu farq xato sifatida sanalmadi.
- Yangi kurs imtihonining deadline, sessiya va parallel finish himoyalari ajratilgan PostgreSQL/HTTP sinovlaridan o‘tdi. Eski JLPT modulidagi nuqsonlarni unga avtomatik ko‘chirmaslik kerak.
- Expo web preview, Android JavaScript export va iOS JavaScript export native UI/mikrofon yoki do‘kon to‘lovi muvaffaqiyatli ishlashini isbotlamaydi.

## Bajarilgan tekshiruvlar

| Tekshiruv | Natija | Chegara |
| --- | --- | --- |
| Backend TypeScript | O‘tdi | `pnpm --filter backend exec tsc --noEmit` |
| Web TypeScript | O‘tdi | `pnpm --filter frontend exec tsc --noEmit` |
| Expo TypeScript | O‘tdi | `pnpm --filter expo-preview typecheck` |
| Web production build | O‘tdi, 47 static sahifa | Lint skipped; bu alohida F30 |
| Expo lint | O‘tdi | Native qurilma testi emas |
| Web lint | Yiqildi | Rule yuklash xatosi, lint xatolarining to‘liq soni olinmadi |
| Backend birlik testlari | **197 o‘tdi, 2 yiqildi / 199** | Bazaga yozadigan umumiy integration va vocabulary.saved testlari chiqarib tashlandi |
| Kurs PostgreSQL/HTTP | **20/20 o‘tdi** | Yangi `course_system_audit_20261017`, 127.0.0.1:5439; production emas |
| AI PostgreSQL/HTTP | **9/9 o‘tdi** | Yangi `sensei_test_audit_20261017`; Gemini/TTS mock, haqiqiy DB va HTTP |
| Expo mavjud script testlari | **34/34 o‘tdi** | Entry, session, blocks, course progress, Google SDK doubles |
| Backend audit probes | **9/9 o‘tdi** | Bu mavjud nuqsonlarni tasdiqlovchi assertions; “9 xato tuzaldi” degani emas |
| Yangi klient probes | **4/4 o‘tdi** | MIXED haqiqiy review plan, audio retry, erta done, grader mosligi |
| Expo export | Android + iOS + web o‘tdi | HBC taxminan 4 MB / 3.6 MB; web entry 2.5 MB. APK/IPA build yoki real trafik o‘lchovi emas |
| Expo dependency check | Offline check o‘tdi | CLI “offline validation unreliable” dedi; to‘liq doctor/native compatibility kafolati emas |
| Bo‘sh bazaga migrate deploy | **Yiqildi, P3018 / 42P01** | F05; yangi alohida audit bazasi |

Backenddagi ikki yiqilgan test:

1. [answerCheck.test.ts:115](/D:/loyiha/co/apps/backend/src/utils/answerCheck.test.ts:115) o‘chirilgan `apps/mobile/src/utils/answerCheck.ts`ni o‘qiydi; faol Expo fayli boshqa yo‘lda.
2. [course/service.test.ts:43](/D:/loyiha/co/apps/backend/src/course/service.test.ts:43) yangi saveDraft oldindan o‘qish/arxivlash bosqichiga mos mock tayyorlamagan; 409 oladi. Shu sababdan haqiqiy kurs saqlashi buzilgan degan xulosa chiqarilmadi; real DBdagi concurrent save va draft archive sinovlari o‘tdi.

Audit izlari: [klient probes](/D:/loyiha/co/docs/EDUJP_CLIENT_PROBES_2026_10_17.test.cjs), [qayta ishlatilgan backend probes](/D:/loyiha/co/docs/EDUJP_BACKEND_PROBES_2026_10_07.test.ts), [sanog‘lar va tekshiruv xulosalari](/D:/loyiha/co/docs/EDUJP_AUDIT_EVIDENCE_2026_10_17.json). Lokal eksport/build va serverdan o‘qilgan dalillar `.tmp/audit-20261017`da; ularda deploy bajaradigan avtomatik qadam yo‘q.

## Tuzatish tartibi va yopilish sharti

1. **Natija/maxfiylik:** F01, F04; keyin JLPT bankini ochishdan oldin F02/F03/F06/F07. Har biri uchun haqiqiy klient payloadi va server javobi bilan sinov.
2. **O‘rnatish va qayta tiklash:** F05. Toza PostgreSQL migrate ham, mavjud bazadan upgrade ham xatosiz tugasin. Ishlayotgan production jadvalini o‘chirish yoki ko‘r-ko‘rona migration checksum o‘zgartirish yechim emas.
3. **Saqlash va sessiya tiklash:** F08–F13, F16, F18–F20. Sekin/offline/500 va kechikkan response holatlarida foydalanuvchi javoblari va holati saqlansin.
4. **Bir xil qoida:** F15/F21/F22/F28/F29. Ruxsat, score, SRS va usage’ni ikkala klient bir xil tushuntirsin.
5. **Kontent va native release:** JLPT, kurs nashri, push, yangi APK; qurilmada mikrofon/Google/billing/video sinovi. Hozir ularni “to‘liq tayyor” deb belgilashga dalil yetmaydi.
6. **Sifat nazorati:** F30 va ikki eskirgan testni tuzatish; bu auditning haqiqiy xato assertions’larini keyinchalik desired-behaviour regression testlariga aylantirish.

Tekshiruv keng qamrovli, lekin har bir sahifa, barcha rollar va har bir telefon modelida end-to-end qabul sinovi emas. Production foydalanuvchilarida qancha marta ma’lumot yo‘qolgani yoki xatodan foydalanilgani o‘lchanmadi. Google/Apple login, haqiqiy to‘lov, push delivery, real mikrofon, kamera/galereya, capture va video uzoq ijrosi ushbu auditda bajarilmagan chegaralar sifatida ochiq qoldi.
