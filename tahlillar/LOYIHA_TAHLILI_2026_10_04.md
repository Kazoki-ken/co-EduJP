# EduJP / VocabJP — to'liq loyiha tahlili

**Sana:** 2026-10-04
**Tekshirilgan holat:** `main` tarmog'i, HEAD = `c272aed` (2026-08-15) + ishchi papkadagi saqlanmagan o'zgarishlar
**Tahlil usuli:** kod o'qish + real ishga tushirilgan testlar (natijalari pastda keltirilgan)

---

## 0. Umumiy baho: **6.5 / 10**

Qisqa xulosa: **ilova kodi kutganimdan ancha yaxshi, lekin loyihani chiqarish (release) jarayoni buzilgan.**

Ikki xil baho berish to'g'ri bo'ladi:

| Nimaga baho | Ball | Nega |
| --- | --- | --- |
| Faqat ilova kodining sifati va xavfsizligi | **8.0 / 10** | Auth, to'lov, o'yin halolligi — ko'p tijorat loyihalaridan yaxshiroq o'ylangan |
| Loyihani ishonchli chiqarish imkoniyati | **3.0 / 10** | Build buzilgan, CI yo'q, 7 haftalik ish commit qilinmagan, deploy qo'lda |
| **Umumiy (ikkisi birga)** | **6.5 / 10** | |

Ya'ni: **kod yozishni bilasiz, kodni boshqarishni hali yo'lga qo'ymagansiz.** Ikkinchisi — bir hafta ishlik masala, va u hal qilinsa umumiy ball 8 ga chiqadi.

### Dimensiyalar bo'yicha

| Yo'nalish | Ball | Izoh |
| --- | --- | --- |
| Arxitektura va qatlamlar | 8.0 | controller → service → prisma ajratilgan, chalkashlik yo'q |
| Avtorizatsiya / IDOR himoyasi | **9.0** | Eng kuchli joy. Hech qanday IDOR topilmadi |
| Autentifikatsiya (JWT, Google, refresh) | 8.5 | Token rotatsiyasi, reuse detection, audience tekshiruvi — to'g'ri |
| To'lov va Premium | 8.5 | Play Billing serverda tekshiriladi, ikki marta grant berilmaydi |
| O'yin/imtihon halolligi (anti-cheat) | 7.5 | Server baholaydi, lekin **streak'ni aldash mumkin** (§3.1) |
| Ma'lumot validatsiyasi va xato ishlovi | **5.5** | 17 joyda noto'g'ri input → HTTP 500 (§3.2) |
| Frontend (Next.js) | 6.5 | Kod toza, lekin **build ishlamaydi** (§2.3) |
| Mobil (Expo) | 7.5 | typecheck toza, token SecureStore'da |
| Testlar | 5.5 | 145 test bor, lekin suite qizil va frontendda 0 test |
| CI/CD va deploy | **3.0** | CI yo'q; deploy = qo'lda SSH fayl ko'chirish (§4.1) |
| Dependency gigiyenasi | **3.0** | 5 critical, 60 high CVE (§5) |
| Infratuzilma (VPS) | 6.5 | systemd/nginx yaxshi qotirilgan, lekin root SSH paroli yoqilgan |
| Hujjatlar | 7.0 | Kod ichidagi izohlar juda yaxshi, yuqori darajadagi README eskirgan |

---

## 1. Loyiha nima va qanday qurilgan

**EduJP (kod nomi VocabJP)** — yapon tili so'z boyligini o'rganish platformasi. Interfeys tili o'zbekcha.

### 1.1 Monorepo tarkibi

| Paket | Stack | Hajm | Holat |
| --- | --- | --- | --- |
| `apps/backend` | Express 4 + Prisma 5 + PostgreSQL 16 | 83 fayl, **15 802 qator** | Asosiy, ishlayapti |
| `apps/frontend` | Next.js 14 (App Router) + Tailwind | 120 fayl, **30 559 qator** | Asosiy veb, build buzilgan |
| `apps/expo-preview` | Expo SDK 57 + React Native 0.86 | 83 fayl, **6 201 qator** | **To'laqonli native ilova** (README'da "WebView preview" deb yozilgan — eskirgan) |
| `apps/mobile` | Capacitor 8 + Vite | 3 fayl, 159 qator | **O'lik** — tashlab ketilgan, lekin hali workspace'da |
| `packages/shared` | TypeScript tiplar | 5 fayl, 268 qator | API kontraktlari |

Jami ~53 000 qator TypeScript. Bu — bir kishi uchun katta, lekin boshqarib bo'ladigan hajm.

### 1.2 Ma'lumotlar bazasi

Prisma schema: **841 qator, 30 model, 11 enum, 26 migration.**

Asosiy bloklar:
- **Auth:** `User`, `RefreshToken`, `AuthSession` (Telegram orqali kirish)
- **Kontent:** `Book` → `Topic` → `Word` (`WordTopic` orqali many-to-many, `sortOrder` bilan)
- **O'rganish:** `SavedWord`, `UserWordProgress` (SRS), `UserWordNote`
- **Gamifikatsiya:** `GameSession`, `WeeklyStat`, `Badge`/`UserBadge`, `LeagueLog`, 5 liga
- **Pul:** `PaymentRequest`, `PremiumGrant`, `PlaySubscription`
- **JLPT:** `JlptExamSet` → `JlptTest` → `JlptQuestionGroup` → `JlptQuestion` → `JlptChoice`, + `JlptAttempt`/`JlptAttemptAnswer`

Schema sifati **yaxshi**: har bir qiyin qarorning yonida nega shunday qilinganini tushuntiruvchi izoh bor (masalan, `Tier` nega boolean emas, enum; `PaymentRequest.amount` nega checkout paytida muzlatiladi).

### 1.3 Funksiyalar xaritasi

**7 xil o'yin:** `FLASHCARD`, `TEST`, `MATCH`, `WRITE`, `SHOOTER` (hozir faqat adminlarga ochiq), `BLOCKS`, `MIXED` (20 raund — TEST/MATCH/WRITE aralash).

**SRS:** 5 daraja, intervallar 10 daqiqa → 1 kun → 3 kun → 7 kun → 14 kun. Har darajaga o'tish uchun 3 to'g'ri javob. **Takrorlash (`dueOnly`) hech qachon limitlanmaydi** — bu to'g'ri mahsulot qarori, va kodda shunday izohlangan.

**JLPT:** N5–N1, bo'limlar bo'yicha mashq va to'liq imtihon. Faqat Premium.

**AI ustoz:** Gemini 2.5-flash-lite, SSE streaming, faqat yapon so'zlari mavzusiga qulflangan system prompt.

**TTS:** Microsoft Edge TTS, yaponcha + o'zbekcha ovozlar, dialog rejimida ovozlar almashadi.

**Premium:** 3 tarif (oylik / yillik / umrbod). Ikki kanal — (1) Telegram boti orqali karta o'tkazmasi + chek rasmi + admin tasdiqlashi, (2) Google Play obunasi.

**Admin panel:** foydalanuvchilar, so'zlar, mavzular, JLPT savollar bazasi, CSV/Excel yuklash, sayt sozlamalari, texnik ko'rik rejimi, analitika.

---

## 2. Testlar — real natijalar

Hammasi shu mashinada haqiqatan ishga tushirildi.

### 2.1 Backend testlari: `132 o'tdi / 1 yiqildi / 12 o'tkazib yuborildi`

```
Test Files  3 failed | 18 passed (21)
     Tests  1 failed | 132 passed | 12 skipped (145)
  Duration  240s
```

**Yiqilganlarning tahlili:**

| Fayl | Sabab | Bu haqiqiy xatomi? |
| --- | --- | --- |
| `answerCheck.test.ts` | `apps/mobile/src/utils/answerCheck.ts` fayli yo'q | **Ha — haqiqiy** (§3.6) |
| `vocabulary.saved.test.ts` | PostgreSQL ishlamayapti (`localhost:5432` ECONNREFUSED) | Yo'q — muhit muammosi |
| `entitlement.quota.integration.test.ts` | Xuddi shu sabab | Yo'q — muhit muammosi |

**Muhim:** `answerCheck` testi — bu **javob baholash mantig'ining 3 nusxasi bir-biridan ajralib ketmasligini qo'riqlovchi test**. U buzilgan, ya'ni **hozir qo'riqchi ishlamayapti**. Yaxshi xabar: backend ↔ frontend taqqoslashi (testdagi birinchi assert) **o'tdi** — ya'ni hozirda bu ikkisi mos. Faqat o'lik `apps/mobile` yo'liga murojaat qolib ketgan.

### 2.2 TypeScript tekshiruvlari

| Paket | Natija |
| --- | --- |
| `apps/backend` | ✅ **toza** (0 xato) |
| `apps/expo-preview` | ✅ **toza** (0 xato) |
| `apps/frontend` | ❌ **25 xato** |

### 2.3 🔴 `next build` — YIQILADI (chiqarishga to'siq)

```
✓ Compiled successfully
  Checking validity of types ...
Failed to compile.

./app/layout.tsx:49:17
Type error: Type 'React.ReactNode' is not assignable to type 'ReactNode'.
  Type 'bigint' is not assignable to type 'ReactNode'.

NEXT_BUILD_EXIT=1
```

**Sabab aniqlandi va tasdiqlandi.** Loyihada `@types/react`ning ikki nusxasi bor:

```
node_modules/@types/react                    → 19.2.18   (expo-preview'dan hoist qilingan)
apps/frontend/node_modules/@types/react      → 18.3.30   (frontend o'zining nusxasi)
```

`bigint` — React **19** tiplaridagi yangilik. `next` paketi root'dagi 19.x ni ko'radi, frontend fayllari esa o'zining 18.x ni — ikki `ReactNode` tipi to'qnashadi.

**Tasdiq (shu mashinada o'tkazilgan tajriba):** vaqtincha tsconfig yozib `react`/`react-dom` tiplarini majburan frontend'ning o'z nusxasiga yo'naltirdim →

```
DIAGNOSE_EXIT=0        # 0 xato
```

Ya'ni **frontend kodingizda hech qanday xato yo'q.** Faqat paket o'rnatish (resolution) buzilgan.

**Yechim** — `.npmrc` ga ikki qator qo'shib `pnpm install` qilish:

```
public-hoist-pattern[]=!@types/react
public-hoist-pattern[]=!@types/react-dom
```

Hozir `.npmrc` da faqat `react` va `react-dom` istisno qilingan, `@types/*` esa esdan chiqib qolgan:

```
public-hoist-pattern[]=*
public-hoist-pattern[]=!react
public-hoist-pattern[]=!react-dom
```

> Bu muammo `GOOGLE_KIRISH_TUZATISHLAR_CHECKLIST.md` da "web frontendning umumiy dependency muammosi" deb to'g'ri qayd etilgan. Men faqat qo'shimcha aytaman: **u nafaqat `tsc`ni, balki `next build`ni ham to'xtatadi** — ya'ni yangi frontend versiyasini chiqarib bo'lmaydi.

### 2.4 Men o'tkazgan qo'shimcha tekshiruvlar

| Tekshiruv | Natija |
| --- | --- |
| CORS siyosati — 9 ta hujum varianti | 9/9 kutilganidek (§6.4) |
| Zod `.parse()` → HTTP status | 500 ekani tasdiqlandi (§3.2) |
| Streak timezone arifmetikasi | Aldash mumkinligi tasdiqlandi (§3.1) |
| SQL injection (18 raw query) | Hammasi parametrlangan — **toza** |
| XSS (`dangerouslySetInnerHTML`) | 1 ta, o'zgarmas literal — **xavfsiz** |
| Token localStorage'da saqlanadimi | **Yo'q** — toza |
| Git tarixida sir (secret) borligi | **Yo'q** — hech qachon commit qilinmagan |
| Kodda qattiq yozilgan sir | **Yo'q** |

---

## 3. Ilova darajasidagi muammolar

### 3.1 🟠 JIDDIY — Streak'ni cheksiz oshirish mumkin (`x-timezone-offset` header orqali)

**Joy:** [game.service.ts:468](apps/backend/src/services/game.service.ts#L468) va [streak.service.ts:30](apps/backend/src/services/streak.service.ts#L30)

`submitSession` kunni shunday hisoblaydi:

```ts
const currentLocalDay = Math.floor(
  (now.getTime() - timezoneOffset * 60 * 1000) / (24 * 60 * 60 * 1000)
);
```

`timezoneOffset` — bu **mijoz yuboradigan `x-timezone-offset` header'i**, va u hech qanday tekshiruvdan o'tmaydi:

```ts
// game.controller.ts
const timezoneOffset = parseInt(req.headers['x-timezone-offset'] as string, 10);
```

Streak `currentLocalDay === lastGameLocalDay + 1` bo'lganda oshadi. Mijoz offset'ni o'zi tanlagani uchun **yarim tun chizig'ini ikki o'yin orasiga qo'yib olishi mumkin.**

**Tasdiq (shu mashinada ishga tushirilgan hisob):**

```
honest offset -300 : lastDay 20730  nowDay 20730  => streak+1? false
forged offset -98879: lastDay 20798  nowDay 20799  => streak+1? true

submitSession bu header qiymatini qabul qiladi: true -> -98879
entitlement.normalizeTimezoneOffset uni 0 ga qisqartirar edi: 0
```

Ya'ni **60 soniya oralab ikki o'yin tugatib, streak'ni +1 qilish mumkin.** SRS takrorlash limitsiz bo'lgani uchun bu amalda cheksiz.

**Nega bu muhim:** streak → `STREAK` turidagi nishonlar (badge) → leaderboard. Ya'ni reyting jadvali ma'nosini yo'qotadi.

**Qiziq tomoni:** **yechim loyihaning o'zida allaqachon yozilgan.** `entitlement.service.ts` da aynan shu hujumdan himoya bor:

```ts
export const normalizeTimezoneOffset = (value: number): number =>
  Number.isInteger(value) && value >= -840 && value <= 840 ? value : 0;

export const quotaTimezoneFor = (storedOffset, requestedOffset, now) => { ... }
```

Faqat streak yo'lida ishlatilmagan.

**Tuzatish:** `submitSession` va `syncStreakAndDailyCounts` ichida ham `quotaTimezoneFor(profile.quotaTimezoneOffset, requested)` ishlatish. Bu ±14 soat chegarasini qo'yadi **va** saqlangan offset'ga bog'laydi, ya'ni sayohat qilsa ham ishlaydi, aldash esa ishlamaydi.

---

### 3.2 🟠 JIDDIY — 17 joyda noto'g'ri input HTTP 500 beradi (400 o'rniga)

**Joy:** `jlpt.controller.ts` (3), `jlptAdmin.controller.ts` (8), `vocabulary.controller.ts` (6)

Loyihada ikki xil uslub aralashgan:

```ts
// To'g'ri (auth, game, premium controllerlarida):
const parsed = Schema.safeParse(req.body);
if (!parsed.success) { res.status(400).json({ error: ... }); return; }

// Noto'g'ri (jlpt, jlptAdmin, vocabulary controllerlarida):
const body = Schema.parse(req.body);   // ZodError tashlaydi
```

`errorHandler` ZodError'ni bilmaydi:

```ts
const statusCode = err.statusCode ?? 500;   // ZodError'da statusCode yo'q → 500
```

**Tasdiq (ishga tushirilgan):**

```
{}                 -> {"page":1,"limit":20}
{"page":"2"}       -> {"page":2,"limit":20}
{"page":"abc"}     -> THROWS ZodError (statusCode: undefined) => HTTP 500
{"limit":"9999"}   -> THROWS ZodError (statusCode: undefined) => HTTP 500
{"page":"-1"}      -> THROWS ZodError (statusCode: undefined) => HTTP 500
```

Ya'ni `GET /api/books?page=abc` → **500 Internal server error**.

**Eng xavfli joyi:** `PATCH /api/jlpt/attempts/:id/answers` — bu imtihon paytida har necha soniyada chaqiriladi. Bitta noto'g'ri autosave 500 qaytaradi, mijoz esa bu 400 emasligini bilmaydi va javoblar yo'qolishi mumkin.

**Tuzatish — bitta joyda, 6 qator:**

```ts
// error.middleware.ts
import { ZodError } from 'zod';

export const errorHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({ error: err.errors[0]?.message ?? "Ma'lumot noto'g'ri" });
    return;
  }
  // ... qolgani o'zgarmaydi
};
```

---

### 3.3 🟡 O'RTA — Jamoat (public) mavzulardagi kartochka rasmlari boshqalarga ko'rinmaydi

**Joy:** [library.routes.ts:97](apps/backend/src/routes/library.routes.ts#L97)

Rasm `uploads/library/<ownerId>/<uuid>.png` ga saqlanadi, URL esa — `/api/library/media/<uuid>.png` (egasi ko'rsatilmagan). O'qish marshruti:

```ts
router.get('/media/:filename', (req, res) => {
  const ownerId = req.user.id;                              // ← SO'ROVCHINING id'si
  const filePath = path.join(LIBRARY_MEDIA_ROOT, ownerId, filename);
  res.sendFile(filePath, ...);                              // boshqa odamda → 404
});
```

Xavfsizlik jihatidan bu **yaxshi** (hech kim boshqaning rasmini ko'ra olmaydi). Lekin:

**Mavzuni `isPublic: true` qilib ulashsa, uni saqlagan boshqa o'quvchilar rasmlarni ko'rmaydi** — ularning papkasida o'sha fayl yo'q.

Bu funksional xato, va aynan **Premium sotiladigan imkoniyatda** (`canShare` faqat Premium). Ya'ni pul to'laydigan funksiya to'liq ishlamaydi.

**Tuzatish variantlari:**
1. URL'ga egani qo'shish: `/api/library/media/:ownerId/:filename`, va ruxsatni "so'rovchi shu rasmni o'z ichiga olgan jamoat mavzusini ko'rishga haqli" deb tekshirish (profil rasmlari aynan shunday ishlaydi — [profile.routes.ts:52](apps/backend/src/routes/profile.routes.ts#L52) namuna).
2. Yoki mavzu jamoatga ochilganda rasmlarni jamoat papkasiga ko'chirish.

---

### 3.4 🟡 O'RTA — JLPT admin media yuklash: fayl turi mijozga ishoniladi

**Joy:** [jlptAdmin.routes.ts:71-87](apps/backend/src/routes/jlptAdmin.routes.ts#L71)

```ts
filename: (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase().slice(0, 8);
  cb(null, `${randomUUID()}${ext}`);          // ← kengaytma mijoz faylidan olinadi
},
fileFilter: (_req, file, cb) => {
  if ([...IMAGE_TYPES, ...AUDIO_TYPES].includes(file.mimetype)) return cb(null, true);
  //                                           ^^^^^^^^^^^^^^ mijoz e'lon qilgan mimetype
}
```

Keyin bu papka `express.static` orqali beriladi, u esa `Content-Type`ni **kengaytmadan** aniqlaydi:

```ts
app.use('/api/jlpt-media', express.static(MEDIA_ROOT, { maxAge: '30d', fallthrough: false }));
```

**Oqibati:** `zarar.html` nomli faylni `Content-Type: image/png` deb yuborish mumkin → serverda `<uuid>.html` bo'lib saqlanadi → `/api/jlpt-media/<uuid>.html` dan `text/html` sifatida beriladi. `.svg`, `.js` bilan ham xuddi shunday — kengaytma hech qanday ro'yxatga solishtirilmaydi.

**`helmet()` qanchalik himoya qiladi — aniq tekshirdim.** `helmet()` standart holatda quyidagi CSP'ni **barcha** javoblarga, shu jumladan `express.static` ga ham qo'yadi:

```
Content-Security-Policy: default-src 'self'; script-src 'self'; script-src-attr 'none';
                         object-src 'none'; ...
X-Content-Type-Options: nosniff
```

Ya'ni yuklangan `.html` ichidagi **inline** `<script>` va `onerror=` kabi atributlar **bloklanadi**. Bu jiddiy yumshatish.

**Lekin teshik baribir yopilmagan:** `script-src 'self'` — o'sha originning o'zidagi skript fayllariga ruxsat beradi. Hujumchi-admin ikkinchi faylni `evil.js` nomi bilan (mimetype `image/png` deb) yuklasa, u `/api/jlpt-media/<uuid>.js` dan `application/javascript` sifatida beriladi va `'self'` ga to'g'ri keladi. Birinchi `.html` fayl uni `<script src="...">` bilan chaqiradi. Ya'ni **ikki yuklash bilan XSS baribir ishlaydi.**

**Qolgan yumshatuvchi omillar:** (a) faqat admin qila oladi; (b) XSS API domenida bo'ladi, access token esa frontend domenida xotirada; (c) refresh cookie `httpOnly` + `path=/api/auth` + `sameSite=strict`.

Shu sababli bu **kritik emas**, lekin tuzatilishi kerak — chunki ikki qadam narida **profil rasmlari uchun ideal namuna turadi** ([profile-image.service.ts](apps/backend/src/services/profile-image.service.ts)): magic-byte tekshiruvi, `sharp` bilan qayta kodlash, qat'iy UUID+webp/gif nomi, path-traversal himoyasi. JLPT yo'lida shularning birortasi yo'q.

**Tuzatish (minimal):**
```ts
const ALLOWED_EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp',
                      'image/gif': '.gif', 'audio/mpeg': '.mp3', /* ... */ };
filename: (_req, file, cb) => cb(null, `${randomUUID()}${ALLOWED_EXT[file.mimetype]}`),
```
+ `express.static` ga `setHeaders` bilan `X-Content-Type-Options: nosniff` va `Content-Disposition` qo'shish.

---

### 3.5 🟡 O'RTA — Tinglash (listening) matni jonli imtihonga qo'shib yuboriladi

**Joy:** [jlpt.service.ts:237](apps/backend/src/services/jlpt.service.ts#L237)

`paperSelect` **to'g'ri qilib** `isCorrect`ni chiqarib tashlagan — ya'ni javob kaliti mijozga ketmaydi. Bu juda yaxshi. Lekin:

```ts
questions: {
  select: {
    id: true, number: true, stem: true, focus: true,
    imageUrl: true, audioUrl: true,
    transcript: true,      // ← tinglash matni
    points: true,
    choices: { select: { id: true, number: true, text: true } },   // isCorrect YO'Q ✅
  },
},
```

`transcript` — audioning yozma matni. U `GET /api/jlpt/tests/:id` javobida keladi, ya'ni brauzer Network panelidan o'qib, audioni tinglamasdan javob berish mumkin. Tinglash bo'limining ma'nosi yo'qoladi.

**Tuzatish:** `transcript`ni `paperSelect`dan olib tashlash. U `getReview` ichida allaqachon bor ([jlpt.service.ts:163](apps/backend/src/services/jlpt.service.ts#L163)) — imtihondan keyin ko'rsatish uchun o'sha joy to'g'ri.

---

### 3.6 🟡 O'RTA — Javob baholash qo'riqchisi buzilgan

**Joy:** [answerCheck.test.ts:115](apps/backend/src/utils/answerCheck.test.ts#L115)

```ts
it('backend, frontend and mobile grade identically', () => {
  const backend = body('answerCheck.ts');
  expect(body('../../../../apps/frontend/lib/answerCheck.ts')).toBe(backend);   // ✅ o'tadi
  expect(body('../../../../apps/mobile/src/utils/answerCheck.ts')).toBe(backend); // ❌ fayl yo'q
});
```

`apps/mobile` tashlab ketilgan, fayl o'chirilgan, test esa qolgan. Natija: **testlar doim qizil**, ya'ni suite hech narsani qo'riqlay olmaydi.

Bundan tashqari `answerCheck.ts` ichidagi izoh ham eskirgan:

```ts
 * IMPORTANT: apps/frontend/lib/answerCheck.ts and
 * apps/mobile/src/utils/answerCheck.ts are deliberate copies of this file...
```

Va `apps/expo-preview` da javob baholash qanday amalga oshirilgani **bu testda umuman tekshirilmaydi** — holbuki o'yinlar native ilovada ham bor (`src/components/games/*`).

**Tuzatish:** mobile satrini o'chirib, uning o'rniga `apps/expo-preview` dagi haqiqiy nusxani tekshirish (agar u alohida nusxa bo'lsa), yoki umuman `packages/shared` ga ko'chirib 3 nusxani 1 ga aylantirish. Oxirgisi — eng to'g'ri yo'l.

---

### 3.7 🟢 KICHIK — Leaderboard tartibi ko'rsatilgan ball formulasiga mos emas

**Joy:** [game.service.ts:970](apps/backend/src/services/game.service.ts#L970)

```ts
orderBy: [{ coinsEarned: 'desc' }, { xpEarned: 'desc' }],   // tartiblash
...
score: s.coinsEarned + s.xpEarned * 2,                      // ko'rsatiladigan ball
```

Tartiblash `coins`, keyin `xp` bo'yicha; ko'rsatiladigan ball esa `coins + xp*2`. Bular bir xil natija bermaydi.

Hozir bu **tasodifan** ishlaydi: o'yinlar coin bermaydi (`totalCoins = 0` doim), coin faqat JLPT'dan keladi. Ya'ni ko'pchilikda `coinsEarned = 0` va tartib `xp` bo'yicha chiqadi. Lekin JLPT ishlatadigan foydalanuvchilar ko'paysa, jadval noto'g'ri tartibda ko'rinadi.

**Tuzatish:** `WeeklyStat` ga hisoblangan `score` ustunini qo'shish, yoki raw SQL bilan `ORDER BY (coins_earned + xp_earned * 2) DESC`.

---

### 3.8 🟢 KICHIK — `/api/auth/me` har chaqiriqda bazaga yozadi

**Joy:** [streak.service.ts:84](apps/backend/src/services/streak.service.ts#L84)

```ts
// Still update lastLoginDate on every login/profile fetch to keep it accurate
return await prisma.profile.update({
  where: { userId },
  data: { lastLoginDate: now },
});
```

`/auth/me` har sahifa yuklanishida chaqiriladi. Ya'ni **har sahifa ochilishi = bitta `UPDATE`**. Hozir 10 foydalanuvchida sezilmaydi, 1000 ta faol foydalanuvchida bu keraksiz yozuv bosimi.

**Tuzatish:** `lastLoginDate`ni faqat kun o'zgarganda (yoki soatda bir marta) yangilash.

---

### 3.9 🟢 KICHIK — Telefon tasdiqlashda `includes` ishlatilgan (aniq tenglik o'rniga)

**Joy:** [bot.service.ts:150](apps/backend/src/services/bot.service.ts#L150)

```ts
if (!cleanContactPhone.includes(cleanSessionPhone) &&
    !cleanSessionPhone.includes(cleanContactPhone)) { /* rad etish */ }
```

Masalan Telegram raqami `+1998901234567` bo'lsa, u `998901234567` ni o'z ichiga oladi va sessiya tasdiqlanadi. Amalda zarar kam (hisob baribir Telegram egasining raqamiga yaratiladi), lekin to'g'risi aniq tenglik.

**Tuzatish:** `cleanContactPhone !== cleanSessionPhone` → rad etish.

---

### 3.10 🟢 KICHIK — `checkPhoneAuthStatusService` da yashirin xavf

**Joy:** [auth.service.ts:665-685](apps/backend/src/services/auth.service.ts#L665)

```ts
let user = await prisma.user.findUnique({
  where: { id: session.userId || undefined },        // ← userId null bo'lsa Prisma xato tashlaydi
});
if (!user) {
  user = await prisma.user.findUnique({
    where: { phone: session.phone },                 // ← telefon bo'yicha zaxira qidiruv
  });
}
```

Ikki muammo:
1. `{ id: undefined }` — Prisma 5 da bu validatsiya xatosi (500), `null` emas.
2. **Telefon bo'yicha zaxira qidiruv — mantiqiy orqa eshik.** `startPhoneAuthService` istalgan `+998` raqam uchun sessiya yaratishga ruxsat beradi. Agar kelajakda qaysidir yo'l `status: VERIFIED` ni `userId` siz qo'ysa, boshqa odamning raqamiga sessiya boshlab, uning hisobiga kirish mumkin bo'ladi.

**Hozir xavfsiz:** `VERIFIED` faqat bitta joyda qo'yiladi ([bot.service.ts:315](apps/backend/src/services/bot.service.ts#L315)) va u har doim `userId` ni ham yozadi. Ya'ni bu **o'lik kod**, lekin xavfli o'lik kod.

**Tuzatish:** zaxira qidiruvni butunlay o'chirib, `if (!session.userId) throw createError(...)` qo'yish.

---

### 3.11 🟢 KICHIK — AI suhbat tarixini mijoz to'liq o'zi yozadi

**Joy:** [utility.controller.ts:24](apps/backend/src/controllers/utility.controller.ts#L24)

```ts
history: z.array(z.object({
  role: z.enum(['user', 'model']),     // ← mijoz 'model' rolini ham yubora oladi
  text: z.string().max(2000),
})).max(20).optional().default([]),
```

Mijoz o'zi "model" javoblarini to'qib yuborib, system prompt'dagi "faqat yapon so'zlari" qulfini aylanib o'tishi mumkin — ya'ni ilovani umumiy AI sifatida ishlatish.

**Yumshatuvchi omillar:** 30 xabar / 15 daqiqa limit, kunlik kvota (FREE 10, PREMIUM 100), `maxOutputTokens: 512`. Ya'ni xarajat chegaralangan. Shuning uchun bu **kichik** — lekin tarixni serverda saqlash (yoki imzolash) kelajakda kerak bo'ladi.

---

### 3.12 🟢 KICHIK — Admin o'zini o'zi admin'likdan tushira oladi

**Joy:** [admin.service.ts:482](apps/backend/src/services/admin.service.ts#L482)

`deleteUser` da "o'zini o'chirish mumkin emas" tekshiruvi bor, lekin `setUserRole` da yo'q. Ya'ni yakka admin o'zini `USER` qilib qo'ysa, admin panelga hech kim kira olmaydi (faqat bazadan qo'lda tuzatish qoladi).

**Tuzatish:** `setUserRole` ga ham o'zini-o'zi va "oxirgi admin" tekshiruvini qo'shish.

### 3.13 🟢 KICHIK — Gemini API kaliti admin panelga ochiq matnda qaytadi

`GET /api/admin/config` barcha sozlamalarni, shu jumladan `gemini_api_key` ni ochiq matnda qaytaradi ([admin.service.ts:506](apps/backend/src/services/admin.service.ts#L506)). Admin uchun bu kutilgan narsa, lekin yaxshisi — o'qishda maskalash (`AIza••••1234`) va faqat yozishga ruxsat berish. Shunda admin brauzerining tarixi/kengaytmasi kalitni ko'rmaydi.

---

## 4. Loyihani boshqarish — eng katta muammo

### 4.1 🔴 KRITIK — 7 haftalik ish commit qilinmagan

```
Oxirgi commit:  c272aed  —  2026-08-15
Bugun:                       2026-10-04
Jami commit:    90

Ishchi papka holati:
  271 fayl  (79 o'zgargan, 94 o'chirilgan, 98 yangi)
  173 fayl o'zgardi, +7 535 / −14 596 qator
```

Ya'ni **~7 hafta ishingiz git tarixida yo'q.** Buning ichida: JLPT tizimi, Play Billing, profil rasm/GIF, Expo native ilova, texnik ko'rik rejimi, onboarding — hammasi.

**Nega bu kritik:**
1. **Orqaga qaytish imkoniyati yo'q.** Bir narsa buzilsa, qaysi o'zgarish buzganini topish mumkin emas.
2. **Nusxa yo'q.** Kod faqat ikki joyda: bu Windows papkasi va serverning fayl tizimi. Disk ishdan chiqsa — 7 hafta ish yo'qoladi.
3. **Kod ko'rigi (review) qilib bo'lmaydi.** Bitta katta 15 000 qatorlik diff.

**Birinchi qadam (bugun qilish kerak):** ishni mantiqiy bo'laklarga bo'lib commit qilish. Agar bo'lishga vaqt bo'lmasa, hech bo'lmasa **bitta commit** qilib qo'yish ham hozirgi holatdan yaxshiroq:

```bash
git add -A && git commit -m "chore: 2026-08-15..10-04 oraligidagi ishni saqlash"
```

Keyin uzoq (remote) repozitoriyga `push` qilish.

---

### 4.2 🔴 KRITIK — Deploy qo'lda, serverda git yo'q, production ≠ repozitoriy

`infra/vps/README.md` o'zi tan oladi:

> The server was provisioned from a snapshot of the working tree, **including uncommitted files**. It does **not** contain a Git checkout. The legacy `pnpm deploy` command uses `git pull` and is not suitable for this server.

Va `pnpm deploy` haqiqatan ishlamaydi — u `git pull` + `pm2 reload` qiladi, server esa **systemd** da ishlaydi (`vocabjp-backend.service`), `pm2` da emas.

Buning o'rniga `scripts/` da **15 ta bir martalik SSH skript** bor: `deploy-mixed-games.cjs`, `deploy-profile-gifs.cjs`, `deploy-kosmik-lock.cjs`, va h.k. Ular alohida fayllarni serverga ko'chiradi. Ba'zilari hatto kodni ko'chirishdan oldin **o'zgartiradi**:

```js
// scripts/deploy-mixed-games.cjs
const source = fs.readFileSync('.../game.service.ts', 'utf8')
  .replace("import { assertGameAccess } from './game-access.service';\n", '')
  .replace('  await assertGameAccess(opts.userId, opts.gameType);\n', '')
  .replace('  await assertGameAccess(userId, session.gameType);\n', '');
```

**Oqibati:** serverdagi kod — repozitoriydagi kodning qo'lda yamalgan boshqa varianti. **Hozir productionda aynan qanday kod ishlayotganini isbotlash mumkin emas.**

**Tuzatish yo'li (bosqichma-bosqich):**
1. Serverda `git clone` qilib, joriy fayllar bilan farqni (`git diff`) ko'rib chiqish — serverda qanday yamoqlar borligini aniqlash.
2. O'sha yamoqlarni repozitoriyga to'g'ri ko'chirish.
3. `scripts/deploy.js` ni systemd ga moslashtirish (`pm2 reload all` → `systemctl restart vocabjp-backend vocabjp-frontend`).
4. 15 ta bir martalik skriptni o'chirish.

---

### 4.3 🔴 KRITIK — CI yo'q

`.github/workflows` papkasi mavjud emas. 145 ta test, 3 ta typecheck, lint — hammasi faqat qo'lda ishga tushadi, va **test suite hozir qizil** (§2.1), ya'ni hech kim sezmayapti.

**Minimal CI (bu bitta fayl bugungi muammolarning yarmini oldini olardi):**

```yaml
# .github/workflows/ci.yml
name: CI
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env: { POSTGRES_PASSWORD: test, POSTGRES_DB: vocabjp }
        options: >-
          --health-cmd pg_isready --health-interval 10s
          --health-timeout 5s --health-retries 5
        ports: ['5432:5432']
    env:
      DATABASE_URL: postgresql://postgres:test@localhost:5432/vocabjp
      JWT_ACCESS_SECRET: ci_access_secret_at_least_32_characters_long
      JWT_REFRESH_SECRET: ci_refresh_secret_at_least_32_characters_long
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter backend db:migrate:deploy
      - run: pnpm --filter backend test
      - run: pnpm --filter backend exec tsc --noEmit
      - run: pnpm --filter frontend build          # §2.3 ni ushlaydi
      - run: pnpm --filter expo-preview typecheck
```

---

### 4.4 🟡 O'RTA — Zaxira nusxalar faqat o'sha serverda

README to'g'ri yozadi:

> Backups on the same VPS do not protect against losing the whole VPS; copy them to separate storage when a destination is available.

Kunlik zaxira ishlayapti (`vocabjp-backup.timer`, 14 kun saqlanadi), lekin hammasi `/var/backups/vocabjp` da — ya'ni **VPS yo'qolsa, zaxira ham yo'qoladi**.

**Tuzatish:** `rclone` yoki `restic` bilan kunlik nusxani tashqi joyga (S3/B2/Google Drive) yuborish. Bu — bir martalik 30 daqiqalik ish.

---

### 4.5 🟡 O'RTA — Deploy paroli ochiq matnda, root SSH paroli yoqilgan

`.env.deploy` da (gitignore qilingan, lekin kompyuterda ochiq matnda):

```
DEPLOY_HOST, DEPLOY_USER, DEPLOY_PORT, DEPLOY_APP_DIR,
DEPLOY_PASSWORD = <o'rnatilgan>,  DEPLOY_SSH_KEY = <o'rnatilgan>
```

`scripts/lib/ssh.js` o'zi ogohlantiradi: `# DEPLOY_PASSWORD=...  # fallback, less secure`. SSH kalit ham bor, ya'ni parol kerak emas.

Va README:

> Password-based root SSH access remains enabled at the owner's request.

Fail2ban va UFW (faqat 22/80/443) bu xavfni kamaytiradi, lekin yo'q qilmaydi.

**Tavsiyam:**
1. `.env.deploy` dan `DEPLOY_PASSWORD` qatorini o'chirish (kalit baribir bor).
2. `sshd_config` da `PasswordAuthentication no` + `PermitRootLogin prohibit-password`. SSH kaliti ishlayotganiga ishonch hosil qilgandan **keyin**.

> Ikkinchi punkt sizning ongli qaroringiz bo'lgani README'da yozilgan — qarorni o'zgartirishni talab qilmayman, faqat xavfni aniq aytib qo'yaman.

Shuningdek `apps/backend/.env` ichidagi izohga olingan qatorda **haqiqiy Telegram bot tokeni** turibdi. Fayl gitignore'da va git tarixida hech qachon bo'lmagan (tekshirdim), lekin token izohda saqlanishi kerak emas — uni BotFather'dan qayta generatsiya qilib, faqat serverning `.env` iga yozish to'g'ri bo'ladi.

---

### 4.6 🟡 O'RTA — Migration serverga chiqarilmagan

`GOOGLE_KIRISH_TUZATISHLAR_CHECKLIST.md` da 11-punkt ochiq:

> `[ ]` Backend va yangi database migrationni serverga chiqarish

`20261004090000_google_profile_pending` migration'i mavjud, lekin qo'llanmagan. Ayni paytda `getMe` o'sha ustunni so'raydi:

```ts
// auth.service.ts, getMe
select: { ..., googleProfilePending: true, ... }
```

**Agar backend kodi migration'dan oldin chiqsa — `/api/auth/me` har bir foydalanuvchi uchun 500 beradi, ya'ni butun ilova ishlamaydi** (veb ham, mobil ham).

**Qat'iy tartib:** `prisma migrate deploy` → **keyin** backend kodi → **keyin** AAB. Teskari tartib butun saytni to'xtatadi.

---

## 5. 🔴 Dependency (kutubxona) qarzi: 5 critical, 60 high, 57 moderate

`pnpm audit` natijasi:

```
{"info":0, "low":5, "moderate":57, "high":60, "critical":5}
```

Bu ko'p ko'rinadi, lekin **hammasi bir xil darajada muhim emas**. Haqiqatan productionda ta'sir qiladiganlarini ajratdim:

### 5.1 Haqiqatan muhim (productionda ishlaydi)

| Paket | Joriy | Muammo | Haqiqiy xavf |
| --- | --- | --- | --- |
| **next** | 14.2.35 | 2 critical RCE, 8 high (SSRF/DoS/bypass) | **Qisman** — pastga qarang |
| **axios** (frontend) | 1.16.0 | ReDoS (Node event loop'ni muzlatadi), prototype pollution | O'rta — SSR'da axios ishlatilsa |
| **xlsx** | 0.18.5 | Prototype pollution + ReDoS, **npm'da yamoq YO'Q** | O'rta — admin CSV/Excel yuklashda |
| **node-telegram-bot-api** | 0.67.0 | `request` (o'lik) → `form-data` critical (xavfsiz bo'lmagan boundary), SSRF | O'rta — ikki bot productionda ishlaydi |
| **morgan** | 1.10.x | Log forging / log injection | Past — lekin loglar ishonchsiz bo'ladi |
| **qs** (express orqali) | — | DoS | Past |

**Next.js haqida muhim nuance.** Men tekshirdim: loyihada

- `next/image` **ishlatilmaydi** → Image Optimization RCE va DoS CVE'lari **tegishli emas**
- Server Actions (`'use server'`) **yo'q** → Server Action CVE'lari **tegishli emas**
- `middleware.ts` **yo'q**, i18n **yo'q** → middleware bypass CVE'lari **tegishli emas**
- Route Handler (`route.ts`) **yo'q**
- Windows RCE — production **Ubuntu 24.04** da → **tegishli emas**
- `rewrites` **ishlatiladi** (`/api/:path*` → `localhost:4000`) → request smuggling / cache confusion CVE'lari nazariy jihatdan tegishli, **lekin** productionda nginx `/api/` ni to'g'ridan-to'g'ri 4000-portga yuboradi, Next'dan o'tmaydi. Ya'ni bu rewrite faqat lokal ishlashda ishlatiladi.

Demak Next.js'ning 10 ta critical/high CVE'sidan **amalda birortasi ham bu loyihada ochiq emas**. Shunga qaramay 14.2.35 da qolish — "bugun omadimiz keldi" degani, "xavfsiz" degani emas. Keyingi funksiya (masalan `next/image` qo'shish) darhol teshik ochadi.

### 5.2 Faqat ishlab chiqish muhitida (production'da yo'q)

`vitest`, `vite`, `esbuild`, `eslint`, `brace-expansion`, `js-yaml`, `glob`, `postcss`, `nanoid` — bular `devDependencies`, foydalanuvchiga chiqmaydi. Jami high/critical'larning **~70% i shu guruhda.**

### 5.3 Tez yechim: o'lik `apps/mobile` ni o'chirish

```
tar (3 critical/high)  ←  apps/mobile > @capacitor/cli > tar
```

`apps/mobile` — tashlab ketilgan Capacitor qoralamasi (3 fayl, 159 qator), lekin u:
- 3 ta critical/high CVE olib keladi
- `node_modules` ni kattalashtiradi
- `@types/react@18.3.30` nusxasini saqlaydi (§2.3 muammosiga hissa)
- buzilgan test uning yo'liga murojaat qiladi (§3.6)

**Uni `pnpm-workspace.yaml` dan chiqarib (yoki butunlay o'chirib) tashlash — bir buyruq, 4 muammo kamayadi.** Kod kerak bo'lsa git tarixida qoladi (avval commit qilgandan keyin!).

### 5.4 Tavsiya etilgan tartib

```bash
# 1. Avval commit qiling (§4.1), keyin:

# 2. Oson va xavfsiz yangilanishlar
pnpm --filter frontend add axios@latest
pnpm --filter backend add morgan@latest express@latest
pnpm --filter backend add -D vitest@latest

# 3. O'lik workspace'ni olib tashlash
#    pnpm-workspace.yaml dan apps/mobile ni chiqarib tashlash

# 4. @types/react to'qnashuvini tuzatish (§2.3)
#    .npmrc ga: public-hoist-pattern[]=!@types/react
#               public-hoist-pattern[]=!@types/react-dom

pnpm install && pnpm --filter backend test && pnpm --filter frontend build
```

**Next.js 15 ga o'tish** — alohida, rejalashtirilgan ish. App Router'da breaking change'lar bor (`params`/`searchParams` endi Promise). Shoshilmaslik kerak, lekin rejaga qo'yish kerak.

**xlsx** — npm versiyasiga yamoq chiqmaydi (SheetJS npm'dan ketgan). Variantlar: (a) `https://cdn.sheetjs.com/xlsx-latest/xlsx-latest.tgz` dan o'rnatish, (b) CSV uchun `papaparse`, XLSX uchun `exceljs` ga o'tish. Faqat admin ishlatgani uchun shoshilinch emas.

---

## 6. Xavfsizlik — batafsil

### 6.1 ✅ Juda yaxshi qilingan narsalar

Bularni ro'yxatga olishim shart, chunki ular ko'p loyihalarda **noto'g'ri** qilinadi:

**Autentifikatsiya**
- Refresh token faqat SHA-256 hash sifatida saqlanadi, xomi bazaga tushmaydi
- Token rotatsiyasi + **o'g'irlanganini aniqlash**: eski token qayta kelsa, foydalanuvchining **barcha** sessiyalari bekor qilinadi
- 60 soniyalik "grace window" — ikki tab bir vaqtda refresh qilsa, biri tizimdan chiqib ketmaydi
- `jti` (random UUID) — bir soniya ichida ikki token bir xil bo'lib qolmaydi (izohda oldingi xato tushuntirilgan)
- Access token **xotirada**, localStorage'da emas → XSS token o'g'irlay olmaydi
- Refresh token `httpOnly` + `sameSite: strict` + `path: /api/auth` → CSRF yopiq
- Mobil: refresh token **SecureStore** (iOS Keychain / Android Keystore) da
- Parol `bcrypt`, 12 rounds
- Parol o'zgartirilganda boshqa barcha sessiyalar bekor qilinadi
- `FOR UPDATE` qatorli qulf — parol o'rnatish/o'zgartirish poygasi (race) yopilgan

**Google OAuth** — bu bo'lim ayniqsa yaxshi:
- ID token `audience` bo'yicha tekshiriladi
- Access token uchun `aud` + muddat + `userinfo` subject mosligi — uchtasi ham
- `email_verified !== true` → rad etiladi
- **Email bo'yicha avtomatik bog'lash cheklangan**: faqat `@gmail.com` yoki `hd` (Workspace domeni) bo'lsa. Uchinchi tomon emaili egasini o'zgartirgan bo'lishi mumkinligi izohda tushuntirilgan — bu juda nozik va to'g'ri fikr
- `GOOGLE_WEB_CLIENT_ID` sozlanmagan bo'lsa → 503, "ochiq o'tish" yo'q

**To'lov**
- Google Play xaridi **serverda** Play Developer API orqali tekshiriladi; mijoz o'ziga Premium bera olmaydi
- `obfuscatedExternalAccountId` = `sha256(userId)` — xarid aynan shu hisobga bog'langanligi tekshiriladi
- Bitta purchase token ikki hisobga bog'lanmaydi (409)
- Telegram to'lov: shartli `UPDATE ... WHERE status='SUBMITTED'` — ikki admin bir vaqtda bosса ham faqat bittasi o'tadi
- Admin chat ID tekshiriladi: `fromChat !== adminChatId` → rad
- Narx checkout paytida muzlatiladi — keyin narx o'zgarsa xaridorga ta'sir qilmaydi

**O'yin halolligi**
- Javob kaliti **hech qachon** mijozga yuborilmaydi (JLPT `paperSelect` da `isCorrect` yo'q)
- Baholash yo'nalishi (`toMeaning`/`toJapanese`) **serverda** aniqlanadi — mijoz "osonroq" yo'nalishni so'ray olmaydi
- MIXED raund rejasi serverda, `wordIds` dan deterministik qayta qurilib baholanadi
- Aniqlik **server qo'ygan so'zlar soni**ga bo'linadi, mijoz yuborgan javoblar soniga emas (izohda oldingi xato tushuntirilgan: bitta to'g'ri javob bilan 100% olish mumkin edi)
- Idempotentlik: `updateMany({ where: { completed: false } })` + PostgreSQL qatorli qulf → ikki marta mukofot berilmaydi. **17 ta test bu xatti-harakatni tekshiradi va o'tadi**
- Sessiya 30 daqiqada eskiradi

**Avtorizatsiya** — 9/10 baho berganim shu:
- Barcha `library` mutatsiyalari `ownedBook`/`ownedTopic` orqali `authorId: userId` bilan filtrlanadi
- Foydalanuvchi yaratgan so'zlar lug'at qidiruvida chiqmaydi (`isUserCreated: false` filtri)
- Yopiq (private) mavzuni id'sini bilgan holda ham saqlab/o'qib bo'lmaydi (`canAccess`)
- JLPT urinishlari `findFirst({ id, userId })` bilan — boshqaning urinishini ko'rib bo'lmaydi
- Admin API `authenticate + requireAdmin` bilan qoplangan; frontend `AdminGuard` faqat kosmetik (to'g'ri qatlamlash)
- Maintenance rejimida admin roli **tokendan emas, bazadan** qayta o'qiladi

**Infratuzilma**
- systemd: `User=vocabjp`, `NoNewPrivileges`, `ProtectSystem=strict`, `ProtectHome`, `PrivateTmp`, `UMask=0027`, `ReadWritePaths` faqat `uploads`
- nginx: HSTS, `nosniff`, `Referrer-Policy`, `X-Frame-Options DENY`, TLS 1.2/1.3, `server_tokens off`
- `X-Forwarded-For $remote_addr` (`$proxy_add_x_forwarded_for` emas) — mijoz IP'sini soxtalashtira olmaydi, `trust proxy = 1` bilan to'g'ri juftlik
- PostgreSQL faqat loopback'da, UFW 22/80/443, fail2ban

**Profil rasm yuklash** — bu modul namunali:
- Magic byte tekshiruvi (PNG/JPEG/WebP/GIF imzolari)
- APNG/animatsiyali WebP chunk'lari (`acTL`/`ANIM`/`ANMF`) qo'lda tekshiriladi
- `sharp` bilan **qayta kodlash** → metadata yo'qoladi, zararli yuklama o'ladi
- Fayl nomi majburan `UUID.webp|gif`, regex bilan tasdiqlanadi
- Path traversal himoyasi: `resolved.startsWith(ROOT + sep)`
- Piksel chegarasi (16 MP), timeout (8s), kadr soni (60), davomiylik (8s)
- Bir vaqtda ishlayotgan dekoderlar soni cheklangan (`inFlight`) — CPU DoS himoyasi
- Soatda 20 marta limit, `keyGenerator` foydalanuvchi id'si bo'yicha

**Boshqa**
- 18 ta raw SQL — **hammasi** tagged template, ya'ni parametrlangan. SQL injection yo'q
- Kodda bitta `dangerouslySetInnerHTML` bor, u ham o'zgarmas literal (tema skripti)
- Kodda qattiq yozilgan sir yo'q; git tarixida ham hech qachon bo'lmagan
- Kvota: `FOR UPDATE` qulf + timezone soxtalashtirish himoyasi (`normalizeTimezoneOffset`, `quotaTimezoneFor`)
- Tier **har tekshiruvda bazadan** o'qiladi, JWT'dan emas (token upgrade'dan oldin yozilgan bo'lishi mumkin)

### 6.2 Tekshirilgan va toza deb topilgan hujum yo'llari

| Hujum | Natija |
| --- | --- |
| SQL injection | ✅ Toza (18/18 parametrlangan) |
| IDOR (boshqa foydalanuvchi ma'lumoti) | ✅ Toza |
| Yopiq mavzu/so'zni id orqali o'qish | ✅ Yopilgan |
| JLPT javob kalitini olish | ✅ Yopilgan |
| Sessiyani ikki marta topshirib mukofot olish | ✅ Yopilgan (17 test) |
| Mijoz tomonidan Premium berish | ✅ Yopilgan |
| To'lovni ikki marta tasdiqlash | ✅ Yopilgan |
| Kvotani timezone bilan aylanib o'tish | ✅ Yopilgan |
| Token o'g'irlab qayta ishlatish | ✅ Aniqlanadi, barcha sessiya bekor qilinadi |
| CSRF | ✅ Yopilgan (SameSite=strict + Bearer) |
| XSS (frontend) | ✅ Toza |
| Admin marshrutlariga ruxsatsiz kirish | ✅ Yopilgan |
| Boshqa odamning Google hisobiga bog'lanish | ✅ Yopilgan |
| **Streak'ni soxtalashtirish** | ❌ **Ochiq (§3.1)** |
| **JLPT media orqali saqlangan XSS** | ⚠️ **Ochiq, lekin faqat admin (§3.4)** |

### 6.3 🟡 Foydalanuvchi ko'radigan sahifalarda CSP yo'q

Aniqlik kiritaman, chunki bu ikki xil narsa:

**Backend API (port 4000) — CSP BOR.** `helmet()` standart holatda juda qattiq CSP qo'yadi (yuqorida §3.4 da to'liq keltirdim). Men bu header'larni haqiqatan chaqirib tekshirdim.

**Frontend (Next.js, port 3000) — CSP YO'Q.** Foydalanuvchi aslida shu domenni ko'radi, va:
- `next.config.mjs` da `headers()` bo'limi yo'q
- `middleware.ts` yo'q
- nginx'ning `edujp.uz` blokida CSP yo'q (HSTS, nosniff, Referrer-Policy, X-Frame-Options bor — lekin CSP yo'q)

Foydalanuvchi yozgan matn ko'p joyda ko'rsatiladi (so'z ma'nolari, mavzu nomlari, username, shaxsiy izohlar). React avtomatik escape qiladi, shuning uchun bu **hozir** xavf emas — lekin CSP "ikkinchi qatlam" bo'lib turardi, ayniqsa frontend kelajakda `dangerouslySetInnerHTML` yoki uchinchi tomon skriptini qo'shsa.

**Tavsiya:** nginx'ga qo'shish. CSP uchun avval `Report-Only` bilan sinash kerak — Google OAuth (`accounts.google.com`, `gsi/client`) va inline tema skripti (`layout.tsx:42`) uchun `nonce` yoki `'unsafe-inline'` kerak bo'ladi:

```nginx
add_header Permissions-Policy "camera=(), microphone=(self), geolocation=()" always;
# Avval kuzatish rejimida, loglarni ko'rib chiqib keyin yoqish:
# add_header Content-Security-Policy-Report-Only
#   "default-src 'self'; script-src 'self' 'unsafe-inline' https://accounts.google.com;
#    frame-src https://accounts.google.com; img-src 'self' data: https:;
#    style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'" always;
```

### 6.4 🟡 CORS productionda barcha ngrok subdomenlariga ishonadi

[app.ts:57-83](apps/backend/src/app.ts#L57) — men bu siyosatni 9 ta variant bilan tekshirdim:

```
ok    true  https://edujp.uz                       sozlangan origin
ok    false https://evil.com                       tasodifiy origin
ok    false https://ngrok-free.app.attacker.com    prefiks soxtalashtirish — to'g'ri rad etildi
ok    true  https://attacker.ngrok-free.app        ← ISTALGAN ngrok subdomeni
ok    true  http://localhost:3000                  lokal
ok    false http://localhost.attacker.com          to'g'ri rad etildi
ok    true  capacitor://localhost                  iOS Capacitor
ok    false null                                   sandbox iframe
```

Kod `includes()` o'rniga hostname'ni to'g'ri parse qiladi — bu **yaxshi**, va izohda aynan `ngrok-free.app.attacker.com` hujumi tushuntirilgan. Lekin:

**Productionda ham `*.ngrok-free.app`, `*.ngrok.io`, `*.ngrok.app`, `*.ngrok-free.dev` va istalgan `localhost`/`127.0.0.1` origin'i `credentials: true` bilan ishonchli deb qabul qilinadi.** Ngrok subdomenini har kim bepul olishi mumkin.

**Haqiqiy xavf hozir past**, chunki: (a) autentifikatsiya `Authorization` header orqali, cookie orqali emas; (b) refresh cookie `sameSite: strict`, ya'ni begona saytdan yuborilmaydi. Ya'ni hujumchining sahifasi sessiyani "minib" ketolmaydi.

Lekin bu **mudofaa qatlamini yupqalashtiradi**: kelajakda cookie bilan autentifikatsiya qiladigan endpoint qo'shilsa, teshik darhol ochiladi.

**Tuzatish:** tunnel va localhost ruxsatini faqat `NODE_ENV !== 'production'` da yoqish:

```ts
const TUNNEL_DOMAINS = isProduction ? [] : ['ngrok-free.app', ...];
const LOCAL_HOSTNAMES = new Set(isProduction ? [] : ['localhost', '127.0.0.1', ...]);
```

### 6.5 🟡 IP vhost'da xavfsizlik header'lari yo'q

`infra/vps/nginx-domain.conf` da `server_name 13.140.169.200` bloki to'liq ilovani beradi, lekin unda faqat `X-Robots-Tag` bor. `edujp.uz` blokidagi HSTS, `nosniff`, `Referrer-Policy`, `X-Frame-Options`, TLS protokol cheklovi — **yo'q**.

Ya'ni bir xil ilova ikki xil himoya darajasi bilan ochiq. DNS keshlari eskirgandan keyin bu blokni butunlay o'chirish, yoki hech bo'lmasa header'larni ko'chirish kerak.

### 6.6 🟢 Telegram botida parol yozdirish

`bot.service.ts` yangi foydalanuvchidan **chat ichida parol so'raydi**. Kod darhol `deleteMessage` qiladi (va izohda nega shunday qilinayotgani tushuntirilgan) — bu to'g'ri yumshatish.

Lekin parol baribir Telegram infratuzilmasidan o'tadi, bot update log'ida bo'lishi mumkin, va eng muhimi — **foydalanuvchini "chatga parol yozish normal" degan odatga o'rgatadi**, bu esa fishing uchun qulay zamin.

**Tavsiya:** botdan faqat telefonni tasdiqlash, parolni esa saytda/ilovada qo'yish (botdan qaytgandan keyin). Bu hozirgi oqimning kichik o'zgarishi.

---

## 7. Moslashuv (tizimlar o'rtasida mos kelishi) tekshiruvlari

Bu bo'lim siz so'ragan "moslashuv testlari" — ya'ni uch mijoz va server bir-biriga mos ishlaydimi.

| Tekshiruv | Natija |
| --- | --- |
| Backend ↔ Frontend javob baholash mantig'i | ✅ **Bayt-bayt bir xil** (test o'tdi) |
| Backend ↔ Expo javob baholash | ⚠️ **Tekshirilmaydi** — testda faqat o'lik `apps/mobile` yo'li bor (§3.6) |
| Backend ↔ `apps/mobile` | ❌ Fayl yo'q (o'lik workspace) |
| Prisma schema ↔ migrationlar | ✅ `google_profile_pending` migration'i mavjud |
| Migration ↔ production baza | ❌ **Qo'llanmagan** (§4.6) |
| Frontend `@types/react` ↔ root `@types/react` | ❌ **18.3.30 vs 19.2.18 to'qnashuv** (§2.3) |
| Google client ID: frontend ↔ backend | ⚠️ Frontend'da **qattiq yozilgan** (`layout.tsx:45`), backend `GOOGLE_WEB_CLIENT_ID` env'dan oladi. Mos kelmasa Google kirishi sinadi |
| `FRONTEND_URL` ↔ haqiqiy originlar | ⚠️ Expo LAN IP'si qo'lda qo'shiladi (`scripts/allow-expo-lan-origin.cjs`) — IP o'zgarsa sinadi |
| API kontraktlari (`packages/shared`) | ⚠️ 268 qator — Expo va frontend ko'p tiplarni o'zicha takrorlaydi |
| nginx `/api/` ↔ Next rewrite | ✅ Productionda nginx to'g'ridan-to'g'ri yuboradi, konflikt yo'q |
| React versiyalari | ✅ Veb 18.3.1, Expo 19.2.3 — `.npmrc` da ataylab ajratilgan (`@types` dan tashqari) |

**Google client ID haqida:** [layout.tsx:45](apps/frontend/app/layout.tsx#L45) da:

```tsx
<GoogleOAuthProvider clientId="156336295197-pjb6ocbui8t994dhdg4nv827a22f8e84.apps.googleusercontent.com">
```

Bu **sir emas** (public identifier), ya'ni xavfsizlik muammosi emas. Lekin backend'dagi `GOOGLE_WEB_CLIENT_ID` bilan qo'lda sinxron tutish kerak, aks holda `audience` tekshiruvi har bir Google kirishni rad etadi. `NEXT_PUBLIC_GOOGLE_CLIENT_ID` env o'zgaruvchisiga ko'chirish bu xatolik turini butunlay yo'q qiladi.

---

## 8. Kod sifati va toza emas joylar

### 8.1 Kuchli tomon: izohlar

Bu loyihada kod izohlari **men ko'rgan ko'p tijorat kodlaridan yaxshiroq**. Ular "nima qilinayotganini" emas, **"nega shunday qilinganini"** tushuntiradi, va ko'pincha oldingi xatoning o'zini:

> `// Grading against the submitted answers let a client post a single correct answer for a 20-word session and walk away with 100% accuracy and the Perfect Game badge.`

> `// jti gives every refresh token a unique payload. Without it, two tokens signed for the same user inside the same second are byte-identical (iat has one-second resolution)...`

> `// TRUST_PROXY=1 means "trust exactly one hop" (nginx) — never use true, which lets a client spoof its own IP through the header.`

> `// SRS review is deliberately absent from this table: the review flow is the product's core loop and is never rationed. A learner who cannot finish today's review loses their streak and does not come back — that costs more than the subscription is worth.`

Bu uslubni saqlang. Bu — loyihaning eng qimmatli aktivi.

### 8.2 🟡 4 ta MIXED planner versiyasi (830 qator)

```
mixedPlan.ts          219 qator  (v4, faol)
mixedPlan.v3.ts       214 qator
mixedPlan.v2.ts       202 qator
mixedPlan.legacy.ts   195 qator
```

Sababi to'g'ri: deploy paytida yarim yo'lda qolgan sessiyalar eski reja bilan baholanishi kerak. Lekin:

- Sessiya **30 daqiqada** eskiradi (`SESSION_TTL_MS`)
- Tugallangan sessiyalar 30 kundan keyin o'chiriladi (cleanup job)

Ya'ni v4 chiqqandan **30 daqiqa** o'tgach legacy/v2/v3 hech qachon chaqirilmaydi. Hozir ular shunchaki MIXED baholashiga tegadigan har bir odam o'qib chiqishi kerak bo'lgan 611 qator o'lik kod.

**Tuzatish:** v4 deploy bo'lgandan 1 kun o'tib legacy/v2/v3 ni o'chirish; `mixedPlanForSession` da versiyasiz sessiyalar uchun faqat xato tashlash (sessiya baribir eskirgan bo'ladi).

### 8.3 🟡 Eskirgan hujjatlar

| Hujjat | Muammo |
| --- | --- |
| `README.md` | `apps/expo-preview` ni "Expo Go + WebView preview" deb atайdi — amalda 83 fayllik to'laqonli native ilova |
| `README.md` | `pnpm deploy` ni asosiy deploy yo'li sifatida ko'rsatadi — u ishlamaydi (§4.2) |
| `README.md` | `apps/mobile` ni "retained for review" deydi — amalda o'lik va zarar keltiradi (§5.3) |
| `answerCheck.ts` izohi | Mavjud bo'lmagan `apps/mobile/src/utils/answerCheck.ts` ga murojaat qiladi |
| `cleanup.job.ts` izohi | "Schedules the cleanup for 03:15 UTC" — amalda **ikki** cron bor (soatlik Play sync + kunlik cleanup) |

### 8.4 🟢 `express-async-errors` faqat `index.ts` da import qilingan

`app.ts` uni import qilmaydi. Ya'ni `app` ni `index.ts` dan tashqari joyda import qiladigan har qanday kod (test, boshqa entry point) async xato ushlashini **yo'qotadi** — va bu jim-jitlikda sodir bo'ladi (so'rov osilib qoladi). `profile.images.test.ts` buni bilib, o'zi alohida import qiladi.

**Tuzatish:** `import 'express-async-errors';` ni `app.ts` ning eng boshiga ko'chirish.

### 8.5 🟢 Frontendda 0 test

```
apps/frontend/package.json  →  scripts: dev, build, start, lint    (test yo'q)
```

30 559 qator frontend kodi, 0 test. Backendda 145 test bo'lgani holda bu nomutanosib — ayniqsa o'yin UI'lari (`ShooterCanvas`, `BlockBlastGame`, `MixedGame`) eng murakkab mantiqni o'z ichiga oladi.

Barchasini qoplash shart emas, lekin `lib/answerCheck.ts`, `lib/blockPuzzle.ts`, `lib/shooterRules.ts`, `lib/jlpt.ts` — bular toza funksiyalar, test yozish oson va foydasi katta.

### 8.6 🟢 `fs.writeFileSync` event loop'ni bloklaydi

[library.routes.ts:92](apps/backend/src/routes/library.routes.ts#L92) — kartochka rasmi 5 MB gacha, va `writeFileSync` bilan yoziladi. Node bir threadli, ya'ni har bir rasm yuklanishida butun server shu vaqtga to'xtaydi. `await fs.promises.writeFile(...)` ga o'tish — bir qatorlik tuzatish.

### 8.7 🟢 `syncAllPlaySubscriptions` ketma-ket va cheksiz

[playSubscription.service.ts:146](apps/backend/src/services/playSubscription.service.ts#L146) — barcha obunalarni **har soatda, ketma-ket** Google API'ga so'rov yuborib tekshiradi. 10 obunada muammo yo'q; 1000 obunada bu soatlar davom etadi va Google kvotasiga uriladi.

**Tuzatish:** `checkedAt` bo'yicha batch'lab olish (`take: 200`) va parallel kichik guruhlarda yuborish.

---

## 9. Nima qilish kerak — tartiblangan reja

### Bugun (1–3 soat)

1. **`git add -A && git commit`** — 7 haftalik ishni saqlash, keyin remote'ga push (§4.1).
   > Bu ro'yxatdagi eng muhim qadam. Qolgan hammasi shundan keyin xavfsiz bo'ladi.
2. `.npmrc` ga `@types/react` istisnolarini qo'shib `pnpm install` → `next build` tiklanadi (§2.3).
3. `errorHandler` ga `ZodError → 400` shoxini qo'shish — 6 qator, 17 ta 500 xatosini tuzatadi (§3.2).
4. `answerCheck.test.ts` dan o'lik `apps/mobile` satrini olib tashlash → test suite yashil bo'ladi (§3.6).

### Bu hafta

5. **Streak timezone teshigini yopish** — `quotaTimezoneFor` ni streak yo'lida ham ishlatish (§3.1).
6. **CI qo'shish** — §4.3 dagi bitta YAML fayl.
7. `apps/mobile` ni workspace'dan chiqarish → 3 critical CVE + types to'qnashuviga hissa yo'qoladi (§5.3).
8. Migration'ni serverga chiqarish: `prisma migrate deploy` → backend → **keyin** AAB (§4.6).
9. JLPT `transcript` ni jonli imtihondan olib tashlash (§3.5).
10. `.env.deploy` dan `DEPLOY_PASSWORD` ni o'chirish; Telegram bot tokenini qayta generatsiya qilish (§4.5).

### Bu oy

11. **Deploy yo'lini tuzatish** — serverda `git clone`, farqni ko'rib chiqish, `deploy.js` ni systemd'ga moslash, 15 ta bir martalik skriptni o'chirish (§4.2).
12. **Zaxirani tashqi joyga chiqarish** — `rclone`/`restic` (§4.4).
13. JLPG media yuklashni profil rasmlari darajasiga chiqarish: kengaytmani whitelist'dan olish (§3.4).
14. `library` media URL'iga egani qo'shib, jamoat mavzulardagi rasmlarni tuzatish (§3.3).
15. `axios`, `morgan`, `express`, `vitest` ni yangilash (§5.4).
16. CORS'dan ngrok/localhost'ni productionda o'chirish (§6.4).
17. Google client ID'ni `NEXT_PUBLIC_GOOGLE_CLIENT_ID` env'ga ko'chirish (§7).
18. README'ni haqiqatga moslash (§8.3).

### Keyingi chorak

19. **Next.js 15 ga o'tish** — rejalashtirilgan, sinovli migratsiya (§5.1).
20. `xlsx` ni almashtirish yoki CDN build'iga o'tish (§5.4).
21. `answerCheck` ni `packages/shared` ga ko'chirib 3 nusxani 1 ga aylantirish (§3.6).
22. Frontend uchun test infratuzilmasi + toza funksiyalarga testlar (§8.5).
23. `mixedPlan` legacy/v2/v3 ni o'chirish (§8.2).
24. CSP ni Report-Only rejimida kiritish, keyin yoqish (§6.3).
25. IP vhost'ni o'chirish yoki header'larni ko'chirish (§6.5).

---

## 10. Yakuniy fikr

**Nimani to'g'ri qilgansiz.** Bu loyihaning autentifikatsiya, to'lov va o'yin halolligi qismlari — jiddiy o'ylangan ish. Refresh token reuse detection, Google audience tekshiruvi, Play Billing server tomonida tasdiqlash, javob kalitini mijozga yubormaslik, idempotent sessiya topshirish, kvotada timezone soxtalashtirishdan himoya — bularning har biri mustaqil ravishda "bu odam nima qilayotganini biladi" deb aytadi. 83 fayl backend kodida bitta ham IDOR topa olmadim, bitta ham SQL injection yo'q. Kod izohlari esa alohida maqtovga loyiq: ular oldingi xatolarni yozib qoldiradi, ya'ni kod o'zini o'zi o'rgatadi.

**Nimani hal qilish kerak.** Muammo kod yozishda emas — kodni **boshqarishda**. Oxirgi commit 15 avgust, bugun 4 oktyabr; 7 haftalik ish faqat bitta Windows papkasi va bitta serverning fayl tizimida yashayapti. `next build` ishlamaydi. Test suite qizil va buni hech narsa sezmaydi, chunki CI yo'q. Deploy — SSH orqali qo'lda fayl ko'chirish, ba'zan kodni yo'lda o'zgartirib. Natijada: **productionda qanday kod ishlayotganini isbotlab bera olmaysiz.**

Yaxshi xabar: bu muammolarning hammasi **texnik emas, tartib muammosi**, va ularni tuzatish kod yozishdan ancha oson. §9 dagi "Bugun" ro'yxati — 1–3 soatlik ish, va u eng katta xavflarni oladi.

Agar faqat bitta narsa qilsangiz: **commit qilib, remote'ga push qiling.** Qolgan hamma narsa shundan keyin xavfsizroq bo'ladi.

---

### Ilova: o'tkazilgan tekshiruvlar jurnali

| # | Tekshiruv | Buyruq / usul | Natija |
| --- | --- | --- | --- |
| 1 | Backend test suite | `vitest run` | 132 o'tdi / 1 yiqildi / 12 skip |
| 2 | Backend typecheck | `tsc -p apps/backend --noEmit` | ✅ 0 xato |
| 3 | Frontend typecheck | `tsc -p apps/frontend --noEmit` | ❌ 25 xato |
| 4 | Expo typecheck | `tsc --noEmit` | ✅ 0 xato |
| 5 | Frontend production build | `next build` | ❌ exit 1 |
| 6 | Types to'qnashuvi diagnozi | pinned `paths` bilan `tsc` | ✅ 0 xato → diagnoz tasdiqlandi |
| 7 | Dependency audit | `pnpm audit --json` | 5 critical / 60 high / 57 moderate |
| 8 | CORS siyosati | 9 variantli skript | 9/9 kutilganidek |
| 9 | Streak timezone arifmetikasi | hisoblash skripti | Aldash mumkinligi tasdiqlandi |
| 10 | Zod `.parse()` → HTTP status | zod bilan to'g'ridan-to'g'ri sinov | 500 ekani tasdiqlandi |
| 11 | SQL injection | 18 raw query qo'lda ko'rib chiqildi | ✅ Toza |
| 12 | XSS yo'llari | `dangerouslySetInnerHTML`/`innerHTML`/`eval` qidiruvi | ✅ 1 ta, xavfsiz |
| 13 | Token saqlash joyi | `localStorage`/`sessionStorage` qidiruvi | ✅ Token yo'q |
| 14 | Git tarixida sir | `git log --diff-filter=A` env/sql fayllar bo'yicha | ✅ Hech qachon commit qilinmagan |
| 15 | Kodda qattiq yozilgan sir | `sk-`/`AIza`/`ghp_`/`AKIA`/bot token namunalari | ✅ Toza |
| 16 | IDOR / avtorizatsiya | library, vocabulary, jlpt, community servislari | ✅ Toza |
| 17 | PII sizib chiqishi | jamoat endpoint'larida `email`/`phone` qidiruvi | ✅ Toza |
| 18 | Migration ↔ schema | `prisma/migrations` ro'yxati | ✅ Mavjud, ❌ qo'llanmagan |
| 19 | Ishchi papka holati | `git status --porcelain`, `git diff --shortstat` | ❌ 271 fayl, +7535/−14596 |
| 20 | Next.js CVE yuzasi | `next/image`, `use server`, `middleware`, `route.ts` qidiruvi | ✅ Hech biri ishlatilmaydi |
| 21 | `helmet()` standart header'lari | helmet 7.2.0 ni chaqirib header'lar o'qildi | ✅ Qattiq CSP bor (API tomonida) |
| 22 | Prod/dev CVE ajratish | `pnpm audit` natijasini `devDependencies` bilan solishtirish | ~70% faqat dev muhitda |
