# EduJP — WEB ichki xatolar va optimizatsiya tahlili

Sana: 2026-10-07. O‘rganilgan: `apps/frontend` sahifalari, komponentlar, hooklar, API/audio yordamchilari; ularga xizmat qiladigan backend o‘qish yo‘llari va `infra/vps` konfiguratsiyasi. Ilova kodi, paketlar va deploy o‘zgartirilmadi.

Bu hisobot kod auditi. Ishlab turgan saytda Lighthouse, Core Web Vitals, FPS, real API kechikishi yoki bazada EXPLAIN o‘lchanmadi. Koddagi avvalgi o‘lchovlar haqida izohlar bugungi yangi o‘lchov deb qabul qilinmadi. P1 — foydalanuvchi yo‘lini jiddiy buzadigan holat; P2 — funksional xato yoki sezilarli optimizatsiya; P3 — kichik/kontekstga bog‘liq yaxshilash.

## Tekshiruv hajmi va tekshirish usuli

- 48 ta `page.tsx` topildi; ularning 47 tasida `use client` bor. Client component o‘zi SSR ishlamaydi degani emas; quyidagi W01 aynan bolalarni qaytarmaydigan loading gate haqida.
- 29 ta frontend manba fayli `framer-motion` import qiladi. Bu 29 ta alohida motion kutubxonasi yuklanadi degani emas: umumiy chunk qayta ishlatilishi mumkin.
- Manbada `next/dynamic`, `React.lazy`, `next/image` yoki `next/font` importi topilmadi. Next sahifalarni alohida chunklarga ajratishini bu hisob inkor qilmaydi.
- To‘rtta kichik Node VM tekshiruvida haqiqiy TS/TSX manbalar TypeScript bilan transpile qilindi; API, Audio va React hooklari nazoratli mocklar bilan almashtirildi. Tashqi so‘rov yuborilmadi. Bu to‘liq brauzer E2E testi emas, ammo ko‘rsatilgan promise/effect xatolarini qayta hosil qiladi.

### Yangi production build o‘lchovi

Asosiy audit agenti Next.js 14.2.35 production buildni alohida vaqtinchalik nusxada muvaffaqiyatli bajardi. Asl `.next` qayta build qilinmadi, `.env` fayllari ko‘chirilmagan; faqat nusxada build worker `cpus=2` qo‘yilgan. Natijalar: [EDUJP_WEB_BUILD_METRICS_2026_10_07.json](./EDUJP_WEB_BUILD_METRICS_2026_10_07.json).

| Route | Next CLI First Load JS | Root layout + route manifest JS fayllari, alohida gzip qilib yig‘ilgan byte |
|---|---:|---:|
| `/` | 149 kB | 210 628 |
| `/auth/login` | 184 kB | 199 137 |
| `/auth/register` | 192 kB | 206 911 |
| `/dictionary` | 188 kB | 205 827 |
| `/chat` | 189 kB | 207 001 |
| `/games/mixed` | 190 kB | 208 014 |
| `/jlpt` | 184 kB | 201 544 |

Next CLI shared First Load JS: **87.5 kB**. Ikkinchi ustun Nextning o‘z build ko‘rsatkichi; uchinchi ustun root layout va route manifestdagi JS fayllarining unique unionini Node default gzip bilan har fayl uchun alohida siqib jamlashdir. Ular turli usul bilan hisoblangan va bir-biriga teng bo‘lishi kerak emas. HTTP transfer, real cache xiti, Lighthouse, LCP yoki runtime profiling o‘lchovi emas; Brotli qiymati ham serverda Brotli yoqilganini isbotlamaydi.

Build chiqargan `index.html` 10 190 byte. Script/style/taglar olib tashlangan render matni title va **`Yuklanmoqda...`**dan iborat; landing asosiy mazmuni dastlabki HTMLda chiqmagan. Bu W01ning build darajasidagi yangi tasdig‘i.

## WEB ichidagi tasdiqlangan nomutanosibliklar

| ID | Daraja | Holat | Dalil va foydalanuvchiga ta’siri | Taklif / ehtiyot sharti |
|---|---|---|---|---|
| W01 | P1 | Barcha sahifalarning dastlabki mazmuni auth tugashini kutadi | `context/AuthContext.tsx:77` loading boshlanishi `true`; `components/layout/AppLayoutShell.tsx:58` bolalar o‘rniga spinner qaytaradi; `AuthContext.tsx:102–104` refresh → me ketma-ketligi. `app/page.tsx:544` yana shu shartni qo‘yadi. Server birinchi renderida landing va sahifa mazmuni ko‘rinmaydi; API ishlamaguncha mehmon ham kutadi. Statik metadata mavjud, lekin uning mavjudligi asosiy matnning birinchi HTML/paintda borligini anglatmaydi. | Ommaviy landing/auth sahifalarini serverda mazmun bilan chiqarish; auth aniqlanayotganda foydalanuvchiga bog‘liq kichik joylarga skeleton. Himoyalangan sahifalarni auth tekshiruvida saqlash. Guest landing va signed-in dashboard orasidagi almashishni oldindan loyihalash. |
| W02 | P1/P2 | API manzili va auth yangilash yo‘li bir xil emas | `lib/api.ts:6` default `/api`; `app/chat/page.tsx:26`, `lib/speak.ts:1`, `lib/senseiVoice.ts:5`, `app/profile/page.tsx:23` default `http://localhost:4000/api`. Env berilmagan production buildda brauzer foydalanuvchining localhostiga boradi. Raw fetch chat/dialogue yo‘li Axios 401 refresh interceptori orqali o‘tmaydi (`chat/page.tsx:244`, `senseiVoice.ts:119`); token default 15 minut (`backend/src/services/auth.service.ts:43`). | Bitta API base va shared authorized-fetch (streamga mos) yaratish. Chat so‘rovini faqat server javobi boshlanmasdan kelgan 401da bir marta retry qilish; quota sarflovchi amallarni ko‘r-ko‘rona qayta yubormaslik. Amaldagi build env tekshirilmasdan productionda hozir buzilgan deb xulosa qilinmaydi. |
| W03 | P1 | JLPT bir martalik audio muvaffaqiyatsiz urinishdan so‘ng qulflanadi | `components/jlpt/ListenPlayer.tsx:59` play countni audio boshlanishidan oldin oshiradi; `:75–77` rad etilgan autoplaydan keyin `idle`ga qaytadi; `:101`, `:109` once rejimida tugmani disabled qiladi. `ExamRunner.tsx:407` full testga `once={mode === 'set'}` beradi. Xabar qayta bosishni aytadi, tugma esa ishlamaydi. | Hisoblagichni muvaffaqiyatli boshlanganda oshirish; audio boshlanmagan xatolarda retry ochiq qolishi. Bir martalik haqiqiy playback cheklovi saqlanishi. |
| W04 | P2 | TTS eshitish holati audio tugashidan oldin `done` bo‘ladi va keyingi savolga ovoz o‘tishi mumkin | `lib/speak.ts:53` `audio.play()` start promiseni kutadi. `ListenPlayer.tsx:86–90` shu funksiya qaytishi bilan `playing`ni `done`ga o‘zgartiradi. Cleanup `ListenPlayer.tsx:45–49` faqat o‘z `audio.current`ini pause qiladi; fallback TTS Audio esa `speak()` ichida. | Audio yordamchisi playback tugashiga bog‘langan promise va stop/abort handle qaytarsin. UI onStart/onEndga tayanishi, savol unmountida TTSni to‘xtatishi. Faqat mavjud `await speak()`ni olib tashlash lifecycle muammosini hal qilmaydi. |
| W05 | P2 | Bekor qilingan eski so‘rov yangi so‘rovning loading holatini o‘chiradi | `hooks/useWords.ts:44–45` oldingi requestni abort qiladi, ammo `:69–70` barcha requestlarning finallysi `false` yozadi. Xuddi shu `useBooks.ts:26–27,42–43`, `useTopics.ts:22–23,37–38`. Effektlar cleanup qaytarmaydi (`useWords.ts:74`, `useBooks.ts:47`, `useTopics.ts:42`). Qidiruv sahifasida eski natija/loading bo‘lmagan holat yangi so‘rov hali kelmaganida ko‘rinadi. | Har requestning controller/request IDsi bilan faqat joriy request state yozsin; unmount va enabled=false holatida abort. `useWords` callback dependencylariga `params.compact` ham qo‘shilsin (`:59`, `:72`): hozir compact o‘zgarishi fetchni qayta boshlamaydi. |
| W06 | P2 | Search debounce yangi kitob/mavzu filtrini eski qiymatga qaytaradi | `components/dictionary/WordFilters.tsx:26–34` effect faqat `searchInput`ga bog‘liq; timeout `:30` eski `value` va `onChange`ni ushlab qoladi. Matn yozib 350 ms ichida kitob tanlansa eski snapshot tanlangan kitobni bekor qiladi. | Search update uchun functional state update yoki latest value ref; effect dependencylarini to‘g‘ri qilish va callbackni stabil qilish. Parent filter o‘zgarganda inputni sinxronlash ham kerak. |
| W07 | P2 | Kitob qidiruvi faqat ko‘rilayotgan 15 kitob ichida ishlaydi | `app/dictionary/page.tsx:73` `useBooks(15)`; `:211–219` faqat shu `books`ni filter qiladi; `:763` qidirishda paginationni yashiradi. Backend `vocabulary.service.ts:76–112` kitobni qidiruv parametrisiz page qiladi. 16- va undan keyingi kitobni birinchi sahifada qidirib topish imkonsiz. | Kitob title/description qidiruvini backendga yuborish va filtered meta bilan pagination; kichik ro‘yxatni to‘liq olish tanlansa buni aniq shart va limit bilan qilish. Hozirgi bazada >15 official kitob borligi ushbu auditda tekshirilmadi. |
| W08 | P2 | Foydalanuvchi qidiruvida eski response yangi qidiruvni bosib ketadi | `app/dictionary/page.tsx:175–187` debounce cleanup faqat timerni tozalaydi. Request allaqachon boshlanganida abort/generation check yo‘q; eski term javobi yangi term yoki bo‘sh qidiruvdan keyin `setAuthors`ga tushadi. | AbortController va query identity; tab o‘zgarganda/bo‘shatilganda ham requestni bekor qilish. Loading/error ham faqat joriy queryga tegishli bo‘lsin. |
| W09 | P2 | URL va ko‘rsatilayotgan filterlar bir-biridan ajralishi mumkin | `app/dictionary/words/page.tsx:23–28` searchParams faqat initial useState qiymati uchun ishlatiladi. `:44–52` esa state → URL qiladi. Shu sahifaga boshqa query bilan client navigation/back/forward kelganda state yangi URLga sinxronlanmaydi. | URLni authoritative state qilish yoki oldinga/orqaga o‘zgarishlarni aniq sync qilish. Router.replace keraksiz bir xil URLga chaqirilmasin. Invalid page qiymatini frontendda normallashtirish. |
| W10 | P2 | Silent refresh qolgan requestlarni cheksiz kutishga olib kelishi mumkin | `lib/api.ts:8` normal instance 15 s timeout; `:99–102` interceptor raw axios.post refreshida timeout/signal yo‘q. Refresh javobi kelmasa `_isRefreshing` `true`da qoladi; `:86–94` yangi 401lar queuega tushadi, uning promise’lari navbat bo‘shaguncha yakunlanmaydi. | Refreshga timeout/abort, queuega reject yo‘li; bitta yakuniy xato bilan barcha pending requestlarni tugatish. Token vaqtincha yangilanmagan holatni auth UIga ham yetkazish. |
| W11 | P2 | Dashboard xatosi haqiqiy nol progress sifatida ko‘rsatiladi | `useDashboard.ts:44` har progress xatosini `null`ga aylantiradi, `:58–62` barcha summary raqamlarini 0ga tushiradi va `:66` loadingni tugatadi. Server/network xatosi “takrorlash kerak emas” holatidan ajratilmaydi. | Error/partial state; avvalgi yaxshi ma’lumotni saqlash, retry tugmasi va SRS summary uchun xato ko‘rsatish. Haqiqiy bo‘sh pool bilan xato farqlansin. |

## Tezlik va resurs optimizatsiyalari

| ID | Daraja | Dalil / hozirgi xarajat | Yaxshilash va tradeoff |
|---|---|---|---|
| O01 | P2 | `AppLayoutShell.tsx:31–32` tour va MobileActionSheetni statik import qiladi; MobileActionSheet `:5` motion import qiladi va shell uni desktopda ham yaratadi (`AppLayoutShell.tsx:453`). Root `app/layout.tsx:45` GoogleOAuthProvider hamma routeda. 47/48 client page va 29 motion-import fayli optimizatsiya yo‘nalishini ko‘rsatadi, o‘zi bundle hajmi emas. | Sheetni ochilganda, tourni kerak bo‘lganda dynamic import; Google providerni auth scopega toraytirishni ko‘rish. Birinchi ochilishda chunk kechikishini skeleton yoki foydalanuvchi niyatiga qarab preload bilan boshqarish. Oddiy animatsiyani CSSga o‘tkazishdan oldin haqiqiy bundle bo‘yicha tanlash. |
| O02 | P2 | `useDashboard.ts:42`, `:86–99`: progress + kun so‘zi uchun 3 request, kun so‘zining 2 requesti ketma-ket. `:48` ikkala promise tugamaguncha SRS summaryni ham statega chiqarmaydi. Slow word query SRS karta raqamlarini ushlab turadi. | Bitta server word-of-day yoki dashboard summary endpoint; SRS va kun so‘zini mustaqil state/loading qilib ko‘rsatish. Kun bo‘yicha public word cache, user saved flag uchun shaxsiy qatlam; timezone/day semantikasini saqlash. |
| O03 | P2 | `vocabulary.service.ts:832–879` progress GET learning pool IDsni oladi, har safar `ensureLearningProgress` createMany skipDuplicates chaqiradi, barcha dueToday yozuvlari va so‘zlarni jo‘natadi. Frontend dashboard/profil dueToday arrayni ishlatmaydi: faqat count/level o‘qiydi (`useDashboard.ts:54–65`, `profile/page.tsx:34–37`). `learningPool.service.ts:45` insert candidate soni pool bilan chiziqli oshadi. | Summary uchun DB count/groupBy va cheklangan payload; to‘liq due listga alohida pagination. Legacy progress repairni alohida migration/mark bilan boshqarish. Repair olib tashlanishidan oldin eski pool kartalari uchun progress kafolati saqlanishi zarur. Real payload/SQL vaqt o‘lchanmadi. |
| O04 | P2 | `GameSetup.tsx:66–87` yopiq advanced filter modal uchun mountda books + official topics + personal topics, jami 3 request boshlaydi. `dictionary/page.tsx:73` words tabda ham books list oladi. `vocabulary.service.ts:223` topics endpointi butun official ro‘yxatni qaytaradi. | Ma’lumotni filter modal/book tab ochilishida yuklash, qayta ochilganda session cache; katta topics ro‘yxatiga server search/pagination. Default topic preselection uchun zarur metadata alohida olinishi; uni lazy qilib tanlovni yo‘qotmaslik. |
| O05 | P2 | `lib/siteConfig.ts:35–43` site name request promise cache; `:69–83` maintenance dastlabki so‘rovi bundan mustaqil. Shell ikkala hookni ishlatadi (`AppLayoutShell.tsx:41–42`), shuning uchun cold load 2 ta `/config/public` so‘rovi. Maintenance har 45 sekund, yashirin tab holati ham tekshirilmaydi. | Dastlabki requestni dedupe, keyingi maintenance pollni mustaqil yangi holat bilan davom ettirish. Visibilityga mos polling va ko‘ringanda darhol refresh. Backend maintenance/public config `no-store` semantikasini buzadigan uzoq browser cache qo‘ymaslik. |
| O06 | P2 | `TopicStudy.tsx:72–95` butun words massivini kartochka va ikkala face bilan DOMga chiqaradi; har rasmli old yuz `PrivateCardImage` mount qiladi. `PrivateCardImage.tsx:12` mountda blob request; `:24` imgda intrinsic size/lazy yo‘q. N rasmli karta ⇒ N private image request, ko‘rinadigan karta odatda 1. | Active ±1/2 kartani window qilish yoki IntersectionObserver bilan blob fetch; auth image cachega foydalanuvchi identifikatori qo‘shish va logoutda tozalash. Oddiy `loading=lazy` blob so‘rovining avvaldan qilinishini kamaytirmaydi. Aspect ratio/placeholder bilan layout shiftni kamaytirish. |
| O07 | P2/P3 | `BlockBlastGame.tsx:300–303` har pointermove uchun 2 state update; `:265` harakatda getBoundingClientRect; `:391–392` 8×8=64 cell bilan butun komponent qayta render. `GRID`=8 (`lib/blockPuzzle.ts:9`). React event batching commitni birlashtirishi mumkin, lekin har hodisa uchun hisoblash saqlanadi. | Floating piece pozitsiyasini ref+RAF/CSS transform bilan yuritish; hover cell o‘zgarganda state; board rectni drag start/resize/scrollda o‘lchash. Drag correctnessni real touch qurilmada tekshirish. FPS pasayishi o‘lchanmagan. |
| O08 | P2/P3 | `chat/page.tsx:297–299` har stream chunkda messages massivini map qiladi; `:679` transcriptni qayta map qiladi; `:191–193` har o‘zgarishda smooth scroll. History requestda 20 turnga cheklangan, ammo UI messages massivida cap yo‘q. Unmount cleanup `:444` voice stop qiladi, stream abort qilmaydi. | Chunklarni 30–60 ms yoki RAFda batch qilish; eski bubblelarni memo/window qilish; foydalanuvchi pastga yaqin bo‘lgandagina auto-scroll. Unmountda stream abort, TTS fetchga signal. So‘z/ovoz streamingidagi ilk chunk vaqtini saqlash. Uzun chatda real React profiler kerak. |
| O09 | P3 | `ExamRunner.tsx:415,449`, review `page.tsx:163,257` plain img, image width/height/aspect-ratio yo‘q. `max-h` yuklanishdan oldin joyni kafolatlamaydi. BrandMark esa width/height beradi, logo 8 561 byte. | Test rasm metadata/aspect ratio berish; reviewdagi pastdagi rasmlarga lazy/async decode. Private rasmlarni public optimizerga authsiz berib qo‘ymaslik; kichik logo uchun optimizerning qo‘shimcha murakkabligi shart emas. |
| O10 | P3 | `infra/vps/nginx-domain.conf`, `nginx-http.conf`, `nginx-ip-https.conf` ichida aniq gzip/Brotli/HTTP2/static-cache sozlamasi ko‘rinmadi. Barcha Next assetlar Node proxydan o‘tadi. Bu live serverda siqish yo‘q degani emas: global nginx conf hamda Nextning o‘z javoblari bu auditda o‘qilmadi. | Live `nginx -T`, javob `Content-Encoding`, HTTP versiya va `_next/static` Cache-Controlni o‘lchab keyin o‘zgartirish. Hashli assetlar uchun immutable cache; HTML va user APIga umumiy public proxy_cache qo‘ymaslik. HTTP2/keepalive imkonini server versiya/modulga qarab baholash. |

Shooterdagi `g.done`dan keyingi RAF (`ShooterCanvas.tsx:366`) reschedule qiladi, lekin parent tezda canvasni unmount qiladi; cleanup `:531` cancel qiladi. Shu sabab bu jiddiy doimiy animatsiya leak deb baholanmadi. Boshqa tomondan canvas o‘lchami CSS pixelga olinadi, DPR yo‘q (`:526–527`): yuqori DPRda tasvir loyqa bo‘lishi mumkin; DPRni oshirish GPU/pixel xarajatini oshiradi, uni mobil uchun cheklash kerak.

## Qayta hosil qilingan natijalar

2026-10-07 mahalliy Node v24.21.0; actual source + controlled mocks:

```json
// speak + ListenPlayer fallback await semantikasi
{"listenPlayerStateAfterAwait":"done","audioEndedEventFired":false,"onEndedHandlerPresent":true}

// once=true, Audio.play() rad etildi; haqiqiy TSX component qayta render qilindi
{"state":"idle","plays":1,"failed":true,"retryButtonDisabled":true}

// useWords: A abort; B hali pending
{"requests":2,"newestRequestPending":true,"isLoading":false,"effectHasUnmountCleanup":false}

// WordFilters: debounce davomida kitob tanlandi
{"expectedBookId":"book-selected-during-debounce","actualDebouncedValue":{"search":"neko","bookId":"","topicId":""}}
```

Bu tekshiruvlar real sayt tezligi bo‘yicha millisekund da’vosini bermaydi. API URL mock envsiz `http://localhost:4000/api/tts?...`ga aylandi; amaldagi production env alohida tekshirilishi lozim.

## Allaqachon mavjud yaxshi optimizatsiyalar

- Compact word list backendda `select` qiladi (`vocabulary.service.ts:307–317`) va asosiy word search/list uni so‘raydi: kanji/examples kabi detailni har qatorda jo‘natmaydi.
- `savedCountsByTopic` SQL aggregation (`vocabulary.service.ts:176–191`) barcha junction rowsni Nodega olib hisoblashni oldini oladi.
- Book/word list rows va count mustaqil Promise.all bilan olinadi (`vocabulary.service.ts:79`, `:364`); normal word list pagination mavjud.
- Search default asosiy lug‘atda explicit submit; user search 300 ms, advanced WordFilters 350 ms debounce qiladi. Asosiy qidiruvda request cancellation bor; yuqoridagi W05 uning state lifecycle qismidir.
- TTS cache 24 soat/500 entry (`backend/src/services/tts.service.ts:53–54`), normal TTS browser cache 24 soat (`utility.controller.ts:182`), dialogue private cache 1 soat (`:234`). Quota va caching siyosati birga baholansin: agar takroriy playback quota sarflashi kerak bo‘lsa browser cache backendga so‘rov yubormasligi bu qoida bilan mos kelmaydi.
- `speak` va SenseiVoice object URLni tugash/xatoda revoke qiladi; `PrivateCardImage` unmountida revoke qiladi. Profiledagi eski inline player esa faqat endedni tozalaydi (`profile/page.tsx:101–114`), error/rejected play branchi birlashtirilishi kerak.
- Shooter simulation refda ishlaydi, React UI taxminan 200 ms oralig‘ida yangilanadi (`ShooterCanvas.tsx:509–517`); dt 50 msga cheklangan.
- Blok audio va safe timeoutlar unmount/finish lifecycle bilan tozalanadi; blok grid 64 cell, shuning uchun katta list optimizatsiyasidan oldin pointer hodisasi profilini ko‘rish kerak.
- Sakura CSS animatsiyalari `prefers-reduced-motion`da o‘chadi (`globals.css:298–304`); MobileActionSheet reduced motionni hisobga oladi.
- Theme init skripti hydrationdan oldin dark/lightni qo‘yadi; tashqi font request yo‘q. Local Geist fayllari hozir import qilinmaydi, shu bois ularning papkada borligi font yuklanayotganini anglatmaydi.
- Backend `compression()` ishlatadi (`app.ts:108`); JLPT media 30 kun cache (`:154`). SSE `no-transform` va `X-Accel-Buffering: no` bilan streamga moslangan (`utility.controller.ts:108–110`).

## Amalga oshirish tartibi

1. W03/W04 audio yo‘lini, W05/W06/W08 request/filter race’larni va W02 umumiy API/auth yo‘lini tuzatish. Shu xatolar foydalanuvchi harakatini to‘g‘ridan-to‘g‘ri buzadi.
2. W01 uchun guest landingni serverda ko‘rsatish; dashboard summary va word-of-day xarajatini kamaytirish (O02/O03); shared shellning kerak bo‘lgandagi komponentlarini ajratish (O01).
3. Qidiruvni to‘liq serverda ishlatish va metadata/reference listlarni lazy qilish (W07/O04); image/card windowing (O06).
4. Brauzerda cold/warm network waterfall, LCP/INP/CLS, mobile profiler; shundan keyin O07/O08/O10ni haqiqiy o‘lchovga qarab ustuvorlashtirish.

Muvaffaqiyat mezonlari: mehmon HTMLda asosiy matn ko‘rinadi; refresh API landing contentni bloklamaydi; bitta initial config request; summary dueToday massivisiz keladi; abort qilingan request joriy UIga ta’sir qilmaydi; full JLPT audio failed-startdan keyin eshitish mumkin; UI audio haqiqiy tugaguncha playingda turadi; boshqa sahifadagi kitob qidiruvda topiladi.
