# EduJP — xatolar, web/mobil nomuvofiqliklari va optimizatsiya

**Tekshiruv sanasi: 2026-10-07.** Joriy `D:/loyiha/co` ishchi nusxasi tekshirildi. Uch agent backend/baza, klientlar va web optimizatsiyasini alohida o‘rgandi; asosiy agent dalillarni solishtirdi, backendning 9 ta nazoratli sinovini qayta bajardi va web production buildni alohida nusxada o‘lchadi.

Ilova manba kodiga tuzatish kiritilmadi. Natija — quyidagi tekshiruv hisoboti va qayta tekshirish dalillari.

## O‘rganilgan bo‘limlar

- [x] Web ↔ mobil: o‘yin payload/natija/retry, JLPT audio va tinglash qoidalari.
- [x] Web ichida: auth, dashboard, qidiruv/filter/pagination, URL holati, audio, request cancellation va loading.
- [x] Mobil ichida: session holati, restore, JLPT autosave/navigation, darajalar almashishi, private media, saqlanganlar va profil.
- [x] Backend: refresh/revoke, JLPT save/finish, leaderboard, SRS, quota, import, badge va validatsiya.
- [x] Ma’lumotlar bazasi: schema ↔ migration, relation/cascade va transaction/parallel yozishlar.
- [x] Web optimizatsiyasi: production JS, dastlabki HTML, client chegaralari, ortiqcha request/payload, rasm, chat va o‘yin renderlari.
- [x] Deploy yordamchi skriptlari va repozitoriydagi Nginx konfiguratsiyasi.

Mobil bo‘yicha asosiy taqqoslash **`apps/expo-preview`** bilan bajarildi: shu loyiha to‘liq Expo klientidir. `apps/mobile` eski Capacitor lug‘at prototipi; uning cheklangan imkoniyatlari to‘liq mobil ilovaning yo‘qolgan funksiyalari deb sanalmadi.

## To‘liq dalilli hisobotlar

| Hujjat | Tarkib |
|---|---|
| [Web va mobil xatolari](./EDUJP_ERRORS_CLIENTS_2026_10_07.md) | 4 ta web↔mobil, 3 ta web/common, 7 ta mobil topilma; ataylab qilingan farqlar izohi |
| [Web ichki xatolari va optimizatsiya](./EDUJP_WEB_OPTIMIZATION_2026_10_07.md) | 11 ta web topilma, 10 ta optimizatsiya yo‘nalishi, build va 4 ta nazoratli tekshiruv |
| [Backend va baza xatolari](./EDUJP_ERRORS_BACKEND_2026_10_07.md) | 16 ta asosiy topilma, 2 ta eski deploy skripti muammosi, query optimizatsiyalari |
| [Build o‘lchovlari](./EDUJP_WEB_BUILD_METRICS_2026_10_07.json) | JS hajmlari, gzip/Brotli hisoblash usuli va dastlabki HTML matni |
| [Backend sinov dalillari](./EDUJP_BACKEND_PROBES_2026_10_07.test.ts) | Prisma mock bilan 9 ta mavjud xatoni qayta hosil qiluvchi sinov |

Hujjatlardagi ayrim topilmalar o‘zaro bog‘liq yoki takror eslatilgan. Masalan dashboard xatosi klient va web hisobotida, refresh timeout ham ikkala joyda bor. Yuqoridagi sonlarni qo‘shib, «shuncha alohida bug» deb hisoblash to‘g‘ri emas. Quyidagi ro‘yxat bir xil muammoni bitta mazmun bilan ko‘rsatadi. `CL-*`, `WEB-*`, `B*` havolalari tegishli hujjatdagi IDlarni anglatadi.

**Ustuvorlik:** P1 — xavfsizlik, yopiq ma’lumot, ma’lumot saqlanishi yoki asosiy oqimning jiddiy buzilishi; P2 — aniq funksional/holat/natija xatosi; P3 — kichik yaxshilash yoki mahsulot qoidasini aniqlashtirish. Optimizatsiya imkoniyati avtomatik tasdiqlangan tezlik muammosi degani emas.

## 1. Web va mobil orasidagi nomuvofiqliklar

| ID | Daraja | Nomuvofiqlik | Ta’sir va tuzatish yo‘li |
|---|---|---|---|
| CL-C01 | P1 | Web MIXED submit `roundIndex`ni olib tashlaydi; mobil saqlaydi | MATCH’da ham bo‘lgan so‘zning TEST/WRITE javobi serverda noaniq deb chiqariladi. Aniqlik pasayadi, qabul qilinmagan so‘z SRS’i yangilanmaydi. Web umumiy hooki roundIndexni jo‘natsin. |
| CL-C02 | P1 | JLPT’da `audioUrl` yo‘q, `transcript` bor savol webda TTS bilan eshitiladi; mobil audio chiqarmaydi | Bir xil listening savoli mobil foydalanuvchiga eshitilmaydi. Transcript fallback yoki nashr uchun audio majburiyligi kerak. Web fallbackning o‘zidagi xatolar quyida keltirilgan. |
| CL-C03 | P2 | Full JLPT webda once, mobil qayta tinglashga ruxsat beradi | Bitta imtihonda turli playback qoidalari. Once qoidasini attempt/questionga bog‘lash yoki ikkala klientda bir xil qayta tinglash siyosatini tanlash. Webdagi komponent state’i ham remountdan keyin cheklovni saqlamaydi. |
| CL-C04 | P2 | Mobil tugagan o‘yinning pending javoblarini retry qiladi; web shu snapshotni saqlamaydi | Submit uzilganda webda o‘yin state’i yo‘qoladi yoki faqat qayta o‘ynash qoladi. SessionId+answersni muvaffaqiyatli tasdiqlanguncha saqlash kerak. |

## 2. Web ichidagi nomuvofiqliklar

| ID | Daraja | Muammo | Ta’sir / zarur o‘zgarish |
|---|---|---|---|
| WEB-W01 | P1 | Auth loading barcha childrenni yashiradi | Builddagi landing HTMLida mazmun o‘rniga spinner matni. Mehmon ham refresh natijasini kutadi. Public landing/auth mazmunini dastlabki HTMLda chiqarish kerak. |
| WEB-W02 | P1/P2 | Axios base `/api`, chat/TTS/profil helperlarida fallback `localhost:4000`; raw fetch 401 refreshni chetlab o‘tadi | Env yo‘q buildda ayrim amallar foydalanuvchi kompyuteriga so‘rov yuboradi; eskirgan token bilan raw chat/voice ishlamaydi. Bitta base va streamga mos auth helper zarur. Hozirgi production env tekshirilmagan. |
| WEB-W03 | P1 | Once audio play muvaffaqiyatidan oldin sarflangan hisoblanadi | Autoplay/network rejectdan keyin «qayta bosing» xabari chiqadi, lekin tugma disabled. Hisoblagich playback muvaffaqiyatli boshlangach oshsin. |
| WEB-W04 | P2 | TTS `play()` boshlanishi tugash deb qabul qilinadi | UI audio davomida done bo‘ladi; fallback keyingi savolga o‘tganda to‘xtamasligi mumkin. Haqiqiy ended hodisasi va stop/abort handle kerak. |
| WEB-W05 | P2 | Eski abort qilingan request finallysi yangi requestning loadingini o‘chiradi | Words/books/topics yangi natija hali kelmaganida yuklandi deb ko‘rinadi. Faqat joriy request state yozsin; unmount cleanup bo‘lsin. |
| WEB-W06 | P2 | Search debounce eski filter snapshotini ishlatadi | Matn yozilgach tez tanlangan kitob/mavzu eski bo‘sh qiymatga qaytadi. Functional update/latest value kerak. |
| WEB-W07 | P2 | Kitob qidiruvi faqat joriy 15 kitob ichida | Boshqa sahifadagi kitob topilmaydi, searchda pagination ham yashiriladi. Server search + filtered pagination kerak. Bazada hozir >15 official kitob borligi tekshirilmagan. |
| WEB-W08 | P2 | Author searchda eski javob yangisini bosadi | Sekin eski qidiruv natijasi yangi term yoki bo‘sh qidiruv ostida chiqadi. Abort/generation guard kerak. |
| WEB-W09 | P2 | Word filter state URLdan faqat birinchi mountda olinadi | Back/forward yoki client navigation querysi ko‘rsatilgan filterga mos kelmasligi mumkin. URL va state ikki yo‘nalishda sinxron bo‘lsin. |
| WEB-W10 | P2 | Silent refresh so‘rovida timeout va queue reject yo‘li yo‘q | Javobsiz refreshda keyingi 401lar cheksiz kutishi mumkin. Cheklangan refresh va pending requestlarni yakunlash zarur. |
| WEB-W11 / CL-W02 | P2 | Progress xatosi barcha sonlarni 0ga tushiradi | «Vazifa yo‘q» bilan «ma’lumot kelmadi» ajratilmaydi. Oldingi yaxshi ma’lumot/error/partial holati kerak. |
| CL-W01 | P2 | `/auth/me`ning istalgan xatosi userni null qiladi | 500/timeout token yaroqli bo‘lsa ham hisob UI holatini yo‘qotadi. Tasdiqlangan auth rad etilishi va vaqtinchalik server/tarmoq xatosini ajratish kerak. |
| CL-W03 | P2 | Lug‘at TTS anonim, AI voice authenticated quota bilan | Bu **ikkala klientda umumiy** nomuvofiqlik: dictionary talaffuzi ttsTodayni oshirmaydi, signed AI ovozi oshiradi. Public talaffuz va premium kvota matni bir xil mahsulot qoidasini ifodalasin. |

## 3. Mobil ichidagi nomuvofiqliklar

| ID | Daraja | Muammo | Ta’sir / zarur o‘zgarish |
|---|---|---|---|
| CL-M01 | P2 | Refresh 401 tokenlarni tozalaydi, AuthContext userni tozalamaydi | Himoyalangan UI ochiq qolib keyingi requestlar 401 beradi. Terminal auth invalidation signalini providerga ulash kerak. Bu serverdagi ruxsatsiz o‘qish deb baholanmadi. |
| CL-M02 | P2 | Restore 500/503 login holatiga aylantiriladi | Mavjud token bilan server vaqtinchalik nosoz bo‘lsa ham retry o‘rniga kirish ekrani chiqadi. 5xx/429ni vaqtinchalik restore xatosi sifatida boshqarish kerak. |
| CL-M03 | P1 | JLPT javobidan keyin 800 ms ichida Back pending save’ni bekor qiladi | Oxirgi tanlangan javob serverga yetmaydi, qayta kirganda yo‘q. Leave oqimida flush yoki local draft kerak. |
| CL-M04 | P2 | JLPT daraja requestida latest-response guard yo‘q | N5→N4 tez almashsa kechikkan N5 testi N4 ostida chiqishi mumkin. Request identity/abort kerak. |
| CL-M05 | P2 | Native private Image 401da tokenni yangilamaydi | Eski access token bilan rasm ochilmaydi; oddiy API refresh esa boshqa yo‘lda. Rasm uchun refresh/retry yoki expiry-aware token zarur. |
| CL-M06 | P2 | Detaildan qaytganda saved list/profil count yangilanmaydi | Olib tashlangan so‘z retained ro‘yxatda saqlangandek qoladi; boshqa ekran focusida birdan tuzaladi. Mutatsiyadan so‘ng invalidation/focus refresh kerak. |
| CL-M07 | P2 | Load-more takror tap bir sahifani ikki marta qo‘shadi | Busy guard yo‘qligi sabab duplicate qatorlar. In-flight guard va ID dedupe kerak. |

## 4. Backend va baza muammolari

Bu xatolar ikkala klientga ham ta’sir qiladi. To‘liq fayl/qator manzillari, trigger va takliflar backend hisobotida bor.

| ID | Daraja | Muammo va ta’sir |
|---|---|---|
| B01 | P1 | Revoke row 24 soatdan keyin o‘chsa, hali yaroqli refresh token legacy fallback orqali qayta qabul qilinadi. |
| B02 | P1 | Logout/password revokesi rotation bilan ajratilmagani sabab 60 soniyalik grace yangi access token beradi. |
| B03 | P1 | `SavedTopic` schema bor, lekin `saved_topics` CREATE migratsiyasi yo‘q; bo‘sh bazadagi indeks yaratish to‘xtaydi. |
| B04 | P1 | Public kitob save’i child private mavzularni filtrlamaydi; ularning so‘zlari boshqa foydalanuvchining SavedWord/learning pooliga kiradi. |
| B05 | P2 | JLPT autosave deadline bor, finishda yo‘q; vaqt tugagandan keyingi yangi javob score/coin oladi. |
| B06 | P2 | Autosave finish bilan bir xil lock olmaydi; kech save completed javobni almashtirib, score bilan reviewni ajratadi. |
| B07 | P2 | JLPT qayta import group/question cascade orqali tarixiy answersni o‘chiradi; attempt score esa qoladi. |
| B08 | P2 | Official import dedup scope’da private word/topicni olishi mumkin; bir batchdagi yangi duplicate ham oldi olinmagan. |
| B09 | P2 | Leaderboard coins→XP bo‘yicha tartiblanadi, ko‘rsatilgan score `coins+2×XP`; top-100 ham shu farqdan ta’sirlanadi. |
| B10 | P2 | Admin question choices avval alohida o‘chiriladi; keyingi update xatosida eski choices rollback bo‘lmaydi. |
| B11 | P2 | Ikki turli parallel game session eski progressdan mutlaq XP/SRS yozadi; bir update ikkinchisini yo‘qotishi mumkin. |
| B12 | P2 | Topic/word/saved count check va mutation umumiy lockda emas; parallel request limitni oshirishi mumkin. |
| B13 | P2 | Seed Perfectionist threshold=10, evaluator faqat threshold≤1ni qabul qiladi; shu badge berilmaydi. |
| B14 | P2 | Register qabul qilgan raqamli username login oqimida telefon deb qidiriladi. |
| B15 | P2 | Zod `.parse()` input xatosi umumiy handlerda 400 o‘rniga 500ga aylanadi. |
| B16 | P2 | Gemini key yo‘qligi sabab 503 qaytsa ham oldin chat kvotasi sarflanadi. |
| Backend O01 | P1 | Eski update skripti `.env` loglashida credentialli DATABASE_URLni yashirmasligi mumkin. Skript ishlatilgandagi xavf. |
| Backend O02 | P2 | Eski deploy skriptida build/start entrypoint mos emas: noEmit, ts-node dependency yo‘q, app.ts listen qilmaydi. |

## 5. Web optimizatsiyasi

Production build alohida `.tmp/edujp-web-audit-20261007/frontend` nusxasida bajarildi. Asl web `.next` saqlandi. `.env` ko‘chirilmagan; ishchi soni faqat audit nusxasida 2 qilib qo‘yilgan. Next.js 14.2.35 build va type validation muvaffaqiyatli yakunlandi.

| Sahifa | Next build First Load JS |
|---|---:|
| Bosh sahifa | 149 kB |
| Login | 184 kB |
| Register | 192 kB |
| Dictionary | 188 kB |
| Chat | 189 kB |
| MIXED | 190 kB |
| JLPT katalog | 184 kB |

Next shared First Load JS: **87.5 kB**. Bu build ko‘rsatkichlari haqiqiy internet tezligi yoki mobil qurilmaning LCP/INP o‘lchovi emas. Manifest fayllari alohida gzip/Brotli hisoblangan qo‘shimcha o‘lchovlar JSONda; ular boshqa metod, Next ustuni bilan aralashtirilmaydi.

**Dastlabki HTML:** builddagi landing `index.html` 10 190 byte. Script/style/taglar chiqarilganda matn sahifa title’i va `Yuklanmoqda...`dan iborat. Asosiy landing matni render qilinmagan. Public mazmunni auth gate’dan chiqarish birinchi ustuvor optimizatsiya.

| Yo‘nalish | Hozirgi ortiqcha ish | Tavsiya |
|---|---|---|
| Umumiy shell | Tour, action sheet, Google provider umumiy yuklanadi | Kerakli ekran/holatga ko‘chirish; build chunk bilan natijani tekshirish |
| Dashboard | Progress + kun so‘ziga 3 request, kun so‘zi 2 ketma-ket request; hammasi birga kutiladi | Summary/word-of-day endpoint yoki mustaqil loading/cache |
| Progress endpoint | Dashboard ishlatmaydigan dueToday to‘liq so‘z massivini va progress repair ishini bajaradi | Count/groupBy summary; to‘liq due listga alohida pagination |
| Game filterlar | Yopiq advanced filter uchun 3 metadata request | Ochilganda load, keyingi ochilish uchun cache; default tanlovni saqlash |
| Public config | Site name va maintenance cold load’da bir endpointni ikki marta oladi | Dastlabki dedupe; keyin alohida yangi maintenance poll; yashirin tabni hisobga olish |
| Topic kartalari | Hamma kartalar va private rasm bloblari birdan mount/fetch | Active ±1/2 karta; ko‘rinadigan rasm fetch’i; aspect ratio |
| Block game | Pointermove’da state/render va DOM o‘lchovi | Ref/RAF, hover cell o‘zgargandagina state; real touch profiling |
| AI chat | Har chunkda message array/render va smooth scroll | Chunk batching, memo/window; foydalanuvchi pastga yaqin bo‘lganda scroll; unmount abort |
| JLPT rasmlari | Oldindan o‘lcham/aspect ratio kafolati yo‘q | Joyni rezerv qilish; review pastidagi rasmlarga lazy/decode |
| Nginx/assets | Repo vhostlarda aniq HTTP2/Brotli/static-cache qoidasi ko‘rinmaydi | Live headers/global config tekshirilgach optimizatsiya; hashli assetga immutable cache |

Backendda qo‘shimcha yo‘nalishlar: JLPT count query’ni tanlangan testlarga cheklash; FLASHCARD uchun butun poolni olib sort qilish o‘rniga cheklangan DB tanlovi; har `/auth/me`da ortiqcha profil yozuvini kamaytirish; upload sync disk ishini async qilish; topic saved-countlarni batch qilish. SQL latency va foyda foizi o‘lchanmagan.

Mavjud foydali optimizatsiyalar ham tekshirildi: compact word payload, pagination, ayrim Promise.all va SQL aggregation, TTS cache, backend compression, object URL cleanup va Shooter’ning ref/cheklangan UI update oqimi. Ularni qayta yozishdan oldin yangi o‘lchov bilan solishtirish kerak.

## Tekshiruv dalillari va chegarasi

1. **Backend 9/9 nazoratli probe**: zamonaviy tokenning yo‘q row bilan qabul qilinishi, revoke grace, private child save, late finish, save/finish interleaving, leaderboard tartibi, choices rollback yo‘qligi, numeric login va Zod→500. Asosiy agent qayta runida ham 1 file/9 tests passed, Vitest duration 1.07 s. Bu sinovlar **mavjud xatoni kutib tekshiradi**: pass mahsulot sog‘lom degani emas. Prisma to‘liq mock; haqiqiy bazaga ulanmadi.
2. **Web 4 ta haqiqiy manba + mock tekshiruv**: once failed play retry disabled; TTS ended bo‘lmay turib done; aborted eski request yangi loadingni false qilishi; debounce kitob filtrini qaytarishi. To‘liq brauzer E2E emas.
3. **Yangi production build muvaffaqiyatli**: type validation va 39 static-page generation tugadi; route JS jadvali va landing HTML tekshirildi. Build konfiguratsiyasi ESLintni ataylab skip qiladi.
4. **Alohida frontend lint** ishga tushirildi, lekin bir necha daqiqa davomida yakuniy diagnostika bermadi va audit jarayonida to‘xtatildi. Shuning uchun lint passed deb belgilanmadi; to‘xtatilgan run ilova lint xatolari mavjudligini ham o‘zi isbotlamaydi.
5. Boshqa topilmalar manba/sxema oqimi bilan tasdiqlangan. Real PostgreSQL migratsiyasi, jonli sayt ma’lumotlari, telefon OAuth/billing, brauzer audio siyosati, Lighthouse/CWV/FPS, DB EXPLAIN va live Nginx headers sinovi bajarilmagan.

Oldingi tekshiruvdagi typecheck/test natijalari bugungi yangidan bajarilgan sinov deb ko‘rsatilmaydi. Shu auditda mobil klientdagi topilmalar real telefonda takrorlangani da’vo qilinmaydi.

## Xato deb hisoblanmagan farqlar

- Mobil SHOOTER admin-only ekani kodda vaqtinchalik sinov sifatida belgilangan; bu o‘zi backend xatosi emas.
- Web admin, profil GIF yoki ovozli chat imkoniyatining mobil klientda yo‘qligi avtomatik bug emas; mahsulot rejasiga bog‘liq.
- Web/backend/Expo grading normalization yo‘llarida yangi algoritmik farq tasdiqlanmadi.
- MIXED natijasidagi `result.accuracy` va `answerStats.accuracy` hozirgi serverda bir xil recall mezoni; klientlarning boshqa field o‘qishi o‘zi xato emas.
- Explicit SavedWord soni bilan legacy-compatible learning-pool union soni ataylab boshqa. Label aniqlashtirish mumkin; har count farqi data corruption emas.
- Repo Nginx fayllarida siqish sozlamasi ko‘rinmasligi live server siqmayapti degani emas; global config va Next javoblari tekshirilishi kerak.

## Tuzatish ustuvorligi

1. **Hisob/yopiq ma’lumot:** B01/B02/B04; ishlatiladigan deploy skriptida maxfiy log xavfi.
2. **Baza va yo‘qolayotgan natijalar:** B03ni staging migration bilan tekshirish; web MIXED; mobil JLPT leave-save; JLPT save/finish/deadline va tarixiy versiya.
3. **Audio/auth ishlashi:** mobil transcript, web failed once/TTS lifecycle, yagona API/refresh, terminal va transient auth holatlari, native private rasmlar.
4. **Ko‘rsatilayotgan ma’lumot mosligi:** leaderboard, qidiruv/filter race, URL sync, dashboard error, saved list/pagination, import/admin/badge/login/validation.
5. **Tezlik:** public HTML, dashboard summary, lazy metadata/shell, card windowing; so‘ng haqiqiy brauzer/telefon o‘lchovi asosida chat/game/server optimizatsiyasi.

Har tuzatish uchun shu hisobotdagi trigger qayta tekshiriladi. Xavfsizlik va ma’lumot saqlanishi muammolari tuzatilmasdan faqat bundle hajmini kamaytirish yetarli emas.
