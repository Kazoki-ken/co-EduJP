# EasyNihongo’ni Quizlet darajasiga va undan yuqoriga olib chiqish tahlili

**Tahlil sanasi:** 2026-09-24  
**Qamrov:** web ilova, mobil ilova, backend, lug‘at/kutubxona, o‘yinlar, SRS, JLPT, AI, ball va motivatsiya tizimi  
**Bog‘liq texnik audit:** [OYINLAR_VA_BACKEND_TAHLILI.md](./OYINLAR_VA_BACKEND_TAHLILI.md)

> Bu hujjat kod bazasining hozirgi holatini, Quizlet’ning ochiq rasmiy sahifalarida ko‘rsatilgan o‘qish imkoniyatlarini va yapon tilini yodlashdagi alohida ehtiyojlarni birlashtiradi. Maqsad Quizlet’ni ko‘r-ko‘rona nusxalash emas, balki EasyNihongo uchun yaxlit va undan kuchliroq o‘rganish tizimini qurishdir.

---

## 1. Qisqa xulosa

EasyNihongo’da yaxshi poydevor mavjud:

- rasmiy va foydalanuvchi yaratgan kitob, mavzu va so‘zlar;
- saqlangan so‘zlardan o‘yin sessiyasi tuzish;
- 7 ta o‘yin turi: `FLASHCARD`, `TEST`, `MATCH`, `WRITE`, `SHOOTER`, `BLOCKS`, `MIXED`;
- so‘z bo‘yicha SRS darajasi va keyingi takrorlash sanasi;
- JLPT testlari va natijalarni ko‘rib chiqish;
- yaponcha TTS, misollar, pitch accent, fe’l shakllari va kanji ma’lumotlari;
- AI chat, XP, tanga, badge, streak, liga va leaderboard;
- web va mobil ilovalar.

Ammo bu imkoniyatlar hozir **bitta o‘rganish sikli sifatida ishlamaydi**. Foydalanuvchi JLPT’da xato qilsa, shu xato avtomatik ravishda SRS takrorlashiga o‘tmaydi. AI chatdagi tushunmagan so‘z bir bosishda karta bo‘lmaydi. O‘yin natijasi “qaysi ko‘nikma sust?” degan savolga javob bermaydi. Bir so‘zning ma’nosini variantlardan tanish bilan uni yaponcha yozib bera olish bir xil progress sifatida saqlanadi.

Eng muhim mahsulot qarori:

> EasyNihongo markazida “o‘yin” emas, **shaxsiy adaptiv o‘rganish yo‘li** turishi kerak. O‘yinlar shu yo‘lning turli mashq interfeyslari bo‘lishi kerak.

Tavsiya etiladigan asosiy sikl:

```mermaid
flowchart LR
    A[Kitob, mavzu, PDF, rasm, CSV, JLPT yoki AI chat] --> B[O‘rganish to‘plami]
    B --> C[Qisqa diagnostika]
    C --> D[Adaptiv navbat]
    D --> E[Savol: tanish, yozish, tinglash, kontekst, kanji]
    E --> F{Natija}
    F -->|To‘g‘ri| G[Ko‘nikma bo‘yicha mastery yangilanadi]
    F -->|Xato| H[Xato sababi va tezkor qayta mashq]
    H --> D
    G --> I[SRS keyingi vaqtni belgilaydi]
    I --> J[Kunlik reja va progress]
    J --> D
```

---

## 2. Hozirgi tizimdagi bog‘lanishlar

### 2.1. Mavjud yaxshi bog‘lanishlar

| Manba | Keyingi modul | Hozirgi holat |
|---|---|---|
| `Book → Topic → Word` | Kutubxona va lug‘at | Tuzilma mavjud, rasmiy va user kontenti ajratilgan |
| `SavedWord` | O‘yin sessiyasi | Saqlangan so‘zlar sessiya uchun ishlatiladi |
| O‘yin javoblari | `UserWordProgress` | Ayrim o‘yinlarda SRS darajasi va sana yangilanadi |
| O‘yin natijasi | Profil iqtisodi | XP, tanga, haftalik statistika va badge yangilanadi |
| `UserWordProgress.nextReviewDate` | Due review | Vaqti kelgan so‘zlarni olish mumkin |
| JLPT urinishlari | Natija/review | Javoblar saqlanadi va testdan keyin tahlil ko‘rsatiladi |
| So‘z kartasi | TTS va kengaytirilgan ma’lumot | Talaffuz, misol, kanji va grammatik shakllar bor |

### 2.2. Uzilgan yoki kuchsiz bog‘lanishlar

| Uzilgan bog‘lanish | Oqibat |
|---|---|
| JLPT xatosi → SRS/review to‘plami | Foydalanuvchi xatoni ko‘radi, lekin tizim uni rejalashtirib qayta o‘rgatmaydi |
| AI chat → yangi karta/mavzu | Suhbatda o‘rganilgan birliklar kutubxonaga avtomatik tushmaydi |
| Lug‘at qidiruvi → bir bosishda o‘rganish | “Topdim” va “yodladim” orasida qo‘shimcha qo‘lda harakat bor |
| O‘yin xatosi → xato turi | Tizim “ma’noni bilmadi”, “o‘qishni adashtirdi” yoki “yoza olmadi”ni ajratmaydi |
| Bir so‘z → turli ko‘nikmalar | Tanish, esga tushirish, tinglash va yozish bitta SRS darajasiga siqilgan |
| Web progress → mobil progress UX | Backend umumiy bo‘lsa ham rejimlar va xatti-harakatlar teng emas |
| Arcade natijasi → real mastery | Ayrim o‘yinlar SRS’ga ta’sir qilmaydi, ayrim lokal rekordlar o‘quv progressidan uzilgan |
| Kontent yaratish → import/AI tekshiruvi | Katta to‘plam yaratish juda ko‘p qo‘lda mehnat talab qiladi |
| Due review → aniq kunlik reja | “Nima uchun aynan shu so‘z?” va “bugun qachon tugaydi?” yetarli ko‘rinmaydi |
| Xato → qayta yozish/qayta eslash | Noto‘g‘ri javobdan keyin majburiy faol qayta chaqirish sikli yo‘q |
| Guruh/sinf → assignment → progress | O‘qituvchi va birga o‘qish oqimi mavjud emas |
| Offline mashq → server sync | Internet bo‘lmaganda barqaror o‘qish va keyin natijani birlashtirish yo‘q |

### 2.3. Asosiy arxitektura muammosi

Hozirgi markaziy progress birligi taxminan quyidagicha:

```text
(userId, wordId) → level, xp, nextReviewDate
```

Bu oddiy SRS uchun ishlaydi, ammo yapon tili uchun yetarli emas. Masalan, foydalanuvchi `食べる` so‘zini o‘qiganda taniydi, lekin:

- o‘zbekchadan yaponchaga eslay olmasligi;
- audiodan taniy olmasligi;
- kanjisini yoza olmasligi;
- gap ichida to‘g‘ri shaklni tanlay olmasligi mumkin.

Shuning uchun kelajakdagi progress birligi quyidagicha bo‘lishi kerak:

```text
(userId, wordId, skill, direction) → mastery, stability, difficulty, dueAt
```

Misol `skill` qiymatlari:

- `RECOGNITION` — yaponchani ko‘rib ma’noni tanish;
- `PRODUCTION` — ma’nodan yaponchani esga tushirish;
- `READING` — kanji o‘qilishini bilish;
- `LISTENING` — audiodan tanish;
- `SPELLING` — kana/kanjini to‘g‘ri kiritish;
- `CONTEXT` — gap ichida to‘g‘ri qo‘llash;
- `KANJI_WRITING` — shakl va stroke tartibi.

---

## 3. Quizlet bilan funksional taqqoslash

Quizlet’ning rasmiy sahifalarida Learn rejimi adaptiv yo‘l, qiyin materialga ko‘proq e’tibor, turli savol shakllari va qurilmalararo progressni taklif qiladi. Test rejimida savol turini moslash, avtomatik tekshirish va timer bor. Flashcards’da shuffle va audio, Match’da vaqt bo‘yicha natija, mobil ilovada esa ayrim kontentni offline o‘rganish mavjud. Shuningdek, material/PDF/slayddan study guide, flashcard va practice test yaratish, study group va Quizlet Live oqimlari ko‘rsatilgan.

| Yo‘nalish | Quizlet’dagi model | EasyNihongo hozir | Yetishmayotgan qism | EasyNihongo qanday ustun bo‘lishi mumkin |
|---|---|---|---|---|
| Kontent birligi | Study set | Book/Topic/Word | Topic’ning study set sifatidagi aniq statusi, versiyasi, nusxasi va import manbasi | JLPT, darslik va yapon tili metadata’lari bilan boy set |
| Adaptiv o‘rganish | Learn qiyin materialga moslashadi | Due-first va sodda SRS bor | Savol formatini va navbatni natijaga qarab o‘zgartiruvchi orkestrator | Har bir so‘zning 6–7 ko‘nikmasini alohida adaptatsiya qilish |
| Savol qiyinligi | Oson recognition’dan written recall’ga o‘tadi | Rejim foydalanuvchi tanloviga bog‘liq | Bir sessiya ichida avtomatik progressiya | Kana → kanji → audio → gap konteksti zanjiri |
| Xatoni tuzatish | Missed javoblarni qayta ishlash/retype imkoniyatlari | Natija va to‘g‘ri javob ko‘rsatiladi | Xatodan keyin faol qayta chaqirish va qisqa interval | Xato sababini yapon tiliga xos tasniflash |
| Test | Format va uzunlikni moslash, timer | Alohida test o‘yini va JLPT testlari | Oddiy vocab test builder, skill/direction sozlamalari | JLPT formatidagi diagnostika va zaiflik xaritasi |
| Flashcard | Shuffle, audio, kartani aylantirish | Swipe va TTS mavjud | “Bilaman/bilmayman” o‘z-o‘zini baholashining ishonchliligini oshirish | Audio, furigana, pitch accent va stroke qatlamlari |
| Match/o‘yin | Vaqtli Match va natija | Match va qo‘shimcha arcade o‘yinlar ko‘p | O‘yin natijasini mastery bilan izchil bog‘lash | O‘yinlarni adaptiv navbatning UI’lariga aylantirish |
| Maqsad | Shaxsiy study path | Daily goal/streak elementlari bor | Imtihon sanasi, kunlik vaqt va due hajmiga mos reja | JLPT N5–N1 maqsadiga avtomatik reja |
| Qiyin so‘zlar | Starred/hard material bilan mashq | Saved word mavjud | “Saqlangan” va “qiyin” tushunchalari ajratilmagan | Confusion pair va xato sababi bo‘yicha weak queue |
| Import | Matn va turli materiallardan yaratish | Admin import va qo‘lda yaratish kuchliroq | Oddiy user uchun CSV/PDF/rasm/OCR import | Yaponcha matndan furigana, tarjima va misolni tekshiruv bilan yaratish |
| AI | Study guide, flashcards, testlar | AI chat bor | AI natijasini kontent va progressga ulash | O‘zbekcha tushuntirish, JLPT darajasi va xato tahlili |
| Offline | Mobil rejimda ayrim set va o‘yinlar | Ishonchli offline study oqimi aniqlanmadi | Yuklash, lokal event queue, conflict resolution | Metro/internet muammolarida uzluksiz o‘rganish |
| Ijtimoiy o‘qish | Group, class, Live | Ochiq user kontenti/profil mavjud | Guruh, vazifa, real-time quiz, teacher dashboard | O‘zbekistondagi yapon tili markazlari uchun sinf tizimi |
| Progress | Learn progress va natijalar | SRS + XP + weekly stats | Ko‘nikma bo‘yicha mastery va unutish prognozi | JLPT section + vocab skill birlashgan dashboard |

### Quizlet’dan ko‘chirib olish emas, o‘rganish kerak bo‘lgan tamoyillar

1. Foydalanuvchiga har safar keyingi eng foydali mashqni berish.
2. Recognition’dan production’ga bosqichma-bosqich o‘tish.
3. Xatoni mashqning oxiri emas, keyingi mashqning signali qilish.
4. Kontent yaratishdan birinchi mashqqacha bo‘lgan vaqtni qisqartirish.
5. Barcha qurilmalarda bir xil progress va sozlama saqlash.
6. Shaxsiy mashq, test va ijtimoiy o‘qishni bitta kontent atrofida birlashtirish.

Rasmiy manbalar:

- [Quizlet Learn](https://quizlet.com/features/learn)
- [Learn mode yordam sahifasi](https://help.quizlet.com/hc/en-us/articles/360030986971-Studying-with-Learn-mode)
- [Quizlet Test](https://quizlet.com/features/test)
- [Quizlet study modes](https://quizlet.com/features/study-modes)
- [Quizlet AI study tools](https://quizlet.com/features/ai-study-tools)
- [Quizlet study guides](https://quizlet.com/features/study-guides/)
- [Quizlet AI test generator](https://quizlet.com/features/ai-test-generator)
- [Mobil offline o‘rganish](https://help.quizlet.com/hc/en-us/articles/360030565412-Studying-offline-with-Quizlet-mobile-apps)
- [Study Groups](https://help.quizlet.com/hc/en-us/articles/39890856206733-Studying-with-Study-Groups)
- [Quizlet Live](https://help.quizlet.com/hc/en-us/articles/360030955952-Joining-a-game-of-Classic-Quizlet-Live)

---

## 4. Yodlash nega qiyin bo‘lib qolmoqda?

### 4.1. Tanishni bilish deb o‘ylash

Variantlardan to‘g‘ri javobni tanish oson. Lekin real suhbatda variantlar bo‘lmaydi. Foydalanuvchi “ko‘rsam taniyman” holatini “mustaqil eslay olaman” deb qabul qilishi mumkin.

**Kerak:** recognition’dan keyin yozma yoki og‘zaki production savoli.

### 4.2. Bitta so‘zga bitta mastery darajasi

Ko‘rish, eshitish, yozish va gapda ishlatish boshqa-boshqa ko‘nikmalar. Bitta `level` bu farqni yashiradi va tizim noto‘g‘ri “master” xulosasiga kelishi mumkin.

**Kerak:** skill va direction bo‘yicha mastery.

### 4.3. Xato sababi saqlanmaydi

`橋` va `箸`ni adashtirish bilan so‘zning ma’nosini umuman bilmaslik bir xil “wrong” bo‘lib qoladi. Keyingi mashq ham xato sababiga mos kelmaydi.

**Kerak:** `MEANING_CONFUSION`, `READING_CONFUSION`, `SPELLING`, `LISTENING`, `KANJI_SHAPE`, `GRAMMAR_CONTEXT` kabi tasnif.

### 4.4. Faol xotiraga qayta chaqirish yetarli emas

Noto‘g‘ri javobdan keyin to‘g‘ri javobni ko‘rishning o‘zi sust signal. Foydalanuvchi javobni yopib, yana o‘zi chiqarishi kerak.

**Kerak:** retype/re-answer va 2–5 savoldan keyin yana tekshirish.

### 4.5. Kontekst yetishmasligi

So‘z–tarjima juftligi yodda qolishi mumkin, ammo qaysi vaziyatda, qaysi particle yoki qaysi fe’l shakli bilan kelishi mustahkamlanmaydi.

**Kerak:** cloze, tabiiy misol, vaziyat va collocation mashqlari.

### 4.6. O‘xshash so‘zlar aralashib ketadi

Sinonim, omonim, o‘xshash kanji va yaqin talaffuzlar alohida o‘rganilganda oson ko‘rinadi; yonma-yon kelganda adashish boshlanadi.

**Kerak:** confusion pair grafigi va aynan adashtirilgan juftliklardan distractor.

### 4.7. Juda katta sessiyalar va noaniq tugash nuqtasi

Katta sessiya boshlash motivatsiyani pasaytiradi. “Yana qancha qoldi?” savoliga aniq javob bo‘lmasa, foydalanuvchi mashqni tashlab ketadi.

**Kerak:** 5, 10, 15 daqiqalik qisqa rejalar va aniq yakun prognozi.

### 4.8. Mukofot mastery’dan kuchliroq bo‘lishi mumkin

XP va tanga olish uchun oson yoki takroriy yo‘l paydo bo‘lsa, foydalanuvchi qiyin, ammo foydali mashqdan qochadi.

**Kerak:** mukofotni first-try recall, kechiktirilgan eslash va yangi mastery bilan bog‘lash.

### 4.9. Metakognitiv nazorat yo‘q

Tizim faqat to‘g‘ri/xatoni ko‘radi. Foydalanuvchi taxmin qildimi, ishonch bilan bildimi yoki javob esiga juda qiyin tushdimi — farqi saqlanmaydi.

**Kerak:** `Again / Hard / Good / Easy` yoki qisqa ishonch signali; uni real natija bilan kalibrlash.

### 4.10. JLPT va kundalik lug‘at ikki alohida dunyo

Imtihondagi xato foydalanuvchining ertangi vocab rejasiga kirmasa, test diagnostika bo‘lib qoladi, davolashga aylanmaydi.

**Kerak:** JLPT xatosidan avtomatik weak set va study plan.

### 4.11. Audio va yozuv yordamchi, lekin progress signali emas

TTS mavjudligi yaxshi, ammo audio tinglash yoki kanji yozish alohida mastery sifatida hisoblanmasa, foydalanuvchi bu ko‘nikmalarni chetlab o‘tishi mumkin.

### 4.12. Qurilmalar va rejimlar orasida tajriba bir xil emas

Web’da boshlangan o‘qish mobil’da aynan o‘sha joydan, aynan o‘sha sozlama va savol darajasida davom etmasa, odat uziladi.

---

## 5. Qo‘shilishi kerak bo‘lgan 36 ta taklif

Quyidagi tartib ustuvorlik bo‘yicha berilgan:

- **P0** — yadro; boshqa katta funksiyalardan oldin;
- **P1** — asosiy mahsulot qiymati;
- **P2** — o‘sish, ijtimoiy va ilg‘or tajriba.

### A. O‘rganish yadrosi — P0

| № | Taklif | Nima hal bo‘ladi | Qabul mezoni |
|---:|---|---|---|
| 1 | **“Aqlli o‘rganish” yagona rejimi** | Foydalanuvchi qaysi o‘yinni tanlashni o‘ylamaydi; tizim o‘zi eng foydali mashqni beradi | Bitta `Start learning` tugmasi diagnostika, due va yangi so‘zlardan sessiya tuzadi |
| 2 | **Boshlang‘ich diagnostika** | Oldindan bilgan so‘zlar bekor qaytarilmaydi | Yangi set ochilganda 5–15 savol orqali boshlang‘ich mastery belgilanadi |
| 3 | **Ko‘nikma va direction bo‘yicha mastery** | “Taniydi, lekin yoza olmaydi” farqi ko‘rinadi | Har so‘z uchun kamida recognition, production, reading va listening alohida saqlanadi |
| 4 | **Adaptiv navbat tuzuvchi engine** | Har kimga bir xil tartib berish tugaydi | Overdue, zaif skill, oxirgi xato, maqsad va aralashuv bo‘yicha queue tuziladi |
| 5 | **Progressiv qiyinlik** | Variantli testga qaramlik kamayadi | MCQ → typing → listening → context bosqichlari mastery bilan avtomatik almashadi |
| 6 | **Xatodan keyin faol tuzatish** | Faqat to‘g‘ri javobni ko‘rib ketish to‘xtaydi | Xato javobdan keyin foydalanuvchi javobni qayta kiritadi va shu sessiyada yana uchratadi |
| 7 | **`Again / Hard / Good / Easy` signali** | Javob qanchalik qiyin eslangani SRS’ga kiradi | Har review hodisasida sifat bahosi va response time saqlanadi |
| 8 | **Append-only ReviewEvent tarixi** | Hozirgi holatni ustiga yozish sababli tarix yo‘qolmaydi | Har savol turi, javob, latency, hint, first-try va device yoziladi |
| 9 | **Yaxshilangan SRS/FSRS-ga tayyor model** | Qattiq 1m/1d/3d kabi interval barcha userga bir xil bo‘lmaydi | `stability`, `difficulty`, `lastReview`, `dueAt` asosida interval shaxsiylashadi |
| 10 | **Weak Words navbati** | Eng qiyin so‘zlarni alohida topish osonlashadi | So‘nggi xato, lapse va skill bo‘yicha avtomatik zaif ro‘yxat mavjud |
| 11 | **Kunlik o‘rganish rejasi** | Qayerdan boshlash va qachon tugash noaniqligi kamayadi | “8 daqiqa: 12 due + 5 weak + 3 new” ko‘rinishidagi aniq plan |
| 12 | **Sessiyani davom ettirish va ishonchli submit** | Internet uzilishi yoki sahifa yopilishida natija yo‘qolmaydi | Pending session qayta ochiladi; submit idempotent va client retry xavfsiz |

### B. Yapon tiliga xos kuchli o‘rganish — P1

| № | Taklif | Nima hal bo‘ladi | Qabul mezoni |
|---:|---|---|---|
| 13 | **Ikki yo‘nalishli recall** | Faqat JP → UZ tanish bilan cheklanmaydi | Har setda JP→UZ va UZ→JP ulushi sozlanadi yoki engine tanlaydi |
| 14 | **Audio-only listening savollari** | Matnga qarab topish odati kamayadi | Ekranda yaponcha matn ko‘rinmaydi; audio orqali meaning/typing javobi olinadi |
| 15 | **Dictation rejimi** | Eshitish va yozish birga mustahkamlanadi | Audio tinglab kana/kanji kiritish, tolerant normalizatsiya va xato diff mavjud |
| 16 | **Cloze va gap konteksti** | Izolyatsiyalangan so‘z real ishlatishga o‘tadi | Har mastery bo‘lgan so‘z uchun kamida bir kontekst savoli beriladi |
| 17 | **Kanji yozish/stroke mashqi** | Vizual tanishdan motor xotiraga o‘tiladi | Stroke order overlay, tracing va mustaqil yozish bosqichlari mavjud |
| 18 | **Furigana bosqichma-bosqich yashirish** | Furigana’ga doimiy qaramlik kamayadi | Yangi so‘zda ko‘rinadi, reading mastery oshganda avtomatik yashiriladi |
| 19 | **Pitch accent listening pair** | Bir xil kana va turli urg‘u farqlanadi | Minimal pair audio savollari va pitch diagram ko‘rsatiladi |
| 20 | **Confusion graph va aqlli distractor** | Tasodifiy noto‘g‘ri variantlar juda oson bo‘lib qolmaydi | Distractor bir xil POS/JLPT daraja yoki user adashtirgan so‘zdan olinadi |
| 21 | **Fe’l shakllari bo‘yicha alohida mashq** | Lug‘aviy shaklni bilish gapda ishlatishga teng bo‘lmaydi | `masu/te/ta/nai` production va cloze savollariga ulanadi |
| 22 | **Shaxsiy mnemonic va rasm** | Abstrakt birliklarga kuchli xotira ilgagi yaratiladi | User mnemonic, rasm va ovozli izoh qo‘sha oladi; private/public nazorati bor |

### C. Mavjud modullarni birlashtirish — P0/P1

| № | Taklif | Ustuvorlik | Bog‘lanish |
|---:|---|:---:|---|
| 23 | **JLPT xatosidan avtomatik review set** | P0 | `JlptAttemptAnswer → error tag → StudySetItem → SkillMastery due` |
| 24 | **JLPT natijasidan 7/14/30 kunlik reja** | P1 | Section zaifligi va imtihon sanasidan kunlik mashq hisoblanadi |
| 25 | **AI chatdan “Kartaga qo‘shish”** | P1 | Chatdagi so‘z/gap → preview → user tasdig‘i → Topic/Word |
| 26 | **AI xato tushuntiruvchisi** | P1 | Noto‘g‘ri javobga o‘zbekcha qisqa izoh, nuance va qarama-qarshi misol |
| 27 | **Lug‘atdan bir bosishda set va mashq** | P0 | Qidiruv → save → “hozir o‘rganish”; ortiqcha navigatsiya yo‘q |
| 28 | **Saved va Hard tushunchalarini ajratish** | P0 | Saved — kutubxonaga tegishli; Hard/Starred — shaxsiy qiyinchilik signali |
| 29 | **O‘yinlarni mastery engine bilan ulash** | P0 | O‘yin turi emas, savol hodisasi progressni yangilaydi; arcade uchun aniq cheklov |
| 30 | **Yagona progress dashboard** | P1 | Due, weak, new, mastered, JLPT section va skill radar bir sahifada |

### D. Kontent yaratish, AI va import — P1

| № | Taklif | Tavsiya etilgan oqim |
|---:|---|---|
| 31 | **CSV/TSV va copy-paste import** | Ustunlarni aniqlash → preview → dublikat tekshirish → import |
| 32 | **PDF, DOCX, PPTX va rasm/OCR import** | Material → matn → kandidat kartalar → user tasdig‘i → set |
| 33 | **AI Smart Card generator** | So‘z, o‘qilish, tarjima, misol, furigana, POS va JLPT darajasini taklif qiladi; user tasdig‘isiz publish qilmaydi |
| 34 | **Study Guide generator** | Uzoq materialni bo‘lim, qisqa konspekt, asosiy atama, karta va testga ajratadi |
| 35 | **Set copy/remix/versioning** | Public set nusxalanadi; asl manba va yangilanish tarixi saqlanadi |
| 36 | **Papka, tag va aqlli kolleksiya** | Masalan: `N4`, `Genki II`, `fe’llar`, `weak listening`; filter saqlanadi |

### E. Keyingi bosqichga tavsiya etiladigan qo‘shimchalar — P2

Bu bandlar yuqoridagi 36 ta asosiy taklifga qo‘shimcha:

1. To‘liq offline set yuklash va keyin sync qilish.
2. Conflict resolution va offline mutation queue.
3. Study group va umumiy progress.
4. O‘qituvchi sinfi, assignment va deadline.
5. Assignment uchun mastery, completion va xato analytics.
6. QR/join code orqali real-time Live quiz.
7. Individual va team rejimlari.
8. Set sharing, rating va report/moderation.
9. Birgalikda set tahrirlash va revision history.
10. First-try answer streak; savol turi almashganda adolatli reset.
11. Smart notification: faqat real due va foydalanuvchining odatiy vaqtida.
12. Furigana, shrift o‘lchami, rang kontrasti va screen-reader accessibility sozlamalari.
13. Teacher/creator kontent sifati uchun verification badge.
14. A/B test va feature flag infratuzilmasi.

---

## 6. Eng yaxshi yangi mahsulot: “Aqlli o‘rganish”

### 6.1. Kirish sozlamalari

Foydalanuvchi xohlasa quyidagilarni tanlaydi:

- maqsad: lug‘at, JLPT, listening, kanji yoki aralash;
- kunlik vaqt: 5/10/15/20 daqiqa;
- imtihon sanasi;
- yangi so‘z limiti;
- javob yo‘nalishi;
- audio, furigana va typing sozlamalari;
- faqat hard/starred yoki barcha so‘zlar.

Default holatda tizim foydalanuvchini sozlamalar bilan qiynamasdan tavsiya qilingan reja beradi.

### 6.2. Navbat algoritmi

Har kandidat uchun taxminiy ustuvorlik:

```text
priority =
    overdue_weight
  + recent_wrong_weight
  + low_mastery_weight
  + goal_relevance_weight
  + confusion_pair_weight
  + skill_balance_weight
  - just_seen_penalty
  - fatigue_penalty
```

Muhim qoida: engine ketma-ket 5 ta juda qiyin savol bermasligi kerak. Qiyin va osonroq savollar aralashib, foydalanuvchi ham o‘rganishi, ham davom etishi kerak.

### 6.3. Bir so‘zning progressiya namunasi

`飲む — ichmoq` uchun:

1. Yaponcha → o‘zbekcha multiple choice.
2. Audio → ma’noni tanlash.
3. O‘zbekcha → `のむ` yozish.
4. `飲む` o‘qilishini yozish.
5. `水を___。` cloze.
6. `飲みます / 飲んで / 飲まない` shakllari.
7. Ertasi kuni variantsiz qayta chaqirish.

Shunda “so‘zni ko‘rdim” emas, “turli vaziyatda ishlata olaman” mastery hisoblanadi.

### 6.4. Xato tiklash sikli

```text
Xato javob
  → xato turi aniqlanadi
  → juda qisqa tushuntirish beriladi
  → to‘g‘ri javob user tomonidan qayta kiritiladi
  → 2–5 savoldan keyin yana tekshiriladi
  → sessiya oxirida variantsiz recall
  → SRS intervali natijaga qarab belgilanadi
```

---

## 7. Tavsiya etiladigan ma’lumotlar modeli

Nomlar yakuniy emas, lekin mas’uliyatlar ajralishi muhim.

### 7.1. `StudySet`

Hozirgi `Topic`ni evolyutsiya qilish yoki unga study metadata qo‘shish mumkin:

```text
id, ownerId, title, description
sourceType: MANUAL | IMPORT | AI | JLPT | COPIED
sourceId, copiedFromId, version
visibility, languagePair
createdAt, updatedAt
```

### 7.2. `SkillMastery`

```text
userId, wordId
skill, direction
masteryScore
stability, difficulty
dueAt, lastReviewedAt
lapseCount, correctStreak
```

### 7.3. `ReviewEvent`

```text
id, userId, wordId, sessionId
skill, direction, questionType
shownPrompt, submittedAnswer
isCorrect, firstTry, responseMs
confidence, hintUsed
errorType, device, createdAt
```

Bu model analytics, anti-cheat, SRS qayta hisoblash va algoritmni keyin yaxshilash uchun asos bo‘ladi.

### 7.4. `StudyPlan`

```text
userId, goalType, targetLevel, examDate
dailyMinutes, newItemLimit
preferredSkills, notificationWindow
```

### 7.5. `ConfusionEdge`

```text
userId, sourceWordId, confusedWordId
skill, count, lastOccurredAt
```

### 7.6. Ijtimoiy model

Keyingi bosqichda:

- `StudyGroup`;
- `GroupMember`;
- `Classroom`;
- `Assignment`;
- `AssignmentProgress`;
- `LiveRoom`;
- `LiveParticipant`.

---

## 8. Backend va platforma bo‘yicha zarur ishlar

### 8.1. Bitta progress yozish yo‘li

Web, mobil, JLPT va barcha o‘yinlar progressni alohida usulda yangilamasligi kerak. Barcha javoblar bitta backend funksiya orqali `ReviewEvent`ga yozilib, undan mastery hisoblanishi kerak.

### 8.2. Shared contract’ni haqiqiy source of truth qilish

`packages/shared` quyidagilarni yagona joyda belgilashi kerak:

- `GameType` va `QuestionType`;
- study session request/response;
- error code’lar;
- answer direction;
- skill va mastery DTO;
- offline event ID va idempotency key;
- feature availability/entitlement.

Mobil ekranlar boshqa game type nomi bilan submit qilishi yoki web’dan farqli savol semantikasini yuborishi mumkin bo‘lmasligi kerak.

### 8.3. Offline-first event sync

Client har javobga UUID beradi. Javob avval lokal queue’ga yoziladi, server qabul qilganda ACK olinadi. Server `(userId, eventId)`ni unique qilib, takroriy yuborishni xavfsiz qabul qiladi.

### 8.4. Kontent sifati pipeline’i

AI yoki OCR yaratgan karta darhol public bo‘lmasligi kerak:

```text
generated → user_reviewed → private_ready → moderation → public_verified
```

Tekshiruvlar:

- dublikat;
- noto‘g‘ri reading;
- ma’no va misol mosligi;
- JLPT darajasi;
- offensive/spam kontent;
- audio/TTS o‘qilishi.

### 8.5. Privacy va AI

- Import qilingan private hujjat default public bo‘lmasin.
- AI provider’ga qaysi matn yuborilishi foydalanuvchiga tushunarli bo‘lsin.
- Generated kontent alohida belgilanib, user tasdig‘idan o‘tsin.
- Chat va study event’larni analytics uchun ishlatishda maxfiylik siyosati aniq bo‘lsin.

---

## 9. Ball, tanga va motivatsiya tizimini qayta yo‘naltirish

Hozirgi XP/tanga tizimi faollikni rag‘batlantiradi. Yangi tizim yodlash sifatini ham rag‘batlantirishi kerak.

### Taklif etiladigan mukofot signallari

| Hodisa | Mukofot tamoyili |
|---|---|
| First-try to‘g‘ri recall | Eng yuqori bazaviy XP |
| Hint bilan to‘g‘ri | Kamroq XP, mastery ehtiyotkor oshadi |
| Xato → qayta tuzatish | Kichik recovery XP; xatoni yashirishga motivatsiya bo‘lmaydi |
| Kechiktirilgan to‘g‘ri recall | Bonus; haqiqiy retention rag‘batlantiriladi |
| Yangi skill mastery | Bir martalik bonus |
| Faqat oson savolni qayta-qayta ishlash | Diminishing reward |
| Due review’ni vaqtida tugatish | Daily consistency bonus |
| Arcade score | Alohida fun score; mastery bilan aralashmasin |

### Muhim qoida

Cheksiz review o‘rganish uchun ochiq qolishi mumkin, lekin leaderboard va iqtisodiy mukofotlar abuse’dan himoyalanishi kerak. Masalan, bir so‘z uchun bir kunda faqat birinchi sifatli delayed recall liga ochkosiga to‘liq ta’sir qiladi.

---

## 10. UX bo‘yicha ideal asosiy ekranlar

### Bosh sahifa

```text
Bugungi reja — 11 daqiqa
[ 14 ta due ] [ 6 ta weak ] [ 5 ta new ]

[ Aqlli o‘rganishni boshlash ]

Listening  42%   ████░░░░░░
Reading    68%   ███████░░░
Recall     51%   █████░░░░░
Kanji      27%   ███░░░░░░░

Eng ko‘p adashayotgan juftliklar:
橋 ↔ 箸     開ける ↔ 開く
```

### Set sahifasi

```text
Genki I — 5-dars
23 ta so‘z • 8 due • 4 weak • 11 mastered

[ O‘rganish ] [ Test ] [ Match ] [ Sozlamalar ]

Yo‘nalish: Auto
Savollar: Auto
Audio: On
Furigana: Mastery bo‘yicha
```

### Xato feedback’i

```text
Noto‘g‘ri: はし
Siz “箸 — tayoqcha”ni tanladingiz.
To‘g‘risi: 橋 — ko‘prik

Farqi:
橋（はし）— ko‘prik
箸（はし）— ovqat tayoqchasi

Endi “ko‘prik” uchun kanjini qayta kiriting: [      ]
```

---

## 11. Amalga oshirish yo‘l xaritasi

### 0-bosqich — xavfsiz poydevor, 1–2 sprint

1. Oldingi texnik auditdagi P0 muammolarni yopish.
2. Web va mobil game type/submit contract’larini birlashtirish.
3. `ReviewEvent`ni append-only yozishni boshlash.
4. Analytics event lug‘atini belgilash.
5. Saved va Hard holatlarini ajratish.
6. Session resume va idempotent client retry.

**Natija:** keyingi adaptiv algoritm uchun ishonchli ma’lumot paydo bo‘ladi.

### 1-bosqich — Learn MVP, 2–4 sprint

1. `SkillMastery`.
2. Adaptiv queue v1.
3. MCQ → typing progressiyasi.
4. Xatodan keyin retype va shu sessiyada qayta so‘rash.
5. Weak Words.
6. Kunlik 5/10/15 daqiqalik plan.
7. JP→UZ va UZ→JP direction.

**Natija:** EasyNihongo’da Quizlet Learn’ga teng asosiy o‘rganish sikli paydo bo‘ladi.

### 2-bosqich — yapon tilida ustunlik, 2–4 sprint

1. Listening va dictation.
2. Cloze va fe’l shakllari.
3. Furigana fading.
4. Confusion graph va aqlli distractor.
5. JLPT xatosini Learn rejasiga ulash.
6. Skill bo‘yicha dashboard.

**Natija:** mahsulot oddiy flashcard ilovasidan yapon tili mastery platformasiga aylanadi.

### 3-bosqich — kontent tezligi va offline, 2–4 sprint

1. CSV/copy-paste import.
2. PDF/rasm/OCR pipeline.
3. AI card va study guide generator.
4. Chat → card.
5. Offline set va event sync.
6. Set version/copy/remix.

### 4-bosqich — guruh va o‘qituvchi, 3–5 sprint

1. Study group.
2. Classroom va assignment.
3. Teacher analytics.
4. Live individual/team quiz.
5. Moderation va verified creator.

---

## 12. Nima birinchi qilinmasligi kerak?

Quyidagilar jozibador ko‘rinsa ham yadro tayyor bo‘lmasdan oldin ustuvor emas:

- yana ko‘p arcade o‘yin qo‘shish;
- faqat yangi badge va coin animatsiyalari;
- AI’ni user tasdig‘isiz ommaviy kontent yaratuvchiga aylantirish;
- progress modeli tuzatilmasdan murakkab leaderboard;
- offline idempotency bo‘lmasdan lokal natijalarni sync qilish;
- real mastery o‘lchanmasdan “100% mastered” ko‘rsatish;
- guruhlar uchun progress semantikasi tayyor bo‘lmasdan teacher dashboard qurish.

Sabab: bu ishlar ko‘rinadigan funksiyani ko‘paytiradi, lekin yodlash sifatidagi asosiy bo‘shliqni yopmaydi.

---

## 13. O‘lchanishi kerak bo‘lgan KPI’lar

Faqat session soni, XP yoki daily active user yetarli emas.

### O‘rganish sifati

- 1 kun, 7 kun va 30 kundan keyingi variantsiz recall aniqligi;
- first-try correct ulushi;
- hint’siz production aniqligi;
- listening va reading orasidagi farq;
- lapse rate;
- xatodan keyingi qayta tekshiruvda tuzalish ulushi;
- confusion pair kamayishi;
- “mastered” deb belgilangan so‘zlarning delayed recall natijasi.

### Mahsulot oqimi

- ro‘yxatdan o‘tishdan birinchi study session’gacha vaqt;
- importdan birinchi mashqqacha vaqt;
- boshlangan sessiyalarning tugash ulushi;
- pending sessiyani muvaffaqiyatli davom ettirish ulushi;
- due backlog va uni yopish kunlari;
- web → mobil davom ettirish ulushi;
- AI yaratgan kartalarning user tomonidan tasdiqlanish/tu­zatilish ulushi.

### Sog‘lom motivatsiya

- oson mashq farming ulushi;
- real yangi mastery boshiga berilgan XP;
- kunlik reja bajarilishi;
- streak yo‘qolgandan keyin qaytish ulushi;
- leaderboard faolligi bilan retention sifati orasidagi bog‘liqlik.

---

## 14. Definition of Done — muhim funksiyalar

### “Aqlli o‘rganish” MVP tayyor deyilishi uchun

- due, weak va new so‘zlardan server deterministik reja tuzadi;
- kamida ikki direction va uch savol turi ishlaydi;
- bir so‘zning kamida uch skill mastery’si alohida saqlanadi;
- xato javob qayta so‘raladi;
- submit retry ikki marta reward bermaydi;
- web va mobil bir xil session contract’dan foydalanadi;
- testlar parallel submit, offline retry va timezone holatlarini qoplaydi;
- dashboard keyingi mashq sababini tushuntira oladi.

### JLPT integratsiyasi tayyor deyilishi uchun

- noto‘g‘ri savol error type va bog‘liq word/grammar unit’ga ulanadi;
- user natijadan bir bosishda review plan boshlaydi;
- reja keyingi kunlarda qayta chiqadi;
- shu review natijasi JLPT zaiflik dashboard’ini yangilaydi;
- bir testni qayta ishlash eski history’ni o‘chirib yubormaydi.

### Offline tayyor deyilishi uchun

- yuklangan set internetsiz ochiladi;
- savollar va TTS/audio cache siyosati aniq;
- har answer event unique ID oladi;
- qayta ulanishda duplicate reward/progress bo‘lmaydi;
- qarama-qarshi o‘zgarishlar uchun conflict qoidasi mavjud;
- user sync holatini ko‘radi.

---

## 15. Yakuniy ustuvor tavsiya

Agar faqat bitta katta yo‘nalishga resurs ajratilsa, quyidagi 8 ish ketma-ket bajarilishi kerak:

1. `ReviewEvent` va skill/direction progress modelini yaratish.
2. Web/mobil/backend session contract’ini birlashtirish.
3. Adaptiv “Aqlli o‘rganish” queue’sini yaratish.
4. Xato → tushuntirish → retype → qayta tekshirish siklini qo‘shish.
5. Weak Words va aniq kunlik rejani chiqarish.
6. JLPT xatolarini shu rejaga ulash.
7. Listening, dictation va context mashqlarini kiritish.
8. Keyin import/AI/offline va guruhli o‘qishga o‘tish.

Shu tartib EasyNihongo’ni “ko‘p o‘yinli lug‘at ilovasi”dan **foydalanuvchining qayerda qiynalayotganini biladigan, uni rejalashtirib tuzatadigan va yapon tilining barcha asosiy ko‘nikmalarini birlashtiradigan o‘rganish tizimi**ga aylantiradi.

---

## 16. Audit qilingan asosiy kod qismlari

- `apps/backend/prisma/schema.prisma`
- `apps/backend/src/services/game.service.ts`
- `apps/backend/src/services/vocabulary.service.ts`
- `apps/backend/src/services/jlpt.service.ts`
- `apps/backend/src/services/tts.service.ts`
- `apps/frontend/app/games/*`
- `apps/frontend/app/library/*`
- `apps/frontend/app/jlpt/*`
- `apps/frontend/app/chat/*`
- `apps/mobile/src/screens/*`
- `packages/shared/src/types/game.ts`

