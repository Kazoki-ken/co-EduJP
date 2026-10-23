# EduJP: web va Expo xatolari hamda nomutanosibliklar

2026-10-07. Follow-up audit: manba kod qayta o‘qildi; oldingi auditdagi xulosalar tayyor dalil sifatida qabul qilinmadi. Ilova kodi o‘zgartirilmadi. Jonli serverga yozuv, billing, telefon sinovi, build va deploy bajarilmadi. Quyidagi natijalar statik kod oqimi bilan tasdiqlangan; real qurilma/brauzerda qayta bajarilgan deb talqin qilinmasin. Expo `AGENTS.md` o‘qildi; Expo APIlariga kod yozilmadi. Oldingi katta testlar takrorlanmadi.

P1 — natija yoki muhim imkoniyat buziladi; P2 — muayyan holatda ishlash/holat/UX buziladi; P3 — nomlash yoki shartnomani aniqlashtirish. Har xil imkoniyat mavjudligi o‘z-o‘zidan xato deb belgilanmadi.

## 1. Web ↔ mobil o‘rtasidagi nomutanosibliklar

### C01 — P1. Web MIXED barcha to‘g‘ri javoblarni serverga to‘liq yetkazmaydi

- Manbalar: `apps/frontend/components/games/MixedGame.tsx:67`; `apps/frontend/hooks/useGameSubmit.ts:28`; `apps/backend/src/utils/mixedScoring.ts:26`; Expo `src/components/games/mixed-game.tsx:19`, `src/app/game/[type].tsx:131`.
- Trigger: MIXED’da MATCH raundida ko‘rsatilgan so‘zning keyingi TEST/WRITE raundiga to‘g‘ri javob berish.
- Web komponent `roundIndex` beradi, umumiy submit hook uni olib tashlaydi. Backend MATCH’da ham uchragan so‘z uchun `roundIndex` bo‘lmagan javobni noaniq deb tashlaydi. Expo to‘liq javob obyektlarini jo‘natadi.
- Ta’sir: web aniqligi sun’iy pasayadi; accepted answer bo‘lmagan so‘zning SRS yangilanishi bajarilmaydi. Faqat bu vaziyat uchun “hamma SRS pasayadi” deyish noto‘g‘ri.
- Tuzatish: submit payload’da `roundIndex`ni saqlash; server rejasidagi barcha recall raundlariga to‘g‘ri javob bilan aynan web payload yo‘lini tekshirish.

### C02 — P1. Transcript asosidagi JLPT tinglash mobil ekranda mavjud emas

- Manbalar: backend `src/services/jlpt.service.ts:237` savolga `transcript` qaytaradi; web `components/jlpt/ExamRunner.tsx:401`; Expo `src/app/jlpt-test/[id].tsx:12`, `:22`, `:127`, `:128`.
- Trigger: CHOUKAI savolida `audioUrl=null`, `transcript` mavjud.
- Web `ListenPlayer` TTS fallback ishlatadi; Expo Question tipi transcriptni hisobga olmaydi va AudioButton faqat audioUrl bo‘lsa chiqadi.
- Ta’sir: bir xil bank savolini webda tinglash mumkin, mobil foydalanuvchi esa audio savolga javobni taxmin qiladi.
- Tuzatish: transcript fallback yoki nashrdan oldin barcha listening savollar uchun yozuvni majburiy tekshirish; audio mavjud emasligini aniq ko‘rsatish.

### C03 — P2. To‘liq JLPT tinglash qoidalari turlicha

- Manbalar: web `components/jlpt/ExamRunner.tsx:406` full set uchun `once`; Expo `src/app/jlpt-test/[id].tsx:27` har tap’da `seekTo(0)` va qayta play.
- Trigger: full examda bir listening savolini qayta tinglash.
- Ta’sir: to‘liq imtihon deb atalgan ikki klientda bir xil playback qoidasi yo‘q. Bu ball backend tomonidan himoyalangan once shartnomasi emas; webdagi komponent remounti ham qayta tinglash holatini tiklaydi.
- Tuzatish: mahsulot qoidasini aniqlab, attempt/question bo‘yicha listening holatini klientlar o‘rtasida bir xil ishlatish. “Rasmiy imtihondek bir marta” kafolati kerak bo‘lsa faqat komponent state yetarli emas.

### C04 — P2. O‘yin natijasini qayta jo‘natish imkoniyati webda yo‘q

- Manbalar: web `app/games/test/page.tsx:58`, `:81`, `:91`; write `:53`, `:85`; match `:51`, `:73`; mixed `:57`, `:98`, `:112`; cards `:66`, `:109`; shooter `:41`, `:46`; blocks `:40`, `:45`. Expo `src/app/game/[type].tsx:128`, `:134`, `:153`.
- Trigger: o‘yinning oxirgi javobidan keyin submit timeout/500/offline.
- Test/write/match/mixed’da submitLoading o‘yin komponentini unmount qiladi; xatodan so‘ng o‘sha sessiya uchun boshlang‘ich state bilan qayta mount bo‘ladi. Cards “qayta urinish” yangi sessiya yaratadi. Shooter/blocks local summary saqlaydi, lekin avvalgi javoblarni qayta jo‘natish tugmasi yo‘q. Expo `pendingAnswers`ni saqlab, shu sessiyani qayta yuboradi.
- Ta’sir: web foydalanuvchi natijani qayta yuborish o‘rniga qayta o‘ynashi kerak; server oldingi requestni saqlagan, javob yo‘lda yo‘qolgan holatda ham tiklash oqimi yo‘q.
- Tuzatish: hook/page’da pending sessionId+answers snapshot; yakunlash retry; javob kelguncha replay’ni boshqarish.

## 2. Web ichidagi xatolar va nomutanosibliklar

### W01 — P2. Muvaqqat /me xatosi foydalanuvchini anonim holatga aylantiradi

- Manbalar: `apps/frontend/context/AuthContext.tsx:89` fetchMe catch, `:218` refreshUser; `hooks/useGameSession.ts:60`; `lib/api.ts:99` interceptor refresh raw Axios request.
- Trigger: ishlayotgan hisobda refreshUser chaqirilib, /auth/me timeout yoki 500 qaytarishi; masalan sessiya muvaffaqiyatli yaratilib, keyingi /me so‘rovi uzilishi.
- Ta’sir: fetchMe barcha xatolarni `setUser(null)`ga aylantiradi; token/cookie yaroqli bo‘lsa ham premium/auth shell holati yo‘qoladi. `useGameSession` bu catch’ni xato deb ko‘rmaydi va o‘yinni boshlaydi — ekranda auth/premium holati bilan real sessiya bir-biriga zid bo‘ladi.
- Tuzatish: 401/403 bilan server/network xatolarini ajratish; transient holatda userni saqlab retry holatini chiqarish.
- Qo‘shimcha: interceptorning refresh so‘rovi `axios.post` orqali 15 soniyali instance’dan tashqarida, timeout berilmagan. Token muddati tugab refresh javobi osilib qolsa, so‘rovlar navbati ham cheksiz kutishi mumkin (`lib/api.ts:99`).

### W02 — P2. Dashboard yuklash xatosini nol taraqqiyot deb ko‘rsatadi

- Manba: `apps/frontend/hooks/useDashboard.ts:44`, `:57`.
- Trigger: /users/me/progress 500/timeout; dictionary muvaffaqiyatli bo‘lishi ham mumkin.
- Ta’sir: progress catch null; barcha sonlar 0 ga aylantiriladi; foydalanuvchiga so‘z saqlamagandek/bugun vazifa yo‘qdek ko‘rinadi. Expo Home progress muvaffaqiyatsiz bo‘lsa alohida xabar chiqaradi va oldingi holatni saqlaydi (`src/app/(tabs)/index.tsx:70`).
- Tuzatish: progress error state; avvalgi ma’lumotni saqlash yoki hisoblanmagan sonni “—” bilan chiqarish.

### W03 — P2. Lug‘at talaffuzi va AI talaffuzida kunlik quota turlicha hisoblanadi

- Web `lib/speak.ts:36` oddiy fetch’da Bearer va timezone yo‘q. AI `lib/senseiVoice.ts:119` ikkalasini yuboradi. Backend `middleware/auth.middleware.ts:88` optionalAuth faqat Bearer o‘qiydi; `controllers/utility.controller.ts:170` faqat req.user bo‘lsa consumeTtsQuota.
- Trigger: hisobga kirgan foydalanuvchi lug‘atda talaffuzni bir necha marta bosishi, keyin premium usage’ni tekshirishi.
- Ta’sir: lug‘at chaqiruvlari anonim hisoblanadi, `ttsToday` oshmaydi; AI ovozi esa quota sarflaydi. Premium web sahifasi ikkalasi uchun ham “talaffuz” kunlik sonini taklif qiladi. Expo dictionary ham xuddi shunday anonim (`src/lib/pronunciation.ts:58`), shuning uchun bu **web-only yoki Expo-vs-web farq emas**, ikkala klientdagi common nomutanosiblik.
- Tuzatish: bepul public pronunciation bilan signed daily pronunciation qoidasini aniq ajratish; yoki signed foydalanuvchi so‘roviga token/timezone yuborish va quota xabarini UI’da ko‘rsatish.

Webdagi API base defaultlari, raw chat refresh, listening retry/autoplay, kitob qidirish/pagination, hook request-racelari va asset/performance muammolari alohida web optimization hisobotida batafsil tekshiriladi; ular bu ro‘yxatga ikkinchi alohida muammo sifatida qo‘shilmaydi.

## 3. Mobil ilova ichidagi xatolar va nomutanosibliklar

### M01 — P2. Refresh token bekor bo‘lganda AuthContext user holati yangilanmaydi

- Manbalar: `src/lib/api.ts:112` 401’da clearTokens; `src/lib/auth.tsx:93` refreshUser; `src/app/_layout.tsx:26` user bo‘lsa protected routes ochiq.
- Trigger: boshqa qurilmada parol almashtirish/session revocation, yoki refresh token tugashi; keyin joriy ochiq ilovada authenticated request.
- Ta’sir: access/refresh token tozalanadi, lekin user state qoladi. Himoyalangan ekranlar ochiq qolib, keyingi so‘rovlar 401 qaytaradi; login oqimiga avtomatik qaytish yo‘q. Bu server ma’lumotini huquqsiz o‘qish emas, klientning noto‘g‘ri session holati.
- Tuzatish: terminal auth invalidation signalini AuthProvider bilan bog‘lash; transient network xatosida bu signalni chiqarmaslik.

### M02 — P2. Server 503/500’dan keyingi tiklash login ekraniga tushadi

- Manba: `src/lib/auth.tsx:59` faqat status 0 connectionError; boshqa barcha holatda setUser(null).
- Trigger: ilovani qayta ochishda /auth/refresh yoki /auth/me maintenance 503 / server 500 qaytarishi.
- Ta’sir: SecureStore’dagi refresh token saqlangan bo‘lsa ham UI foydalanuvchini kirish ekraniga olib boradi; mavjud retry restore faqat status 0 uchun beriladi. Internet yo‘q va server vaqtincha xato holatlari turlicha, chalkash UX bilan ishlaydi.
- Tuzatish: server 5xx/429 holatlarini ham restore retry sifatida chiqarish; faqat tasdiqlangan auth yaroqsizligi hisobni yopishi.

### M03 — P1. JLPT’dan tez chiqish oxirgi javoblarni yo‘qotadi

- Manbalar: `src/app/jlpt-test/[id].tsx:83`, `:92`, `:122`; `src/components/back-header.tsx:10`.
- Trigger: choice tanlab 800 ms ichida Back bosish yoki ekran pop bo‘lishi.
- Ta’sir: debounce timer cleanup’da bekor qilinadi; dirty answers snapshot serverga flush qilinmaydi; leave guard yo‘q. Qayta kirish backend’dagi eski javoblarni tiklaydi. UI tanlangan deb ko‘rsatgan oxirgi javob yo‘qoladi. Web ExamRunner cleanup flush qiladi (`components/jlpt/ExamRunner.tsx:214`).
- Tuzatish: before-remove/leave oqimida pending javoblarni serial flush; saqlanmagan holatni ogohlantirish yoki local attempt draft; timer’ni bekor qilishdan oldin javoblarni saqlash.

### M04 — P2. JLPT darajalarini tez almashtirganda eski natija yangi daraja ostida chiqadi

- Manba: `src/app/jlpt.tsx:23`, `:28`, `:32`, `:35`.
- Trigger: N5 yuklanayotganda N4 tanlash; N4 tezroq, N5 kechroq qaytishi.
- Ta’sir: ikkala load o‘z setCatalogue va setLoading’ini bajaradi; N4 tanlangan bo‘lsa ham N5 testlari oxirgi javob bilan yoziladi. Dictionary ekranida requestId guard mavjud (`src/app/(tabs)/dictionary.tsx:62`), JLPT’da yo‘q.
- Tuzatish: request generation/abort; faqat so‘nggi tanlov natijasini apply qilish. Daraja ro‘yxatidagi har set uchun alohida info request ham sekin tarmoqda bu oynani uzaytiradi.

### M05 — P2. Native private card image token muddati tugashi bilan yangilanmaydi

- Manbalar: `src/components/card-image.tsx:25`, `:32`, `:44`; `src/lib/api.ts:139`.
- Trigger: access token eskirgan, boshqa API hali refresh qilmagan paytda yangi private rasmli kartani ochish.
- Ta’sir: authorizedToken mavjud tokenni expiry tekshirmasdan beradi. Native Image uni headerga qo‘yadi; 401 Image onError faqat “Rasm yuklanmadi” holatini beradi. Web preview yo‘li 401’dan keyin refresh/retry qiladi. Web frontend PrivateCardImage Axios interceptor orqali refresh oladi.
- Tuzatish: native rasm so‘rovi uchun 401’ni biladigan yuklash/retry oqimi yoki haqiqiy expiry bilan tokenni oldindan yangilash.
- Shu komponentning native/public yo‘lida 20 soniyali controller timeout real Image requestga bog‘lanmagan: load setSource qilib darhol tugaydi va timeout clear bo‘ladi (`:39`). Shuning uchun “har rasmga 20 soniya timeout bor” degan oldingi talqin to‘g‘ri emas.

### M06 — P2. So‘z saqlanganlardan olinsa, orqadagi ro‘yxat va profil eskicha qoladi

- Manbalar: `src/app/saved-words.tsx:28` faqat mount load; `src/app/word/[id].tsx:40` faqat local word update; `src/app/profile.tsx:53` AuthContext savedWords soni. Home va Library focus load ishlatadi.
- Trigger: Profil → Saqlangan so‘zlar → So‘z → saqlanganlardan olish → Back → Back.
- Ta’sir: qolgan stack ekranlari mount holatda turadi; ro‘yxatda o‘chirilgan so‘z saqlangandek ko‘rinadi, profil soni o‘zgarmaydi. Home’ga borish user refresh qiladi va son birdan tuzaladi. Xuddi shunday topic/book detail ekranlaridagi local save holati boshqa retained ekranga uzatilmaydi.
- Tuzatish: focus refresh yoki shared query-cache invalidation; mutatsiyadan so‘ng auth count/progress’ni yangilash.

### M07 — P2. “Yana ko‘rsatish” takroriy tap bir xil sahifani takror qo‘shadi

- Manba: `src/app/saved-words.tsx:21`, `:24`, `:30`.
- Trigger: page 1’da, “Yana ko‘rsatish”ni tarmoq javobidan oldin ikki marta bosish.
- Ta’sir: ikkalasi page+1=2 oladi, ikkalasi result.data’ni append qiladi. Button busy/disabled guard yo‘q; bir xil 30 qator ikki marta chiqadi. Dictionary more/loading va Library loadingMore guard ishlatadi.
- Tuzatish: in-flight ref/disabled state, id bo‘yicha dedupe, latest request guard.

## 4. Xato deb tasdiqlanmagan farqlar va aniqlashtiriladigan hisoblar

- **SHOOTER mobile admin-only** — `src/lib/games.ts:4` kod izohi vaqtinchalik sinov deb ochiq aytadi. Webda mavjudligining o‘zi backend security xatosi emas; release qoidasini aniqlash kerak.
- **Admin, profil GIF, ovozli chat, Capacitor feature set** — turli klient imkoniyatlari. Birini ikkinchisida yo‘qligi avtomatik bug sifatida sanalmadi.
- **Grading normalizatsiyasi** — backend `utils/answerCheck.ts`, web `lib/answerCheck.ts`, Expo `lib/answer-check.ts` o‘qildi; NFKC/kana/apostrof/gloss/direction algoritmida yangi farq tasdiqlanmadi.
- **MIXED result accuracy** — backend `mixedScoring.ts` totalQuestions ham, answerStats ham faqat TEST/WRITE hisoblaydi. Web GameResults result.accuracy, Expo answerStats.accuracy ishlatishi bug emas: hozirgi serverda qiymatlar teng.
- **Profil count va mastery total** — backend `auth.service.ts:385` `_count.savedWords`; `learningPool.service.ts:14` explicit saved + authored + saved topic/book union; `vocabulary.service.ts:884` totalSaved union. Legacy data’da profil “So‘z” bilan Home “saqlangan so‘z” sonlari farq qilishi mumkin. Bu SRS pool himoyasi ataylab yozilgan. P3: Home union’ni “mashq uchun so‘zlar”, profil explicit saved’ni “saqlangan kartalar” deb nomlash yoki bir xil server metrikasini tanlash; har farqni data corruption deb belgilamaslik.
- **JLPT save vs finish race** — Expo finish saveChain’ni await qilmaydi, backend saveAnswers finish transaction bilan bir xil attempt lock olmaydi. Bu mavzu backend auditoriga yuborilishi kerak: yakunlangandan keyingi kech save answer row bilan score snapshot’ni mos kelmaydigan qilishi mumkin. Ushbu klient hisobotida boshqa tasdiqlangan finding sifatida qayta sanalmadi.

## 5. Tuzatish ustuvorligi

1. MIXED payload, Expo listening fallback va JLPT chiqishdagi answer persistence.
2. Terminal auth invalidation/transient restore; web o‘yin retry snapshot.
3. Native private media refresh; JLPT latest-response guard; saved list/count invalidation va pagination tap guard.
4. TTS quota qoidasi va statistik label’lar; web optimization hisobotidagi request/audio/default URL muammolari.

Tekshiruv chegarasi: xulosalar source-backed. Telefon OAuth/Play billing, audio background lifecycle, trafikdagi haqiqiy latency va live data holati o‘lchanmadi. Kodni tuzatish bosqichida yuqoridagi triggerlar uchun qisqa regression sinovlari kerak.

