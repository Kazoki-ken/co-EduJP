# EduJP Expo mobil ilovasi: UI, UX va texnik tahlil

Sana: 2026-10-06. Tekshirilgan faol loyiha: `apps/expo-preview`.

Ilovada foydali funksiyalar va ishlaydigan umumiy UI asosi bor. Eng katta yaxshilash imkoniyati foydalanuvchining yo‘lini soddalashtirishda: kerakli bo‘limni topish, mashqni boshlash, natijasini tushunish va ishini yo‘qotmasdan qaytish. Avval kontrast, hisobga kirish va holatni saqlash muammolarini tuzatish; keyin ekranlar ko‘rinishini bir tizimga keltirish maqsadga muvofiq.

## Tahlil qamrovi va dalil chegarasi

- 36 ta route fayli, navigatsiya layoutlari, umumiy UI komponentlari, 7 mashq turi, API/sessiya, audio, tema, profil va obuna kodlari ko‘rib chiqildi. `actions` route tezkor amal menyusi uchun xizmat qiladi; barcha route fayllari mustaqil foydalanuvchi ekrani emas.
- Faol ilova Expo SDK 57, React 19 va React Native 0.86 ishlatadi. Expo Router navigatsiyasi bor. `apps/mobile` — eski Capacitor tajribasi.
- 21 ta ekran/holatning web preview tasviri olindi: 390×844, shuningdek 320×568 va kun/tun rejimlari. Preview uchun mahalliy namuna API javoblari qo‘llandi. Hisob, narx, limit, so‘zlar va statistika namuna; ular production serverning joriy holati haqida dalil emas.
- TypeScript `--noEmit` va ESLint tekshiruvlari xatosiz tugadi. Mavjud account-entry, blocks-engine va google-signin testlarining 16 tasi o‘tdi. Testlar native Google oynasi yoki haqiqiy store xaridining ishlashini tasdiqlamaydi.
- ADB orqali ulangan qurilma topilmadi. Native iOS/Android klaviaturasi, gesture, vibratsiya, audio, qurilma tezligi va haqiqiy xaridlar bu auditda amalda tekshirilmadi.
- Ilova kodiga men o‘zgartirish kiritmadim. Hisobot, preview dalillari va vaqtinchalik tekshiruv skriptlari yaratildi.

Dalillar: [preview ma’lumotlari](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/preview-evidence.json), [bosh sahifa](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/home.png), [tun rejimi](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/home-dark.png), [kichik ekran](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/home-small.png).

Quyida **aniq** — kod yoki preview bilan tasdiqlangan holat; **xavf** — koddan kelib chiqadigan, aniq sharoitda takrorlab tekshirish kerak bo‘lgan holat; **taklif** — dizayn bahosi. Ustuvorliklar: **P1** — o‘qish, natija yoki foydalanuvchi ishiga sezilarli ta’sir; **P2** — oqim va qulaylik; **P3** — keyingi sifat yaxshilanishi. Productiondagi P0 nosozlikni tasdiqlovchi dalil topilmadi.

## Saqlab qolishga arziydigan tomonlar

1. **Haqiqiy native tuzilma.** UI React Native komponentlaridan qurilgan. Web, backend va mobil kodning vazifalari ajratilgan.
2. **Asosiy kundalik amal ko‘rinadi.** Bosh sahifa saqlangan so‘z yo‘q, takrorlash tugagan, takrorlash bor va yuklash xatosi holatlarini ajratadi. “Takrorlashni boshlash” ko‘zga tez tashlanadi.
3. **Materialdan mashqqa yo‘l bor.** Kitob yoki mavzudan shu material so‘zlari bilan mashq boshlash mumkin. Foydalanuvchi o‘zi material yaratishi va saqlashi mumkin.
4. **Yaponcha kontent iyerarxiyasi yaxshi.** So‘z katta, o‘qilishi alohida, tarjima va misol keyingi qatlamda. Mavzu kartasida aylantirish va talaffuz bor.
5. **Feedback mavjud.** Mashqlarda progress, javob holati, ovoz va haptik bor. Xato javob oynasi o‘quvchiga to‘g‘ri javobni ko‘rishga vaqt beradi.
6. **Natijani qayta yuborish imkoniyati bor.** O‘yin tugab serverga yuborish ishlamasa, javoblar shu ekran holatida qoladi va qayta yuboriladi. Yuborish va yakuniy ovozning takrorlanishiga qarshi himoya bor.
7. **Sessiya asosi yaxshi.** Native refresh token SecureStore’da, access token xotirada; bir paytdagi token yangilashlar umumiy promise orqali birlashtirilgan. Hisob tiklanmasdan protected ekranlar ochilmaydi.
8. **Tema almashtirish ekranlarni qayta yaratmaydi.** Kun/tun tanlovi saqlanadi, navigatsiya va formalar holati yo‘qolmaydi. Tema uslublari keshlangan.
9. **Ayrim murakkab holatlar hisobga olingan.** Yangi mavzu editori klaviatura va saqlanmagan ma’lumotdan chiqishni boshqaradi; rasmlarda format/hajm tekshiruvi, ayrim rasmlarda fallback bor. GIF ijrosi ekran fokusiga bog‘langan.
10. **Lug‘atdagi so‘zlar ro‘yxati optimallashtirilgan.** FlatList, pagination, debounce va eskirgan so‘rov javobini qabul qilmaslik himoyasi bor.

## Ekranlar bo‘yicha baho

| Bo‘lim | Yaxshi tomoni | Noqulaylik va yaxshilash |
| --- | --- | --- |
| Welcome, 4 qadam | Qisqa matn, namuna kartochka, o‘tkazib yuborish | Maqsad/vaqt tanlovi saqlanmaydi; ro‘yxatdan keyin yana so‘raladi. “Keyin o‘zgartira olasiz” degan va’da uchun sozlama kerak. |
| Kirish va email hisob | Telefon/email bitta joyda; parolni ko‘rsatish; rozilik | Username bo‘sh/to‘ldirilganiga qarab Kirish/Ro‘yxatdan o‘tish almashadi. Foydalanuvchi uchun yashirin qoida. Parolni unutganlar yo‘li yo‘q. |
| Telefon/Telegram | Holat avtomatik tekshiriladi, ilovaga qaytganda ham tekshiradi | Tashqi botga chiqish va qaytish talab qilinadi; faqat +998. Muddati 5 daqiqa matn bilan, jonli countdown yo‘q. |
| Google profilni tugatish | Username validatsiyasi va pending holat uchun alohida ekran | Ekranda hisobni almashtirish/chiqish yo‘li ko‘rinmaydi. iOS konfiguratsiyasi va native build alohida sinov talab qiladi. |
| Onboarding, 6 savol | Tanlov, ko‘p javobli qadam, progress va “Keyinroq” | Welcome savollari takrorlanadi. Javoblar faqat oxirida yuboriladi; yarim to‘ldirilgan anketa unmountdan keyin saqlanmaydi. |
| Birinchi dars | So‘z, audio, misol va qisqa test | Alohida chiqish/pauza oqimi yo‘q. Darsning ichki qadamini saqlash yo‘q; internet uzilishidan keyingi yo‘lni kuchaytirish kerak. |
| Bosh sahifa | Kundalik takrorlash va quick linklar aniq | Kunlik maqsad 3 turga qattiq bog‘langan. “Barchasi” barcha bo‘lim o‘rniga faqat Uskunalarni ochadi. |
| Pastki menyu va + | Asosiy bo‘limlar doim qo‘l ostida | Lug‘at/Lug‘atlarim yaqin nomlar. + ichida yaratish va Flashcard o‘ynash aralash. Profil faqat bosh sahifa avataridan. |
| Lug‘at | 4 tur, qidiruv, saqlash, so‘zlarga FlatList | Barcha tabda “So‘z yoki ma’no” placeholderi; haqiqiy ma’lumot “Namuna” deb nomlangan. Kitob qidiruvi faqat yuklangan sahifalarda. |
| So‘z ma’lumoti | Talaffuz, JLPT, misol, tarjima | Izoh ko‘rsatiladi, yozish/tahrirlash yo‘q. Mavzu nomlari bosilmaydigan Text. Saqlash tugmasida in-flight himoya yo‘q. |
| Rasmiy kitob/mavzu | Saqlash va material asosida mashq | Mavzu kartalari dastlab 30 ta; qolganlarini yuklash collapsed ro‘yxat ichida. Mavzu nomi kartalardan keyin joylashgan. |
| Lug‘atlarim | Yaratgan/saqlagan material ajratilgan, bo‘sh holat CTA bilan | So‘zlar bu yerda yo‘q, profil ichida. Qidiruv/saralash yo‘q. 5 so‘rovdan biri yiqilsa butun yuklash muvaffaqiyatsiz. |
| Yangi mavzu editori | Ko‘p karta, kitobga joylash, rasm, draftdan chiqish himoyasi | Ko‘p ikonka; saqlash faqat checkmark. O‘qilish yashirin boshlanadi. Draft diskka saqlanmaydi. |
| Shaxsiy kitob/mavzu | Tahrirlash, o‘chirish, ulashish, shu materialdan mashq | So‘z qo‘shish yopiq accordion ichida. Yaratishdagi rasm/tavsif imkoniyatlari keyingi editorlarda to‘liq takrorlanmagan. |
| Muallif va ulashilgan material | Muallif statistikasi, materialni saqlash | Muallif kitobi username parametriga bog‘liq; faqat id deep link uchun to‘liq yechim yo‘q. Native share sheet o‘rniga web link nusxalash. |
| O‘yinlar katalogi | 7 tur, tavsiya, kvota ko‘rsatkichi | Kosmik oddiy foydalanuvchida yopiq. Flashcard tavsiyasi doim bir xil. Kirish animatsiyasi har fokusda qayta ishlaydi. |
| Flashcard | Swipe, flip, progress, bilaman/bilmayman hisoblari | Oddiy “Bilaman/Bilmayman” tugmalari yo‘q; pastdagi yozuvlar View. Undo yo‘q. Android back bloklangan. |
| Test/yozish | Katta variantlar, feedback, xato javobni o‘rganish | To‘g‘ri javob 780 ms dan keyin avtomatik o‘tadi. Yozishda klaviatura bo‘sh javobni qabul qiladi. Japanese klaviaturani yoqish bo‘yicha yo‘riq yo‘q. |
| Juftlik/aralash mashq | 4 juftlikdan kichik guruh, turi almashadi | Juftlik tanlangan holati ko‘proq rang bilan. Match natijasi SRSga ta’sir qilmasligi yakunda aytiladi; oldindan tushuntirish foydali. |
| Blok/Kosmik | O‘yin mexanikasi so‘z mashqi bilan bog‘langan | Blokda back/pauza/yarim natijani saqlash yo‘li noqulay. Blokdagi yozish savoli uchun klaviatura qoplanishini native sinash kerak. Kosmik faqat admin sinovi. |
| O‘yin natijasi | Foiz, XP, qayta o‘ynash, yuborishni takrorlash | Badge va coin maydonlari bor, UI ularni chiqarmaydi. Xato so‘zlar ro‘yxati/ularni qayta mashq qilish yo‘q. |
| JLPT katalog/test/review | Daraja, vaqt, javoblarni tiklash, autosave, izohlar | Savollar xaritasi va javobsizlar soni yo‘q. Oxirgi autosave chiqishda yo‘qolishi mumkin. Uzun passage va rasm uchun kattalashtirish yo‘q. |
| AI suhbat | Streaming javob, typing, uzunlik chegarasi | Tarix saqlanmaydi; retry, stop, tayyor boshlang‘ich savollar va qolgan kvota ko‘rsatilmaydi. Har delta oxirga scroll qiladi. |
| Reyting | Liga filteri, o‘zingiz ajratib ko‘rsatiladi | Liga nomlari inglizcha, ball birligi/haftaning tugashi noaniq. Raqib profilini ochish yo‘q. Filterlarda stale-response himoyasi yo‘q. |
| Kana | Asosiy hiragana/katakana, romaji, talaffuz | Dakuten, handakuten, yōon bo‘limlari yo‘q; boshlang‘ich jadval. Talaffuz internetga bog‘liq. |
| Pomodoro | Fokus/tanaffus, pauza, wall-clock taymer | Ekran yopilganda holat/sikllar yo‘qoladi. “Bugungi sikl” haqiqiy kun bo‘yicha saqlanmaydi. Yakuniy signal/notification yo‘q. |
| Profil va dizayn | Cover/avatar, obuna holati, tema, parol, fallback | O‘quv funksiyalari “Hisob” ro‘yxatiga aralashgan. Oddiy avatar ham Premium. Maqsad/kunlik vaqtni boshqarish yo‘q. |
| Parol / hisobni o‘chirish | Parol validatsiyasi, xavfsiz izohlar | Parolni almashtirgandan keyin success tasdig‘i yo‘q. Hisob o‘chirish app ichida yakunlanmaydi: email so‘rovi va tashqi ilova kerak. |
| Premium | Taqqoslash, foydalanish statistikasi, bepul davom etish | Android Play va iOS/default Telegram oqimlari turlicha. Narx va holatning yuklanishini native/storeda alohida tekshirish kerak. |
| Admin GIF | Role guard, qidiruv, ruxsat tarixi | Oddiy o‘quvchiga tegishli emas; kelajakda umumiy admin UI tizimiga birlashtirish mumkin. |

## Birinchi tuzatish kerak bo‘lgan topilmalar

### P1: o‘qish, natija va holat

**1. Oq rejimdagi yashil matn kontrasti past — aniq.** `#9AAE47` oq fonda **2,46:1**, `#DEDAD2` fonda **1,77:1**. Bu rang username, o‘qilish, ko‘rsatkich, link va ayrim tanlov matnlarida ishlatilgan. Oddiy matn mezoni 4,5:1; katta matn uchun 3:1. Tun fonida shu yashil 7,40:1, muammo asosan kun rejimida. Yashil button ichidagi `#202817` matn esa 6,19:1 — yaxshi. **Tuzatish:** yorug‘ rejimda matn/icon accentini qoraytirish, button fillni alohida token bilan saqlash. [Tema manbasi](D:/loyiha/co/apps/expo-preview/src/lib/theme.ts:12). [W3C kontrast mezoni](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).

**2. Kunlik maqsad foydalanuvchining o‘qish faolligini to‘liq aks ettirmaydi — aniq.** Boshdagi `0/3` faqat TEST, MATCH va WRITE hisoblagichlariga qaraydi. Flashcard, kundalik MIXED takrorlash va JLPT bu uchala hisoblagichni to‘ldirmaydi. “Takrorlashni boshlash” asosiy amali bilan “Kunlik maqsad” bir-biriga mos emas. **Tuzatish:** maqsadni tanlangan daqiqa/so‘z/takrorlash asosida qilish yoki aniq “Test + juftlik + yozish” deb nomlash. [Bosh sahifa](D:/loyiha/co/apps/expo-preview/src/app/(tabs)/index.tsx:130), [server hisoblagichlari](D:/loyiha/co/apps/backend/src/services/game.service.ts:767).

**3. JLPT oxirgi javobi chiqishda saqlanmay qolishi mumkin — koddagi xavf.** Autosave 800 ms kechiktirilgan; unmount cleanup timerini bekor qiladi va pending javobni yubormaydi. Javobni belgilab darhol back bosilganda oxirgi o‘zgarish yo‘qolishi mumkin. **Tuzatish:** chiqishda pending save’ni yakunlash, saqlanish holatini ko‘rsatish, aktiv imtihondan chiqishni boshqarish. [JLPT runner](D:/loyiha/co/apps/expo-preview/src/app/jlpt-test/[id].tsx:83).

**4. Android back odati buzilgan — aniq.** Flashcard va Blok ekranida `hardwareBackPress` doim `true` qaytaradi; faqat yuqoridagi back tugmasi qoladi. Bu cheklov natija/loading holatida ham fokus davomida amal qiladi. Boshqa o‘yinlarda esa chiqishdan oldin javoblarni saqlash/tasdiqlash oqimi yo‘q. **Tuzatish:** drag vaqtida gesture’ni himoyalash, oddiy backni “Davom etish / Chiqish” orqali ishlatish. [O‘yin route](D:/loyiha/co/apps/expo-preview/src/app/game/[type].tsx:53).

**5. AI suhbat holati ekran bilan birga yo‘qoladi — aniq.** Messages faqat komponent state’ida. Ekran unmount bo‘lgach qaytishda tarix bo‘sh. Yuborishda draft tozalanadi, xatoda qaytarilmaydi; retry va generation stop yo‘q. 90 soniyalik so‘rov uchun chiqishda abort cleanup ham yo‘q. **Tuzatish:** suhbat/draftni saqlash, xato xabarda qayta yuborish, javobni to‘xtatish. [Chat](D:/loyiha/co/apps/expo-preview/src/app/chat.tsx:64).

**6. Pomodoro kundalik holati saqlanmaydi — aniq.** Deadline, qolgan vaqt va rounds mahalliy state’da; ekrandan chiqib qaytganda 25:00/0 holati qaytadi. AppState orqali qaytish hisoblangan, ammo ekranning unmounti uchun persistence yo‘q. **Tuzatish:** taymerni ekran tashqarisida saqlash, sikllarni kun bo‘yicha yozish va yakun signalini qo‘shish. [Pomodoro](D:/loyiha/co/apps/expo-preview/src/app/tools/pomodoro.tsx:13).

**7. Parolni unutgan foydalanuvchi uchun native oqim yo‘q — aniq.** Kirish UI’sida tiklash amali yo‘q. Profil ichidagi parol o‘zgartirish hisobsiz foydalanuvchiga yordam bermaydi. **Tuzatish:** mavjud backend imkoniyatiga mos reset/recovery oqimi va tushunarli yordam yo‘li. [Kirish UI](D:/loyiha/co/apps/expo-preview/src/components/auth-entry.tsx:136).

### P2: oqim, tushunarlilik va xato holatlari

**8. Email Kirish/Ro‘yxatdan o‘tish yashirin qoidaga bog‘liq — aniq.** Username bo‘sh bo‘lsa login, to‘ldirilsa register. Placeholder bu qoidani tushuntirishga majbur. **Taklif:** Kirish va Hisob ochishni alohida holat sifatida ko‘rsatish; kerakli maydonlarni shunga mos chiqarish.

**9. Welcome tanlovlari yo‘qoladi va savollar takrorlanadi — aniq.** `finish()` faqat welcome ko‘rilganini saqlaydi; goal/daily uzatilmaydi. Keyingi 6 savolli onboarding maqsad va vaqtni yana so‘raydi. **Taklif:** umumiy draft/prefill yoki tanlovlarni faqat bir bosqichda olish. [Welcome](D:/loyiha/co/apps/expo-preview/src/app/welcome.tsx:43).

**10. “Barchasi” kutilgan bo‘limni ochmaydi — aniq.** “Tezkor kirish” yonidagi link `/tools`ga boradi, u yerda faqat Kana/Pomodoro bor. **Taklif:** “Vositalar” deb nomlash yoki haqiqiy barcha bo‘limlar menyusini chiqarish. [Link](D:/loyiha/co/apps/expo-preview/src/app/(tabs)/index.tsx:178).

**11. Saqlangan so‘zlarni topish qiyinroq — taklif.** “Lug‘atlarim” faqat kitob/mavzu; so‘zlar Profil → Saqlangan so‘zlarda. **Taklif:** kutubxonaga So‘zlar tabini qo‘shish; profilni hisob va sozlamalarga qaratish.

**12. + menyusining ma’nosi bir xil emas — aniq/taklif.** “Mavzu qo‘shish” va “Card game” bor. Kitob yaratish bu menyuda yo‘q. **Taklif:** yaratish amallarini bir joyga yig‘ish; Flashcardni mashqlar bilan nomlash. [Menyu](D:/loyiha/co/apps/expo-preview/src/app/(tabs)/_layout.tsx:10).

**13. Kutubxonadagi 5 so‘rov bitta failure guruhida — aniq.** `Promise.all` sabab bittasi xato bersa barcha yangi ma’lumot qabul qilinmaydi. Bo‘sh ro‘yxat va error bir paytda ko‘rinishi mumkin. **Taklif:** mustaqil bo‘limlar, mavjud ma’lumotni saqlash va bo‘limga xos retry. [Kutubxona](D:/loyiha/co/apps/expo-preview/src/app/(tabs)/library.tsx:36).

**14. Kitob qidiruvi butun katalogni qidirmaydi — aniq.** APIga search uzatilmaydi, yuklangan 100 talik sahifalar local filter qilinadi. Keyingi sahifadagi mos kitob “Natija topilmadi” ortida qolishi mumkin. **Taklif:** server search va yagona pagination. [Lug‘at yuklash](D:/loyiha/co/apps/expo-preview/src/app/(tabs)/dictionary.tsx:64).

**15. Qidiruv yangilanganda butun ro‘yxat spinnerga almashadi — aniq.** 350 ms debounce va stale guard yaxshi, ammo har yangi termda eski natija yo‘qoladi. **Taklif:** eski natija qolib, qidiruv loading holati lokal ko‘rsatilsin; har tabga mos placeholder berilsin.

**16. Saqlash va “Yana ko‘rsatish” amallari ayrim ekranlarda parallel bosilishi mumkin — koddagi xavf.** So‘z saqlashda ref/busy guard yo‘q; saved-words paginationida more guard yo‘q. Bir nechta so‘rov holatni aylantirishi yoki bir sahifani takror qo‘shishi mumkin. **Taklif:** obyektga xos in-flight himoya, sahifa dedupe va aniq feedback.

**17. JLPT darajasi/reyting filterlarida stale-response himoyasi yo‘q — koddagi xavf.** N5→N4 tez almashganda oldingi sekin so‘rov oxirida kelib yangi daraja ostiga eski katalogni qo‘yishi mumkin. **Taklif:** dictionary’dagi requestId yondashuvini shu ekranlarga ham qo‘llash. [JLPT](D:/loyiha/co/apps/expo-preview/src/app/jlpt.tsx:23), [reyting](D:/loyiha/co/apps/expo-preview/src/app/leaderboard.tsx:22).

**18. Yozishda bo‘sh javob klaviatura orqali yuboriladi — aniq.** PrimaryButton bo‘sh inputda disabled, `onSubmitEditing` esa `submit('')`ni chaqiradi; submit ichida empty guard yo‘q. **Taklif:** yagona validatsiya, foydalanuvchiga kerak bo‘lsa alohida “Bilmayman”. [QuizGame](D:/loyiha/co/apps/expo-preview/src/components/games/quiz-game.tsx:83).

**19. Flashcard swipe uchun oddiy tugma alternativasi yo‘q — aniq.** Accessibility actions bor, ammo oddiy foydalanuvchi uchun pastdagi Bilaman/Bilmayman yozuvlari bosilmaydi. **Taklif:** shu yozuvlarni haqiqiy tugmaga aylantirish, oxirgi swipe’ni qaytarish.

**20. Mashq hajmi avtomatik qat’iy — aniq.** To‘g‘ridan boshlanadigan Flashcard=30, Test=20, Write=20, Match=200. Bu API’dan so‘raladigan maksimumlar; yetarli so‘z bo‘lmasa haqiqiy son kam bo‘lishi mumkin. **Taklif:** qisqa sessiya/defaultni foydalanuvchi vaqtiga bog‘lash, hajmni ixtiyoriy o‘zgartirish. [GameScreen](D:/loyiha/co/apps/expo-preview/src/app/game/[type].tsx:22).

**21. O‘yin natijasi keyingi o‘qishga kam yordam beradi — aniq.** Foiz va XP bor, lekin xato so‘zlar qayta mashqi, yangi badge/coin taqdimoti yo‘q. **Taklif:** yakunda bitta asosiy “Xato so‘zlarni takrorlash” amali, natija izohi va mukofotlar.

**22. Sekin internet bilan tuzalish oqimi bir xil emas — aniq.** API timeout 20 soniya; network va timeout bir xil matn beradi. Games kvota xatosi yashiriladi. Cold restore’da HTTP 5xx `connectionError` holatiga emas, user=null holatiga tushadi. Refresh 401 tokenlarni tozalasa ham global auth user state’ini o‘zi tozalamaydi. **Taklif:** offline/timeout/expired/server xatosini ajratish, sessiya tugashini global boshqarish, mavjud ma’lumotni saqlash. [API](D:/loyiha/co/apps/expo-preview/src/lib/api.ts:99), [auth](D:/loyiha/co/apps/expo-preview/src/lib/auth.tsx:48).

**23. Modal ichidagi validatsiya ayrim joylarda modal tashqarisida — aniq.** Kitob yaratish, shaxsiy mavzu/so‘z tahrirlash xatolari parent Notice’da; modal ochiq turganda xato asosiy ekranda qoladi. **Taklif:** xatoni foydalanuvchi to‘ldirayotgan forma yonida chiqarish.

**24. Yangi karta yaratish va keyingi tahrirlash turlicha — aniq.** Yaratishda rasm/tavsif bor, my-topic’dagi oddiy tahrirlash UI’si matn/name/public bilan cheklangan. **Taklif:** umumiy karta editori va mavzu tavsifini tahrirlash.

**25. Draft persistence to‘liq emas — aniq.** Yangi mavzuda chiqishdan oldin ogohlantirish yaxshi, ammo ilova yopilsa yoki OS processni to‘xtatsa draft saqlanmaydi. **Taklif:** mahalliy draft autosave va qaytganda tiklash.

**26. JLPT progress faqat joriy savolga bog‘liq — aniq.** Savollar xaritasi, belgilash, javobsizlar soni yo‘q. Progress chizig‘i javoblangan sonni emas joriy indeksni ko‘rsatadi. **Taklif:** navigatsiya xaritasi, answered count va yakunlash oldidan javobsizlar eslatmasi.

**27. Uzoq ro‘yxatlarning ko‘pi ScrollView + map — aniq, samaradorlik xavfi.** Saved words, library, reyting va bir qancha kitob/mavzu ekranlari barcha yuklangan elementlarni yaratadi. Bu auditda telefon FPS/memory o‘lchanmagan. **Taklif:** katta ro‘yxatlar uchun FlatList va pagination. [React Native ScrollView/FlatList farqi](https://reactnative.dev/docs/scrollview).

## Vizual tizim va accessibility

- **Matn:** 9–12 birlikdagi yordamchi matnlar ko‘p. Pastki label 10, game hint 9, premium detail 10. Kichik matn va zaif kontrast birga o‘qishni qiyinlashtiradi. Asosiy matn, yordamchi matn va metadata uchun oz sonli o‘lcham tokenlari kerak.
- **Bosish maydoni:** dictionary tab minHeight=32; back header 40×40; ayrim matn linklarda minHeight/hitSlop yo‘q. Android tavsiyasi — kamida 48×48 dp bosish maydoni. Bu barcha element vizual 48 bo‘lsin degani emas; hit area kattalashtirilishi mumkin. [Android accessibility](https://developer.android.com/guide/topics/ui/accessibility/apps).
- **Rang:** asosiy sahifalarda matcha, o‘yinlarda ko‘k/binafsha/yashil gradientlar, Premiumda alohida iliq palitra. O‘yinlar o‘z rangini saqlashi mumkin, lekin border, matn, icon va disabled qoidalari umumiy bo‘lsin.
- **Tokenlar:** primary va accent bor, lekin `themeColor` katta legacy hex→hex mappingga tayanadi. Kelajakdagi palette o‘zgarishi ko‘p joydagi muvofiqlikni qiyinlashtiradi. `textAccent`, `buttonFill`, `successSurface`, `dangerSurface`, `divider`, spacing va radius tokenlari bilan soddalashtirish kerak.
- **Xato/delete semantikasi:** topic menyusida destructive amal primary rangga bo‘yaladi. Umumiy xato background mapping ham brand yashiliga aylanishi mumkin. Ikonka/matn xatoni ajratadi, lekin success/error/destructive holatlarni bir tizimda tekshirish kerak.
- **Komponentlar:** Screen/Card/Field/Button/Notice yaxshi asos. Ekranlarda sarlavha/header va padding qayta-qayta alohida yozilgan; ayrim Screen ichidagi BackHeaderda qo‘shimcha padding paydo bo‘ladi. Bitta ekran/header modeli kerak.
- **Semantika:** umumiy PrimaryButton’da role/label bor; ko‘p boshqa Pressable, field va choice’larda selected/disabled/busy yoki input label bog‘lanishi to‘liq emas. PrimaryButton busy holatda textni spinner bilan almashtiradi, accessibilityState busy bermaydi. Notice odatda live region emas.
- **Rangga tayanish:** juftlik, JLPT tanlovi va ayrim holatlarda selected state ko‘proq rang bilan beriladi. Screen reader uchun selected/checked va matnli feedback kerak.
- **Harakat:** MasteryStats reduced-motionni tekshiradi — yaxshi. Welcome, kirish, o‘yin katalogi va fliplar umumiy reduced-motion strategiyasiga ulanmagan.
- **Safe area/klaviatura:** tabs, Premium footer va editor ayrim insetlarni hisobga olgan. Umumiy Screen faqat top safe area, chat composerda bottom inset yo‘q. Bularni gesture-navigation Android va home-indicator iPhone’da tekshirish kerak; web preview bu muammoni tasdiqlamaydi.
- **Katta font/tablet:** maxWidth ayrim ekranlarda 520–600, bosh/lug‘at/kutubxona/o‘yinlarda bir xil emas. `supportsTablet=true`. Fixed heightli phone password slot=125 va absolute kartalar katta fontda qoplanish xavfiga ega. Native 150–200% font sinovi kerak.

## Qanday tartibda o‘zgartirish tavsiya qilinadi

1. **Kontrast va mayda ergonomika:** light text accent, bosish maydonlari, matn o‘lchamlari, aniq label va inline xatolar. Hozirgi asosiy palitrani saqlash mumkin.
2. **Navigatsiya:** Lug‘at/Lug‘atlarim ma’nolarini ajratish, saqlangan so‘zlarni kutubxonaga qo‘yish, + ni yaratish amallariga yo‘naltirish, barcha bo‘limlarga aniq kirish.
3. **Birinchi kirish:** Welcome/onboarding takrorini olib tashlash, email auth holatlarini aniq ajratish, recovery va Google hisobni almashtirish.
4. **Bosh sahifa va kunlik maqsad:** tanlangan vaqt/o‘qish yo‘liga mos maqsad, asosiy takrorlashning statistikaga to‘g‘ri qo‘shilishi.
5. **Mashqlar:** back/pauza/draft, Flashcard tugmalari/undo, mos sessiya hajmi, yozish validatsiyasi, xato so‘zlar qayta mashqi.
6. **Materiallar:** umumiy editor, qidiruv/saralash, mahalliy draft, bo‘limga xos loading/retry va katta ro‘yxatlar.
7. **JLPT va AI:** pending javobni saqlash, savol xaritasi, chat persistence/retry/stop. Bu o‘zgarishlar ko‘rinishdan tashqari o‘quvchi ishini ham saqlaydi.
8. **Native qabul:** kamida kichik Android, o‘rtacha Android va iPhone’da kun/tun, klaviatura, font, gesture, audio, offline va xarid testlari.

## Keyingi native sinov uchun aniq ssenariylar

- Cold start’da internet yo‘q, server 503, token expired; qayta ulanishda foydalanuvchi to‘g‘ri ekranga qaytishi.
- Welcome tanlovi → auth → onboarding → first lesson → dashboard; istalgan joyda ilovani yopib qaytish.
- Telefon formasi va barcha editorlarda klaviatura ochiq, 320–360 kenglik va 200% font; submit va error ko‘rinishi.
- JLPT javob → 800 ms ichida back → qayta ochish; internet uzilishi; ilova backgroundda vaqt tugashi; barcha javobsiz savol bilan finish.
- Flashcard/Blokda system back, drag davomida back, natijada back; yarim o‘yindan chiqish; natija yuborilishi xato.
- Saqlash tugmasiga tez ikki bosish; saved-words “Yana ko‘rsatish”ga tez ikki bosish; sekin serverda N5/N4 va liga filterini almashish.
- Chat xato/retry, uzun streaming javobni yuqoridan o‘qish, ekrandan chiqish/qaytish; Pomodoro ekranlar orasida davom etishi.
- Native Google yangi/mavjud hisob, bekor qilish, iOS client konfiguratsiyasi; Android Play purchase/restore/pending/obuna tugashi. Ushbu audit real xarid qilmagan.

## Preview tasvirlari

[Lug‘at](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/dictionary.png) · [O‘yinlar](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/games.png) · [Kutubxona](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/library.png) · [Profil](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/profile.png) · [Mavzu](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/topic.png) · [Flashcard](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/flashcard.png) · [Test](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/test.png) · [JLPT](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/jlpt.png) · [Chat](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/chat.png) · [Yangi mavzu](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/new-topic.png) · [Premium](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/premium.png) · [Kirish, kichik ekran](D:/loyiha/co/artifacts/expo-ui-audit-2026-10-06/auth.png).

Previewdagi narx/limitlar namuna. Oq/tun ko‘rinish va maket dalili sifatida foydalanilsin; production kontent yoki native qurilma ishlashi sifatida emas.
