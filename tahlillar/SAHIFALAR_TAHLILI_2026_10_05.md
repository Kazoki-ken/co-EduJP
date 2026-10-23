# EduJP — bo'limma-bo'lim, sahifama-sahifa tahlil

**Sana:** 2026-10-05
**Holat:** `main`, HEAD = `c272aed` (15-avgust) + 302 ta saqlanmagan (commit qilinmagan) fayl
**Avvalgi hujjat:** [LOYIHA_TAHLILI_2026_10_04.md](LOYIHA_TAHLILI_2026_10_04.md) — chuqur texnik va xavfsizlik tahlili. Bu hujjat uni takrorlamaydi: u **foydalanuvchi yo'li bo'yicha** (landing → ro'yxatdan o'tish → bosh sahifa → … → admin) har bir sahifani ko'rib chiqadi va oxirida **bosqichli ish rejasini** beradi.

Belgilar: ✅ kuchli tomon · ⚠️ zaif tomon · 🔴 jiddiy · 🆕 kechagi tahlilda yo'q, yangi topilgan

---

## 0. Qisqa xulosa

**Loyiha nima:** yapon tili so'z boyligini o'zbek tilida o'rgatuvchi platforma — lug'at, SRS (oraliqli takrorlash), 7 ta o'yin, JLPT imtihonlari, AI ustoz, haftalik liga, Premium obuna. Veb (Next.js), Android (Expo) va bitta backend (Express + PostgreSQL). Production: `edujp.uz`, bazada ~10 foydalanuvchi va 10 120 so'z.

**Umumiy fikr:** mahsulot g'oyasi va kod sifati yaxshi — ayniqsa backend (avtorizatsiya, to'lov, o'yin halolligi). Zaif joylar uchta guruhda:
1. **Jarayon** — 7 haftalik ish hali ham commit qilinmagan, CI yo'q, deploy qo'lda.
2. **Va'da va haqiqat orasidagi farq** — Premium N5–N1 JLPT'ni sotadi, kontent faqat N5 da; landing Shooter o'yinini ko'rsatadi, u esa faqat adminlarga ochiq; bepul talaffuz limiti vebda umuman ishlamaydi.
3. **O'sish uchun kerakli asoslar yo'q** — parolni tiklash, email tasdiqlash, avtomatik to'lov (Payme/Click), xatolarni kuzatish (monitoring), SEO.

### Kechagi tahlildan beri nima o'zgardi

| Narsa | Holat |
| --- | --- |
| Frontend TypeScript (kecha 25 xato, `next build` yiqilardi) | ✅ **Tuzatildi** — `.npmrc` ga `@types/react` istisnosi qo'shildi. Bugun uchala paketda `tsc --noEmit` ishga tushirildi: backend, frontend, mobil — **hammasi 0 xato** |
| Kechagi 13 ta ilova muammosi (§3.1–3.13) | ❌ **Birortasi ham tuzatilmagan** (har birini qayta tekshirdim) |
| Commit qilinmagan ish | ❌ Hali ham 302 fayl, oxirgi commit 15-avgust |
| CI (`.github/workflows`) | ❌ Hali ham yo'q |

---

## 1. Infratuzilma va backend yadrosi

`apps/backend` — 83 fayl, ~15 800 qator. 30 model, 26 migration.

✅ **Kuchli:**
- Qatlamlar toza: `routes → controller → service → prisma`. Har bir murakkab qaror yonida *nega* shunday qilinganini tushuntiruvchi izoh bor — bu kamdan-kam uchraydigan sifat.
- Xavfsizlik asoslari to'g'ri: `helmet`, CORS hostname bo'yicha (substring emas), `trust proxy = 1` (IP aldashdan himoya), auth uchun alohida rate-limit'lar, refresh token rotatsiyasi.
- Access token xotirada, refresh token `httpOnly` cookie'da — XSS orqali token o'g'irlab bo'lmaydi.
- SQL injection yo'q (barcha raw query parametrlangan), hech qanday sir kodda yoki git tarixida yo'q.

⚠️ **Zaif:**
- 🔴 **Zod xatolari HTTP 500 qaytaradi** — 17 joyda `.parse()` ishlatilgan, `errorHandler` esa `ZodError`ni tanimaydi ([error.middleware.ts:19](apps/backend/src/middleware/error.middleware.ts#L19)). Tuzatish — bitta faylda 5 qator. *(kechagi §3.2)*
- Xatolar faqat `development` rejimida konsolga yoziladi. **Production'da 500 xato hech qayerda qayd etilmaydi** — foydalanuvchida nimadir buzilsa, siz bilmaysiz. Sentry yoki hech bo'lmaganda `console.error` kerak.
- Fayllar diskka `fs.writeFileSync` bilan yoziladi va VPS'ning o'zida turadi — server yo'qolsa, rasmlar va audio ham yo'qoladi.

---

## 2. Landing sahifa (mehmonlar uchun) — `/`

[LandingPage.tsx](apps/frontend/components/landing/LandingPage.tsx), 915 qator.

✅ **Kuchli:**
- O'zbekcha, aniq tuzilma: hero → raqamlar → SRS tushuntirish → 3 qadam → o'yinlar → JLPT darajalari → motivatsiya → CTA.
- Meta teglar va OpenGraph o'zbekcha yozilgan.
- Kunduzgi rejim asosiy, tungi rejim ixtiyoriy — miltillashsiz (`THEME_INIT_SCRIPT`).

⚠️ **Zaif:**
- 🔴🆕 **Google landing'ni ko'rmaydi.** Hamma sahifa `'use client'`, va [AppLayoutShell.tsx:55](apps/frontend/components/layout/AppLayoutShell.tsx#L55) auth tekshiruvi tugaguncha faqat spinner ko'rsatadi. Ya'ni serverdan keladigan HTML'da landing matni umuman yo'q — faqat "Yuklanmoqda...". Qidiruv tizimi uchun sayt bo'sh. Bundan tashqari `robots.txt`, `sitemap.xml`, OG rasm yo'q.
- 🆕 **Va'da va haqiqat:** landing "6 o'yin rejimi" deb **Shooter**ni ham ko'rsatadi — u esa faqat adminlarga ochiq. Premium sahifasi esa "Yetti xil o'yin" deydi. Raqamlar bir-biriga mos emas.
- 🆕 "Har bir to'g'ri javob o'lchanadigan natijaga aylanadi" (XP) — aslida XP faqat Blocks va Shooter'dan keladi; asosiy o'rganish o'yinlari (Test, Yozish, Juftlik, Aralash) profilga 0 XP beradi.

---

## 3. Ro'yxatdan o'tish va kirish — `/auth/register`, `/auth/login`

✅ **Kuchli:**
- Uch usul: Google (birinchi turadi), Telegram orqali telefon, email+parol. O'zbekiston auditoriyasi uchun Telegram — juda to'g'ri tanlov.
- Ro'yxatdan o'tishdan oldin qisqa so'rovnoma (`OnboardingQuiz`) — marketing manbalarini yig'adi, admin analitikada ko'rinadi.
- Maxfiylik siyosatiga rozilik checkbox'i bor (Google Play uchun kerak).
- Auth sahifalari "toza" — navbar/footer yo'q, chalg'itmaydi.

⚠️ **Zaif:**
- 🔴🆕 **Parolni tiklash umuman yo'q.** Backend'da ham, vebda ham, mobilda ham. Email bilan ro'yxatdan o'tgan odam parolni unutsa — hisobni yo'qotadi. Backend'da email yuborish imkoniyati ham yo'q.
- 🔴🆕 **Hisobni oldindan egallab olish (account pre-hijacking).** Email tasdiqlanmaydi. Ketma-ketlik:
  1. Hujumchi `qurbon@gmail.com` bilan email+parol orqali ro'yxatdan o'tadi (tasdiq so'ralmaydi).
  2. Keyinroq haqiqiy egasi "Google bilan kirish"ni bosadi.
  3. [auth.service.ts:398](apps/backend/src/services/auth.service.ts#L398) — `@gmail.com` bo'lgani uchun Google hujumchi yaratgan hisobga **avtomatik bog'lanadi**, parol esa o'chirilmaydi.
  4. Endi ikkalasi bitta hisobda: hujumchi parol bilan kiradi, qurbonning progressi va sotib olgan Premium'ini ko'radi.

  **Tuzatish:** bog'lash paytida, agar hisobda parol bo'lsa va email hech qachon tasdiqlanmagan bo'lsa — parolni o'chirish va barcha refresh tokenlarni bekor qilish (Google egasi haqiqiy ega deb hisoblanadi).
- "Email already in use" — inglizcha xabar va email mavjudligini oshkor qiladi (kichik).
- Refresh token 7 kun: kuniga kirmaydigan foydalanuvchi har hafta qayta kirishi kerak bo'lishi mumkin.

---

## 4. Onboarding — `/onboarding/first-lesson`, sayohat (tour)

✅ **Kuchli:**
- Birinchi dars — alohida, chalg'ituvchi menyusiz sahifa. Har bir bo'lim uchun alohida "spotlight" sayohat (`SectionTour`), bajarilgani serverda saqlanadi — qurilma almashsa ham qayta chiqmaydi.

⚠️ **Zaif:**
- Har bo'limda alohida sayohat — 9 ta. Foydalanuvchi uchun bu ko'p bo'lishi mumkin; "hammasini o'tkazib yuborish" tugmasi borligini tekshirish kerak.

---

## 5. Bosh sahifa (dashboard) — `/`

[page.tsx](apps/frontend/app/page.tsx)

✅ **Kuchli:**
- Kunlik maqsadlar endi haqiqiy kunlik hisoblagichlardan (ilgari umrbod yig'indidan edi — tuzatilgan).
- "Kun so'zi" — haqiqiy lug'atdan, kun bo'yi bir xil.
- SRS darajalari bo'yicha taqsimot (5 ustun), bugun takrorlash kerak bo'lgan so'zlar soni.

⚠️ **Zaif:**
- "Kun so'zi" uchun 2 ta so'rov, ikkinchisi `OFFSET` 10 000 gacha — kichik, lekin isrof. Serverda bitta `/words/daily` endpoint yaxshiroq.
- `/users/me/progress` bugungi barcha takrorlanadigan so'zlarni ro'yxat qilib qaytaradi, dashboard esa faqat sonini ishlatadi.
- Kunlik maqsadlar (Test, Juftlik, Yozish) — tavsiya etilgan asosiy rejim **Aralash** maqsadlar ichida yo'q.

---

## 6. Lug'at — `/dictionary`, `/dictionary/words/[id]`, kitob/mavzu sahifalari

✅ **Kuchli:**
- 10 120 so'z, kitob → mavzu → so'z tuzilmasi, dars tartibi saqlanadi (`WordTopic.sortOrder`).
- Bitta qidiruv maydoni 4 ta tabni boshqaradi (so'zlar, mavzular, kitoblar, mualliflar).
- `compact` rejim — ro'yxat uchun faqat kerakli maydonlar. Mehmonlar ham lug'atni ko'ra oladi.

⚠️ **Zaif:**
- 🆕 **Qidiruv natijalari aniqlik bo'yicha emas, "eng yangi" bo'yicha tartiblanadi** ([vocabulary.service.ts:363](apps/backend/src/services/vocabulary.service.ts#L363)). `水` deb qidirsangiz, `水` so'zining o'zi emas, uni o'z ichiga olgan eng oxirgi qo'shilgan so'z birinchi chiqadi. Aniq moslik → boshlanishi mos → ichida bor tartibi kerak.
- Romaji (lotin) bilan qidirib bo'lmaydi (`mizu` → `みず`). O'zbek o'quvchisi uchun bu katta qulaylik bo'lardi.
- `ILIKE '%…%'` — 10 ming so'zda yetarli, 100 mingda sekinlashadi (`pg_trgm` keyinga qoldirilgan, migration'da qayd etilgan).

---

## 7. Shaxsiy lug'at (kutubxona) va jamoa — `/library`, `/dictionary/users/[username]`

✅ **Kuchli:**
- O'z kitob/mavzu/so'zlaringizni yaratish, rasmli kartochkalar, ommaga ochish (Premium).
- Egalik tekshiruvi har bir amalda — IDOR topilmadi.
- Mavzuni so'zlari bilan birga bitta tranzaksiyada yaratish.

⚠️ **Zaif:**
- 🔴 **Ommaga ochilgan mavzudagi rasmlarni boshqalar ko'rmaydi** ([library.routes.ts:101](apps/backend/src/routes/library.routes.ts#L101)) — rasm so'rovchining papkasidan qidiriladi. Ya'ni pullik "ulashish" funksiyasi yarim ishlaydi. *(kechagi §3.3)*
- 🆕 **Moderatsiya yo'q.** Har kim ommaviy kontent joylay oladi, lekin "shikoyat qilish" tugmasi ham, admin uchun ko'rib chiqish ham yo'q. Foydalanuvchilar ko'paysa, bu muammo bo'ladi.

---

## 8. O'yinlar — `/games/*`

7 rejim: Flashcard, Test, Juftlik, Yozish, Bloklar, Shooter (faqat admin), Aralash.

✅ **Kuchli:**
- **Server baholaydi** — javob kaliti mijozga ketmaydi, sessiya 30 daqiqada eskiradi, qayta yuborish idempotent. O'yin halolligi yaxshi o'ylangan.
- SRS takrorlash hech qachon limitlanmaydi — to'g'ri mahsulot qarori (kodda sababi yozilgan).
- Javob baholash yaponcha xususiyatlarni hisobga oladi (katakana→hiragana, NFKC, tutuq belgilari).

⚠️ **Zaif:**
- 🔴 **Streak'ni aldash mumkin** — `x-timezone-offset` header'i tekshirilmaydi. Himoya funksiyasi (`quotaTimezoneFor`) loyihada bor, faqat streak yo'lida ishlatilmagan. *(kechagi §3.1)*
- 🆕 **Noto'g'ri yo'riqnoma matni** ([games/page.tsx:553](apps/frontend/app/games/page.tsx#L553)): "Har bir to'g'ri javob so'zni 1-darajadan (1 daqiqa)…" — aslida interval 10 daqiqa va darajaga ko'tarilish uchun 3 ta to'g'ri javob kerak.
- **Haftalik liga o'rganishni emas, arkadani mukofotlaydi.** XP faqat Bloklar/Shooter'dan, tanga faqat JLPT'dan (Premium). Bepul foydalanuvchi reytingda ko'tarilishi uchun faqat Bloklar o'ynashi kerak. Bu ataylab qilingan qaror, lekin landing va'dasiga zid.
- "Do'stlar bilan o'ynash — Tez orada" — bloklangan kartochkalar. Uzoq turib qolsa, "tugallanmagan mahsulot" taassurotini beradi.
- Har bir o'yin **ikki marta yozilgan** (veb + mobil). Har o'zgarish ikki joyda qilinishi kerak.
- `mixedPlan` ning 4 ta versiyasi (`legacy`, `v2`, `v3`, joriy) — ~830 qator, faqat bittasi ishlatiladi.

---

## 9. JLPT — `/jlpt`, `/jlpt/test/*`, `/jlpt/review/*`

✅ **Kuchli:**
- To'liq imtihon oqimi: brifing → imtihon (`ExamRunner`, avtosaqlash, taymer, `ExamGuard`) → natija → tahlil.
- `isCorrect` mijozga yuborilmaydi. Admin uchun savollar bazasi, CSV import, rasm/audio yuklash.
- Bo'limlar va o'tish qoidasi rasmiy JLPT'ga mos.

⚠️ **Zaif:**
- 🔴🆕 **Premium N5–N1 sotiladi, kontent faqat N5 da.** [premium/page.tsx:1003](apps/frontend/app/premium/page.tsx#L1003): "JLPT sinov imtihonlari (N5–N1)". JLPT sahifasi kontenti yo'q bo'limlar uchun [lib/jlpt.ts](apps/frontend/lib/jlpt.ts) dagi **namunaviy (soxta) raqamlarni** ko'rsatadi ("N3: 22 ta test"). Pul to'lagan foydalanuvchi buni aldov deb qabul qilishi mumkin — bu ishonch va qaytarib berish (refund) xavfi.
- 🔴 **Tinglash matni (`transcript`) imtihon paytida mijozga yuboriladi** — Network panelidan o'qib, audioni tinglamasdan javob berish mumkin. *(kechagi §3.5)*
- 🔴 Admin media yuklash: fayl kengaytmasi mijozdan olinadi → `.html`/`.js` saqlash mumkin. *(kechagi §3.4)*
- Noto'g'ri autosave → HTTP 500 (Zod muammosi, §1).

---

## 10. AI suhbat — `/chat`

✅ **Kuchli:**
- Gemini 2.5 Flash-Lite (eng arzon), SSE streaming, faqat yapon tili mavzusiga qulflangan system prompt, o'quvchi kontekstini qo'shadi (`buildLearnerContext`).
- Ovozli rejim — o'zbek va yapon ovozlari almashadi, push-to-talk telefonlarda ishlaydi.
- Kunlik kvota (Bepul 10, Premium 100) + IP limit — xarajat nazoratda.

⚠️ **Zaif:**
- 🆕 **15 daqiqadan keyin chat ishlamay qoladi.** Chat `axios` emas, xom `fetch` ishlatadi ([chat/page.tsx:237](apps/frontend/app/chat/page.tsx#L237)), shuning uchun access token eskirganda avtomatik yangilash ishlamaydi. Foydalanuvchi sahifani 15 daqiqa ochiq qoldirsa, keyingi xabar "Token expired" bilan yiqiladi.
- Mijoz suhbat tarixini o'zi yuboradi, `model` rolini ham soxtalashtira oladi — prompt qulfini aylanib o'tish mumkin. *(kechagi §3.11)*
- Suhbat tarixi saqlanmaydi — sahifa yangilansa yo'qoladi.

---

## 11. Haftalik reyting — `/leaderboard`

✅ Ligalar (Bronza → Olmos), haftalik tiklash cron'i, Premium nishoni.

⚠️ **Zaif:**
- Tartib `coins, xp` bo'yicha, ko'rsatiladigan ball esa `coins + xp×2` — mos emas. *(kechagi §3.7)*
- 10 foydalanuvchida liga va reyting bo'sh ko'rinadi. Erta bosqichda bu motivatsiyani pasaytiradi — hozircha "do'stlar" yoki "shaxsiy rekord" ko'rinishi foydaliroq bo'lishi mumkin.

---

## 12. Uskunalar — `/tools` (Alifbo, Pomodoro)

✅ Kana jadvali talaffuz bilan — yangi boshlovchi uchun foydali.
⚠️ Pomodoro — lug'at ilovasi uchun qiymati past; navigatsiyada joy egallaydi.

---

## 13. Profil — `/profile`, `/profile/saved`

✅ Avatar/muqova yuklash — namunaviy darajada xavfsiz (magic-byte tekshiruvi, `sharp` bilan qayta kodlash, UUID nom). Saqlangan so'zlar, nishonlar, parolni o'zgartirish.

⚠️ **Zaif:**
- 🔴🆕 **Bepul talaffuz limiti vebda ishlamaydi.** [lib/speak.ts](apps/frontend/lib/speak.ts) va yana 7 ta joy TTS'ni `fetch` bilan **token yubormasdan** chaqiradi. Backend esa kvotani faqat token bo'lsa hisoblaydi ([utility.controller.ts:172](apps/backend/src/controllers/utility.controller.ts#L172)). Natija: vebda `dailyTts: 50` chegarasi umuman yo'q, Premium'ning "cheksiz talaffuz" afzalligi ma'nosiz. (`speak.ts` dagi "402 qaytadi" degan izoh ham noto'g'ri.)
- 🆕 9 ta faylda `API_BASE` zaxira qiymati `http://localhost:4000/api`, `lib/api.ts` da esa `/api`. Hozir `.env.local` borligi uchun ishlaydi; u yo'qolsa, production'da talaffuz va chat jimgina buziladi.
- Hisobni o'chirish faqat email orqali so'rov ([delete-account.tsx](apps/expo-preview/src/app/delete-account.tsx)) — qo'lda ishlov. Google Play buni qabul qiladi, lekin o'z-o'ziga xizmat ko'rsatish (self-service) yaxshiroq.

---

## 14. Premium va to'lov — `/premium`

✅ **Kuchli:**
- Ikki kanal: (1) Telegram bot orqali karta o'tkazmasi + chek + admin tasdig'i, (2) Google Play obunasi (serverda tekshiriladi).
- Narx checkout paytida muzlatiladi; ikki marta grant berilmaydi; muddati o'tgan Premium darhol FREE bo'ladi.
- Barcha limitlar admin paneldan o'zgartiriladi, kod o'zgartirmasdan.

⚠️ **Zaif:**
- 🔴 **Veb to'lov to'liq qo'lda.** Har bir xarid = admin chekni Telegram'da ko'rib tasdiqlashi kerak. 10 foydalanuvchida ishlaydi, 1000 tasida — yo'q. O'zbekiston uchun standart: **Payme / Click / Uzum** avtomatik integratsiyasi.
- Admin veb-panelda to'lovlar sahifasi yo'q (API bor — `/admin/payments`, UI yo'q) — faqat Telegram orqali.
- JLPT N5–N1 va'dasi (§9) va Shooter (§2) — Premium sahifasidagi ro'yxat haqiqatni aks ettirishi kerak.

---

## 15. Admin panel — `/admin/*`

8 bo'lim: Dashboard, Analiz, Foydalanuvchilar, So'zlar, Mavzular, JLPT, Ommaviy yuklash, Sozlamalar.

✅ **Kuchli:**
- Server tomonda `requireAdmin` — UI'dagi `AdminGuard` faqat qulaylik uchun, haqiqiy himoya backend'da.
- Texnik ko'rik rejimi (saytni faqat adminlar uchun qoldirish), CSV/Excel import, onboarding/SMM analitikasi.

⚠️ **Zaif:**
- Til aralash: "User Management", "Site Configuration", "Access Denied" — qolgani o'zbekcha.
- Admin o'zini `USER` qilib qo'ya oladi — oxirgi admin bo'lsa, panelga hech kim kira olmaydi. *(kechagi §3.12)*
- Gemini API kaliti panelga ochiq matnda qaytadi. *(kechagi §3.13)*
- `admin/words/page.tsx` — 1 096 qator bitta faylda; bo'lish kerak.

---

## 16. Mobil ilova — `apps/expo-preview` (Android, Google Play)

Expo SDK 57, React Native 0.86, ~6 400 qator. Vebning deyarli barcha bo'limlari bor: lug'at, o'yinlar, kutubxona, JLPT, chat, Premium (Play Billing), profil, reyting, uskunalar.

✅ **Kuchli:**
- Token `SecureStore`'da, Google Sign-In native, Play Billing serverda tekshiriladi.
- TypeScript toza, `keystore.jks` va `credentials.json` git'dan to'g'ri chiqarib tashlangan.

⚠️ **Zaif:**
- 🔴🆕 **Kod o'qib bo'lmaydigan darajada zich.** 456 ta qator 200 belgidan uzun, eng uzuni **1 794 belgi** ([game/[type].tsx](apps/expo-preview/src/app/game/[type].tsx)). Bu deyarli minifikatsiya qilingan kod — xatoni topish, review qilish, o'zgartirish juda qiyin. Prettier bilan bir marta formatlash kerak.
- Javob baholash uchinchi nusxada ([answer-check.ts](apps/expo-preview/src/lib/answer-check.ts)) va uni hech qanday test qo'riqlamaydi. Backend testi esa o'chirilgan `apps/mobile` faylini qidirib, doim yiqiladi. *(kechagi §3.6)*
- `keystore.jks` faqat shu kompyuterda — disk buzilsa, Play'ga yangilanish chiqarish uchun Google'dan kalitni tiklash kerak bo'ladi. Xavfsiz joyda zaxira nusxasi kerak.
- Papka nomi hali ham `expo-preview`, slug `vocabjp-preview` — haqiqiy ilova uchun chalg'ituvchi.

---

## 17. Testlar, CI, deploy, repozitoriy

✅ Backend'da 145 test (o'yin idempotentligi, kvota, JLPT, auth, to'lov). Deploy skriptlari xavfsiz: zaxira → o'zgartirish → health-check → orqaga qaytarish.

⚠️ **Zaif:**
- 🔴 **15-avgustdan beri commit yo'q — 302 fayl, ~16 000 qator o'zgarish faqat shu diskda.** Production ham repozitoriydan emas, ishchi papka nusxasidan qurilgan. Disk buzilsa yoki noto'g'ri `git checkout` qilinsa — 7 haftalik ish yo'qoladi. **Bu eng birinchi ish.**
- CI yo'q — har bir o'zgarishdan keyin testlar avtomatik ishlamaydi.
- Frontend'da 0 test.
- Root papkada axlat: `ngrok.exe` (31 MB), `jprq.exe` (6 MB, **git-ignore qilinmagan** — `git add .` bilan commit'ga tushib qoladi), `platform-tools.zip`, `vocabjp_backup.sql` (9.5 MB, foydalanuvchi ma'lumotlari bilan), 5 ta `.log` fayl, 7 ta tahlil `.md` fayli.
- Zaxira nusxalar faqat o'sha VPS'da.
- Root SSH paroli yoqilgan.

---

## 18. Bosqichli reja

Har bir bosqich alohida, tekshiriladigan va commit qilinadigan bo'lak. Tartib — xavf kamayishi bo'yicha.

### Bosqich 0 — Ishni saqlab qolish (1–2 soat) 🔴
1. `jprq.exe` ni `.gitignore` ga qo'shish.
2. 302 faylni mantiqiy commit'larga bo'lib saqlash (backend / frontend / mobil / data / o'chirilgan `apps/mobile`).
3. GitHub'ga push qilish (yopiq repozitoriy).
4. `keystore.jks` ni xavfsiz joyga zaxiralash.

### Bosqich 1 — Xavfsizlik va halollik (yarim kun) 🔴
1. `ZodError` → 400 (bitta fayl).
2. Google bog'lashda hisobni oldindan egallab olishni yopish (§3).
3. Streak'da `quotaTimezoneFor` ishlatish (§8).
4. JLPT `transcript`ni imtihon paytida yubormaslik (§9).
5. JLPT media: kengaytmani mimetype'dan olish (§9).
6. Telefon tasdiqlashda aniq tenglik; `checkPhoneAuthStatus` dagi zaxira qidiruvni o'chirish.
7. Admin o'zini tushira olmasligi.

### Bosqich 2 — Va'da = haqiqat (yarim kun) 🟠
1. Premium va JLPT sahifalari: kontent yo'q darajalarni "Tez orada" deb ko'rsatish, soxta raqamlarni olib tashlash.
2. Landing/Premium: o'yinlar soni va Shooter holatini bir xil qilish.
3. TTS: token bilan chaqirish, bepul limitni haqiqatan ishlatish.
4. Chat: 401 da tokenni yangilab qayta urinish.
5. O'yinlar sahifasidagi SRS yo'riqnomasini to'g'rilash.
6. Ommaviy mavzu rasmlari boshqalarga ko'rinishi.

### Bosqich 3 — Asosiy yetishmayotgan funksiyalar (2–4 kun) 🟠
1. Email yuborish (Resend yoki SMTP) → parolni tiklash + email tasdiqlash.
2. Lug'at qidiruvi: aniqlik bo'yicha tartib + romaji qidiruv.
3. Admin vebda to'lovlar sahifasi.
4. Xatolarni kuzatish (Sentry yoki oddiy log fayl).

### Bosqich 4 — CI va deploy (1–2 kun) 🟡
1. GitHub Actions: backend `tsc` + `vitest`, frontend `tsc` + `next build`, mobil `tsc`.
2. `answerCheck` testini `expo-preview` ga yo'naltirish (yoki `packages/shared` ga ko'chirish).
3. Deploy'ni git'dan qilish; zaxira nusxalarni serverdan tashqariga.

### Bosqich 5 — SEO va o'sish (2–3 kun) 🟡
1. Landing'ni serverda render qilish (spinner'dan oldin HTML), `robots.txt`, `sitemap.xml`, OG rasm.
2. Lug'at so'z sahifalarini ommaviy va indekslanadigan qilish — har bir so'z Google'dan kelish uchun kirish nuqtasi.

### Bosqich 6 — Kod qarzi (davomiy) 🟢
1. Mobil kodni Prettier bilan formatlash.
2. `mixedPlan` eski versiyalarini o'chirish.
3. Katta sahifalarni bo'lish (`admin/words`, `premium`, `dictionary`, `library` — har biri 900+ qator).
4. Root papkani tozalash.
5. Admin panel tilini bir xil qilish.

### Bosqich 7 — Biznes (strategik)
1. Payme / Click / Uzum integratsiyasi — qo'lda tasdiqlashni olib tashlash.
2. N4 JLPT kontenti (`/jlpt-savol` skill bilan).
3. Ommaviy kontent uchun shikoyat va moderatsiya.
