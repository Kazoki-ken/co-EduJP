# KitsuGO 1.0.3 — App Store versiyasi: yashirilganlar ma'lumotnomasi

1.0.3 — App Store'ga joylanadigan birinchi bepul versiya. Bu hujjat ikki narsani saqlaydi:
yashirishdan oldingi holat qanday edi va har bir yashirilgan bo'limni qanday qaytarish mumkin.
Har bir bo'lim yashirilganda pastdagi jadval yangilanib boradi.

## 1. Boshlang'ich holat (2026-11-06)

- Ilova versiyasi: **1.0.2** (`apps/expo-preview/app.json`), Android `versionCode` 3, iOS build raqami EAS'da (remote).
- Git: `main`, oxirgi commit `efafa90` — *revert(ai): AI suhbatdosh bo'limini olib tashlash*.
- Ustida 61 ta commit qilinmagan o'zgarish bor: AI "Suhbat" bo'limi, Supertonic ovozi (telefonda), backend AI o'zgarishlari va boshqalar.

### Nusxa (zaxira)

Joylashuvi: `D:\loyiha\zaxira-2026-11-06-v1.0.2\`

| Fayl | Mazmuni |
| --- | --- |
| `HEAD.txt` | Zaxira olingan commit (`efafa90…`) |
| `git-status.txt` | Zaxira paytidagi `git status --short` |
| `tracked-changes.patch` | Git kuzatadigan fayllardagi barcha o'zgarishlar (`git diff --binary HEAD`) |
| `untracked/` | Git'ga qo'shilmagan 51 ta fayl, papka tuzilmasi bilan (~18 MB) |

Kirmaganlar: `node_modules`, `.gitignore` dagi fayllar (masalan `assets/supertonic` modeli —
uni `apps/expo-preview/scripts/fetch-supertonic.cjs` qayta yuklaydi), `.env` maxfiy fayllari.

**To'liq qaytarish** (toza nusxada):

```bash
git checkout efafa90
git apply --binary D:/loyiha/zaxira-2026-11-06-v1.0.2/tracked-changes.patch
cp -r D:/loyiha/zaxira-2026-11-06-v1.0.2/untracked/. .
```

## 2. Yashirishdan oldin ilovadagi bo'limlar

| Bo'lim | Qayerda | Holati 1.0.2 da |
| --- | --- | --- |
| Bosh sahifa | `(tabs)/index.tsx` | 8 ta karta: Lug'at, O'yinlar, Darslar, Sensei AI, JLPT, Lug'atlarim, Asboblar, Qaydlar |
| Suhbat (AI suhbatdosh) | `(tabs)/companions.tsx`, `companion/`, `companion-favorites.tsx`, `coming-soon.tsx` | Premium; 3 ta "Tez orada" tugmasi |
| Darslar (N5 video kurs) | `(tabs)/lessons.tsx` (pastki menyudagi ▶ tugma), `video-course.tsx`, `video-lesson/`, `lesson-section/`, `course-reminders.tsx` | Kurs xaritasi; tarif sahifasi "Sotuv hali boshlanmagan" |
| O'yinlar | `(tabs)/games.tsx`, `game/[type].tsx` | O'rganish o'yinlari bepul; Blok jumboq Premium; Kosmik faqat admin |
| Lug'atlarim | `(tabs)/library.tsx`, `my-topic/`, `my-book/` | Bepul, limit bilan (3 mavzu, 50 so'z) |
| Lug'at + hamjamiyat | `(tabs)/dictionary.tsx`, `community-*` | Bepul; shikoyat bor, bloklash yo'q |
| Sensei AI | `chat.tsx`, `ai-terms.tsx` | Premium; 18+ hazil rejimi |
| JLPT | `jlpt.tsx`, `jlpt-test/`, `jlpt-review/` | Premium (backend 402) |
| Asboblar, Qaydlar, Reja | `tools*`, `study-notes.tsx`, `study-plan.tsx` | Bepul |
| Premium | `premium.tsx`, `premium-sheet.tsx`, `apple-premium-store.tsx`, `play-premium-sheet.*` | App Store / Google Play obunalari |
| Profil | `profile.tsx`, `profile-appearance.tsx`, `leaderboard.tsx` | Profil dizayni Premium |

## 3. 1.0.3 o'zgarishlari

- 2026-11-06: `app.json` dagi `version` 1.0.2 → **1.0.3**. Build raqamlari EAS'da avtomatik oshadi (`appVersionSource: remote`).

## 4. Yashirilganlar (1.0.3)

Har bir yashirish shu jadvalga yoziladi: nima, qaysi fayllar, qanday qaytariladi.
Hamma bayroqlar bitta faylda: `apps/expo-preview/src/lib/features.ts` (`FEATURES`). Kod o'chirilmaydi,
faqat bayroq bilan yopiladi, shuning uchun qaytarish uchun bayroqni `true` qilish kifoya.

| # | Nima yashirildi | Fayllar | Qaytarish |
| --- | --- | --- | --- |
| 1 | **Xarita (markaziy tab)** — 2026-12-04 | N5 video kurs o'quv markaz bilan shartnoma bekor qilingani uchun butunlay o'chirildi (ilova, web, backend, baza). Faqat xarita qoldi: `(tabs)/lessons.tsx`, `components/study-map-art.tsx`, `lib/study-map.ts`; unga AI topshiriqlar qo'shiladi. Yashirin: `(tabs)/_layout.tsx`, `island-tab-bar.tsx` (markaziy tugma), `(tabs)/index.tsx` ("Xarita" kartasi), `(tabs)/actions.tsx` | `FEATURES.studyMap = true` (AI topshiriqlar tayyor bo'lgach) |

| 2 | **Premium va to'lov** — 2026-11-06 | Ilova: `_layout.tsx` (`premium` sahifasi `Stack.Protected`), `profile.tsx` (Premium qatori va "Bepul hisob/Premium" belgisi), `premium-sheet.tsx` (paywall o'rniga faqat limit xabari va "Tushunarli" tugmasi), `(tabs)/games.tsx` ("Cheksiz →" havolasi), `game/[type].tsx` ("Premium kerak" o'rniga "Bugungi limit tugadi"), `dictionary.tsx`, `leaderboard.tsx`, `community-user/[username].tsx` (boshqalar yonidagi Premium belgisi). Qulflar endi serverdagi `featuresOpen` bo'yicha: `lib/premium.ts` → `premiumFeaturesOpen()`, `my-topic`, `topic-editor`, `profile-appearance` | `FEATURES.premium = true` |

| 3 | **"Tez orada" va "Beta" joylari** — 2026-11-06 | Quyidagi bo'limga qarang | Har bir qatorda yozilgan |

| 4 | **Sensei AI** — 2026-12-06 (1.0.4) | Bosh sahifadagi **Sensei AI** kartasi, Profildagi **AI suhbat** qatori, `chat` va `ai-terms` sahifalari. Build'dan chiqarilgan fayllar (`metro.config.js` → `ai`): `chat.tsx`, `ai-terms.tsx`, `talk-button.tsx`, `lib/use-sensei-call.ts`, `lib/device-speech.ts`, `lib/ai.ts`, `lib/ai-privacy.ts`. AI suhbatdosh (Suhbat tabi) 2026-12-04 da koddan butunlay olib tashlangan, ikkinchi tab yana **Lug'at**. Server AI o'zgarmadi | `FEATURES.ai = true` |

### Ovoz va rasm yuklash (2026-12-04, beta)

- **So'z ovozi** endi telefonning o'zida, Supertonic 3 bilan yaratiladi (ovoz F1, tezlik 0.9): so'z kartasi, so'z sahifasi, birinchi dars, kana jadvali.
  `lib/pronunciation.ts` → `lib/supertonic/speak.ts` (`wordSpeechFile`, oxirgi 60 ta so'z keshda). Model ishlamaydigan joyda (Expo Go, web) server ovozi ishlatiladi.
- **Rasm yuklash** (profil rasmi, banner, kartochka rasmi): rasm yuborishdan oldin telefonda kichraytiriladi (`lib/image-upload.ts`,
  `expo-image-manipulator`): avatar 1024 px, banner 2048 px, kartochka 1280 px; JPEG (shaffof bo'lsa PNG). HEIC va 48 MP rasmlar ham ishlaydi.
  Yuklash uchun vaqt 20 s → 60 s, internet uzilsa bir marta qayta uriniladi.

### 3-yozuv: "Tez orada" va "Beta" (Apple 2.1, 2.2, 2.3)

Apple qoidalari (2026-11-06 da qayta tekshirildi):
- **2.1(a)** — yuborilgan ilova yakuniy bo'lishi kerak, "placeholder" matn va vaqtinchalik kontent olib tashlanadi.
- **2.2** — demo, beta va sinov versiyalari App Store'ga emas, TestFlight'ga.
- **2.3 / 2.3.1(a)** — tavsif va skrinshotlar ilovada bor narsani ko'rsatadi; yo'q xizmatni reklama qilish rad etish sababi.
- **2.5.19** — yashirin, "uxlab yotgan" funksiyalar bo'lmasin; funksiyalar foydalanuvchi va Review'ga aniq ko'rinsin.

Qoidalarda "tez orada" so'zi alohida taqiqlanmagan, lekin amalda rad etiladi: bosilsa ishlamaydigan karta yoki tugma,
"tez orada" ekrani, qulflangan "tayyor emas" funksiya — bularning hammasi tugallanmagan ilova hisoblanadi.
**Mumkin:** ishlaydigan funksiyalar; App Store'dagi "What's New" matnida faqat shu versiyadagi yangiliklar.
**Mumkin emas:** ilovada yoki tavsifda hali yo'q funksiyani e'lon qilish (karta, tugma, "tez orada" yozuvi, bo'sh bo'lim).

| Joy | Nima edi | Nima qilindi | Qaytarish |
| --- | --- | --- | --- |
| Suhbat tabi → "Yana imkoniyatlar" | Rolli o'yin, Kunlik mavzu, Talaffuz murabbiyi — "Tez orada" kartalari va `/coming-soon` ekrani | Bo'lim va sahifa yashirildi (`Stack.Protected`) | `FEATURES.comingSoon = true` |
| O'yinlar → Kosmik otishma | Oddiy foydalanuvchiga "Tez orada", adminga "Admin sinovi" | Hamma ro'yxatlardan olib tashlandi (O'yinlar tabi, mavzu ichidagi o'yinlar), havola bilan ochilsa "O'yin topilmadi" | `FEATURES.kosmik = true` |
| Sensei AI ekrani | "KITSUGO · VOICE BETA" | "KITSUGO · OVOZLI SUHBAT" | — |
| JLPT | N4–N1 bo'sh, bosilsa "Bu daraja uchun testlar tez orada qo'shiladi" | Faqat testi bor darajalar ko'rsatiladi (hozir N5). Bitta daraja bo'lsa tugmalar o'rniga "JLPT N5" sarlavhasi. Server yangi daraja qo'shsa o'zi chiqadi | — (avtomatik) |
| Mavzu menyusi (o'z mavzusi) | O'chirilgan "Report — soon" bandi | Olib tashlandi | Kerak bo'lsa qayta yoziladi |
| Bosh sahifa tanishtiruvi | "N5–N1 sinovlarini tanlab…" | "Rasmiy imtihon uslubidagi sinovlarni yechib, JLPT'ga tayyorlaning." | — |
| Premium sahifasi (yashirin) | "Kosmik otishma ham — tez orada", JLPT "Tez orada" | Matn tuzatildi | — |

Yashirilgan sahifalardagi yozuvlar (video kurs tarifi, `/coming-soon`, Premium) ilovadan ochilmaydi.

### Hamjamiyat xavfsizligi — Apple 1.2 (2026-11-06)

Bu yashirish emas, qo'shilgan funksiya. Apple 1.2 foydalanuvchi kontenti bor ilovadan quyidagilarni talab qiladi:
filtr, shikoyat, bloklash va aloqa ma'lumoti. Shikoyat avvaldan bor edi, qolgan uchtasi qo'shildi.
Foydalanuvchi bloklashni qoldirishga qaror qildi.

- **Bloklash.** Baza: `UserBlock` (`user_blocks`, migratsiya `20261106120000_user_blocks`). Server: `services/block.service.ts`,
  `/api/community/blocks`, `POST|DELETE /api/community/users/:username/block`. Bloklangan odam bloklovchiga ko'rinmaydi:
  mualliflar ro'yxati va "mashhur"lar (`community.service.ts`), profil (faqat "bloklangan" ko'rinadi va blokdan chiqarish tugmasi),
  mavzu ko'rinishi (403), reyting (`game.service.ts`, `/api/leaderboard` endi `optionalAuth`). Bloklangan odamga hech narsa bildirilmaydi.
  Ilova: `lib/blocks.ts`, `report-sheet.tsx` (⋯ menyu: "Shikoyat qilish" va "@user'ni bloklash"), `community-user`, `community-book`,
  `community-topic` ("Muallifni bloklash"), yangi `blocked-users.tsx` sahifasi (Profil → Bloklanganlar).
- **So'kinish filtri.** `lib/moderation.ts` (+ test). Tekshiriladigan matnlar: username (ro'yxatdan o'tish, login tanlash), ommaviy
  kitob nomi va tavsifi, ommaviy mavzu nomi va tavsifi, ommaviy mavzudagi kartochkalar (yaratish, tahrirlash, ommaga ochishda
  hamma kartochkalar). Nomaqbul so'z bo'lsa 400 qaytadi, so'zning o'zi xabarda ko'rsatilmaydi. Admin qo'shimcha so'zlarni
  Sozlamalar → `moderation_words` maydoniga vergul bilan yozadi, deploy kerak emas.
- **Aloqa.** Profilda "Yordam: kazokiken@gmail.com" qatori qo'shildi (edujp.uz/support.html'dagi manzil).
- **Production:** 2026-11-06 13:24 UTC, release `kitsugo-20261106T132131089Z`, zaxira `/var/backups/vocabjp/kitsugo-promotion-20261106T132446403Z`.
- **⋯ menyu ko'rinishi (2026-11-07).** Profil va kitobdagi ⋯ endi mavzudagidek o'ng tepada kichik oynacha bo'lib ochiladi
  (`report-sheet.tsx`, tugma o'rni `measureInWindow` bilan o'lchanadi).

### Yashirin bo'limlar build'dan chiqarildi — Apple 2.5.19 (2026-11-09)

Apple 16-oktabr 2026'da 2.5.19 qoidasini qo'shdi: binarda "yashirin, uxlab yotgan yoki hujjatlanmagan" funksiya
bo'lmasligi kerak. Shuning uchun `features.ts`da o'chirilgan bo'limlar endi faqat yashirilmaydi, **bundle'ga umuman kirmaydi**.
Kompyuterdagi fayllar o'z joyida qoladi.

- **`apps/expo-preview/metro.config.js`** — `FEATURE_FILES` ro'yxati. Metro `features.ts`ni o'qiydi va qaysi flag `false` bo'lsa,
  o'sha bo'limning fayllarini `resolver.blockList`ga qo'shadi:
  - `studyMap`: `(tabs)/lessons.tsx`, `components/study-map-art.tsx`, `lib/study-map.ts`
  - `premium`: `premium.tsx`, `premium-plan-sheet`, `apple-premium-store`, `play-premium-sheet*`, `lib/apple-purchase-queue.ts`
  - `comingSoon`: `coming-soon.tsx`
- **`_layout.tsx`** va **`(tabs)/_layout.tsx`** — o'chirilgan ekranlar `Stack.Protected` o'rniga `{FEATURES.x ? <Stack.Screen/> : null}`
  bilan e'lon qilinadi, chunki fayli bo'lmagan ekran nomi ogohlantirish beradi.
- **Tekshirildi:** `npx expo export --platform ios` — bundle yig'ildi; "video-course.tsx", "premium.tsx", "lessons.tsx",
  "coming-soon.tsx", Premium/tarif/xarid matnlari bundle'da yo'q; "blocked-users", "chat", "games" bor.
- **Qaytarish:** flag'ni `true` qiling. Metro ro'yxatni o'zi olib tashlaydi, Metro'ni qayta ishga tushiring (`--clear`).
  Yangi kurs fayli qo'shilsa, uni `FEATURE_FILES`ga ham yozing.
- **Build:** EAS iOS `production-ios`, 1.0.3 (build 18), 2026-11-09, auto-submit → App Store Connect / TestFlight.
  Build: https://expo.dev/accounts/edujp/projects/vocabjp-preview/builds/1100f2c6-090a-4084-ae05-c27d33fad942

### Huquqiy matnlar — 1.0.3 uchun (2026-11-07)

Kelajakda Premium qaytadi, shuning uchun matnlar "hozircha bepul, keyin Premium bo'lishi mumkin" deb yozildi.
Saytdagi to'lov usuli (chek, admin tasdig'i) ilova ochadigan sahifalardan olib tashlandi (Apple 3.1.1).

- **`apps/frontend/public/terms.html`** — sana 7-noyabr. 1-band: video darslar "hozircha saytda". 2-band: 18+ faqat saytda.
  3-band: "nomaqbul kontentga toqat yo'q", avtomatik filtr, shikoyat 24 soatda ko'riladi, bloklash va Profil → Bloklanganlar (Apple 1.2).
  4-band "Narx va kelajakdagi Premium": hozir hammasi bepul + limitlar; Premium kelsa narx oldindan ko'rsatiladi;
  ilovada xarid faqat App Store / Google Play; eski faol Premium muddatigacha amal qiladi. 5-band (pul qaytarish) o'zgarmadi.
  6-band: "AI inson emas", AI javobidan shikoyat.
- **`privacy.html`** — sana 7-noyabr. Yangi: bloklash ro'yxati, xato hisoboti, nomaqbul so'z filtri.
  AI ovozi: odatda telefonning o'zida (Supertonic), bo'lmasa Google/Microsoft. 18+ va video "saytda".
- **`support.html`** — yangi bo'limlar: "Narx va limitlar" (iPhone'da xarid yo'q), "Shikoyat qilish va bloklash".
  Premium tiklash "ilgari Android'da xarid qilgan bo'lsangiz" deb aniqlashtirildi.
- **Ilova `ai-terms.tsx`** — `FEATURES.adultAi` o'chiq bo'lsa server matni o'rniga ilovaning o'z matni (`APP_TERMS`,
  18+ siz, "Beta" siz, kunlik limit) ko'rsatiladi. Qaytarish: flag yoqilsa server matni avtomatik qaytadi.
- **Ilova `lib/ai-privacy.ts`** — ruxsat oynasida ovoz telefonning o'zida yaratilishi aniq yozildi.
- **Server `ai/config.ts`** — "6. Beta xizmat" → "6. AI cheklovlari" (web uchun; `TERMS_VERSION` o'zgarmadi, qayta rozilik so'ralmaydi).
- **Admin panel izohlari** (`admin/config/page.tsx`): "Bepul — kunlik o'yin" standart = cheksiz (avval "5" deb noto'g'ri yozilgan edi);
  "Bepul — kunlik AI javob" standart = 0 (AI yopiq), 1.0.3 uchun 12. Diqqat: bo'sh maydon yoki "cheksiz" AI'ni cheklovsiz qiladi.
- **Ilovada qolgan 2 ta Premium yozuvi (2026-11-07):** `my-book/[id].tsx` — "Ulashish Premium hisobda mavjud" har doim
  ko'rinardi, endi `FEATURES.premium` o'chiq bo'lsa "Boshqa foydalanuvchilar kitobni ko'ra va saqlay oladi".
  `jlpt-test/[id].tsx` — 402 holatidagi tugma "Premium bilan ochish" o'rniga "Batafsil".
- **Production:** 2026-11-07 08:31 UTC, release `kitsugo-20261107T082711704Z`, zaxira `/var/backups/vocabjp/kitsugo-promotion-20261107T083102335Z`.
  Live tekshirildi: terms/privacy/support sahifalarida yangi matn bor.

### "Tekin davr" (server, `free_launch`)

Premium yashirilgani uchun ilgari Premium bo'lgan funksiyalarni server ham ochishi kerak. Admin panel →
**Sozlamalar** → **Tekin davr** tugmasi (`free_launch` = `on`). Yoqilganda hammaga (ilova va sayt) bepul:
Blok jumboq, JLPT sinovlari, kartochkaga rasm qo'yish, profil rasmi va muqovasi, mavzularni ulashish.
Limit xabarlaridan "Premium bilan…" taklifi olib tashlanadi.

O'zgarmaydi: bepul limitlar (3 mavzu, mavzuda 50 so'z, 500 saqlangan so'z, kuniga 50 talaffuz —
admin paneldan o'zgartiriladi) va AI (hozircha faqat Premium; keyingi qadamda kuniga 5 daqiqa bo'ladi).
Premium sotib olganlar o'z huquqlarini saqlaydi.

Backend fayllari: `services/free-launch.service.ts` (+ `free-launch.test.ts`), `entitlement.service.ts`
(`featuresOpen`, ulashish, limit matnlari), `premium.middleware.ts` (JLPT, rasm yuklash),
`game-access.service.ts`, `library.service.ts`, `profile.routes.ts` (`designOpen`), `profile-image.service.ts`,
`admin.service.ts` (kesh tozalash). Web: `frontend/app/admin/config/page.tsx` (tugma paneli).

**Production:** 2026-11-06 12:15 UTC da `kitsugo-20261106T121049470Z` release'i ishga tushirildi (baza zaxirasi
`/var/backups/vocabjp/kitsugo-promotion-20261106T121520912Z`, oldingi release `kitsugo-20261106T094506424Z`).
Shu zahoti `free_launch = on` yoqildi. Bazada `limit_*` sozlamalari yo'q edi, ya'ni kod standartlari ishlaydi.

**Muhim:** backend production'ga deploy qilinmaguncha va tugma yoqilmaguncha 1.0.3 ilovada bu funksiyalar
yopiq qoladi (ilova ularni "hozircha mavjud emas" deb ko'rsatadi). 1.0.3 ishlatilayotgan paytda tugmani o'chirmang.

### AI — bepul, kunlik javob limiti bilan (2026-11-06)

Foydalanuvchi qarori: AI yashirilmaydi, bepul bo'ladi, kunlik limit **javoblar soni** bilan (5 daqiqa ≈ 12 javob).
18+ hazil rejimi **faqat ilovada yopiladi** (`FEATURES.adultAi = false`): saytda ishlayveradi, server `adultMode` yoqiq qoladi.

- Server: `ai/access.ts` — AI'ga kirish endi "Bepul — kunlik AI xabar" (`limit_free_dailyAiMessages`) ga bog'liq:
  `0` — AI faqat Premium (eski holat), raqam — kuniga shuncha javob bilan bepul, bo'sh/"cheksiz" — limitsiz.
  `ai/service.ts`, `ai/live.ts` — limit xabari: "Bugungi AI suhbat limiti tugadi (N ta javob). Ertaga yangilanadi."
- Ilova: `lib/premium.ts` → `aiOpen()`, `premium-sheet.tsx` (AI qulfi shu limitga qaraydi), `chat.tsx`
  ("Bugun yana N ta javob olishingiz mumkin"), `companions.tsx`, `companion-favorites.tsx`,
  `companion-topic-card.tsx` (yopiq bo'lsa "Premium" emas, "Yopiq").
- Ilovada 18+: `chat.tsx` (18+ tugmasi, rozilik oynasi, "roziligini bekor qilish" havolasi; yangi suhbat doim oddiy), `ai-terms.tsx` (sarlavha "AI shartlari").
- Production (2026-11-06 12:33 UTC, release `kitsugo-20261106T122332197Z`, zaxira `/var/backups/vocabjp/kitsugo-promotion-20261106T123331107Z`): `limit_free_dailyAiMessages = 12`. `adultMode` o'zgartirilmadi (yoqiq).
- Qaytarish: admin panelda "Bepul — kunlik AI xabar" = 0 (AI yana faqat Premium); ilovada 18+ uchun `FEATURES.adultAi = true`.
- Eslatma: AI shartlari matni serverdan keladi va unda 18+ bo'limlari bor; ilovada ham shu matn ko'rinadi.

Qo'shimcha: bosh sahifadagi kartalar endi ekran kengligiga qarab teng o'lchanadi (qatorda 4 ta),
karta soni 4 ga bo'linmasa ham oxirgi qatordagilar cho'zilib ketmaydi. Backend va web sayt o'zgarmadi:
kurs serverda ishlayveradi, faqat ilovada ko'rinmaydi.
