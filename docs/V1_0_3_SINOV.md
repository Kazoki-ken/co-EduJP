# KitsuGO 1.0.3 — telefonda sinov ro'yxati va Apple qoidalari qayta tekshiruvi

Sana: 2026-11-09.

## A. Telefonda sinov

**Muhim:** **admin bo'lmagan oddiy akkaunt** bilan sinang. Admin hisobida hamma narsa ochiq ko'rinadi.
Expo Go'da AI ovozi telefonning o'zida emas, server orqali chiqadi (Supertonic faqat haqiqiy build'da ishlaydi). Bu normal holat.

Ulanish: Expo Go → `exp://192.168.0.168:8081` (telefon va kompyuter bitta Wi-Fi'da bo'lsin).

| # | Nimani tekshirish | Kutilgan natija | ✓ |
|---|---|---|---|
| 1 | Pastki tablar | "Darslar" (▶) tabi yo'q | |
| 2 | Bosh sahifa kartalari | Darslar kartasi yo'q, kartalar bir xil kenglikda | |
| 3 | Profil | Premium qatori, "Bepul hisob" nishoni va "Dars eslatmalari" yo'q; "Bloklanganlar" va "Yordam" bor | |
| 4 | O'yinlar | Kosmik otishma yo'q; Blok jumboq ochiq; "Tez orada" va "Premium" yozuvlari yo'q | |
| 5 | JLPT | Faqat "JLPT N5" ko'rinadi, test ochiladi | |
| 6 | AI suhbat (Sensei) | 18+ tugmasi yo'q; birinchi marta Gemini ruxsati so'raladi; "Bugun yana N ta javob" yozuvi chiqadi | |
| 7 | AI shartlari | Sarlavha "AI shartlari"; matnda 18+ va "Beta" yo'q | |
| 8 | Suhbat tabi | "Yana imkoniyatlar" va "Tez orada" kartalari yo'q | |
| 9 | Boshqa muallif profili → ⋯ | O'ng tepada kichik oyna: "Shikoyat qilish", "@user'ni bloklash" | |
| 10 | Bloklash | Tasdiqdan keyin profil "bloklangan" ko'rinishiga o'tadi; muallif ro'yxat va reytingdan yo'qoladi | |
| 11 | Profil → Bloklanganlar | Bloklangan odam ro'yxatda; "Blokdan chiqarish" ishlaydi | |
| 12 | Shikoyat | Sabab tanlab yuboriladi → "Shikoyatingiz yuborildi" | |
| 13 | Mavzu yaratish, kartochkaga rasm | Rasm qo'shiladi (avval Premium edi) | |
| 14 | Mavzuni ommaga ochish | Ochiladi; nomida so'kinish bo'lsa "nomaqbul so'z bor" xabari chiqadi | |
| 15 | Kitobni tahrirlash | "Boshqalarga ochiq" ostida "Premium" so'zi yo'q | |
| 16 | Profil dizayni | Avatar va fon o'rnatiladi, "Premium" yozuvi yo'q | |
| 17 | Foydalanish shartlari / Maxfiylik | Saytda 7-noyabr sanali yangi matn ochiladi | |
| 18 | Hisobni o'chirish | Sahifa ochiladi (oxirigacha bosmang) | |
| 19 | Qorong'i rejim | Yangi ⋯ oyna va Bloklanganlar sahifasi to'g'ri ko'rinadi | |

## B. Apple qoidalari — qayta tekshiruv (2026-11-09)

Apple qoidalari 2026-yilda uch marta yangilandi: 6-fevral, 8-iyun va 16-oktabr.

| Qoida | Holat | Izoh |
|---|---|---|
| **2.5.19 (yangi, 16-oktabr)** — yashirin, uxlab yotgan (dormant) yoki hujjatlanmagan funksiya bo'lmasin | ⚠️ **Tavakkal bor** | Video darslar va Premium xarid kodi build ichida qoladi, faqat ochib bo'lmaydi. Flag'lar build ichida qotirilgan (`features.ts`), serverdan yoqib bo'lmaydi; bu "aldov" emas. Lekin eng xavfsiz yo'l — bu kodni iOS build'dan butunlay chiqarib tashlash. Pastdagi C bo'limiga qarang |
| 2.1 — tayyor bo'lmagan / vaqtinchalik kontent | ✅ | "Tez orada", bo'sh JLPT darajalari, Kosmik olib tashlandi |
| 2.2 — beta | ✅ | "Beta" yozuvlari olib tashlandi |
| 2.3.1(a) — yangi funksiyalar Review Notes'da **aniq** yozilsin | ⏳ | Review izohini tayyorlashda yoziladi |
| 1.2 — foydalanuvchi kontenti: filtr, shikoyat, bloklash, aloqa | ✅ | Hammasi bor; shartlarda "toqat yo'q" va "24 soat" yozilgan |
| 3.1.1 — xarid faqat IAP orqali | ✅ | 1.0.3'da xarid yo'q, hammasi bepul |
| 3.1.1(a) — tashqi to'lovga yo'naltirish taqiqlangan | ✅ (kam tavakkal) | Ilova ochadigan sahifalardan saytdagi to'lov olib tashlandi. Shartlar sahifasida sayt bosh sahifasiga havola bor, saytda esa Premium sahifasi bor. Bu bilvosita bo'lgani uchun odatda muammo bo'lmaydi |
| 4.8 — Google bilan kirish bo'lsa, Apple bilan kirish ham bo'lsin | ✅ | Sign in with Apple bor |
| 5.1.1(v) — hisob o'chirish ilovaning ichida | ✅ | Profil → Hisobni o'chirish |
| 5.1.1(v) — login majburiy | ✅ (izoh kerak) | Progress va SRS hisobga bog'liq — Review Notes'da tushuntiriladi |
| 5.1.2(i) — uchinchi tomon AI'ga ma'lumot berishdan oldin ruxsat | ✅ | Gemini ruxsat oynasi bor |
| 4.7 — chatbot | ✅ | AI shartlari, shikoyat, limit bor |
| 4.3(b) — "qiymat qo'shmaydigan" ilovalar | ✅ | Til o'rganish to'yingan kategoriyalar ro'yxatida yo'q; o'zbekcha va o'ziga xos kontent |
| Yosh reytingi | ⏳ | So'rovnomada: AI chatbot, foydalanuvchi kontenti, yengil hazil/qo'pol so'z — "kam/yengil" |

## C. 2.5.19 bo'yicha taklif

iOS build uchun Metro'ga (`metro.config.js`) yashirin bo'limlar fayllarini bundle'dan chiqaradigan ro'yxat qo'shish:
video kurs sahifalari, `course-*` komponentlar, `premium.tsx`, App Store / Play xarid komponentlari, `coming-soon`.
Shunda binarda bu funksiyalar umuman bo'lmaydi. Qaytarish: ro'yxatni o'chirib, flag'ni yoqish.
Jami ~130 KB manba kod. Faqat `(tabs)/lessons.tsx` ikkita kurs komponentini import qiladi, uni ham soddalashtirish kerak.

## D. Apple Ads majburiymi?

**Yo'q.** Apple Ads (avvalgi nomi Apple Search Ads) — App Store'dagi **ixtiyoriy pullik reklama**. Uni ishlatish shart emas,
App Review bilan aloqasi yo'q. Reklamani faqat ilova App Store'da chiqqandan keyin ishga tushirish mumkin.
Kelajakda yuklab olishlarni ko'paytirish uchun foydali bo'lishi mumkin (har bir bosish uchun to'lanadi).
Ilova ichida reklama yo'q va foydalanuvchini kuzatmaymiz (tracking), shuning uchun ATT ruxsat oynasi ham kerak emas.
