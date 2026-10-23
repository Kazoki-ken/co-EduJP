# Google kirishi: tuzatishlar va Android AAB rejasi

Sana: 2026-10-04. Loyiha: EduJP Expo, `apps/expo-preview`.

Maqsad: Google kirishidagi topilgan muammolarni ketma-ket tuzatish, tekshirish va Expo EAS bulutida faqat imzolangan Android AAB tayyorlash. Sizning tanlovingiz bo‘yicha hozir faqat Android; iOS keyingi bosqich.

**Belgilar:** `[x]` — bajarilgan va tegishli tekshiruvdan o‘tgan; `[ ]` — tekshiruvi yoki bajarilishi hali qolgan. “Kod yozildi” yakuniy tasdiq degani emas.

| Navbat | Holat | Muammo / ish | Nima o‘zgardi yoki o‘zgaradi? | Nega kerak va qanday tekshiriladi? |
| --- | --- | --- | --- | --- |
| 1 | [x] Backend regression testlari o‘tdi | Email orqali xavfli avtomatik bog‘lash | Avval Google ID bo‘yicha qidiriladi. Uchinchi tomon emaili yoki boshqa Google IDga bog‘langan hisob email mosligi sabab qabul qilinmaydi. | Bir odamning Google hisobi boshqa odamning EduJP hisobiga tasodifan bog‘lanmasligi uchun. Ruxsat etilgan va rad etiladigan bog‘lash holatlari test qilinadi. |
| 2 | [x] 11 ta identity testi o‘tdi | Access tokenning OAuth clienti tekshirilmagan | Web access tokenning `aud`, amal qilish muddati va userinfo bilan bir xil Google shaxsga tegishliligi tekshiriladi. Token URLga yozilmaydi, Authorization headerda yuboriladi. | Boshqa ilovaga berilgan Google tokeni EduJP loginida ishlamasligi uchun. Begona client, muddati o‘tgan token va boshqa subject testlari o‘tdi. |
| 3 | [x] Identity testi o‘tdi | Backend Web client ID yo‘q bo‘lsa xavfsiz to‘xtamaslik | Sozlama yo‘q yoki yaroqsiz bo‘lsa Google login `503` bilan rad etiladi. | Noto‘g‘ri server sozlamasi audience tekshiruvini chetlab o‘tmasligi uchun. Client IDsiz holat testi o‘tdi. |
| 4 | [x] Backend regression testlari o‘tdi | Profilni tugatishdan oldin ilova yopilsa bosqich yo‘qolishi | Bazaga `googleProfilePending` holati va migration qo‘shildi. `/auth/me` uni qaytaradi; mobil routing tugallanmagan profilni username sahifasiga yuboradi. | Qayta kirganda ham profilni davom ettirish uchun. Sessiyani tiklash va username saqlash testlari, keyin qurilmada qayta ochish testi kerak. |
| 5 | [x] Backend regression testlari o‘tdi | Google ID prefiksidan tuzilgan username to‘qnashuvi | Tasodifiy 20 belgili suffix ishlatiladi. Unique constraint to‘qnashuvida cheklangan qayta urinish bor; parallel login mavjud hisobni qayta ishlatadi. | Google hisobini yaratish bir xil prefiks sabab xato bermasligi uchun. To‘qnashuv va parallel yaratish testlari yozildi. |
| 6 | [x] Kod va TypeScript tekshiruvi o‘tdi | Oddiy “G” va faqat “Google” yozuvi | Google rasmiy logo asseti qo‘shildi. Tugma oq fonli; matn `Google orqali kirish`, loading va accessibility saqlandi. | Google tugmasi tushunarli va rasmiy logoli bo‘lishi uchun. Asset rasmiy manbadan olindi; qurilmadagi ko‘rinish sinovi hali alohida qoladi. |
| 7 | [x] Lint toza | Lint xatolari va ishlatilmagan o‘zgaruvchi | CommonJS yordamchi skriptlari uchun Node globals belgilandi; generatsiya qilingan `.expo`, Android/iOS va build papkalari lintdan chiqarildi. Ishlatilmagan `colors` olib tashlandi. | Manba kodi lintdan toza o‘tishi uchun. Yakuniy tekshiruvda 0 xato va 0 ogohlantirish. |
| 8 | [x] Asosiy tekshiruvlar o‘tdi | Yakuniy testlar va typecheck | Backend Google va parol regression testlari, mobil Google testlari, backend/mobil TypeScript va lint ishlatiladi. | Xavfsizlik tuzatishlari boshqa kirish yo‘llarini buzmaganini tekshirish uchun. |
| 9 | [x] Native preflight o‘tdi | Release versiyasi va native tayyorlash | Android `versionCode: 3`, ilova `1.0.2`; Expo konfiguratsiyasidan native loyiha generatsiya qilinadi. | Yangi buildni oldingi lokal versiyadan ajratish va Google native modulini to‘g‘ri ulash uchun. Play’dagi eng yuqori versionCode hali tekshirilmadi. |
| 10 | [x] Expo EAS: FINISHED | Imzolangan Android AAB build | Expo serveridagi mavjud signing kaliti bilan AAB yaratildi; production, 1.0.2 (3), `uz.edujp.app`. | [Expo build sahifasi](https://expo.dev/accounts/edujp/projects/vocabjp-preview/builds/b202cee0-7496-4dc7-a2fd-67e8e972e7a9), [AAB yuklab olish](https://expo.dev/artifacts/eas/nF6DR3oklcT5eqpRox05T66zxcurFceFyunCAVBWOss.aab). Gradle `BUILD SUCCESSFUL`; yuklangan AAB `jar verified`, upload sertifikati SHA-1 bilan mos. APK tayyorlanmadi. |
| 11 | [ ] Release oldidan zarur | Backend va yangi database migrationni serverga chiqarish | Google xavfsizlik kodi hamda `google_profile_pending` ustuni serverga birgalikda chiqarilishi kerak. | AAB ichida backend kodi bo‘lmaydi. Mobil sessiyani tiklash yangi server holatiga tayanadi; eski serverning o‘zi bu tuzatishlarni olmaydi. Hozircha serverga deploy qilinmadi. |
| 12 | [ ] Tashqi tekshiruv | Google Cloud SHA-1 va haqiqiy telefon sinovi | APK upload imzosi va Play App Signing imzosi Google Cloud Android clientlarida borligi tekshiriladi. Account tanlash, yangi/mavjud hisob, bekor qilish, logout va qayta ochish sinov qilinadi. | Unit testlar Google Cloud konfiguratsiyasini va qurilmadagi native oynani tasdiqlamaydi. |

## Sizga oddiy tushuntirish

**1–3: kim kirayotganini to‘g‘ri tasdiqlash.** Google loginida emailning bir xil chiqishi har doim hisobni birlashtirish uchun yetarli emas. Server tokenning aynan EduJP uchun berilganini tekshiradi va hisoblarni faqat xavfsiz shartlarda bog‘laydi. Mos kelmagan mavjud hisobda foydalanuvchiga oldingi kirish usulidan foydalanish xabari chiqadi.

**4–5: yangi hisobni oxirigacha yaratish.** Google hisobini tanlashdan keyin EduJP username kerak. Ilova shu payt yopilsa, keyingi ochishda shu bosqich qayta chiqishi kerak. Vaqtinchalik username esa ikki foydalanuvchi uchun bir xil bo‘lib qolmasligi kerak.

**6–8: interfeys va kodni tekshirish.** Rasmiy Google logosi va aniq yozuv foydalanuvchiga tugmaning vazifasini tushuntiradi. Testlar noto‘g‘ri tokenlar rad etilishini, to‘g‘ri kirish va parol oqimlari ishlashini tekshiradi. Lint va TypeScript koddagi xatolarni aniqlaydi.

**9–12: build va haqiqiy ishlash.** AAB — Google Play uchun fayl. Sizning oxirgi so‘rovingizga ko‘ra faqat AAB Expo EAS bulutida tayyorlanadi va mavjud upload kaliti bilan imzolanadi. Backenddagi tuzatishlar alohida serverga chiqarilishi kerak; ular AABga avtomatik qo‘shilmaydi. Oxirida Google Cloud sozlamalari va haqiqiy qurilma bilan kirish tekshiriladi.

## Hozirgi tekshiruv natijalari

- Mobil `tsc --noEmit`: o‘tdi.
- Mobil Google testlari: 7/7 o‘tdi.
- Backend Google identity testlari: 11/11 o‘tdi.
- Backend hisob yaratish/bog‘lash testlari: 12/12 o‘tdi.
- Backend parol testlari: 4/4 o‘tdi.
- Jami tegishli Google/parol testlari: 34/34 o‘tdi.
- Butun mobil papka lintida: 0 xato, 0 ogohlantirish.
- Backend TypeScript: o‘tdi.
- Prisma schema validation: o‘tdi. Lokal database migration status tekshiruvi schema engine xatosi sabab hozircha tasdiqlanmadi; databasega migration qo‘llanilmadi.
- Expo production Android cloud build: `FINISHED`; Gradle `BUILD SUCCESSFUL in 15m 47s`. Yakunlangan vaqt: 2026-10-04, 06:25 (Toshkent).
- AAB lokal nusxasi: `D:\loyiha\co\artifacts\android\EduJP-1.0.2-3.aab`, 80 685 392 bayt (76.95 MiB). Bundle config, base manifest, DEX va signing bloki mavjudligi tekshirildi.
- AAB kriptografik imzosi: `jar verified`; SHA-1 `B5:63:C3:8A:B5:3F:30:CD:83:51:5B:6E:1F:E4:1E:26:20:25:B8:84` — mavjud upload sertifikatiga mos.
- AAB SHA-256: `1189A101E775F82D3765A85DE6AF8283A991E1F9D4CD63E376BF4553CE05E04B`.
- Qo‘shimcha web frontend TypeScript tekshiruvi React type versiyalari mos kelmagani sabab `app/layout.tsx` va `AppLayoutShell.tsx` fayllarida xatolar ko‘rsatdi. Google context o‘zgarishida xato ko‘rsatmadi. Web frontendning umumiy dependency muammosi Android build tekshiruvidan alohida; bu ish doirasida tuzatilgani da’vo qilinmaydi.

## iOS

iOS sizning so‘rovingiz bo‘yicha hozirgi buildga kirmaydi. Keyin alohida iOS OAuth client ID va native build bilan sozlanadi. Soxta client ID qo‘yilmadi.

Rasmiy manbalar: [Google backend tekshiruvi](https://developers.google.com/identity/sign-in/web/backend-auth), [Google tugma dizayni](https://developers.google.com/identity/branding-guidelines), [Expo Google login](https://docs.expo.dev/guides/google-authentication/).

Bu jadval ish davomida yangilanadi; `[x]` belgilar faqat bajarilgan tekshiruvlarga qarab qo‘yiladi.
