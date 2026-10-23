# EduJP — to'liq tekshiruv (2026-10-16)

Tekshirildi: backend, web (`apps/frontend`), Expo ilova (`apps/expo-preview`), production sayt `edujp.uz` (mehmon sifatida) va Expo web (`localhost:8081`). Kodga hech qanday o'zgartirish kiritilmadi.

**Qanday tekshirildi:** TypeScript (3 ta loyiha), backend testlari, oldingi auditlardagi (2026-10-05 va 10-07) xatolarning hozirgi holati, production API orqali kontent va lug'at, brauzerda telefon o'lchamida sahifalar.
**Tekshirilmadi:** hisobga kirib ichki ekranlar (production paroli kiritilmaydi), haqiqiy telefon, to'lov, push.

Belgilar: 🔴 jiddiy · 🟠 o'rtacha · 🟡 kichik

---

## 1. Avtomatik tekshiruvlar natijasi

| Tekshiruv | Natija |
|---|---|
| Backend `tsc` | ✅ xatosiz |
| Web `tsc` | ✅ xatosiz |
| Expo `tsc` | ✅ xatosiz |
| Backend testlari | 197 o'tdi, **2 ta yiqildi**, 2 ta fayl lokal baza yo'qligi sababli ishlamadi |

Yiqilgan testlar:
- 🟠 [answerCheck.test.ts:106](apps/backend/src/utils/answerCheck.test.ts:106) — o'chirilgan `apps/mobile/src/utils/answerCheck.ts` faylini qidiradi. Expo'dagi `answer-check.ts` hech qanday test bilan himoyalanmagan. (5-oktabrdan beri ochiq.)
- 🟡 [course/service.test.ts:40](apps/backend/src/course/service.test.ts:40) — kodga qoralama arxivi qo'shilgan, test esa eski: `findFirst` mock qilinmagan.

---

## 2. 🔴 Eng jiddiy: ish saqlanmagan

- **Oxirgi commit 2026-08-15.** 428 ta fayl o'zgargan yoki yangi, shu jumladan **butun Expo ilovasi** (`apps/expo-preview` umuman git'da yo'q), kurs platformasi, Sensei AI, 21 ta yangi migratsiya. Disk buzilsa, 2 oylik ish yo'qoladi. (5-oktabrdagi "Bosqich 0" hali bajarilmagan.)
- `git add .` qilinsa keraksiz narsalar ham kirib ketadi: `jprq.exe`, `.pnpm-store/`, `apps/frontend/.next-audit-20261016/` `.gitignore`da yo'q. (`keystore.jks`, `.env`, `credentials.json`, `.aab` to'g'ri yashirilgan ✅)
- CI yo'q (`.github` yo'q). Web va Expo'da birorta ham test yo'q.

---

## 3. Va'da ≠ haqiqat (foydalanuvchi ko'radigan nomuvofiqliklar)

| # | Qayerda | Va'da | Haqiqat |
|---|---|---|---|
| 🔴 1 | Premium sahifasi, JLPT | "Faqat Premium — JLPT sinov imtihonlari (N5–N1)" | Production API: **5 ta darajaning hammasida 0 ta test** (`/api/jlpt/levels/N5` → `tests: []`). JLPT sahifasi "Namuna ko'rinish" deb soxta sonlarni ko'rsatadi (30 test, 24, 18...). Pul to'lagan odam hech narsa ololmaydi. |
| 🔴 2 | Landing, "10 000+ so'z" | 11 127 ta so'z | **Faqat 6 362 tasi noyob.** 4 765 ta yozuv (43%) takror: 解明 26 marta, 薄い 15, 拾う 13, 曲がる 12 marta... (§4) |
| 🔴 3 | [Landing:448](apps/frontend/components/landing/LandingPage.tsx:448), [Premium:567](apps/frontend/app/premium/page.tsx:567) | "Yaponcha yozishmalar", "Matnli suhbat", "saqlagan so'zlaringiz suhbatga o'zi qo'shiladi" | Web va Expo'da AI **faqat ovozli**, matn yozish joyi yo'q. AI promptida saqlangan so'zlar umuman ishlatilmaydi. |
| 🟠 4 | Premium: "o'zbekcha izoh bilan xatolarni ko'rsatadi" | | Prompt asosan yaponcha javob beradi, o'zbekcha faqat hazil so'zlari aralashadi. |
| 🟠 5 | Landing "JLPT N5 → N1: so'zlar darajalarga ajratilgan", ~800/1500/3750... so'z | | Backend'da lug'atni JLPT darajasi bo'yicha filtrlash yo'q (`jlptLevel` ustuni bor, lekin ro'yxat so'rovida ishlatilmaydi). |
| 🟠 6 | O'yinlar soni | Landing: "6 o'yin rejimi"; Premium: "Yetti xil o'yin" | Aslida 7 ta (Flashcard landingda tilga olinmagan). Landing'da [Bloklar = "Bo'g'inlardan so'z yig'ish"](apps/frontend/components/landing/LandingPage.tsx:580) — bu noto'g'ri, aslida blok-jumboq o'yini. |
| 🟠 7 | Kosmik otishma (Shooter) | Landing va webda hamma uchun ochiq | Expo'da [faqat admin uchun](apps/expo-preview/src/lib/games.ts:4) ("Admin sinovi"). |
| 🟠 8 | [Landing:776](apps/frontend/components/landing/LandingPage.tsx:776): "Hisobingizni istalgan vaqtda o'chirib tashlashingiz mumkin" | | O'chirish faqat **email so'rovi** orqali, qo'lda. Ilovada tugma yo'q. |
| 🟠 9 | [Expo kirish ekrani](apps/expo-preview/src/components/auth-entry.tsx:155): "Bir vaqtda bitta qurilma ishlaydi, avvalgisidan chiqiladi" | | Bu faqat `AUTH_SINGLE_SESSION_ENABLED=true` bo'lsa ishlaydi, standart qiymat `false`. Production'dagi qiymatni tekshiring. Web'da bu ogohlantirish yo'q. |
| 🟡 10 | Brend nomi | Sayt "EduJP" | Brauzer sarlavhasi, meta va mualliflar [hali "VocabJP"](apps/frontend/app/layout.tsx:12). Expo slug `vocabjp-preview`, papka nomi `expo-preview`. |

---

## 4. Ma'lumotlar (kontent) sifati

- 🔴 **Lug'atda 43% takror** (yuqorida). Bir so'z 10–26 marta turli tarjimalar bilan chiqadi. Qidiruv natijalari, o'yinlar va SRS'ni iflos qiladi.
- 🟠 Xato tarjimalar bor: masalan 磨く — "**tishlamoq**, tozalab yaltiratmoq" (to'g'risi "tish yuvmoq", "tishlamoq" butunlay boshqa ma'no).
- 🟠 **Qidiruv aniqlik bo'yicha tartiblamaydi:** "みず" → birinchi 蚯蚓 (chuvalchang), 水 emas; "水" → birinchi 月・水・金.
- 🟠 **Romaji qidiruv yo'q:** "taberu" → 0 natija; "mizu" → "sutemizuvchilar" (ma'nodagi harflar mos kelgani uchun).
- 🟡 Faqat 1 043 ta so'zda (9%) rasm bor.
- 🟡 Mehmonga lug'atda faqat 3 ta namuna so'z ko'rsatiladi.

---

## 5. Server xatolari — oddiy tilda ✅ hammasi tuzatildi (2026-10-19, lokal)

Bu xatolarni foydalanuvchi o'zi ko'rmaydi, ular ilovaning "orqa tomonida". Har birida: **nima bo'lardi** va **endi nima bo'ladi**.

| # | Muammo (oddiy tilda) | Endi |
|---|---|---|
| ✅ B01 | **Chiqib ketgan odamning eski "kirish kaliti" yana ishlab qolardi.** Ilova sizni eslab qolish uchun telefonga kalit saqlaydi. Server eski kalitlarni bir kundan keyin o'z ro'yxatidan o'chiradi, lekin ro'yxatda yo'q kalitni ham "eski bo'lsa kerak" deb qabul qilardi. Kimdir eski kalitni o'g'irlagan bo'lsa, u bilan hisobga kira olardi. | Ro'yxatda yo'q kalit endi rad etiladi. |
| ✅ B02 | **Chiqib ketgandan keyin 1 daqiqa davomida eski kalit ishlardi.** Ikki oyna bir vaqtda kalit yangilasa, biri chiqib ketmasligi uchun 1 daqiqalik imtiyoz bor. Bu imtiyoz "chiqish" va "parolni almashtirish"da ham ishlardi. | Bu imtiyoz faqat bir vaqtda yangilashda qoldi. Chiqqan va parolini almashtirgan odamning eski kaliti darhol ishlamay qoladi. |
| ✅ B04 | **Birovning yopiq mavzusidagi so'zlar boshqalarga o'tib qolardi.** Ommaviy kitob ichida muallifning yopiq mavzusi bo'lsa, kitobni saqlagan odamga o'sha yopiq so'zlar ham saqlanar va o'yinlarga tushardi. | Faqat ochiq mavzulardagi so'zlar saqlanadi va o'yinga tushadi. |
| ✅ B05 | **JLPT'da vaqt tugagandan keyin ham javob qabul qilinardi.** Imtihonni kech yakunlasa, oxirgi so'rov bilan kelgan javoblar ham hisoblanib, ball va tanga berilardi. | Vaqt tugagach yuborilgan javoblar hisoblanmaydi, faqat vaqtida saqlanganlari qoladi. |
| ✅ B06 | **JLPT'da avtosaqlash va "Yakunlash" bir paytda kelsa, natija buzilardi.** Kechikkan avtosaqlash allaqachon baholangan imtihondagi javobni almashtirib, ball bilan tahlil bir-biriga mos kelmay qolardi. | Ikkalasi navbat bilan ishlaydi. Imtihon yakunlangach kelgan avtosaqlash hech narsa yozmaydi. |
| ✅ B09 | **Reytingdagi o'rinlar ko'rsatilgan ballga mos kelmasdi.** Ro'yxat "avval tanga, keyin XP" tartibida edi, ball esa "tanga + 2×XP" deb ko'rsatilardi. | Ro'yxat ko'rsatilgan ball bo'yicha tartiblanadi. Haftalik liga ham shu ball bilan hisoblaydi. |
| ✅ B13 | **"Perfectionist" nishonini (10 marta 100%) hech kim ololmasdi.** Kod faqat "1 marta 100%" nishonini tekshirardi. | 100% bilan tugagan o'yinlar sanaladi, 10-sida nishon beriladi. |
| ✅ B15 | **Noto'g'ri ma'lumot yuborilganda server "ichki xato" derdi.** Masalan, bo'sh nom yuborilsa, "ichimda nimadir buzildi" (500) javobi kelardi. | "Nom kiritilishi shart" kabi aniq xabar (400) qaytadi. |
| ✅ | **So'zni saqlash sekin edi.** So'z bir nechta mavzuda bo'lsa, server ularni birin-ketin tekshirardi. | Hammasi bir vaqtda tekshiriladi. |

**Tekshirildi:** backend typecheck xatosiz; 258 ta test o'tdi, shulardan 6 tasi yangi (kalitlar uchun 3 ta, JLPT uchun 2 ta, 400 xabari uchun 1 ta), kitob testi esa endi yopiq mavzuni ham tekshiradi. Yo'l-yo'lakay oldin yiqilib turgan 2 ta test ham tuzatildi (kurs qoralamasi, javob tekshiruvchi nusxalari). Lokal bazasiz ishlamaydigan 2 ta test to'plami tekshirilmadi.
**Hali qilinmagan:** bu o'zgarishlar faqat kompyuterda. Production'da ishlashi uchun backend deploy kerak.

✅ **Tuzatilganlari:** B16 (Gemini kaliti yo'q bo'lsa kvota sarflanmaydi), web MIXED `roundIndex` (CL-C01), Expo sessiya tugashi (CL-M01).

---

## 6. Ochiq qolgan ishlar — holati (2026-10-19, lokal)

| # | Nima edi | Endi |
|---|---|---|
| ✅ 1 | **Parolni tiklash yo'q edi.** | **Email bilan kirish va ro'yxatdan o'tish butunlay olib tashlandi** (web va Expo). Qolgan yo'llar: Telegram (telefon), Google, Apple (faqat iPhone). Telefon hisobi parolini unutsa: kirish oynasida **"Parolni unutdingizmi?"** → Telegram bot raqamni tasdiqlaydi → yangi parol yoziladi → ilova o'zi kiradi, boshqa qurilmalardan chiqariladi. Parolni faqat hisob ochilgan Telegram akkaunti tiklay oladi. Bot matnlari qisqa va sodda qilib qayta yozildi. Pastda kichik **"Login bilan kirish"** qoldi — admin, kurs xodimlari va Play/App Store tekshiruvchilari uchun. Eski 14 ta email hisob serverda qoladi, lekin email bilan kira olmaydi. |
| ✅ 2 | **Hisobni o'chirish faqat email so'rovi orqali edi.** | Web profilda va Expo'da **"Hisobni o'chirish"** bor: foydalanuvchi **o'chirishga roziman** deb yozadi va tasdiqlaydi, hisob darhol o'chadi. Parol so'ralmaydi. Admin o'zini o'chira olmaydi. Apple hisobi bog'langan bo'lsa, Apple ruxsati ham bekor qilinadi. **To'lov yozuvlari endi o'chmaydi** (hisobga bog'lanmagan holda saqlanadi). "Hisobni o'chirish" va maxfiylik sahifalari shunga moslandi. |
| ✅ 3 | **iPhone'da Telegram orqali to'lov narxi bilan ko'rinardi** (Apple rad etardi). | iPhone'da narx ham, sotib olish tugmasi ham, "qayerdan olish" ko'rsatmasi ham yo'q. Faqat: *"Premium'ni ilova ichida sotib olib bo'lmaydi. Buning noqulayligini bilamiz."* (Spotify uslubi). Android — Google Play, web — Telegram, avvalgidek. ⚠️ Eslatma: Apple qoidasi (3.1.3) bo'yicha ilova Premium'ni boshqa joyda sotsa-yu, ilova ichida umuman sotmasa, tekshiruvchi buni so'rashi mumkin. |
| ⏳ 4 | JLPT bo'sh | Egasi testlarni qo'shadi. |
| ⏳ 5 | Video kurs yopiq | Interfeysi tayyorlanmoqda. |
| ✅ 6 | Apple bilan kirish qulf bilan ko'rinardi | Tekshirildi: iPhone'da ochiq (qurilma qo'llasa), Android va web'da umuman ko'rinmaydi. |
| ✅ 7 | SEO (Google'da topilish) | Bajarildi — pastda "6.7 — Qidiruv tizimlari" bo'limiga qarang. |
| ⏳ — | Web o'yinlarida "Dual jangi", "Kanji poygasi" "tez orada" | O'zgartirilmadi. |

**Production'ga chiqarishda tartib muhim:** avval bazaga yangi migratsiya (`20261019090000_password_reset_and_kept_payments`), keyin backend (bot ham shu jarayonda qayta ishga tushadi), keyin web. Expo o'zgarishlari telefonga yangi build bilan tushadi.

---

## 7. Web va Expo o'rtasidagi farqlar

| Imkoniyat | Web | Expo |
|---|---|---|
| Mehmon rejimi (kirmasdan ko'rish) | ✅ landing, lug'at, premium | ❌ darhol kirish talab qilinadi |
| Kosmik otishma | ✅ hammaga | 🔒 faqat admin |
| Hisobni o'chirish | footer'da statik HTML | profil → email so'rovi |
| Parolni o'zgartirish | profil ichida | alohida ekran |
| Premium sotib olish | Telegram bot | Google Play Billing |
| JLPT | bo'lim + to'liq imtihon + set | test va tahlil ekrani |
| Admin panel | to'liq | faqat profil GIF |
| O'quv rejasi, eslatmalar, kurs eslatmalari | — | ✅ (`study-plan`, `study-notes`, `course-reminders`) |
| "Bitta qurilma" ogohlantirishi | yo'q | bor |

Bular hammasi xato emas (to'lov usuli farqi to'g'ri), lekin **Shooter, mehmon rejimi va hisobni o'chirish** bir xil qilinishi kerak.

---

## 8. Kod sifati va texnik qarz — holati (2026-10-19, lokal)

| # | Nima edi | Endi |
|---|---|---|
| ✅ 1 | Web'da 7 ta faylda `http://localhost:4000/api` zaxira manzili | Hammasi bitta umumiy manzilga (`API_BASE_URL`, `lib/api.ts`) o'tkazildi. Standart qiymat endi `/api` — sayt o'z serveriga murojaat qiladi. Ikki faylda bu o'zgaruvchi umuman ishlatilmasdi, olib tashlandi. |
| 💬 2 | Expo kodida juda uzun qatorlar | **Xato bermaydi.** Telefon kodni qator uzunligiga qaramay bir xil o'qiydi. Muammo faqat odam uchun: o'qish, tekshirish va o'zgarishlarni solishtirish qiyin, shuning uchun xato yashirinib qolishi oson. Tuzatish uchun kodni formatlash vositasi (Prettier) bilan bir marta tartiblash kifoya. Bu ko'p faylga tegadi, shuning uchun alohida ish sifatida qilinadi. |
| ✅ 3 | Expo `rawRequest` tashqi `signal`ni e'tiborsiz qoldirardi | **Oddiy tilda:** ilova serverdan nimadir so'raganda, foydalanuvchi o'sha ekrandan chiqib ketsa, so'rovni "bekor qil" deyish imkoni bo'lishi kerak. Ilovaning so'rov yuboruvchi qismi bu buyruqni eshitmasdi. Hozir hech bir ekran bu buyruqni ishlatmaydi, shuning uchun ko'rinadigan xato yo'q edi. Lekin kelajakda ishlatilsa, jim ishlamay qolardi. Tuzatildi: endi bekor qilish ishlaydi (`apps/expo-preview/src/lib/api.ts`). Telefonga yangi build bilan tushadi. |
| ✅ 4 | `mixedPlan.legacy.ts`, `.v2.ts`, `.v3.ts` | O'chirildi. Ular faqat eski versiyada boshlangan, tugatilmagan "Aralash" o'yinni baholash uchun saqlangan edi. Bunday o'yin 30 daqiqada eskiradi; production bazada bittasi ham yo'qligi tekshirildi (0 ta). |
| ✅ 5 | Ildiz va `docs/`da 30+ tahlil hujjati | 32 ta fayl **`tahlillar/`** papkasiga yig'ildi; ichidagi `README.md` qaysi fayl nima haqida ekanini ko'rsatadi. `docs/`da faqat qo'llanmalar qoldi. Ildizda faqat `README.md` va shu hisobot qoldi. Keraksizlarini egasi qo'lda o'chiradi. |
| ✅ 6 | Mehmon sahifasida konsolda 401 xatosi | **Oddiy tilda:** sayt ochilganda "bu brauzer kirganmi?" deb serverdan so'raydi. Mehmon uchun javob "yo'q" — bu xato emas, lekin server uni xato (401) sifatida qaytarardi va brauzer konsolida qizil qator chiqardi. Endi web ilovaning bu so'roviga server tinchgina "sessiya yo'q" deb javob beradi. Boshqa holatlarda 401 avvalgidek qoladi. Test qo'shildi. |

**Yangi topilma (qaror kerak):** talaffuz (TTS) so'rovlari web'da ham, Expo'da ham hisobsiz (tokensiz) yuboriladi. Shuning uchun Premium sahifasida yozilgan bepul tarifdagi "kuniga 50 ta talaffuz" chegarasi hech qachon ishlamaydi — hamma cheksiz eshitadi. Ikki yo'l bor: chegarani yoqish (so'rovga token qo'shish) yoki Premium sahifasidan bu qatorni olib tashlash.

---

## 9. Ikkinchi, chuqurroq tekshiruv (o'sha kun)

Usul: klientlardagi barcha API chaqiruvlari backend marshrutlari bilan solishtirildi (188 ta marshrut), keyin inglizcha matnlar, maxfiy kalitlar, huquqiy sahifalar, do'kon talablari va production URL'lari tekshirildi.

### 9.1–9.3 — holati (2026-10-19, lokal, serverga 9-bo'lim tugagach yuklanadi)

**9.1 Backend'da bor, ilovada yo'q**

| # | Nima | Qaror / holat |
|---|---|---|
| ⏭ 1 | Admin to'lovlar sahifasi | Kerak emas — Telegram orqali to'lov yaqin orada olib tashlanadi. (Eslatma: web admin'da `/admin/payments` sahifasi aslida bor ekan.) |
| ⏭ 2 | Foydalanuvchining to'lov tarixi | Kerak emas. |
| ⏭ 3 | Video kurs web'da | Kurs faqat ilova uchun. |
| ✅ 4 | Web'da profil rasmi | **Web profil yangilandi:** muqova (banner), uning ustiga chiqib turgan katta profil rasmi, ism, liga va Premium belgilar, 4 ta asosiy ko'rsatkich. Kamera tugmasi orqali rasm yuklash, almashtirish yoki olib tashlash mumkin. Qoidalar ilovadagidek: oddiy rasm Premium uchun, GIF admin ruxsati bilan. Bepul foydalanuvchiga "Premium bilan o'zgartirish" havolasi ko'rsatiladi. Profil rasmi endi yon panelda, yuqori menyuda va muallif sahifasida ham ko'rinadi (`components/profile/ProfileHero.tsx`, `UserAvatar.tsx`). |
| ⏭ 5 | Expo'da so'z izohi va nishonlar | Ilova uchun kerak emas. |
| ✅ 6 | `google-login-only`, `tts/voices`, `tts/dialogue` | Tekshirildi: serverning 14 kunlik nginx va 30 kunlik backend loglarida bu manzillarga **bitta ham murojaat yo'q**. Uchalasi ham o'chirildi. AI ovozi ishlatadigan ichki funksiya qoldi. |

**9.2 Inglizcha xabarlar** ✅ — backend'dagi **~70 ta inglizcha xabar** o'zbekchaga o'girildi: kirish, ro'yxatdan o'tish, "topilmadi", sessiya, limitlar va admin xabarlari. Shakl tekshiruvining (Zod) standart inglizcha xabarlari ham endi o'zbekcha (`src/lib/zodUz.ts`), masalan "Required" → "Majburiy maydon to'ldirilmagan.". Xabarsiz qolgan 3 ta limitga o'zbekcha xabar qo'shildi. Admin "Sozlamalar" sahifasidagi "Cancel/Save", "Site Configuration" va boshqa inglizcha yozuvlar ham o'zbekchalashtirildi.

**9.3 Do'kon talablari**

| # | Muammo | Holat |
|---|---|---|
| ✅ 1 | iOS: Telegram orqali narx bilan sotish | Tekshirildi: iPhone'da narx ham, xarid tugmasi ham yo'q, faqat neytral matn (6-bo'limda qilingan). |
| ✅ 2 | iOS: Apple bilan kirish | Tekshirildi: `usesAppleSignIn: true` va `expo-apple-authentication` plagini bor. Tugma kirish ekranida va profilda (hisobga ulash) chiqadi, Android/web'da ko'rinmaydi. |
| ✅ 3 | Shikoyat tizimi yo'q edi | **Qo'shildi.** Ochiq mavzu, ochiq kitob va muallif profilida **⋯ → "Shikoyat qilish"** bor (ilovada ham, web'da ham). Sabab tanlanadi (haqoratli, nomaqbul rasm, spam, xato, boshqa) va ixtiyoriy izoh yoziladi. O'z kontentiga shikoyat qilib bo'lmaydi; bitta odam bitta narsaga takror bossa, yangi shikoyat ochilmaydi, eskisi yangilanadi; soatiga 20 tagacha. **Admin panel → "Shikoyatlar"** sahifasi: yangi / hal qilingan / rad etilgan; har birida shikoyatchi, muallif, sabab, izoh, shu narsa haqidagi shikoyatlar soni ko'rinadi. Admin amallari: **"Ommadan yashirish"** (mavzu/kitob muallifda qoladi, boshqalarga ko'rinmaydi), **"Rasmlarni olib tashlash"** (profil), "Hal qilindi", "Rad etish", izoh. Yangi jadval: `content_reports` (migratsiya `20261019130000_content_reports`). 7 ta test. |
| ✅ 4 | Expo'da inglizcha "Unmatched Route" | **Oddiy tilda:** ilovada mavjud bo'lmagan sahifaga havola ochilsa (eski bildirishnoma yoki noto'g'ri havola), inglizcha texnik ekran chiqardi. Endi o'zbekcha "Sahifa topilmadi" ekrani va "Bosh sahifaga" tugmasi chiqadi (`src/app/+not-found.tsx`). |
| ⏳ 5 | Ilova sxemasi `vocabjp-preview` | O'zgartirilmadi (ichki nom — o'zgartirilsa eski havolalar va build sozlamalari buziladi). |

Qo'shimcha: Expo lint'dagi 2 ta kamchilik (6-bo'limdan qolgan apostrof va ishlatilmagan import) tuzatildi.

### 9.4–9.5 — holati (2026-10-19, lokal, serverga 9-bo'lim tugagach yuklanadi)

**9.4 Huquqiy sahifalar**

| # | Holat |
|---|---|
| ✅ 1 | **Foydalanish shartlari (ommaviy oferta)** yozildi: `/terms.html`. Unda: hisob qoidalari, kontent qoidalari va shikoyat tizimi, Premium tariflari va to'lov, AI, video va imtihon materiallarini yozib olish taqiqi, javobgarlik, O'zbekiston qonunchiligi. **Pulni qaytarish: to'langan mablag' qaytarilmaydi.** Google Play/App Store xaridlariga do'konning o'z qoidasi ham amal qilishi yozildi — buni olib tashlab bo'lmaydi. Shartlar va Maxfiylik siyosati bir-biriga havola qiladi va **birga** tasdiqlanadi. **Kirishda tasdiq:** web'da kirish va ro'yxatdan o'tish sahifalarida, ilovada kirish ekranida "Foydalanish shartlari va Maxfiylik siyosati bilan tanishdim va roziman" belgisi bor. Belgilanmasa, Google, Apple, telefon va login bilan kirish ishlamaydi. Web brauzer bir marta qabul qilinganini eslab qoladi; hujjatlar yangilanganda qayta so'raladi. Footer va ilova profilida "Foydalanish shartlari" havolasi qo'shildi. |
| ✅ 2 | **Maxfiylik siyosati yangilandi** (19-oktabr). Endi unda yoziladi: ovoz yozuvi Google Gemini'ga; AI javobi ovozga Google yoki Microsoft orqali; so'z talaffuzi Microsoft Edge TTS orqali; videolar Bunny.net'da; push xabarlar Expo orqali; AI suhbat matnlari serverda saqlanadi; 18+ rejim ixtiyoriy va yosh o'zi tasdiqlanadi; imtihonda ekran yozib olish taqiqlangan; shikoyatlar; bolalar; 14 kunlik zaxira. Barcha xizmatlar jadvalda: kim, nima uchun, nima oladi. |
| ✅ 3 | "Telegram orqali kirish" o'rniga to'g'ri yozildi: telefon raqami **Telegram bot orqali tasdiqlanadi**, parolni tiklash ham shu bot orqali. |

**9.5 Xavfsizlik**

| # | Nima edi | Endi |
|---|---|---|
| ✅ 1 | Admin "Sozlamalar" Gemini kalitini ochiq ko'rsatardi; `sensei_ai_v2`ni noto'g'ri JSON bilan saqlash AI'ni buzardi | Bu ikki sozlama umumiy sozlamalardan **olib tashlandi**: ko'rinmaydi, u yerdan o'zgartirib ham, o'chirib ham bo'lmaydi. Ular faqat "AI boshqaruvi" sahifasida boshqariladi; u yer kalitni hech qachon qaytarmaydi va sozlamani tekshirib saqlaydi. Test qo'shildi. |
| ✅ 2 | CORS istalgan ngrok manziliga ruxsat berardi | **Oddiy tilda:** CORS — server qaysi saytlarning so'rovini qabul qilishini belgilaydigan ro'yxat. Unda "har qanday ngrok sayti" bor edi, ngrok saytini esa istalgan odam ochishi mumkin. Endi production'da ngrok manzillari qabul qilinmaydi; loglarda ular 14 kun ichida bir marta ham ishlatilmagan. `localhost` qoldi: unga faqat kompyuterning o'zidan kirish mumkin, Expo'ni kompyuterda sinash uchun kerak. ⚠️ Serverdagi `FRONTEND_URL`da eski `trycloudflare.com` tunnel va 3 ta uy tarmog'i (LAN) manzili turibdi. Kerak bo'lmasa, ularni olib tashlash mumkin. |
| ✅ 3 | CSP yo'q; sahifalar 1 yillik kesh bilan berilardi | **Oddiy tilda:** (a) CSP — brauzerga "bu sahifada nimalarga ruxsat bor" degan qoida. Xavfsiz qismi qo'shildi: sahifani boshqa saytlar o'z ichiga joylay olmaydi, plaginlar o'chiq, formalar faqat o'zimizga yuboriladi (`next.config.mjs`). (b) Sahifalarga "1 yil saqlash mumkin" degan belgi qo'yilardi. Kelajakda CDN qo'yilsa, yangilanishlar 1 yil ko'rinmay qolardi. Endi sahifalar har safar tekshiriladi; JS va CSS fayllar avvalgidek 1 yil keshlanadi. Bu nginx o'zgarishi: `scripts/deploy-nginx-page-cache.cjs`, deploy paytida qo'llanadi va xato bo'lsa o'zi orqaga qaytadi. |
| ✅ 4 | Botdagi debug loglar | 6-bo'limda bot qayta yozilganda olib tashlangan; tekshirildi. |

**Qo'shimcha — Telegram bot matnlari.** Odamlar raqamni tasdiqlab, keyingi xabarni o'qimay ilovaga qaytib ketardi. Endi har qadam bitta qisqa xabar: **"1-qadam / 3"**, **"2-qadam / 3"**, **"3-qadam / 3"**, raqam tasdiqlangach esa **"⚠️ Ilovaga hali qaytmang!"** deyiladi. Login tanlashda Telegram nomingiz bitta tugma bilan taklif qilinadi (agar mos va bo'sh bo'lsa). Oxirida **"🎉 Tayyor! Hisob ochildi. Login: …"**. Parolni tiklash ham 2 qadam bo'lib qisqardi. Saytda va ilovada ham oldindan "Botda 3 qadam: raqam → login → parol. Bot «Tayyor» demaguncha qaytmang" deb yozildi.

### 9.6–9.7 — holati (2026-10-20, lokal, serverga 9-bo'lim tugagach yuklanadi)

| # | Nima edi | Endi |
|---|---|---|
| ✅ 1 | Xatolarni kuzatish yo'q edi | **O'zimizning tizim** (Sentry kabi tashqi pullik xizmatsiz). Saytda, ilovada yoki serverda xato bo'lsa, u avtomatik bazaga yoziladi. **Admin panel → "Xatolar"**: har bir xato turi bitta qatorda, necha marta va oxirgi marta qachon bo'lgani, qayerda (sahifa yoki manzil), qaysi versiyada, texnik tafsiloti bilan. "Hal qilindi" deb belgilanadi; xato yana takrorlansa, o'zi qayta ochiladi. Yig'iladiganlar: sayt sahifalaridagi xatolar, ilovadagi ishlov berilmagan xatolar va ekran yiqilishi (endi oq ekran o'rniga "Xatolik yuz berdi — Qayta urinish" chiqadi), serverdagi barcha 500 xatolar. Avval server 500 xatolari production'da hatto jurnalga ham yozilmas edi. Spam'dan himoya bor; eski yozuvlar o'zi tozalanadi (hal qilinganlar 30 kundan, qolganlari 90 kundan keyin). |
| ⏭ 2 | Email yuborish | Kerak emas — email bilan kirish olib tashlangan; kirish faqat Telegram (telefon), Google va Apple orqali. |
| ✅ 3 | Majburiy yangilanish | **Qanday ishlaydi:** admin panel → "Platforma sozlamalari"da "Android/iPhone: eng kichik versiya" bor. Muhim yangilanish do'konda chiqqandan keyin shu yerga yangi versiya raqamini yozasiz (masalan `1.0.3`). Undan eski ilova ochilganda faqat **"Yangi versiya chiqdi — yangilang"** ekrani va Google Play/App Store tugmasi chiqadi. Bo'sh qoldirilsa, hech kim majburlanmaydi. Server ishlamasa, ilova bloklanmaydi. ⚠️ Bu tekshiruvning o'zi faqat **keyingi build'dan** boshlab ishlaydi (hozirgi 1.0.2 ichida yo'q) — keyingi build'da versiyani 1.0.3 qiling. OTA (`expo-updates`) qo'shilmadi: u kodni do'konsiz yangilaydi, lekin alohida sozlash va yangi build talab qiladi — kerak bo'lsa keyin. |
| ⏭ 4 | Telefon qaydlari va o'quv rejasi faqat telefonda | Egasi: kerak emas (bu bo'limlar tugmalar to'lishi uchun qo'yilgan). |
| ✅ 5 | OG rasm, PWA manifest, apple-touch-icon | OG rasm va `apple-touch-icon` oldin qo'shilgan edi. Endi **PWA manifest** ham bor (`app/manifest.ts`, 192 va 512 piksellik ikonkalar): telefonda saytni "Bosh ekranga qo'shish" qilsangiz, u KitsuGO ikonkasi bilan alohida ilova kabi ochiladi. |
| ✅ 9.7 | `.gitignore` | **Nega kerak:** `.gitignore` — GitHub'ga yuklanmaydigan fayllar ro'yxati. Loyihada faqat kompyuterda kerak bo'ladigan katta papkalar bor: `brag-output` (216 MB, videolar), `artifacts` (102 MB, 80 MB'lik .aab build, skrinshotlar, deploy hisobotlari), `.pnpm-store`, `jprq.exe`. Ular ro'yxatda bo'lmasa, commit qilinganda GitHub'ga ketardi; GitHub 100 MB'dan katta faylni qabul qilmaydi va push buziladi. Endi ular ro'yxatga qo'shildi; fayllarning o'zi kompyuterda qoladi. |

### 9.8 Mantiq — holati (2026-10-20)

| # | Nima edi | Endi |
|---|---|---|
| ✅ 1 | Haftalik liga dushanba 00:00 **UTC**da yangilanardi (Toshkentda 05:00) | Hafta endi **dushanba 00:00 – yakshanba 23:59 Toshkent vaqti**. Liga yangilanishi ham Toshkent yarim tunida ishlaydi. Bazadagi mavjud haftalik yozuvlar migratsiya bilan 5 soatga siljitildi (`20261020100000_league_week_tashkent`), shuning uchun shu haftaning ochkolari bo'linib ketmaydi. Hafta chegarasi bitta joyda hisoblanadi (`src/utils/week.ts`), test bilan. |
| ✅ 2 | Kurs imtihoni tekshiruvi har 5 soniyada | **Oddiy tilda:** server har 5 soniyada (kuniga 17 000 marta) bazadagi barcha kurs imtihonlarini ko'zdan kechirib, vaqti tugaganini yopardi. Endi har 30 soniyada va indeks bilan — bu bazaga deyarli yuk bermaydi. O'quvchi uchun farq yo'q: imtihon tugash vaqti muddat bo'yicha aniq yoziladi, har bir so'rovda ham tekshiriladi. |
| ✅ 3 | systemd'da kurs fayllari papkasi | **Oddiy tilda:** server dasturi diskning faqat ruxsat berilgan papkalariga yoza oladi (xavfsizlik uchun). Kurs videolari va fayllari papkasi shu ro'yxatda bo'lishi kerak. Serverda tekshirildi — **bor, hammasi ishlayapti**. Faqat repodagi namuna fayl eskirgan edi, u to'g'rilandi. |

### Kunlik streak (seriya) — tuzatildi (2026-10-20)

**Muammo:** 10 kun kirmasangiz ham seriya "1" bo'lib turardi. **Sabab ikkita:**
1. Server seriyani faqat o'sha odam qayta kirganda tekshirib 0 ga tushirardi. Kirmagan odamning bazadagi qiymati "1" bo'lib qolardi va reytingda, muallif sahifasida, admin panelda shunday ko'rinardi. Production'da 8 ta shunday foydalanuvchi topildi.
2. Ilova yoki sayt fonda ochiq qolsa, qaytib kirilganda profil qayta yuklanmasdi — ekranda bir necha kun oldingi "1" turardi.

**Tuzatish:** (1) har soatda server oxirgi o'yini kechadan oldin bo'lgan barcha seriyalarni 0 ga tushiradi (Toshkent vaqti bo'yicha); (2) ilova va sayt qayta ochilganda, profil 5 daqiqadan eski bo'lsa, uni yangilaydi. Testlar qo'shildi. Eslatma: seriya o'yin tugatilganda (Test, Moslash, Yozish, Flashcard va boshqalar) oshadi; JLPT testi, AI suhbat va video dars hozircha seriyaga kirmaydi.

---

## 10. Tavsiya etilgan tartib — holati (2026-10-20)

| # | Band | Holat |
|---|---|---|
| ⏭ 1 | Git commit / GitHub push | Egasi: hozircha kerak emas. |
| ✅ 2 | Halollik (JLPT, matnlar, brend) | Egasi: hozirgi holat yaxshi. JLPT faqat haqiqiy testlar, o'yin matnlari tuzatilgan, brend KitsuGO (3-bo'lim). |
| ✅ 3 | Huquqiy | Foydalanish shartlari, pulni qaytarmaslik tartibi, yangilangan maxfiylik siyosati — 9.4 da qilingan. Qayta ko'rib chiqilib tuzatildi: **Yordam** sahifasiga "Parolni unutdim" (Telegram orqali tiklash) va "Pulni qaytarish" bo'limlari qo'shildi, eski "App Store xaridini tiklash" o'rniga Google Play yozildi; Yordam va "Hisobni o'chirish" sahifalariga Foydalanish shartlari havolasi qo'shildi. |
| ✅ 4 | Xavfsizlik B01, B02, B04, B15, Gemini kaliti | Hammasi tuzatilgan va serverda ishlayapti: B01, B02, B04, B15 — 5-bo'lim; Gemini kaliti — 9.5.1. |
| ✅ 5 | Inglizcha xabarlar | 9.2 da qilingan. Qayta tekshirildi: backend, web va ilovada foydalanuvchiga ko'rinadigan inglizcha matn qolmadi. |
| ✅ 6 | Lug'at tozalash | Takror so'zlar birlashtirildi (11 127 → 6 388), xato so'zlar tuzatildi (6 365), romaji qidiruv bor. "Aniq moslik birinchi" — egasi o'tkazib yubordi (4.3). |
| 7 | Yetishmayotgan funksiyalar | ✅ Parolni tiklash (email olib tashlangan; Telegram orqali tiklash bor). ✅ Ilova va saytda hisobni o'chirish. ✅ Shikoyat tizimi va admin sahifasi. ❌ Foydalanuvchini bloklash yo'q — ilovada odamlar bir-biriga yozmaydi, shuning uchun Google Play uchun shikoyat + moderatsiya yetarli. ✅ Admin to'lovlar sahifasi bor (lekin Telegram to'lovi olib tashlanadi). ⏭ Foydalanuvchining to'lov tarixi — egasi: kerak emas. |
| 8 | Do'kon | ✅ Apple bilan kirish iPhone'da yoqilgan. ✅ Xatolarni kuzatish (o'zimizning "Xatolar" sahifasi). ✅ Majburiy yangilanish (keyingi build'dan). ⚠️ **iPhone'da Premium sotilmaydi** (6-bo'limdagi qaror: neytral matn). Ammo Apple qoidasi 3.1.3(b) bo'yicha boshqa joyda sotilgan Premium ilovada ochilsa, u ilova ichida ham In-App Purchase orqali sotilishi kerak — aks holda tekshiruvchi rad etishi mumkin. Kodda App Store xaridi (`apple-premium-store`, backend `apple/subscriptions`) **tayyor turibdi**, faqat iPhone premium ekranida yopilgan. iOS'ga chiqarishdan oldin egasi qaror qilishi kerak. |
| ✅ 9 | Testlar | Lokalda yiqilayotgan 2 ta test haqiqiy bazaga yozardi (foydalanuvchi yaratish, sozlamani o'zgartirish) — noto'g'ri baza manzili bilan production'ga ham yozib yuborishi mumkin edi. Endi ular faqat `RUN_DB_TESTS=1` va alohida sinov bazasi bilan ishlaydi. Natija: 283 test o'tdi, yiqilgan yo'q. GitHub Actions — git ishlatilmagani uchun qo'shilmadi. |

## 11. Uchinchi tekshiruv: bir-biriga zid qoidalar

Usul: ekranlarda yozilgan qoidalar (o'yinlar, XP, liga, tariflar, onboarding) backend kodidagi haqiqiy qoidalar bilan, web Expo bilan va ikkalasi production ma'lumotlari bilan solishtirildi.

### 11.1 O'yinlar, XP, SRS va liga — eng katta chalkashlik

Kodda qoidalar aslida shunday ([game.service.ts:44](apps/backend/src/services/game.service.ts:44), [game.service.ts:570](apps/backend/src/services/game.service.ts:570)):

| O'yin | XP beradimi | SRS'ni yangilaydimi | Kunlik limitdan yeydimi |
|---|---|---|---|
| Variantli test, Yozish, Aralash | ❌ | ✅ | ✅ |
| Flashcard | ❌ | ❌ | ✅ |
| Mos juftliklar | ❌ | ❌ | ✅ |
| Blok jumboq | ✅ | ❌ | ✅ |
| Kosmik otishma | ✅ | ❌ | faqat admin |

Bunga zid bo'lgan joylar:

| # | Muammo |
|---|---|
| 🔴 1 | **Kosmik otishma web'da ochiq, serverda yopiq.** Backend admin bo'lmagan hammaga 403 qaytaradi: "Kosmik hozircha yopiq" ([game-access.service.ts:7](apps/backend/src/services/game-access.service.ts:7)). Web'da esa o'yin hammaga ochiq, "XP beriladi" belgisi bor ([games/page.tsx:96](apps/frontend/app/games/page.tsx:96)), o'yinlar ekskursiyasi ham unga olib boradi. Landing va Premium ham uni sotadi. Foydalanuvchi bosadi va xato oladi. |
| 🔴 2 | **Haftalik liga amalda faqat Blok jumboq bo'yicha.** Liga balli = tanga + 2×XP ([leagueReset.job.ts:195](apps/backend/src/jobs/leagueReset.job.ts:195)). Tanga faqat JLPT'dan keladi (JLPT'da test yo'q), XP faqat Blok/Kosmik'dan. Test, Yozish, Aralash o'ynab so'z yodlayotgan tirishqoq o'quvchi **0 ball** oladi va pastki 20% ichida **ligadan tushiriladi**. Production reytingida 34 kishidan faqat 3 tasida ball > 0. |
| 🟠 3 | Landing: "XP va darajalar — **har bir to'g'ri javob** o'lchanadigan natijaga aylanadi". Aslida 7 o'yindan faqat 2 tasi XP beradi. |
| 🟠 4 | Premium "O'yinlar" bo'limi: "**Natijalar SRS takrorlash navbatini yangilaydi**". Flashcard, Juftlik, Blok va Kosmik SRS'ga ta'sir qilmaydi. |
| 🟠 5 | **Flashcard:** "o'ngga — bilaman, chapga — bilmayman" — lekin "bilmayman" deb surilgan so'z SRS'da hech qanday o'zgarmaydi, ertaga takrorlashga qaytmaydi. Shu bilan birga Flashcard bepul tarifdagi kunlik 5 ta o'yindan birini yeydi. |
| 🟠 6 | Web'da "Aralash mashq" — "**Asosiy mashq**" deb tavsiya qilinadi, lekin u reyting/liga uchun 0 XP beradi. Asosiy o'quv yo'li va motivatsiya tizimi bir-biriga qarshi ishlaydi. |

### 11.2–11.5 — holati (2026-10-20, lokal)

| # | Muammo | Holat |
|---|---|---|
| ✅ 7 | Talaffuz limiti ishlamasdi | Egasi: **so'z talaffuzi bepul**. Endi server ham so'z talaffuzini hech kimga hisoblamaydi. Kunlik "ovoz" limiti faqat AI suhbatdoshning ovozli javoblariga tegishli edi, shuning uchun web va ilovadagi Premium, profil va obuna kartasida u qator endi **"AI ovozli javob (kuniga)"** deb nomlanadi. Premium sahifasida "Takrorlash va so'zlar talaffuzi har doim bepul va cheksiz" deb yozildi. |
| ✅ 8 | Umrbod tarif | Egasi: umrbodni faqat admin beradi, sotilmaydi. Landingdagi "Oylik, yillik yoki umrbod" → "Oylik yoki yillik"; Foydalanish shartlarida tariflar "1 oy va 1 yil". Admin uni avvalgidek bera oladi. |
| ⏭ 9 | Expo va web Premium ro'yxatlari | Egasi: bir login bilan ikkala joyda ishlaydi, ba'zi funksiyalar faqat ilova uchun — farq normal. (Web'da endi profil rasmi ham bor — 9.1.4.) |
| ✅ 10 | Tanishtiruv savollari ikki marta | Tekshirildi: kirishdan oldingi tanishtiruvdagi "maqsad" va "kunlik vaqt" javoblari hech qayerga saqlanmas edi (admin panelga faqat ro'yxatdan keyingi savollar tushadi). Endi ular telefonda eslab qolinadi, ro'yxatdan keyin **qayta so'ralmaydi** va qolgan javoblar bilan birga admin statistikasiga yuboriladi. "O'tkazib yuborish" bosilsa, tanlanmagan javob saqlanmaydi. Yangi build bilan tushadi. |
| ⏭ 11 | "Sizga moslaymiz" va'dasi | Egasi: e'tibor bermaslik. |
| ⏭ 12 | Javob variantlari har xil | Egasi: shunchaki kayfiyat uchun. |
| ✅ 13 | Seriya faqat o'yinda o'sardi | Endi **JLPT testini tugatish, video darsni oxirigacha ko'rish va kurs imtihonini topshirish** ham o'sha kunni "o'qilgan kun" qiladi. Seriya qoidasi bitta joyda (`streakAfterStudy`): bugun — o'zgarmaydi, kecha o'qigan bo'lsa +1, oraliq bo'lsa 1 dan boshlanadi. Streak'dagi oldingi xato (o'qimagan kunlar "1" bo'lib qolishi) 9-bo'limda tuzatilgan. |
| ✅ 14 | Google va telefon bilan kirishda UTC vaqti | Endi telefon/brauzer vaqti (`x-timezone-offset`) uzatiladi — Toshkentda 00:00–05:00 da kirganda kun to'g'ri hisoblanadi. |
| ⏭ 15, 16 | Kitoblardagi so'zlar, reytingdagi test hisoblari | Egasi: e'tibor bermaslik. |
| ✅ 17 | Mualliflar bo'limi | Server mualliflarni boshqalar saqlagan mavzular soni bo'yicha tartiblaydi. Ilova 10 tasini ko'rsatardi, web 6 tasini — endi web ham **eng ko'p saqlangan 10 ta muallifni** ko'rsatadi. |

### 11.6 Brend, aloqa, nomlar — holati (2026-10-20, lokal)

| # | Muammo | Holat |
|---|---|---|
| ✅ 18 | "VocabJP/EduJP" qoldiqlari | Qayta tekshirildi: to'lov boti, Google xatosi va admin panel allaqachon KitsuGO. Ilovada 4 ta joyda "EDUJP" qolgan ekan — Premium sarlavhasi, o'yin ichidagi Premium taklifi, AI suhbat va AI shartlari — hammasi **KITSUGO** qilindi. Qolganlari foydalanuvchiga ko'rinmaydigan ichki nomlar. ⚠️ Production'dagi `site_name` sozlamasi hali "EduJP" — admin panelda o'zgartiring. |
| ⏭ 19 | Saytda Google Play havolasi yo'q | Egasi: kelajakda. |
| ✅ 20 | Aloqa faqat Gmail | **Telegram: @kzk_exe** qo'shildi: sayt footer'ida ("Yordam" ustuni), web profilda "Yordam kerakmi?" bloki, ilova profilida "Yordam: Telegram" qatori va Yordam sahifasida. Akkauntni **admin panel → Platforma sozlamalari → "Yordam uchun Telegram"** dan o'zgartirish mumkin (bo'sh bo'lsa — @kzk_exe). |
| ✅ 21 | Bitta bo'limning har xil nomlari | FAQ'da ikkala nom yozildi: "Saytda «Shaxsiy lug'atim», ilovada «Lug'atlarim» bo'limida…". Video kurs faqat ilovada — ataylab. |

---

## 12. To'rtinchi tekshiruv (2026-10-17)

Usul: tarif limitlari rasmiy kontent hajmi bilan, hisobdan chiqish oqimi, video kursga kirish, admin huquqlari va texnik ko'rik rejimi kod bo'yicha kuzatildi.

### 12.1 Bepul tarif va kitob saqlash — holati (2026-10-20, lokal)

| # | Muammo | Holat |
|---|---|---|
| ✅ 1 | Bepul foydalanuvchi Minna no Nihongo I'ni saqlay olmasdi (1 056 so'z > 500 chegarasi) | **Kitob saqlash endi shunchaki "xatcho'p"**: kitob kutubxonaga qo'shiladi, lekin ichidagi mavzular va so'zlar avtomatik saqlanmaydi va limitdan yemaydi. O'quvchi kitob ichidan o'rganmoqchi bo'lgan mavzularni (darslarni) birma-bir saqlaydi. O'yinlar ham endi faqat saqlangan so'z va mavzulardan foydalanadi. Ilovadagi "Kitobni mashq qilish" tugmasi kitobdan kamida bitta dars saqlanganda chiqadi. Avval kitob saqlagan foydalanuvchilarning saqlangan so'zlari joyida qoladi. |
| ✅ 2 | Chegara xabari | "bu **mavzuni** saqlash uchun…" o'rniga umumiy "buning uchun yana N ta joy kerak". Mavzular soni va mavzudagi so'zlar chegarasi xabarlaridagi qattiq yozilgan "30 ta" va "200 ta" o'rniga **admin sozlagan haqiqiy Premium limiti** yoziladi. |
| ✅ 3 | Yangi foydalanuvchining birinchi xatosi inglizcha edi | Xabarlar o'zbekchaga o'girildi. Endi u ekranda qizil xato bo'lib emas, **ogohlantirish oynasi** bo'lib chiqadi: "Avval so'z saqlang" — tushuntirish, "Lug'atga o'tish" va "Keyinroq" tugmalari bilan (sayt va ilova). Server bu holatni maxsus kod (`NOT_ENOUGH_WORDS`) bilan belgilaydi. |

### 12.2–12.3 — holati (2026-10-20)

| # | Muammo | Holat |
|---|---|---|
| ⏭ 4 | Expo qidiruv tarixi | Egasi: telefonda qolishi kerak — o'zgartirilmadi. |
| ⏭ 5 | Rekordlar qurilmaga bog'langan | Egasi: o'tkazib yuborildi. |
| ⏭ 6, 7 | Video kurs tabi va "Premium" ma'nosi | Egasi: shunday qolsin. |

### 12.4 Admin huquqlari

| # | Muammo |
|---|---|
| 🟠 8 | **Admin o'zining admin rolini olib tashlashi mumkin**, oxirgi admin ham ([admin.service.ts:482](apps/backend/src/services/admin.service.ts:482)). Shunda tizimda birorta admin qolmaydi va tiklash uchun bazaga qo'lda kirish kerak bo'ladi. Admin boshqa adminni o'chirishi ham mumkin, faqat o'zini o'chira olmaydi. (5-oktabrdagi 1-bosqich, 7-band — hali bajarilmagan.) |

### 12.5 Texnik ko'rik rejimi va server xatolari — holati (2026-10-20, lokal)

| # | Muammo | Holat |
|---|---|---|
| ✅ 9 | Expo'da texnik ko'rik ekrani yo'q edi | **Oddiy tilda:** admin panelda "texnik ko'rik" yoqilsa, saytda hamma "Saytda texnik ko'rik ketyapti" ekranini ko'radi. Ilovada esa bunday ekran yo'q edi: odam kirar, keyin har bir bo'lim alohida xato berardi. Endi ilova ham har daqiqada va qayta ochilganda tekshiradi. Texnik ko'rik yoqilgan bo'lsa, tizimga kirgan foydalanuvchiga bitta tinch **"Texnik ko'rik"** ekrani (admin yozgan matn bilan) va "Qayta tekshirish" tugmasi chiqadi; ko'rik tugashi bilan o'zi ochiladi. Admin ilovani to'liq ishlatadi; kirish ekrani ham ochiq qoladi, admin kira olishi uchun. |
| ✅ 10 | Server bir daqiqa nosoz bo'lsa, ilova hisobdan chiqarib yuborardi | **Nima qilindi:** ilova ochilganda server 500/503 qaytarsa, endi foydalanuvchi kirish ekraniga chiqarilmaydi — hisob saqlanib qoladi va "Serverga ulanib bo'lmadi — Server vaqtincha javob bermayapti" ekrani "Qayta urinish" tugmasi bilan chiqadi. Faqat server "hisob yaroqsiz" (401) desa chiqariladi. |
| ✅ 11 | Profilda ilova versiyasi yo'q edi | Profilning eng pastida kichik harflar bilan **"KitsuGO 1.0.x"** yoziladi. |

Hammasi ilovaga yangi build bilan tushadi.

---

## 13. Beshinchi tekshiruv (2026-10-17)

Usul: forma qoidalari web, Expo va backend'da solishtirildi; nishonlar, kunlik maqsad, o'yinga kirish va hisobni o'chirish kod bo'yicha kuzatildi; production sahifalari brauzerda ochildi.

> **Bugun kodda o'zgarish bor.** 17-oktabr kuni Apple bilan kirish, Apple In-App Purchase (`apps/backend/src/apple/`, `apple-premium-store.tsx`) va Expo ichida hisobni o'chirish qo'shilgan. Bular 9.3-bo'limdagi iOS to'siqlarini va 6-bo'limdagi "hisobni o'chirish faqat email orqali" bandini Expo uchun yopmoqda. Web'da o'chirish hali email orqali. Quyidagi 13.4-band shu yangi kodga tegishli.

### 13.1–13.2 — holati (2026-10-20, lokal)

| # | Muammo | Holat |
|---|---|---|
| ✅ 1 | "Uskunalar" sahifasi inglizcha | "O'quv uskunalari", "Pomodoro taymer", "Kana jadvali" va ularning tavsiflari o'zbekcha. |
| ✅ 2 | Kana jadvali | Matnlar o'zbekcha ("Ikkalasi" va h.k.); foydalanuvchiga ko'rsatilgan "Microsoft Edge TTS" texnik tafsiloti olib tashlandi. |
| ✅ 3 | Pomodoro | "Ish vaqti / Qisqa tanaffus / Uzun tanaffus", "N ta seans", "Vaqtlar (daqiqa)", shior o'zbekcha. |
| ✅ 4 | 17 ta nishon inglizcha | Hammasi o'zbekchaga o'girildi ("Birinchi olov — 3 kun ketma-ket o'qing", "So'z yig'uvchi", "Bexato", "Boy talaba"...). Production bazasida migratsiya bilan (`20261020120000_badges_uzbek`) joyida qayta nomlanadi — olingan nishonlar saqlanib qoladi. Seed endi nishonni nomi bo'yicha emas, turi va chegarasi bo'yicha topadi (takror yaratilmaydi). |
| ✅ 5 | Saqlanganlar sahifasi | Inglizcha matnlar faqat dasturchi konsolida edi; xato bo'lsa foydalanuvchi hech narsa ko'rmasdi. Endi o'zbekcha xabar ko'rinadi ("Saqlanganlarni yuklab bo'lmadi…"). |
| ✅ 6 | "Building your plan" | Bu faqat kod izohi edi (ekranda "Shaxsiy rejangiz tuzilmoqda" chiqadi) — izoh ham o'zbekchalashtirildi. |
| ✅ 7 | 6 belgili parol formasi | Tekshirildi: email bilan ro'yxatdan o'tish formasi 6-bo'limda butunlay olib tashlangan, bunday forma qolmagan. |
| ✅ 8 | Tasodifiy nomlar ("user_…") | **Yangi qoida:** Google, Apple yoki Telegram orqali yangi hisob ochilganda server vaqtinchalik nom beradi va "nom tanlanmagan" belgisini qo'yadi. **Telegram bot endi faqat raqam va parol so'raydi** (2 qadam); nomni odam ilovada yoki saytda, Google'dagi bilan bir xil oynada tanlaydi. Nom tanlanmaguncha **boshqa hech bir sahifa ochilmaydi** — sahifani yangilasa yoki ilovani yopib ochsa ham (ilovada bu oldin ham ishlardi, saytda endi qo'shildi). Telegram orqali kelganga parol bosqichi ko'rsatilmaydi (paroli botda qo'yilgan). Production'da vaqtinchalik nomi qolgan 2 ta Google hisob bor — ular keyingi kirishda nom tanlaydi. |

### 13.3 Motivatsiya tizimi

| # | Muammo |
|---|---|
| 🟠 9 | **Kunlik maqsad bepul limitning yarmidan ko'pini yeydi.** Maqsad = Test + Juftlik + Yozish, har biri alohida o'yin. Bepul tarifda kuniga 5 ta o'yin bor, demak maqsadning o'zi 3 tasini oladi. "Asosiy mashq" deb tavsiya qilinadigan Aralash ichida aynan test, juftlik va yozish raundlari bor, lekin maqsadga hisoblanmaydi ([game.service.ts:773](apps/backend/src/services/game.service.ts:773)). |
| 🟠 10 | **3 ta nishonni olib bo'lmaydi:** "First Coins" (100 tanga) va "Rich Scholar" (1 000 tanga), chunki tanga faqat JLPT'dan keladi va JLPT'da test yo'q. "Perfectionist" esa B13 xatosi sabab berilmaydi. Profil ularni olinadigan nishon sifatida ko'rsatadi. |
| 🟠 11 | **Yozish o'yini yaponcha klaviaturasiz o'ynalmaydi.** Romaji qabul qilinmaydi, ilova ichida kana klaviaturasi yo'q, "yaponcha klaviatura o'rnating" degan maslahat ham yo'q. Shu bilan birga Yozish kunlik maqsadning majburiy qismi, ya'ni klaviaturasi yo'q odam kunlik maqsadni hech qachon bajara olmaydi. |

### 13.4 Hisobni o'chirish (bugun qo'shilgan kod)

| # | Muammo |
|---|---|
| 🟠 12 | **To'lov yozuvlari hisob bilan birga o'chadi.** `Payment` va `PremiumGrant` jadvallari foydalanuvchiga `onDelete: Cascade` bilan bog'langan ([schema.prisma:236](apps/backend/prisma/schema.prisma:236), [279](apps/backend/prisma/schema.prisma:279)). Maxfiylik siyosati va o'chirish sahifasi esa "qonuniy yoki moliyaviy sabab bilan ayrim to'lov yozuvlarini saqlaymiz" deydi. Qabul qilingan pul izsiz yo'qoladi. |
| 🟠 13 | **Admin o'z hisobini o'chira oladi**, oxirgi admin ham. Yangi `deleteOwnAccount` rolni tekshirmaydi ([apple/auth.ts:55](apps/backend/src/apple/auth.ts:55)). |
| 🟡 14 | **Parolsiz hisob o'chirilmaydi.** Google yoki telefon bilan kirgan, parol qo'ymagan foydalanuvchiga "Avval parol o'rnating" deyiladi. Hisobni o'chirish uchun avval yangi parol yaratishga majbur qilinadi. |
| 🟡 15 | Web'da hisobni o'chirish hali ham faqat email orqali. Expo'da ilova ichida — ikki ilova ikki xil yo'l taklif qiladi. |

---

## Qolib ketgan ishlar (keyinga qoldirilgan)

3-bo'limni tuzatish paytida (2026-10-18) egasi bilan kelishilgan holda keyinga qoldirilganlar:

| # | Ish | Holat |
|---|---|---|
| 3.8 | **Hisobni o'chirish tugmasi.** Landing "hisobingizni istalgan vaqtda o'chirishingiz mumkin" deydi. Expo'da ilova ichida o'chirish bor; web'da hali faqat email so'rovi (`/delete-account.html`). Web profilga o'chirish tugmasini qo'shish kerak. | Kelajakda |
| 3.9 | **"Bir vaqtda bitta qurilma" ogohlantirishi** (Expo kirish ekrani). `AUTH_SINGLE_SESSION_ENABLED` production qiymatiga moslash yoki matnni olib tashlash. | Keyinroq |
| 3.3 | **AI suhbat matnlari** (landing va Premium: "yozishmalar", "matnli suhbat", "saqlagan so'zlar suhbatga qo'shiladi"). Egasi bilan qayta muhokama qilinadi. | Tushuntirish kerak |
| 3.10 | **Brend: production sozlamalari.** Kod KitsuGO'ga o'tkazildi, lekin: (1) production bazadagi `site_name` = "EduJP" — admin panel → Sozlamalar'da "KitsuGO" qilish kerak, aks holda sayt sarlavhasi eskicha qoladi; (2) maxfiylik siyosatidagi Google Play ishlab chiquvchi nomi "EduJP uz" — Play Console'da o'zgartirilgach yangilanadi; (3) do'kon sahifalaridagi ilova nomi, Telegram bot nomi va `edujp.uz` domeni alohida o'zgartiriladi; (4) Expo `android/` papkasi oldindan generatsiya qilingan — yangi ikonka va nom APK/AAB'ga tushishi uchun `npx expo prebuild --clean` yoki EAS build kerak. | Egasining qo'lida |
| 3.10 | Ichki nomlar o'zgartirilmadi: paket ID `uz.edujp.app`, Expo slug/sxema `vocabjp-preview`, xotira kalitlari `edujp.*`, server papkasi `/var/www/vocabjp`. Ularni o'zgartirish foydalanuvchilarni chiqarib yuboradi yoki do'konda yangi ilova sifatida ko'rinadi. | Ataylab qoldirildi |
| 2026-10-20 | **XP va liga qoidasi.** Blok jumboq Premium bo'lgach, bepul foydalanuvchi XP ololmaydi va haftalik ligada 0 ball bilan qoladi. Egasi qarori: hozircha o'zgarmaydi, keyin ko'riladi (variant: barcha o'rganish o'yinlari ham XP bersin). | Keyinroq |

---

## Bajarilgan ishlar

### 3-bo'lim (2026-10-18)

| # | Nima qilindi |
|---|---|
| 3.1 | JLPT namuna rejimi olib tashlandi: web faqat bazadagi haqiqiy testlarni ko'rsatadi, bo'sh bo'limda "testlar hali qo'shilmagan" yoziladi (`lib/useJlptLevelTests.ts`, `app/jlpt/page.tsx`, `app/jlpt/[section]/page.tsx`, `StartAction.tsx`). |
| 3.2 | **Takror so'zlar birlashtirildi (production).** 4 739 ta ortiqcha nusxa o'chirildi, 2 349 guruh; lug'atda 11 127 → 6 388 so'z. Kitob (Minna no Nihongo I/II) so'zlariga tegilmadi — qolgan 23 ta takror shu kitoblardagi alohida kartochkalar. Tematik mavzulardagi bog'lanishlar qoladigan so'zga ko'chirildi. Zaxira: `/var/backups/vocabjp/before-word-dedupe-2026-10-18T07-46-03-047Z.sql.gz`; qaytarish: `node scripts/lessons/remote-dedupe.cjs rollback .tmp/lessons/undo-dedupe-2026-10-18T07-46-03-047Z.json`. Skript: `infra/vps/dedupe-words.cjs`. |
| 3.6 | Premium: "Olti xil o'yin"; landing: "Blok jumboq — shakllarni joylab, qatorlarni tozalang". |
| 3.7 | Kosmik otishma web'da ham faqat admin uchun, boshqalarga "Tez orada" (`lib/gameAccess.ts`). |
| 3.10 | Brend KitsuGO (54 fayl) va yangi tulki logosi: web `kitsugo-mark.png`, `favicon.ico`, `apple-icon.png`; Expo `kitsugo-app-icon.png`, `kitsugo-adaptive-foreground.png`, `kitsugo-mark.png`, `play-store-icon-512.png`. |

Kod o'zgarishlari lokal: production'ga deploy qilinmagan, commit qilinmagan. Takror so'zlarni o'chirish esa to'g'ridan-to'g'ri production bazada bajarildi.

### 4-bo'lim (2026-10-19)

| # | Holat |
|---|---|
| 4.1 | Takror so'zlar — 3-bo'limda bajarilgan (3.2). |
| 4.2 | **Xato so'zlar.** Kitobdan tashqaridagi 4 946 so'z bittalab ko'rib chiqildi: 95 ta xato topildi ([ro'yxat](.tmp/lessons/XATO_SOZLAR.md)). **Production'da bajarildi (2026-10-19):** 72 tasi **tuzatildi** (o'qilishi, tarjimasi yoki imlosi), 23 tasi **o'chirildi** (mavjud bo'lmagan so'zlar, bo'laklar, xitoycha so'zlar, xato yozilgan nusxalar). Lug'atda endi 6 365 so'z; kitoblar o'zgarmadi (1 056 + 413). O'chirilganlarda foydalanuvchi ma'lumoti yo'q edi. Zaxiralar: `/var/backups/vocabjp/before-word-update-2026-10-19T07-49-55-699Z.sql.gz`, `/var/backups/vocabjp/before-word-delete-2026-10-19T07-50-13-898Z.sql.gz`. Qaytarish: `node scripts/lessons/remote-update.cjs rollback .tmp/lessons/undo-wrong-words-fix-2026-10-19T07-49-55-699Z.json` va `node scripts/lessons/remote-delete.cjs rollback .tmp/lessons/undo-delete-2026-10-19T07-50-13-898Z.json`. Skriptlar: `infra/vps/delete-words.cjs` (kitob so'zi bo'lsa ishlamaydi), `infra/vps/update-words.cjs`. |
| 4.3 | Qidiruvda aniqlik bo'yicha tartiblash — egasi o'tkazib yubordi. |
| 4.4 | **Romaji qidiruv qo'shildi** (lokal): `taberu`, `mizu`, `koohii` kabi yozuvlar hiragana/katakana bo'yicha ham qidiriladi (`apps/backend/src/utils/romaji.ts`, 28 ta test). Qidiruv maydonlarida "romaji" so'zi qo'shildi. Production'da ishlashi uchun backend deploy kerak. |
| 4.5 | Rasmlar — egasi asta-sekin o'zi qo'shadi. |
| 4.6 | Mehmon uchun 3 ta namuna so'z — hozircha shart emas. |

### 6.7 — Qidiruv tizimlari (Google, Yandex) (2026-10-19, lokal)

**Muammo nima edi (oddiy tilda):** Google saytga kirganda har bir sahifada faqat "Yuklanmoqda..." yozuvini ko'rardi. Shuning uchun lug'atdagi 6 mingdan ortiq so'zning birortasi ham qidiruvda chiqmasdi. Qaysi sahifalarni ko'rish kerakligini aytadigan ro'yxat ham yo'q edi.

**Nima qilindi:**

| Nima | Natija |
|---|---|
| **Sahifalar darhol ko'rinadi** | Bosh sahifa, lug'at, JLPT, uskunalar, Premium va reyting kirish tekshiruvini kutmasdan mazmuni bilan ochiladi. Google endi matnni o'qiy oladi. Avval kirgan foydalanuvchi esa (bu brauzerda) avvalgidek qisqa yuklanish belgisini ko'radi — mehmon sahifasi bir zum ham ko'rinib ketmaydi. |
| **Har bir so'zga alohida sarlavha** | Masalan: *"利用します (りようします) — foydalanmoq | KitsuGO"* va tavsif: o'zbekcha ma'nosi, JLPT darajasi, qaysi kitob va dars. Odam Google'ga "foydalanmoq yaponcha" deb yozsa, shu sahifa chiqishi mumkin. Har bir so'z uchun Google'ga "bu lug'atdagi atama" degan maxsus belgi (JSON-LD) ham qo'shildi. |
| **Kitob va dars sahifalari** | *"Minna no Nihongo I: 1-dars | KitsuGO — 46 ta yaponcha so'z o'zbekcha tarjimasi bilan"*. |
| **Bo'limlar** | Lug'at, JLPT (4 bo'lim alohida), alifbo, Pomodoro, Premium, reyting — har biriga o'z sarlavhasi va tavsifi. |
| **Saytmap** (`/sitemap.xml`) | Google'ga barcha ochiq sahifalar ro'yxati: 6 464 ta manzil (6 365 so'z, 84 dars, kitoblar, bo'limlar). Har kuni o'zi yangilanadi — yangi so'z qo'shsangiz ertasi kun ro'yxatga tushadi. |
| **robots.txt** | Google'ga kirish talab qiladigan sahifalarni (profil, admin, o'yinlar, shaxsiy lug'at, test yechish) ko'rmaslikni aytadi. |
| **Ulashish rasmi** | Sayt havolasi Telegram, Facebook va boshqa joylarda tulki logosi va "Yapon tili so'zlarini o'rganing" yozuvi bilan chiroyli ko'rinadi (`public/og-image.png`). |
| **Foydalanuvchilarning shaxsiy lug'atlari** | Qidiruvga chiqmaydi (noindex). |

**Egasi qiladigan ishlar (deploy'dan keyin):**
1. **Google Search Console** (search.google.com/search-console) → saytni qo'shish → `https://edujp.uz/sitemap.xml` ni yuborish. Tasdiqlash kodini serverdagi `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` ga yozsa bo'ladi (yoki DNS orqali tasdiqlash).
2. **Yandex Webmaster** (webmaster.yandex.ru) — xuddi shunday; kod `NEXT_PUBLIC_YANDEX_VERIFICATION` ga yoziladi.
3. Natija darhol bo'lmaydi: Google sahifalarni bir necha kundan bir necha haftagacha ko'rib chiqadi.

**Texnik:** `app/robots.ts`, `app/sitemap.ts`, `lib/seo.ts` (server backend'ga to'g'ridan-to'g'ri `API_INTERNAL_URL`, standart `http://127.0.0.1:4000/api` orqali murojaat qiladi), `lib/sessionHint.ts`, `components/layout/AppLayoutShell.tsx` (`GuestLayout`), `app/page.tsx`, `app/globals.css`, bo'limlarning `layout.tsx` fayllari (dictionary, `[bookId]`, `topics/[topicId]`, `words/[wordId]`, `users/[username]`, jlpt, `jlpt/[section]`, tools, alifbo, pomodoro, premium, leaderboard, ai-terms). Tekshirildi: typecheck o'tdi; production ma'lumotlari bilan lokal sahifalarning HTML'i ko'rib chiqildi.

**Keyinga qolgan kichik narsalar:** alifbo sahifasidagi ba'zi matnlar inglizcha ("Click any character…"); so'z sahifasining asosiy matni hali brauzerda yuklanadi (sarlavha va tavsif serverda tayyor, Google buni yetarli deb hisoblaydi).

### Production'ga chiqarildi (2026-10-19, 15:46 Toshkent vaqti)

3–6-bo'limlar va SEO o'zgarishlari (backend + web) serverga chiqarildi. Skript: `node scripts/deploy-kitsugo-release.cjs --prepare` keyin `--promote`. Yangi reliz: `/var/www/vocabjp/.kitsugo-releases/kitsugo-20261019T104314206Z`. Baza zaxirasi: `/var/backups/vocabjp/kitsugo-promotion-20261019T104637702Z/before-kitsugo.dump`. Migratsiya `20261019090000_password_reset_and_kept_payments` qo'llandi. Tekshirildi: API ishlayapti, ikkala Telegram bot ishga tushdi, sitemap'da 6 464 manzil, email bilan kirish yopiq (400), ro'yxatdan o'tish yopiq (410), romaji qidiruv ishlayapti. Oldingi relizlar (`.apple-releases/...`, `.admin-releases/...`) joyida qoldi — kerak bo'lsa ortga qaytsa bo'ladi.

Qolgani: admin panel → Sozlamalar'da sayt nomini **KitsuGO** qilish; Expo o'zgarishlari uchun yangi build; Google Search Console va Yandex Webmaster'ga saytmapni yuborish.

### Production'ga chiqarildi — 9-bo'lim va streak (2026-10-20, 00:40 Toshkent vaqti)

7–9-bo'limlar, SEO tuzatishlari va streak (backend + web) serverga chiqarildi. Reliz: `/var/www/vocabjp/.kitsugo-releases/kitsugo-20261019T193722160Z`. Baza zaxirasi: `/var/backups/vocabjp/kitsugo-promotion-20261019T194019649Z/`. Qo'llangan migratsiyalar: `content_reports`, `error_reports`, `league_week_tashkent` (haftalik yozuvlar 5 soatga siljidi), `course_exam_sweep_index`. Nginx: sahifalar `no-cache`, JS/CSS 1 yil (zaxira `/var/backups/vocabjp/nginx-vocabjp-20261019T194026643Z.conf`). Tekshirildi: sayt, API, ikkala bot, `/terms.html`, yangi maxfiylik siyosati, manifest, admin "Shikoyatlar" va "Xatolar" sahifalari, CSP sarlavhasi, mehmon uchun 401 yo'q, ishlatilmagan `/api/tts/voices` yopilgan (404).

Qolgani: admin panel → Sozlamalar'da **sayt nomi hali "EduJP"** — "KitsuGO" qiling; Expo o'zgarishlari (shikoyat, xato yuborish, majburiy yangilanish, rozilik, streak yangilanishi, "Sahifa topilmadi") yangi build bilan tushadi — build'da versiyani 1.0.3 qiling.
