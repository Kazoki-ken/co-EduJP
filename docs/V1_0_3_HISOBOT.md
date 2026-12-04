# KitsuGO 1.0.3 — qilingan ishlar hisoboti

Yangilangan: 2026-11-07. Bu hisobot App Store'ga birinchi chiqish (1.0.3, bepul versiya) uchun qilingan
hamma ishlarni bir joyda qisqa ko'rsatadi. Har bir yashirilgan narsani qanday qaytarish batafsil
`docs/V1_0_3_YASHIRILGANLAR.md` faylida yozilgan.

---

## 1. Zaxira va versiya

- **Versiya:** `app.json` → `1.0.3` (Android `versionCode` 4 — lekin EAS raqamni o'zi boshqaradi, `appVersionSource: remote`).
- **Boshlang'ich holat nusxasi:** `D:\loyiha\zaxira-2026-11-06-v1.0.2\` (HEAD `efafa90`, barcha o'zgarishlar patch'i va 51 ta yangi fayl).
- **Bitta joydan boshqarish:** `apps/expo-preview/src/lib/features.ts` — 5 ta tugma (`videoLessons`, `premium`,
  `adultAi`, `kosmik`, `comingSoon`). Hammasi hozir `false`. `true` qilinsa bo'lim qaytadi.

## 2. Ilovada yashirilganlar

| Bo'lim | Nima qilindi | Sabab (Apple) |
|---|---|---|
| **Darslar** (video kurs) | Tab tugmasi, bosh sahifadagi karta, dars eslatmalari, barcha dars sahifalari yopildi | Tayyor emas — 2.1 |
| **Premium** | Premium sahifasi, xarid, "Premium'ga o'ting" oynalari, nishonlar yashirildi. Limit tugasa faqat "Bugungi limit tugadi" chiqadi | 3.1.1 — bepul versiya |
| **18+ hazil** | Ilovada switch, rozilik oynasi, "bekor qilish" havolasi yo'q. **Web'da qoladi** | Yosh reytingi, 1.1 |
| **Kosmik otishma** | O'yinlar ro'yxatidan butunlay olib tashlandi | Tayyor emas — 2.1 |
| **"Tez orada" / "Beta"** | Suhbat tabidagi "Yana imkoniyatlar", "Report soon", JLPT'dagi bo'sh darajalar, "Beta" yozuvlari olib tashlandi | 2.1, 2.2 |
| **JLPT** | Faqat testi bor darajalar ko'rinadi (hozir N5) | 2.1 — bo'sh sahifa bo'lmasin |

## 3. Bepul qilinganlar — "Tekin davr"

- Server: yangi `free_launch` sozlamasi (admin panel → Sozlamalar → "Tekin davr", hozir **yoqiq**).
- Yoqiq bo'lsa hammaga ochiladi: JLPT testlari, Blok jumboq, kartochka va profil rasmlari, profil dizayni, ulashish.
- O'chirilsa Premium cheklovlari qaytadi (o'chirishdan oldin tasdiq so'raladi). **1.0.3 ishlayotgan paytda o'chirmang.**
- Qolgan limitlar (admin panelda boshqariladi): 3 ta mavzu, mavzuda 50 so'z, 500 saqlangan so'z, kuniga 50 talaffuz.

## 4. AI suhbat

- Bepul, **kuniga 12 ta javob** (admin: "Bepul — kunlik AI javob"). Ilovada "Bugun yana N ta javob" ko'rinadi.
- Limit tugasa: "Bugungi AI suhbat limiti tugadi (12 ta javob). Ertaga yangilanadi."
- Birinchi suhbatdan oldin Gemini'ga ma'lumot yuborish uchun ruxsat so'raladi (Apple 5.1.2).
- "AI shartlari" ekrani ilovada 18+ siz, "Beta" siz o'z matnini ko'rsatadi.

## 5. Hamjamiyat xavfsizligi (Apple 1.2)

- **Shikoyat** — avvaldan bor edi (mavzu, kitob, profil, AI javobi).
- **Bloklash** — yangi. Profil va kitobdagi ⋯ menyu (o'ng tepada kichik oyna): "Shikoyat qilish" va "@user'ni bloklash".
  Bloklangan odamning profili, mavzulari, kitoblari va reytingdagi qatori ko'rinmaydi. Profil → **Bloklanganlar**'da blokdan chiqariladi.
- **So'kinish filtri** — yangi. Username, ommaviy kitob/mavzu nomi va kartochkalar tekshiriladi.
  Admin qo'shimcha so'zlarni Sozlamalar → `moderation_words`'ga vergul bilan yozadi.
- **Aloqa** — Profil'da "Yordam: kazokiken@gmail.com".

## 6. Huquqiy hujjatlar (saytda)

- **terms.html** — hozircha bepul, kelajakda Premium bo'lishi mumkin; xarid faqat App Store / Google Play;
  saytdagi to'lov usuli olib tashlandi (3.1.1); "nomaqbul kontentga toqat yo'q", shikoyat 24 soatda ko'riladi, bloklash.
- **privacy.html** — bloklash ro'yxati, xato hisoboti, so'z filtri qo'shildi; AI ovozi telefonning o'zida yaratilishi yozildi.
- **support.html** — "Narx va limitlar" va "Shikoyat qilish va bloklash" bo'limlari.
- **Admin panel** — limit izohlari to'g'rilandi (o'yin: cheksiz, AI: 0 / hozir 12).

## 7. Production'ga chiqarilganlar

| Vaqt (UTC) | Release | Nima | Baza zaxirasi |
|---|---|---|---|
| 06.11 12:15 | `kitsugo-20261106T121049470Z` | Tekin davr | `/var/backups/vocabjp/kitsugo-promotion-20261106T121520912Z` |
| 06.11 12:33 | `kitsugo-20261106T122332197Z` | AI bepul + 12 ta limit | `/var/backups/vocabjp/kitsugo-promotion-20261106T123331107Z` |
| 06.11 13:24 | `kitsugo-20261106T132131089Z` | Bloklash, filtr, migratsiya | `/var/backups/vocabjp/kitsugo-promotion-20261106T132446403Z` |
| 07.11 08:31 | `kitsugo-20261107T082711704Z` | Hujjatlar, admin izohlari (**hozir live**) | `/var/backups/vocabjp/kitsugo-promotion-20261107T083102335Z` |

Server sozlamalari: `free_launch=on`, `limit_free_dailyAiMessages=12`, `adultMode` yoqiq (web uchun).

## 8. Hali qilinmaganlar

1. **Commit** — hech narsa git'ga saqlanmagan (sizning so'zingizni kutadi).
2. **Oddiy (admin emas) akkaunt bilan telefonda sinash** — admin hisobida hamma narsa ochiq ko'rinadi,
   shuning uchun yashirilganlar faqat oddiy akkauntda to'g'ri tekshiriladi.
3. **iOS build 1.0.3** — 2026-11-09 boshlandi (build 18, TestFlight'ga avtomatik yuboriladi). Yashirin bo'limlar kodi
   build'dan butunlay chiqarildi (Apple 2.5.19, `metro.config.js`). Keyin: haqiqiy iPhone va iPad sinovi.
4. **Apple tekshiruvchisi uchun demo akkaunt** — login + parol bilan kiradigan oddiy hisob.
5. **App Store Connect:** 1.0.3 versiyasi, tavsif (Premium va 18+ siz), iPhone va iPad skrinshotlari,
   yosh reytingi (AI suhbat, foydalanuvchi kontenti, yengil hazil), App Privacy (Gemini, xato hisoboti),
   review uchun izoh. Obunalar 1.0.3'ga biriktirilmaydi.
6. **Review'ga yuborish** — sizning roziligingiz bilan, qo'lda chiqarish (Manual release).
