# EduJP — darslar platformasi rejasi va yakuniy aniqlashtirishlar

Sana: 2026-10-14. Holat: **javoblar qayd etildi, backend poydevori va kompyuter panellari implementatsiyasi boshlandi**.

Asos: siz yuborgan javoblar, mavjud Expo ilova va backend kodining o‘qib tekshirilgan qismlari. Javoblaringiz o‘zgartirilmagan nusxada `EDUJP_DARSLAR_JAVOBLAR_2026-10-14.md` fayliga saqlandi.

**Belgilash:** “Talab” — javoblaringizdan olingan; “Taklif” — sizga ko‘rsatilgan yechim. 12-bo‘limdagi asl javoblaringiz saqlandi. Quyidagi matn keyingi javoblaringiz va jadvalga kiritgan o‘zgarishlaringizga moslashtirildi. Hali alohida belgilanmagan detallar implementatsiya qaydlarida ochiq ko‘rsatiladi.

### So‘nggi qarorlar

- N5: 5 bosqich, 25 dars; har bosqichda dastlab 5 dars. Sarlavhalar paneldan tahrirlanadi.
- Vocab: kamida 60%; imtihon: kamida 80%. Har bo‘lim 25%.
- Level2: paneldan yoqiladi/o‘chiriladi. Yoqilganida barcha noyob mavzu so‘zlari saqlangan va kamida 2-daraja; ochilgan dars qayta yopilmaydi. Dastlab o‘chiq, chunki majburiyligi hali yakuniy belgilanmagan.
- Imtihon: kunlik oyna 10:00–10:00 Asia/Tashkent; backgroundga chiqish 0%, tarmoqni aniqlash uchun 15 soniyalik heartbeat chegarasi.
- Qurilma: qat’iy oldindan bog‘lash emas; boshqa telefondan yangi login avvalgi sessiyani chiqarib yuboradi. Bu butun akkauntga tegishli.
- Kurs alohida Click orqali sotiladi; sotib olingan muddatga EduJP Premium ham beriladi. To‘lov integratsiyasi alohida bosqichda.
- Ishchi va tekshiruvchi qo‘lda dars ochishi, sinov kirishi berishi mumkin. Barcha amallar kurs doirasida, sabab va audit bilan.
- Tekshiruvchi kontentni tahrirlaydi, tekshiradi va kursni nashr qiladi; ishchi tasdiqlash/nashr huquqini olmaydi. O‘z tahririni tasdiqlashga OWNERdan tashqari boshqa tekshiruvchi kerak.
- Panellar faqat PC uchun; ilova ichida yoki mobil panel qilinmaydi.
- PDF yopiq ko‘rish, videolar online. Dastlabki striming byudjeti $20; Enterprise DRM dastlabki variantga kiritilmagan.
- Provider/EAS/Apple hisoblari hali tayyor emas, siz bir-ikki kunda tayyorlaysiz. Qat’iy 14 kun kutish yo‘q: ish texnik bog‘liqliklar tartibida imkon qadar tez bajariladi.

## 1. Mahsulot chegarasi

Talab: EduJP ichidagi bitta, sizga tegishli onlayn ta’lim platformasi. Birinchi kurs N5, keyin N4 va boshqa kurslar qo‘shilishi mumkin. Android, iPhone va iPad asosiy qurilmalar; xodimlar uchun web panellar kerak.

Bu ishga kiradi:

- Mavjud darslar xaritasini serverdagi kurs tuzilmasiga ulash va kengaytirish.
- Har darsda Vokabulyar, Grammatika, Misollar, Imtihon; foiz, qulf, natijalar.
- Video striming, kitob mavzusini bog‘lash, ixtiyoriy matn/rasm/fayl bloklari.
- Ishchi va o‘quv bo‘limi uchun **ikkita alohida interfeys va alohida vakolat**.
- Kursni tekshirish, tasdiqlash va to‘liq paket sifatida ommaga chiqarish.
- Bir qurilma qoidasi, himoyalangan kirish, qo‘lda ochish tarixi, push eslatmalar.
- To‘lov tizimi keyin ulanishi uchun kursga kirish huquqi chegarasi.

To‘lov provayderlari, tarif sotib olish ekranlari va mavjud asosiy admin panelni qayta qurish alohida ish bo‘lib qoladi. Kurs panellari shu rejaning ichida. Ko‘p markazli tizim, filiallar va CRM talab qilinmaydi.

## 2. Kurs va kontent tuzilmasi

```text
Kurs: N5
  Bosqichlar: xaritadagi rangli sarlavhalar
    Tartibli darslar: 25 ta, dastlab har bosqichda 5 ta
      Vokabulyar → 1 video + kitob mavzulari + ixtiyoriy bloklar + aralashma
      Grammatika → 1 video + ixtiyoriy bloklar
      Misollar → 1 video + ixtiyoriy bloklar
      Imtihon → shu darsning savollari + davomiylik + natijalar
```

Talab: hozirgi 20 dars/4 bosqich cheklovi yakuniy emas. Dastlab tartib, bosqichlar va xarita geometriyasini siz bilan developer boshqaradi; xodim tayyor tuzilmadagi kontentni to‘ldiradi.

Talab: dars nomi, bo‘lim nomlari, video tagidagi matn va qo‘shimcha bloklarning ko‘rinishi paneldan boshqariladi. Taklif: bo‘limning ko‘rinadigan nomini o‘zgartirish mumkin, ammo ichki turi saqlanadi. Masalan, “Grammatika”ni “Bunpou” deyish video tugallanish qoidasini almashtirmaydi.

To‘rtta asosiy bo‘lim majburiy. Qo‘shimcha matn, rasm va fayl bo‘lmasligi mumkin. Taklif: vocab mavzusi majburiy, chunki aralashma va 2-daraja talabi unga bog‘liq. Minimal o‘yin so‘zlari soni ham nashrdan oldin tekshiriladi.

## 3. O‘quvchi oqimi va progress

| Bo‘lim | Tugallanish talabi | Darsga hissasi |
| --- | --- | --- |
| Vokabulyar | Shu darsning mavzularidan tuzilgan aralashma natijasi kamida 60% | 25% |
| Grammatika | Videoda davomiylikning kamida 90% nuqtasiga yetish | 25% |
| Misollar | Videoda davomiylikning kamida 90% nuqtasiga yetish | 25% |
| Imtihon | Barcha biriktirilgan savollar bo‘yicha kamida 80% | 25% |

Talab: videoni oldinga surishga ruxsat bor. Shu sabab grammatika/misollarda yig‘ilgan tomosha vaqti emas, **eng uzoq yetilgan nuqta** hisoblanadi. Bu o‘quv mezoni; haqiqatan 90% vaqt tomosha qilinganini isbotlamaydi. Vocab tugallanishiga video 90% sharti qo‘shilmadi: siz bu bo‘lim uchun maxsus test deb javob bergansiz.

Imtihon birinchi uch bo‘lim tugagach ochiladi. Faqat sahifani ochish, video tugmasini bosish yoki mavzuni saqlash progress bermaydi. Dars foizi 0/25/50/75/100 bo‘ladi; videoning ichki ko‘rilish foizi alohida ko‘rinadi.

**Keyingi dars uchun ikkita alohida shart:**

1. Oldingi darsning to‘rtta bo‘limi tugagan — 100%.
2. Oldingi darsning talab qilinadigan so‘zlari serverda kamida 2-darajaga yetgan — bu shart admin paneldan yoqiladi/o‘chiriladi, chunki uning majburiy bo‘lishi hali yakuniy belgilanmagan. Shart yoqilganda server so‘z darajalarini tekshiradi; o‘chirilganda keyingi dars ochilishi uchun oldingi darsning 100% tugallanishi yetarli.

Kelishilgan: shart yoqilganida biriktirilgan mavzulardagi barcha noyob so‘zlar saqlangan va `level >= 2` bo‘lishi kerak. Faqat foydalanuvchi saqlagan kichik to‘plamni tekshirish talabni chetlab o‘tishga imkon beradi.

Level2 sharti yoqilganida 100% bo‘lib, so‘zlar hali tayyor bo‘lmasa: “Dars tugadi. Keyingi dars uchun 34/48 so‘z 2-darajaga yetgan” va “So‘zlarni mashq qilish” tugmasi ko‘rinadi. Keyingi tugma qulfda qoladi. Shart o‘chiq bo‘lsa 100% yetarli.

Taklif: ochilgan dars qayta qulflanmaydi. Keyin noto‘g‘ri javob tufayli so‘z darajasi tushishi yoki mavzuga yangi so‘z qo‘shilishi oldingi ochilishni bekor qilmaydi. Ungacha shart serverdagi joriy mavzu va progressdan hisoblanadi. Talab bo‘yicha kontent yangilansa avvalgi tugallanish saqlanadi.

Mahalliy progress fayli faqat ekran keshi bo‘ladi. Server natijani hisoblaydi; lokal saqlash yoki so‘rovda yuborilgan “completed: true” bilan qulfni ochib bo‘lmaydi. Hozirgi demo/mahalliy foizlar tasdiqlangan server progressiga avtomatik aylantirilmaydi.

## 4. Mavjud lug‘at, o‘yin va JLPT bilan ulanish

Kod tekshiruvida aniqlangan holatlar:

| Mavjud qism | Nima bor | Rejadagi foydalanish |
| --- | --- | --- |
| `vocabulary.service.ts → toggleSaveTopic` | Mavzuni saqlash yetishmayotgan SavedWord va UserWordProgress yozuvlarini ham yaratadi; kitobni saqlamaydi. Qayta bosish saqlashni bekor qilishi mumkin | Shu xatti-harakat saqlanadi; tugma holati va takroriy bosish nazorat qilinadi |
| `UserWordProgress` | Daraja 1–5; yangi so‘z 1-daraja | 2-daraja sharti shu jadvaldan olinadi |
| `game.service.ts` | Bir darajaga o‘tish uchun 3 XP; MIXED server sessiyasi va natija tekshiruvi bor | Kurs sessiyasi darsga va ruxsat etilgan mavzularga serverda bog‘lanadi |
| `mixedScoring.ts` | MIXED natijasiga TEST/WRITE kiradi; MATCH SRS va bahoga kirmaydi; ko‘rsatiladigan foiz yaxlitlanadi | O‘tish aniq nisbatdan hisoblanadi, yaxlitlangan ekran foizidan emas |
| `jlpt.service.ts` | Javob kaliti topshirishdan oldin berilmaydi; server taymeri va baholash, yakuniy sharh bor | Savol ko‘rinishi va ishlash tajribasi qayta ishlatiladi |
| Mavjud JLPT qoidalari | Davom ettirish mumkin; darajaga xos o‘tish mezonlari va coin mukofoti bor | Kursda alohida 80%, 5 muvaffaqiyatsiz urinish, chiqishda 0 qoidalari bo‘ladi |
| `entitlement.service.ts` | FREE uchun standart 500 saqlangan so‘z chegarasi va o‘yin kirish cheklovlari bor | Kurs muddatiga Premium qo‘shiladi; mavjud cheklovlar Premium orqali boshqariladi |
| Auth | JWT, refresh token aylanishi va bekor qilish mavjud; qurilmaga bog‘lash tekshiruvi yo‘q | Qurilma/sessiya nazorati qo‘shilishi kerak |
| Prisma Role | Faqat USER va ADMIN | Ishchiga umumiy ADMIN berilmaydi; alohida kurs vakolati qo‘shiladi |

Faqat EduJP asosiy admini joylagan va o‘quvchi ochishi mumkin bo‘lgan kitob/mavzular tanlanadi. Ishchi yangi kitob yoki mavzu yaratmaydi. Har bog‘lanishda kitob nomi, mavzu nomi, so‘z soni va “Ochish / Saqlash” ko‘rinadi. Bitta yoki bir nechta mavzu bog‘lash mumkin; odatiy holat bitta.

**Aniqlashtirish:** javoblar faylida 27-savol ostidagi “bog‘lash yetarli, EduJP admin yaratadi” javobi mazmunan 26-savolga tegishli. Videodan oldin mavzuni ochish masalasi javobsiz; 12.6-savolga kiritildi.

Mavjud o‘yin sessiyasi bitta topicId bilan ishlaydi. Bir nechta mavzu bog‘langanda kursga tegishli birlashgan so‘z to‘plami uchun kichik kengaytma kerak. Oddiy foydalanuvchi yuborgan lessonId/topicIds asosida begona yoki yopiq darsdan so‘z olishga ruxsat berilmaydi. Aralashma natijasi boshqa mavzudan kelib vocabni tugallay olmaydi.

## 5. Dars imtihoni

Talablar:

- Savollarni ishchi aynan shu darsga qo‘lda yoki Excel orqali qo‘shadi.
- Admin nechta savol kiritsa, barchasi beriladi; boshqa darsdan savol qo‘shilmaydi.
- Standart vaqt 30 daqiqa, paneldan o‘zgartiriladi.
- Birinchi urinishda savol va variantlar kiritilgan tartibda.
- Qayta urinishlarda savollar tartibi saqlanadi, faqat variantlar aralashadi.
- O‘tish kamida 80%; natijada to‘g‘ri/noto‘g‘ri savollar ko‘rsatiladi.
- Besh muvaffaqiyatsiz urinishdan keyin “Qayta o‘qib chiqing” ekrani va ochilish vaqti.
- Internet uzilishi yoki ilovadan chiqish 0% natija bo‘lishi kerak.

Taklif: bir savol bir ball. Masalan, 26 savoldan 21 tasi to‘g‘ri bo‘lsa 80% dan oshadi; 20 tasi yetmaydi. Javobsiz savollar noto‘g‘ri sanaladi. 80% ni yaxlitlab olish bilan o‘tkazilmaydi.

Har urinish boshlanganda savollar, to‘g‘ri javoblar, variant tartibi, vaqt va kontent versiyasi serverda urinishga mahkamlanadi. Ishchi imtihon vaqtida testni tahrirlashi faol urinishni o‘zgartirmaydi. Variantning ko‘rinadigan joyi emas, haqiqiy variant ID si yuboriladi. Kalit faqat tugagan urinishni ko‘rishda chiqariladi.

Taklif: urinish yakuni tranzaksiyada bir marta yoziladi. Ketma-ket bosish, qayta so‘rov va ikki qurilma natijani ikki marta hisoblamaydi. Bitta dars uchun bir faol urinish; savollarga kirish urinish va qulf tekshiruvidan o‘tadi.

**Chiqish bo‘yicha texnik chegara:** telefonning Home tugmasi, tizim yopishi yoki quvvat o‘chishini ilova to‘liq to‘sib qo‘ya olmaydi. Ilova ichidagi orqaga chiqish to‘siladi; background aniqlansa sessiya 0% bilan tugaydi; server aloqasi oxirgi heartbeatdan 15 soniya uzilsa ham 0%. Bu soniyaning o‘zida aniqlash kafolati emas. Qo‘ng‘iroq/Control Centerning qisqa inactive holatini background bilan adashtirmaslik haqiqiy qurilmada tekshiriladi.

Taklif: vaqt tugashi odatiy yakun bo‘lib, mavjud javoblar baholanadi; majburiy uzilish holati alohida 0% sabab kodi bilan yoziladi. Uzilish, vaqt tugashi va 80% dan past natija muvaffaqiyatsiz urinishlar hisobiga kiradi. Mavjud JLPTga ushbu yangi siyosat ko‘chirilmaydi.

Kelishilgan: urinishlar oynasi Asia/Tashkent bo‘yicha 10:00 dan keyingi kun 10:00 gacha. Sana/soat serverdan olinadi; telefon vaqtini o‘zgartirish qulfni ochmaydi. Uzilishdagi 0% muvaffaqiyatsiz urinish hisobiga kiradi.

Kurs imtihonidan coin/XP berish javoblarda belgilanmagan. Taklif: dastlab faqat progress va natija; JLPT mukofotini avtomatik ko‘chirmaslik.

## 6. Ishchi paneli — qulay kundalik jarayon

Kelishilgan: faqat kompyuter uchun web panel. Ilova ichida yoki telefon uchun panel kerak emas. Alohida layout va vakolatlar; mavjud asosiy admin menyusi va uning huquqlari berilmaydi.

**Asosiy ekran:** kurs tanlash → bosqich va darslar ro‘yxati. Har dars yonida 3 video holati, mavzu bog‘langanligi, test savollari soni, qoralama/tekshiruv/izoh/tasdiq holati. “Davom ettirish” oxirgi tahrirlangan darsni ochadi.

**Dars muharriri:** chapda darslar, markazda to‘rtta bo‘lim, o‘ngda o‘quvchi ko‘rinishining previewi. Bu kompyuter panelidagi preview; alohida mobil panel emas. Har bir joyda nima saqlanganini va nima yetishmayotganini ko‘rsatadi.

Ishchi boshqaradigan narsalar:

| Maydon | Paneldagi qulaylik |
| --- | --- |
| Dars va bo‘lim sarlavhasi, tavsif | Mobil preview; uzun nom sig‘ishini ko‘rish; bo‘sh nom tekshiruvi |
| Har bo‘limning videosi | Faylni tashlash/tanlash, foiz va qolgan vaqt, davom ettirish/qayta urinish, qayta ishlash holati |
| Video almashtirish | Yangi video tayyor bo‘lmaguncha nashrdagi eski video ishlaydi |
| Video pastidagi matn | Oddiy muharrir: sarlavha, paragraf, ro‘yxat; xavfsiz format |
| Rasm/fayl | Preview, nom, izoh, tartib; ko‘rsatish/yashirish; olib tashlashdan oldin kontentning draft versiyasi |
| Kitob/mavzu | Qidiruv, kitob bo‘yicha tanlash, mavzu va so‘zlarni preview, bir nechta mavzu tanlash |
| Savollar | Bitta savolni yozish, nusxalash, joyini almashtirish, variantlar, to‘g‘ri javob va ixtiyoriy izoh |
| Excel | Namuna fayl, yuklashdan oldin preview, xato satrlar va sabablar; qabul qilinmagan fayl bazaga qisman tushmaydi |
| Imtihon vaqti | Standart 30, musbat va cheklangan qiymat; umumiy savollar soni avtomatik |
| Saqlash | Avtomatik draft saqlash, “Saqlandi / Saqlanmoqda / Xato” belgisi, saqlanmagan holatda ogohlantirish |
| Tekshiruv | Yetishmayotgan majburiy qismlar ro‘yxati, “Tekshiruvga yuborish”, qaytgan izohni aynan tegishli joyda ko‘rish |

Taklif: ixtiyoriy bloklar tartibi o‘zgartiriladi, har blok yoqiladi/o‘chiriladi. Video tagidagi eski yaponcha motivatsion kartaning o‘rnida shu kontent bo‘ladi. To‘rtta asosiy bo‘limni o‘chirish mumkin emas. Fayl turlari va yuklab olish huquqi 12.10-savolda.

Taklif: ko‘p video tanlanganda yuklash navbati va har faylning dars/bo‘limga biriktirilishi ko‘rsatiladi; bu kursni ommaga chiqarish bilan bir xil operatsiya emas. Uzilgan katta faylni davom ettirish birinchi versiyaga kiritiladi.

## 7. Tekshiruvchi paneli va nashr

Talab: ishchi joylaydi, o‘quv bo‘limi tekshiradi/tasdiqlaydi. Kurs avval butunlay tayyorlanadi, keyin bir martada ommaga chiqariladi.

Taklif etilayotgan jarayon:

```text
Qoralama → Tekshiruvga yuborilgan → Izoh bilan qaytarilgan / Tasdiqlangan
                                           ↓
                          Kursdagi barcha darslar tasdiqlangan
                                           ↓
                           Kurs paketini ommaga chiqarish
```

Tekshiruvchi panelida navbat, darsning o‘quvchi ko‘rinishi, uch video, savollarning kaliti/izohlari, mavzu bog‘lanishi va majburiy qismlar tekshiriladi. “Tasdiqlash” yoki “Izoh bilan qaytarish” mavjud. Qaror, muallif, sana va kontent versiyasi saqlanadi.

Taklif: tasdiqlangan versiya keyin tahrirlansa yangi draft hosil bo‘ladi va qayta tekshiruvga tushadi. Ommadagi versiya yangi tasdiqlangan versiya chiqquncha o‘zgarmaydi. Ishchi o‘z ishini tasdiqlamaydi. Butun kurs chiqarilishi bitta DB tranzaksiyasi bilan versiyani almashtiradi; videolar oldindan tayyor bo‘lishi kerak.

Kelishilgan talqin: tekshiruvchi tasdiqlash va kurs paketini ommaga chiqarish ishlarini bajaradi. Ishchida tasdiqlash/nashr huquqi yo‘q; siz OWNER sifatida ikkalasini ham qila olasiz.

Taklif: darslarni o‘chirish o‘rniga arxivlash. Natijalar, urinishlar va audit saqlanadi; xavfli video/materialni vaqtincha yopish alohida. Arxivlangan materialga eski o‘quvchi kirishi sizning qaroringizga bog‘liq.

## 8. Vakolatlar va qo‘lda ochish xavfsizligi

| Amal | Ishchi | Tekshiruvchi | Siz, kurs egasi |
| --- | --- | --- | --- |
| Draft kontent va savollar yozish | Ha | Ha | Ha |
| Kontentni tasdiqlash | Yo‘q | Ha | Ha |
| Kursni ommaga chiqarish | Yo‘q | Ha | Ha |
| Kitob/mavzu yaratish | Yo‘q | Yo‘q | Mavjud EduJP admin jarayoni |
| To‘lov va umumiy foydalanuvchilar admini | Yo‘q | Yo‘q | Mavjud asosiy panel |
| Dars qulfini qo‘lda ochish | Ha | Ha | Ha |
| Yangi login bilan avvalgi sessiyani yopish | Akkaunt tizimida avtomatik | Akkaunt tizimida avtomatik | Akkaunt tizimida avtomatik |
| Kursga sinov kirishini berish | Ha | Ha | Ha |

Kurs xodimi uchun alohida vakolat yozuvi; mavjud USER akkaunti umumiy ADMINga aylantirilmaydi. Panel yashirish yetarli emas — har API amali serverda tekshiriladi. Xodim kirishlari shaxsiy; umumiy parol bo‘lmaydi. Sezgir amallarda qayta autentifikatsiya va 2FA rejalashtiriladi.

Qo‘lda ochishda foydalanuvchi, dars, sabab, bajargan shaxs, oldingi/keyingi holat va vaqt auditga yoziladi. Ochish avtomatik 100% yoki so‘zlarning levelini o‘zgartirmaydi; maxsus ruxsat sifatida ko‘rinadi. Ishchi va tekshiruvchi faqat biriktirilgan kursida ochadi. Test cheklovini olib tashlash va progressni o‘zgartirish boshqa, alohida vakolatlar; ularni qo‘lda ochish huquqi avtomatik bermaydi.

## 9. Video, qurilma va himoya

Talab: video mavjud VPSda saqlanmaydi, tashqi strimingda. Online, tezlik, pauza, surish, to‘liq ekran, xira/shaffof boshqaruv, DVD kabi harakatlanadigan foydalanuvchi belgisi.

Taklif: dastlab Bunny Stream Volume bilan sinov. Yakuniy tanlov O‘zbekistondagi Android/iPhone/iPad va mobil internetdagi haqiqiy playback natijasidan keyin. HLS + moslashuvchan sifat; bepul standart encoding, keraksiz pulli encoding/subtitr xizmatlari o‘chirilgan.

Yuklash: ishchi → backenddan shu fayl uchun vaqtinchalik ruxsat → to‘g‘ridan-to‘g‘ri strimingga yuklash → processing → tayyor holat. Katta fayl VPS orqali o‘tmaydi. API kalitlari backendda qoladi. Bunny TUS davom ettiriladigan va oldindan imzolangan uploadni qo‘llaydi. [Bunny TUS hujjati](https://bunny.net/docs/stream/tus-resumable-uploads)

Video tayyorligi imzolangan webhook orqali tekshiriladi; takroriy/out-of-order xabarlar holatni noto‘g‘ri qaytarmaydi. Zarur holatda provider API bilan qayta tekshirish ishlaydi. [Bunny webhook hujjati](https://bunny.net/docs/stream/webhooks)

Playback boshlashdan oldin server: akkaunt → qurilma/sessiya → kursga huquq → nashrdagi versiya → dars qulfini tekshiradi. Keyin bitta video uchun qisqa muddatli imzolangan playback ruxsati beradi. Ilova yangi tokenni muddati tugashidan oldin oladi; seek va sifat almashtirishda ham manifest/segment himoyasi ishlashi sinovdan o‘tadi. Oddiy iframe tokeni native HLSni himoyalash o‘rniga ishlatilmaydi. [Bunny token qatlamlari](https://bunny.net/docs/stream/security)

Taklif etilayotgan himoya:

- Public video havolalari va MP4 fallback/yuklab olish o‘chiriladi; original nusxalarga foydalanuvchi kirishi yo‘q.
- Butun akkaunt uchun bitta faol login sessiyasi. Boshqa telefondan login yangi server sessiyasini yaratadi va avvalgi access/refresh sessiyalarini bekor qiladi; qat’iy hardware binding talab qilinmaydi.
- Yangi login sabab bekor qilingan eski refresh token rotation grace orqali qayta qabul qilinmaydi. Eski telefonning so‘rovi yangi telefon sessiyasini bekor qilib yubormasligi kerak. Oldin chiqarilgan CDN tokeni o‘z muddati tugaguncha ishlashi mumkin; tokenning qisqa muddati shu oynani kamaytiradi.
- Video ustida server bergan qisqa user ID harakatlanadi. Telefon raqamini to‘liq ko‘rsatish o‘rniga ID tavsiya qilaman.
- O‘quvchi fullscreen rejimida ham watermark qoladigan maxsus player layout. JS qatlamining native fullscreen bilan yo‘qolishi sinovdan o‘tadi; zarur bo‘lsa shu ilovaning o‘z fullscreen sahifasi ishlatiladi.
- Screen capture va app switcher himoyasi; screen recording, fullscreen, iPad split-screen va aylantirish real qurilmalarda tekshiriladi.
- Offline download, PiP va tashqi playback birinchi versiyada yopiq deb taklif qilinadi.
- Tokenlar, telefon raqamlari va provider kalitlari logga ochiq yozilmaydi; ruxsat xatolari va noodatiy playback tezligi kuzatiladi.

Expo SDK 57 video API HLS, Android Widevine va iOS FairPlay sozlamalariga ega. Bu provider bilan DRM tayyor ishlashini kafolatlamaydi; litsenziya va sertifikat integratsiyasi alohida sinov talab qiladi. Native Android fullscreen JSni pauza qilishi mumkin, shu sabab suzuvchi watermark uchun fullscreen yechimi alohida tanlanadi. [Expo 57 video hujjati](https://docs.expo.dev/versions/v57.0.0/sdk/video/)

Expo screen-capture moduli tizim qo‘llaydigan screenshot/recording himoyasini beradi. Bu tashqi kamera yoki o‘zgartirilgan qurilmadan nusxa olishni 100% to‘xtatmaydi. Ilova ustidagi watermark ham videoning ichiga har foydalanuvchi uchun qayta kodlangan belgi emas. [Expo 57 ScreenCapture](https://docs.expo.dev/versions/v57.0.0/sdk/screen-capture/)

Cloudflare alternativa: private video va signed token orqali HLS/DASHga vaqtinchalik kirish beradi. Bu mexanizm DRMning o‘zi deb olinmaydi. [Cloudflare signed URLs](https://developers.cloudflare.com/stream/viewing-videos/securing-your-stream/)

Bir faol akkaunt sessiyasi sharti ro‘yxatdan o‘tishdagi shartlar matniga qo‘shiladi: boshqa qurilmada kirish avvalgi qurilmadan chiqishni bildiradi. Eski akkauntlar uchun tushunarli xabar va yangilangan shartlar ko‘rsatiladi. Shartlar matnini texnik talab sifatida tayyorlaymiz; bu hujjat uning yakuniy huquqiy matni emas.

## 10. Striming xarajati

Narxlar 2026-10-14 da rasmiy hujjatlardan tekshirildi. Bunny: Volume $0.005/GB, Standard Europe/North America $0.01/GB, Asia/Oceania $0.03/GB; asosiy saqlash $0.01/GB/oy. Qayta kodlangan sifatlar ham saqlash hajmiga kiradi. Enterprise DRM $99/oy/library va litsenziya to‘lovi $0.005 dan; **$20 byudjetga bu DRM sig‘maydi**. [Bunny narxlari](https://bunny.net/docs/stream/pricing)

Cloudflare: saqlash har 1,000 daqiqalik sig‘im uchun $5/oy, yetkazish har 1,000 daqiqa uchun $1. Oldindan buffering ham hisoblanishi mumkin. [Cloudflare narxlari](https://developers.cloudflare.com/stream/pricing/)

Quyidagilar **bizning taxminiy hisobimiz**, provider kafolati emas. Faraz: har o‘quvchi 30 kun, kuniga 20 daqiqa ko‘radi; Bunny o‘rtacha 1.5 Mbps, saqlashdagi barcha sifatlar jami 100 GB; Cloudflare saqlash sig‘imi 1,000 daqiqa. Soliq, DRM, backend, build va boshqa xizmatlar kiritilmagan.

| Oylik faol tomoshabin | Ko‘rish daqiqalari | Bunny trafik, taxmin | Bunny Volume: trafik + $1 storage | Cloudflare: delivery + $5 storage |
| --- | --- | --- | --- | --- |
| 20 | 12,000 | 135 GB | $1.68 | $17 |
| 200 | 120,000 | 1,350 GB | $7.75 | $125 |
| 2,000 | 1,200,000 | 13,500 GB | $68.50 | $1,205 |

Formula: `GB ≈ daqiqa × 60 × Mbps / 8 / 1000`. Shu farazlarda Bunny Standard Asia delivery 2,000 o‘quvchi uchun taxminan $405 va storage bo‘ladi. Region haqiqiy CDN routingga bog‘liq; foydalanuvchi mamlakatining o‘zidan aniq tarifni va’da qilib bo‘lmaydi.

2,000 ro‘yxatdan o‘tgan foydalanuvchi 2,000 faol tomoshabin degani emas. $20 pilot uchun yetishi mumkin, ammo faol ko‘rish ko‘payganda qat’iy kafolat bo‘lmaydi. Mazkur Bunny Volume farazida $1 storage ajratilsa qolgan $19 taxminan 337,778 daqiqa/oy, ya’ni 600 daqiqadan qariyb 563 tomoshabinga teng. Real bitrate va buffering bu raqamni o‘zgartiradi.

Taklif: sarf kuzatuvi va $15/$20 chegaralariga yaqinlashganda egaga xabar. Byudjet oshsa oqimni darhol to‘xtatishmi yoki ogohlantirishdan keyin davom etishmi — 12.9-savol. 100–150 bir vaqtdagi tomoshabin asosan CDN yukidir; backendda kirish va progress so‘rovlari alohida yuk sinovidan o‘tadi.

## 11. Backend, bosqichlar va qabul mezonlari

### Ma’lumotlar va API rejasi

Taklif: mavjud Express/Prisma/Postgresga kurs moduli qo‘shiladi. Nomi yakuniy bo‘lmagan asosiy yozuvlar:

| Yozuv | Vazifasi |
| --- | --- |
| Course / CourseChapter / CourseLesson | N5/N4, bosqichlar, darslar tartibi va barqaror ID |
| CourseRevision / LessonRevision / SectionContent | Draft, tekshiruv va nashrdagi kontent versiyasi; bo‘lim nomi va qo‘shimcha bloklar |
| LessonTopicLink | Mavjud Topic IDlari, bog‘lanish tartibi; yangi lug‘at nusxasi yaratilmaydi |
| VideoAsset / UploadSession | Provider video ID, processing holati, duration, upload kuzatuvi |
| CourseExamQuestion / Choice / Group | Darsga tegishli savol, variant, matn/rasm/audio guruhlari; asosiy JLPT bankidan ajratilgan |
| CourseExamAttempt / Answer | Snapshot, tartib, deadline, heartbeat, natija va tugash sababi |
| SectionProgress / LessonUnlock | Bo‘lim tugallanishi, dalil sessiyasi, erishilgan yoki qo‘lda berilgan ruxsat |
| CourseEnrollment | Kursga kirish, muddati, manbasi; keyingi to‘lov integratsiyasi chegarasi |
| CourseStaffAccess / ReviewDecision / AuditEvent | Xodim vakolati, kontent tasdig‘i va sezgir amallar tarixi |
| DeviceBinding / PlaybackSession / PushToken | Qurilma, sessiya bekor qilinishi, video kirishi va eslatmalar |

API guruhlari: kurs/xarita, dars kontenti, progress va unlock sababi; video playback-session va progress; course mixed-session; exam start/answers/heartbeat/finish/review; ishchi draft/upload/import/submit; tekshiruvchi queue/approve/return; egaga release/access/device-reset/manual-unlock.

Barcha ID bo‘yicha kirish tekshiriladi. Qulf faqat ekrandagi disabled tugma emas: deep link, video tokeni, fayl, savol va aralashma API ham yopiq bo‘ladi. Provider xabaridan kelgan URLlar va foydalanuvchi fayllari tekshiriladi. PDF/rasm uchun xavfsiz fayl turlari, hajm chegarasi va yopiq asset kirishi qo‘llanadi.

Boshlashdan oldin amaldagi DB zaxirasi va tiklash sinovi. Migratsiyalar qo‘shuvchi bo‘ladi; mavjud lug‘at, JLPT, saqlangan mavzu va progress o‘chirilmaydi. Kurs moduli alohida feature flag bilan pilotga ochiladi. Nosoz release bo‘lsa oldingi kontent versiyasi tiklanadi; yozilgan natijalar yo‘qotilmaydi.

### Push va to‘lov chegarasi

Taklif: ruxsat so‘raladigan push, o‘quvchi tanlaydigan eslatma vaqti, o‘chirish sozlamasi va takroriy xabarlarni cheklash. Avval “Darsni davom ettiring”; keyin kursning katta release xabari. Push dars/qulf tekshiruvini chetlab o‘tmaydi. Kursni ommaga chiqarish va push yuborish alohida, takrorlanmaydigan amallar.

Android remote push Expo Go’da ishlamaydi; development/release build va FCM/APNs sozlamalari kerak. iPhone/iPadni ham haqiqiy buildda tekshiramiz. [Expo 57 Notifications](https://docs.expo.dev/versions/v57.0.0/sdk/notifications/)

To‘lovni hozir qurmasdan, pilot akkauntlariga vakolatli kurs xodimi enrollment beradi. Kelajakdagi tasdiqlangan Click to‘lovi kurs huquqi va shu muddatga EduJP Premiumni bitta tranzaksiyada, bir marta yaratadi/uzaytiradi. 6 oylik kurs = 6 oylik kurs huquqi va Premium. Oldingi uzoqroq yoki lifetime Premium qisqartirilmaydi. Premiumning o‘zi alohida N5 kurs huquqini avtomatik bermaydi.

### Ish ketma-ketligi — qat’iy 14 kunlik cheklov yo‘q

Siz ishni imkon qadar tez bajarishni so‘radingiz; 14 kun kutish yoki aynan shu muddatda tugatish sharti yo‘q. Ish quyidagi bog‘liqliklar tartibida bajariladi. Joriy bajarilgan/qolgan holat `EDUJP_DARSLAR_ISHLAR_ROYXATI.md` da yuritiladi. Bunny kutubxonasi 2026-10-15 da API orqali tekshirildi; private CDN tokeni va EAS/Apple qurilma sinovlari hali yakunlanmagan. Haqiqiy N5 kontentini yozish/tasvirga olish xodimning alohida ishidir.

| Tartib | Ish | Tekshiriladigan natija |
| --- | --- | --- |
| 1 | Talablar, API/schema va alohida sinov muhiti | Asl javoblar saqlangan, ishlab turgan bazadan ajratilgan tekshiruv |
| 2 | Qo‘shuvchi DB migratsiyasi, kurs vakolatlari, enrollment, server progress/qulf | Birinchi dars 0%; API orqali yopiq dars ochilmaydi; rol aralashmaydi |
| 3 | Ishchi muharriri, video upload, bloklar, topic selector, test editor/Excel | Xodim bitta to‘liq darsni qo‘lda va import orqali tayyorlaydi |
| 4 | Tekshiruvchi, revision, kursni paket sifatida chiqarish, Expo kontent/player | Izoh bilan qaytarish, qayta tasdiq va butun release ishlaydi |
| 5 | MIXED bog‘lanishi, SRS level2, course exam, 5 urinish/vaqt/uzilish | Natija va qulf serverdan; mavjud JLPT va lug‘atga regressiya yo‘q |
| 6 | Yagona faol login, override/audit, push va sarf kuzatuvi | Ruxsatsiz odam override qilolmaydi; eski sessiya bekor; haqiqiy push |
| 7 | Bunny live upload/playback va Android/iPhone/iPad tekshiruvi | Seek, token yangilanishi, watermark/fullscreen, capture va sekin tarmoq |
| 8 | Yuk/regressiya, backup restore, production tayyorgarligi va 20 kishilik pilot | Jiddiy xatolar yopiladi; zaxira/tiklash va pilot natijalari qayd etiladi |

Barcha talablar reja ichida. Vaqtga sig‘masa biror talab indamay olib tashlanmaydi: bajarilgan ish, qolgan ish va pilotga ta’siri bilan jadval qayta kelishiladi. Provider/native himoya prototipi muvaffaqiyatsiz bo‘lsa undan keyingi bosqichlar shu dalilga ko‘ra qayta rejalashtiriladi.

### Qabul mezonlari

- Birinchi dars 0%, keyingilari yopiq; API va deep link ham cheklangan.
- Har bir haqiqiy bo‘lim yakuni 25%; takroriy so‘rov qo‘shimcha foiz bermaydi.
- Level2 yoqilganda 100% + barcha noyob so‘zlar level2 keyingi darsni ochadi; shart o‘chiq bo‘lsa faqat 100%. Kichik saqlangan to‘plam yoki unsave bilan shartni chetlab o‘tib bo‘lmaydi.
- Mavzu ayni mavjud saqlanganlar va o‘yinlarda ko‘rinadi; book saqlanmaydi; save/unsave xatti-harakati o‘zgarmaydi.
- Aralashma faqat tegishli dars manbasidan; bahoni client belgilamaydi.
- Imtihon birinchi uch bo‘limdan keyin; barcha savollar, 80% aniq chegara, variant shuffling, deadline va 5 muvaffaqiyatsiz urinish tekshirilgan.
- Background/uzilishning kelishilgan holatlari 0% va sabab bilan tugaydi; telefon vaqtini almashtirish ta’sir qilmaydi.
- Ishchi draft yozadi, tekshiruvchi tasdiqlaydi; ruxsatsiz boshqa panel/APIga kirib bo‘lmaydi.
- Tahrir nashrdagi kurs va faol imtihonni buzmaydi; eski progress qoladi; release to‘liq paket.
- Video native Android/iPhone/iPad, past internet, seek, tezlik, fullscreen va token yangilanishida ishlaydi; watermark va capture himoyasi sinovdan o‘tgan.
- Yangi login eski sessiyani serverda bekor qiladi; kurs ishchisi/tekshiruvchiga qo‘lda ochish va sinov huquqi auditli.
- Excel xatolari nashrdan oldin ko‘rsatiladi; uzilgan upload davom etadi; failed processing nashrni to‘sadi.
- 150 faol video sessiyasi/progress yuk modeli va imtihon urinishlari test muhitida tekshiriladi; trafikni sun’iy CDNdan yuklab sarf qilish shart emas.
- Mavjud lug‘at, saqlash, SRS, o‘yin, JLPT, autentifikatsiya va Premium uchun kerakli regressiya tekshiruvlari o‘tgan; ilova lint/typecheck; backup restore va kontent rollback sinovi o‘tgan.

## 12. Yakuniy savollar va siz yozgan asl javoblar

Bu bo‘lim siz javob yozgan asl savol-javoblar qaydi. Qayta to‘ldirish talab qilinmaydi. Qarorlar hujjatning tegishli bo‘limlariga ko‘chirildi.

**1. N5 nechta dars va nechta bosqich bo‘ladi?** 15-javobda son tushib qolgan. Hozircha aniq bo‘lmasa, server tuzilmasini kengayadigan qilib qurib, sonni keyin belgilashimiz mumkin.

Javob: 5 ta bosqich va 25 ta dars

**2. Level2 uchun darsga bog‘langan mavzulardagi HAMMA so‘z saqlangan va kamida 2-daraja bo‘lishi kerakmi?** Taklif: ha; bir nechta mavzuda takrorlangan so‘z bir marta sanaladi. Bir marta ochilgan keyingi dars so‘z darajasi keyin tushsa ham yopilmaydi.

Javob: taklif yoqdi

**3. N5 kurs huquqi EduJP Premiumdan alohidami? Kurs olgan o‘quvchiga mavzu so‘zlarini saqlash va zarur o‘yinlar uchun qanday huquq beriladi?** Hozir FREE saqlash limiti standart 500 so‘z. Taklif: kursga alohida enrollment; pilotga qo‘lda kirish. Lug‘at limitini indamay chetlab o‘tmaymiz — kursga Premium ham kiradimi yoki kurs mavzulariga alohida huquq bo‘ladimi, tanlash kerak. Tarif narxi hozir kerak emas.

Javob:kurs narhi alohida cleck orqali to'lanadi va kurs rotib olgan odamga ilovadagi tarif qo'shib beriladi 6 oyga olinsa 6 oy ilova tarifiham

**4. Imtihonda qisqa internet uzilishi, qo‘ng‘iroq, Home, Control Center yoki boshqa ilovaga o‘tishning hammasi 0% bo‘lsinmi?** Taklif: boshqa ilovaga/backgroundga chiqish 0%; tarmoq uchun 15 soniyalik server heartbeat chegarasi. Bu tarmoqli aniqlash muddati, cheksiz resume emas. Har qanday qisqa uzilish ham 0 bo‘lishini istasangiz alohida yozing. Vaqt tugasa mavjud javoblar baholanadimi?

Javob:taklif yoqdi

**5. Besh muvaffaqiyatsiz urinish qaysi vaqt oralig‘ida sanaladi?** Taklif: Toshkent vaqti 10:00 → keyingi kun 10:00; beshinchi xatodan keyin shu oynaning oxirigacha qulf. Yoki 00:00 → 00:00 hisob, lekin beshinchi xatodan keyin ertasi 10:00 gacha alohida qulfmi? Uzilishdan kelgan 0% ham bitta xato urinish sanalsinmi?

Javob:10 -10 

**6. Vocabda aynan 60% o‘tmaydimi yoki 60% ham yetarlimi? Mavzuni video ko‘rishdan oldin ochish/saqlash mumkinmi?** Taklif: siz yozgandek qat’iy >60%; dars ochiq bo‘lsa mavzu va aralashma video ko‘rishdan oldin ham ochiq. Mavjud server MIXED bahosi TEST/WRITE asosida, MATCH bahoga kirmaydi — shu hisob ishlatiladimi?

Javob: 60 ham +yetarli 

**7. Bir qurilma qoidasi faqat pulli darslardami yoki butun EduJP akkauntidami? Telefon almashsa kim ochib beradi?** Taklif: talaba kursi uchun bitta Android/iPhone/iPad, eski qurilmani egasi audit bilan almashtiradi; ishchi/tekshiruvchi web kirishi alohida staff sessiyasi. Butun ilova va webga ham qat’iy bir qurilma kerak bo‘lsa yozing. Ilovani qayta o‘rnatish holati ham tiklash jarayoniga kiradi.

Javob:akauntga , men atmoqchiman men a telefondan kirdim va c telefomdan kirsam a telefon chiqib ketishi kerak shu nazarda tutgandim 

**8. Tekshiruvchi kontentni faqat tasdiqlaydimi yoki tahrirlaydi va kursni ommaga ham chiqaradimi?** Taklif: ishchi tahrirlaydi, tekshiruvchi izoh/tasdiq beradi, oxirgi kurs chiqarishni siz qilasiz. Qo‘lda dars ochish va qurilma reseti faqat sizda.

Javob: jadvalni to'g'irlab o'ydim tekshirib oling va ular qilishi kerak barcah ishni 

**9. $20 boshlang‘ich byudjetmi yoki qat’iy oylik maksimum?** Taklif: Bunny Volume + signed playback + qurilma nazorati + watermark/capture himoyasi bilan pilot; Enterprise DRM dastlab yo‘q. Real sarf oshsa ogohlantirib byudjetni kengaytirishmi yoki limitga yetganda playbackni to‘xtatishmi? Enterprise DRM shart bo‘lsa alohida kattaroq byudjet kerak.

Javob: 20$ bujjet hozircha

**10. Qo‘shimcha fayllar PDF/rasm/matn bilan cheklanadimi? PDFni o‘quvchi yuklab olishi mumkinmi yoki faqat ilovada ochadimi?** Taklif: matn va rasm ilovada, PDF yopiq ko‘rish; video doim online. Faylni offline berish kerak bo‘lsa paneldagi alohida ruxsat sifatida qilamiz. Panelda yoqish/o‘chirish va tartibni almashtirish bo‘ladi.

Javob: taklif yoqdi

**11. Ishchi paneli asosan kompyuterda ishlatiladimi va taklifdagi muharrir sizga mosmi?** Taklif: kompyuter uchun chapda darslar, markazda muharrir, o‘ngda mobil preview; ko‘p fayl yuklash navbati, avtomatik draft saqlash, Excel preview. Qo‘shimcha kerakli panel amallarini shu yerga yozing. Standart takliflar: kurs imtihoni coinsiz; kurs/dars o‘chirish o‘rniga arxiv, oldingi natijalar saqlanadi.

Javob: faqat pc uchun telefonga yoki ilova ichiga kerak emas 

**12. Bunny/Cloudflare, Expo/EAS va Apple Developer hisoblari tayyormi; ikki hafta oxiridagi natija 20 kishilik yopiq pilot bo‘lishi ma’qulmi?** Parol yoki API kalitini bu faylga yozmang. Videolar hali yo‘qligi sabab texnik sinov uchun vaqtinchalik video bilan ishlaymiz; ommaviy N5 chiqishi esa haqiqiy kontent ham tayyor bo‘lishiga bog‘liq.

Javob:tayor emas lekin  erta indin tayot bo'ladi , va qo'shimcha rejadagi hamma isni sen qilasan shuning uchun sen codni yozasan aynan 14 kun da yozishing shart emas uni qancha tex tugatsak yahshhi shuning uchun hoz uhlamayapman , ishni boshlashimiz kerak )

## 13. Reja yakunlangach boshlash tartibi

Ishni boshlash bo‘yicha javobingiz qabul qilindi. Backend poydevori, talablarning avtomatik testlari va alohida PC panellar yozilmoqda. Provider/EAS/Apple hisoblari kelgach upload/playback va native build sinovi ulanadi. Keyin Expo xaritasi/server progressi, MIXED, haqiqiy imtihon oqimi, yagona faol login va push ulanishi bajariladi. Kod yozilishi, mahalliy sinov va productionga chiqarilish alohida qayd etiladi; tayyor bo‘lmagan qism tayyor deb ko‘rsatilmaydi.
