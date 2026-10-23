# Mobil o‘yinlar va takrorlash tahlili

Sana: 2026-10-02. Qamrov: amaldagi `apps/expo-preview` mobil ilovasi, o‘yin API-si va SRS. Eski `apps/mobile` kodini joriy Expo ilovasi bilan aralashtirmasdan tekshirildi. Xulosalar kod tahlili, avtomatik testlar va server tekshiruvlariga asoslangan; ushbu tekshiruvda telefon APK-sining barcha o‘yinlari qo‘lda qayta o‘ynalmadi.

## Hozir tuzatilgan takrorlash xatosi

Oldingi takrorlash rejasida juftlikka ajratilgan so‘zlar shu bilan tugardi. Juftlik SRSni o‘zgartirmasligi sababli ular navbatdan chiqmasdi. Bundan tashqari, yangi boshlash so‘rovi eski ochiq takrorlash sessiyasini qayta ishlatishi mumkin edi.

Yangi takrorlashda har bir muddati kelgan so‘zga bittadan baholanadigan savol bor. Juftlik chiqsa, undagi har bir so‘z undan keyin albatta TESTda ham chiqadi. Juftlik javoblari so‘zning XP, darajasi va keyingi takrorlash sanasini o‘zgartirmaydi. TEST va WRITE javoblari SRSni yangilaydi.

Misol: 3 so‘zning hammasi juftlikda chiqdi → 1 juftlik raundi → 3 test raundi → natija 3 baholanadigan savol bo‘yicha. Juftlikni qo‘shib 4/4 yoki juftlar sonini qo‘shib 6/3 hisoblanmaydi. Juftlik qo‘shimcha mashq bo‘lgani uchun bunday takrorlashda ekrandagi raundlar soni so‘zlar sonidan bittaga ko‘p bo‘lishi mumkin. Oddiy aralash o‘yinning `min(so‘zlar soni, 20)` raund chegarasi saqlangan. Takrorlash ham 20 raunddan oshmasligi uchun 20 so‘zli to‘liq to‘plamda juftlik qo‘shilmaydi: 20 ta baholanadigan savol beriladi.

Yangi takrorlash faqat yangi reja versiyasidagi ochiq sessiyani qayta ishlatadi. Avval boshlangan sessiyalar o‘z eski rejasi bilan tekshiriladi; o‘yin o‘rtasida qoidasi o‘zgarmaydi. Yangi qoidani olish uchun joriy mashqdan chiqib, takrorlashni qaytadan boshlash kerak.

## Nega so‘z tezda yana paydo bo‘lishi mumkin?

Hozirgi SRS oralig‘i:

| So‘z darajasi | Keyingi takrorlash |
| --- | --- |
| 1 | 10 daqiqa |
| 2 | 1 kun |
| 3 | 3 kun |
| 4 | 7 kun |
| 5 | 14 kun |

Daraja oshishi uchun 3 ta to‘g‘ri javob kerak. Masalan, 1-darajadagi so‘zning XPsi 0 bo‘lsa, bir to‘g‘ri javobdan so‘ng XP 1 bo‘ladi, lekin daraja 1 qoladi. Foydalanuvchi talabiga ko‘ra interval 1 daqiqadan 10 daqiqaga o‘zgartirildi: u to‘g‘ri topilganda ham 10 daqiqadan keyin yana chiqadi. Xato javob darajani bir pog‘ona tushiradi, XPni nol qiladi va so‘zni 10 daqiqadan keyin qaytaradi. Bu yangi javoblarga qo‘llanadi; oldin hisoblangan takrorlash sanalari avtomatik ko‘chirilmaydi.

“Faqat bugun takrorlanadigan so‘zlar” matni ham aniqroq bo‘lishi kerak: server hozir keyingi sanasi ayni vaqtdan oldin yoki teng bo‘lgan so‘zlarni oladi. Bu bugunning keyinroq muddati keladigan barcha so‘zlari degani emas. “Hozir takrorlash kerak bo‘lgan so‘zlar” aniqroq nom.

## O‘yinlarning vazifasi va hisoblanishi

| O‘yin | O‘rganish vazifasi | SRS | Profil XP | Hozirgi muhim jihat |
| --- | --- | --- | --- | --- |
| TEST | Ma’noni variantdan tanlash | Ha | 0 | To‘g‘ri javob bilan bir xil ma’noli boshqa karta variantlarda takrorlanishi mumkin |
| WRITE | Ma’nodan yaponchasini yozish | Ha | 0 | Mustaqil eslashni talab qiladi; javob normalizatsiyasi mavjud |
| MATCH | Ko‘rinib turgan so‘z va ma’noni juftlash | Yo‘q | 0 | Tayyorlov mashqi; o‘zi takrorlash navbatini kamaytirmaydi |
| FLASHCARD | Kartani ko‘rib, bilaman/bilmayman deyish | Yo‘q | 0 | Foydalanuvchi talabiga ko‘ra mustaqil tanishish mashqi; SRSni yangilamaydi |
| MIXED | Test, yozish va juftlikni birlashtirish | Faqat test/yozish | 0 | Takrorlashdagi juftlik so‘zlari endi albatta test bilan tekshiriladi |
| SHOOTER | Tezkor sayyora tanlash, to‘lqin va kombo | Yo‘q | To‘g‘ri deb hisoblangan har bir noyob so‘zga 5 | Sinov/admin rejimi; o‘yin balli va profil XPsi turli hisob |
| BLOCKS | Blok joylash bilan test/yozishni qo‘shish | Yo‘q | To‘g‘ri deb hisoblangan har bir noyob so‘zga 5 | O‘yin balli qator/kombo bilan, API natijasi esa so‘zlar bo‘yicha |

So‘zning SRS XPsi, profil XPsi va arkada balli uch xil ko‘rsatkich. O‘rganish o‘yinida profilga +0 XP bo‘lishi so‘z o‘zlashtirilishi o‘zgarmadi degani emas.

## Tasdiqlangan kamchiliklar va ustuvorlik

1. **Tuzatildi: mobil natija va server statistikasi yagona qoidaga o‘tkazildi.** MIXED uchun server faqat TEST/WRITE raundlarini baholaydi. Juftlik urinishlari `totalCorrect`, `totalQuestions`, `accuracy`, SRS, haftalik savol/javob hisobi va perfect-game tekshiruviga qo‘shilmaydi. Natija bazadagi `GameSession.resultJson`ga shu hisob bilan yoziladi. Bir so‘z ikki test raundida chiqsa, ikkita savol deb sanaladi, SRS esa so‘z uchun bir marta yangilanadi. Har bir raundning birinchi javobi olinadi; takror yuborilgan javob sonni oshirmaydi. Mobil ilova hisobni qayta chiqarish o‘rniga server natijasini ko‘rsatadi. Web MIXED ham javoblarga raund raqamini biriktiradi va o‘yin ichidagi to‘g‘ri raundlar hisobiga juftlikni qo‘shmaydi. Masalan, juftlikda xato qilib, keyingi 3 testni to‘g‘ri topish bazaga ham 3/3, 100% yoziladi.

   Oldingi yakunlangan o‘yinlarning natijasi avtomatik qayta yozilmadi: xom raund javoblari bazada saqlanmagan, shu sabab ulardan aniq yangi statistika tiklab bo‘lmaydi. Eski APK raund raqamini yubormasa va so‘z juftlikda ham chiqsa, server bu noaniq javobni SRS dalili sifatida qabul qilmaydi. Joriy mobil kod raund raqamini yuboradi; eski APK uchun yangi build kerak.

2. **Yuqori: aralash mashq kunlik maqsadni siljitmaydi.** Hozir `dailyTestCount`, `dailyMatchCount`, `dailyWriteCount` faqat aynan alohida TEST/MATCH/WRITE sessiyasi tugaganda oshadi. MIXED ichidagi savollar bu hisobga kirmaydi. Tavsiya: maqsadni baholanadigan so‘zlar soni bilan o‘lchash yoki MIXEDning tegishli qismlariga aniq hisob qoidasini belgilash. Bitta savolni bitta to‘liq o‘yinga tenglashtirish ham noto‘g‘ri bo‘ladi.

3. **Yuqori: foydalanuvchi SRS o‘zgarishini ko‘rmaydi.** API har so‘zning eski/yangi darajasi, XPsi va keyingi sanasini qaytaradi, mobil yakun ekranida bu ma’lumot ko‘rsatilmaydi. Natijada to‘g‘ri topilgan so‘z nega yana chiqishini tushunish qiyin. “3 so‘z tekshirildi; 2 tasi ertaga, 1 tasi 10 daqiqadan keyin” kabi aniq xulosa kerak. Sana har so‘zning haqiqiy server natijasidan olinishi kerak.

4. **O‘rta: oddiy aralash mashq barcha tanlangan so‘zlarni test/yozishda qamramaydi.** Raund soni to‘g‘ri cheklangan, lekin WRITE va boshqa so‘zlar alohida guruhlarga ajratiladi, guruh tugasa yana boshidan olinadi. Shu sabab ayrim so‘zlar takrorlanib, boshqalari faqat juftlikda chiqishi yoki umuman so‘ralmasligi mumkin. Takrorlash rejasi hozir to‘liq qamrov beradi; oddiy MIXED uchun ham qamrovni avval rejalashtirish foydali.

5. **O‘rta: 1–3 so‘zli oddiy mashq cheklovi.** FLASHCARD va dueOnly takrorlash oz so‘z bilan ishlaydi, ammo boshqa oddiy o‘yinlar kamida 4 so‘z talab qiladi. Bu “qancha so‘z bo‘lsa, shuncha raund” kutishiga to‘liq mos emas. TEST uchun yordamchi variantlar, WRITE uchun 1 so‘z va MATCH uchun 2 so‘z yetadigan mos qoidalar kerak.

6. **O‘rta: TEST variantlarida bir xil ma’no takrorlanishi mumkin.** Variantlar boshqa kartalardan olinadi va o‘zaro takror ma’nolar kamaytiriladi, lekin joriy so‘zning ma’nosi chiqarib tashlanmaydi. Bir xil tarjimali ikki karta bo‘lsa, ikkita bir xil to‘g‘ri variant paydo bo‘lishi mumkin. Variantlarni javob normalizatsiyasi bilan solishtirib, farqli ma’nolardan tuzish kerak.

7. **O‘rta: SHOOTER/BLOCKS urinish tarixi saqlanmaydi.** Har so‘z uchun oxirgi javob xaritada oldingisini almashtiradi. O‘yin davomida 2 xato va 1 to‘g‘ri javob bo‘lsa, yakunda faqat oxirgi javob ko‘rinishi mumkin. Bu arkada uchun tanlangan siyosat bo‘lishi mumkin, lekin “urinish aniqligi” deb ko‘rsatish noto‘g‘ri. Urinishlar statistikasi, noyob so‘zlar natijasi va o‘yin ballini alohida nomlash kerak. SHOOTER javob vaqtini doim 1000 ms yuboradi; undan haqiqiy tezlik statistikasi chiqarib bo‘lmaydi.

8. **O‘rta: MATCHda cheksiz xatolar va API chegarasi.** Mobil juftlashda xatolar yig‘iladi, ammo qat’iy urinish chegarasi yo‘q. API eng ko‘p 400 javob qabul qiladi. Katta sessiyada juda ko‘p xato qilinsa, tugatish so‘rovi rad etilishi mumkin. Server izohidagi “5 lives” mobil xatti-harakatiga mos emas. Kichik to‘plamlar yoki aniq urinish cheklovi kerak.

9. **O‘rta: uzun arkada va 30 daqiqalik sessiya.** Server sessiyasi 30 daqiqada eskiradi, arkada o‘yinlari esa davom etishi mumkin. Muddat ko‘rinmasa, uzoq o‘yin natijasi saqlanmay qoladi. Vaqt tugashidan oldin yakunlash yoki serverda arkadaga mos sessiya davom ettirish qoidasi kerak.

10. **Yangilangan mahsulot qarori: FLASHCARD SRSga ta’sir qilmaydi.** Foydalanuvchi talabiga ko‘ra “bilaman” ham, “bilmayman” ham so‘z darajasi, XPsi va keyingi takrorlash sanasini o‘zgartirmaydi. Flashcard tanishish mashqi bo‘lib qoladi; SRSni TEST, WRITE yoki MIXED ichidagi shu savollar yangilaydi. Avvalgi Flashcard javoblari bilan o‘zgargan progress avtomatik ortga qaytarilmaydi.

## Yaxshi tomonlar

- O‘yin rejasi serverda tuziladi va yuborishda qayta aynan tiklanadi. Yangi versiya joriy qilinsa ham eski sessiya rejasi saqlanadi.
- Sessiya egasi, muddati va takror yuborilishi tekshiriladi. Tugatish tranzaksiyasi bir xil so‘rovga ikki marta progress/ball bermaydi.
- Takrorlash kvotani sarflamaydi. Kam so‘zli takrorlashdagi yordamchi variantlar SRS maqsadlariga qo‘shilmaydi.
- So‘zlar foydalanuvchining o‘rganish to‘plamidan olinadi; shaxsiy kartalar ham hisobga kiradi.
- Javoblarni normalizatsiya qilish, takror bosishni cheklash va yuborish muvaffaqiyatsiz bo‘lsa qayta yuborish oqimi mavjud.
- Juftlik va arkada SRSni sun’iy ravishda oshirmaydi. Aralashda juftliklar eng ko‘p 3 ta va ketma-ket kelmaydi.
- Ovoz yuklanishi o‘yinni qayta yaratib, raundni boshidan boshlatishi tuzatilgan; MIXEDdagi so‘zlar massivi ham barqarorlashtirilgan.

## Taklif qilinadigan keyingi ish tartibi

Avval server va mobilga yagona natija qoidasi berish: baholanadigan raundlar, to‘g‘ri/xato savollar va SRS yangilangan so‘zlarni alohida aniq qaytarish. Keyin kunlik maqsad va yakun ekranida SRS sanalarini shu javobga bog‘lash. Shundan so‘ng oz so‘zli mashqlar, TEST variantlari va oddiy MIXED qamrovini to‘g‘rilash. Arkada tarixini va vaqt cheklovini keyingi bosqichda muvofiqlashtirish.

O‘rganish oqimi uchun taklifim: yangi so‘zda qisqa ko‘rish/juftlash → mustaqil test yoki yozish → xatoga tushuntirish → keyingi takrorlash. Bu mahsulot taklifi; barcha foydalanuvchilar uchun eng yaxshi ketma-ketlik ekanini bu audit isbotlamaydi. Xotiradan qayta eslash mashqlarining o‘rganishga foydasi [Karpicke va Blunt tadqiqotida](https://learninglab.psych.purdue.edu/downloads/2011/2011_Karpicke_Blunt_Science.pdf) ko‘rsatilgan. Aynan ilovamizdagi juftlash/test/yozish nisbatini foydalanuvchi sinovlari bilan tanlash kerak.

## Tekshiruv va chiqarish

- 4 test faylida 37 test o‘tdi: reja, sessiya yaratish, takror yuborish/SRS va mobil natija hisoblash.
- Flashcard SRS o‘chirilgandan keyin shu to‘plamda 39 test o‘tdi. Qo‘shilgan ikkita test “bilaman/bilmayman” javoblarida mavjud progress o‘zgarmasligi, progressi yo‘q karta uchun yangi SRS yozuvi yaratilmasligi va so‘z o‘zlashtirish hisobiga qo‘shilmasligini tekshiradi. Backend TypeScript tekshiruvi ham o‘tdi.
- 10 daqiqalik interval o‘zgarishida ham 39 test va backend TypeScript tekshiruvi o‘tdi. 1-darajadagi to‘g‘ri javob hamda MIXEDdagi xato javoblar uchun keyingi takrorlash sanasi aynan yuborish vaqtidan 10 daqiqa keyinga belgilanishi tekshirildi.
- Aynan 3 so‘zli `MATCH → TEST → TEST → TEST` holatida juftlash javoblari xato bo‘lsa ham, keyingi test javoblari asosida uchala so‘z SRSsi to‘g‘ri yangilanishi tekshirildi. Test xato bo‘lsa ham mos SRS pasayishi tekshirildi.
- Backend TypeScript tekshiruvi o‘tdi. Server buildi va kompilyatsiya qilingan kodda 400 takrorlash rejasining qamrovi tekshirildi.
- Mobil `expo lint` va TypeScript tekshiruvi o‘tdi; `privacy-consent.tsx`da avvaldan mavjud bitta foydalanilmagan `colors` ogohlantirishi bor. Barcha papkalarni qamragan `eslint .` esa yordamchi `.expo/qa` va grafik yaratish skriptlaridagi avvaldan mavjud Node global sozlamalari sabab xato beradi; bu keng tekshiruv toza deb hisoblanmaydi.
- Fokuslangan backend yangilanishi zaxira nusxa bilan chiqarildi. Tashqi API health tekshiruvi bazaga ulanish va xizmat faol ekanini tasdiqladi. Play Marketga yangi APK yuborilmadi.
- Eski APK joriy mobil kod bilan bir xil deb taxmin qilinmaydi. MIXED javoblaridagi `roundIndex` maydoni juftlik va test javoblarini serverda ajratish uchun kerak; joriy mobil kod uni yuboradi. Bu maydonni yubormaydigan eski buildda juftlikdagi so‘zning noaniq javobi hisobdan chiqariladi va SRSni o‘zgartirmaydi. Juftlikda chiqmagan so‘zlarning eski formatdagi javoblari qabul qilinadi. Server yangilanishi eski APKdagi mijoz kodini almashtirmaydi.
- Yagona server hisobi qo‘shilganda 44 ta test o‘tdi. Testlar juftlikdagi xatolar keyingi to‘g‘ri test natijasiga aralashmasligi, qaytarilgan natija va bazaga yoziladigan JSON/haftalik statistika bir xil bo‘lishi, perfect-game belgisi test/yozish natijasiga qarashi, takror javoblar sonni oshirmasligi va noaniq eski javoblar SRSni o‘zgartirmasligini tekshiradi. Backend va mobil TypeScript tekshiruvi o‘tdi. Mahalliy web TypeScript tekshiruvida React 18/19 tiplarining avvaldan mavjud mos kelmasligi chiqdi. Production web buildi kompilyatsiya va TypeScript tekshiruvidan o‘tdi, backend va web zaxira nusxa bilan chiqarildi. Tashqi `/api/health` bazaga ulanishni, `/games/mixed` HTTP 200 qaytarishini tasdiqladi.
- Yuqoridagi qolgan audit kamchiliklari ushbu chiqarishda tuzatildi deb hisoblanmaydi.

Kod manbalari: `apps/backend/src/services/game.service.ts`, `apps/backend/src/utils/mixedPlan.ts`, `apps/backend/src/controllers/game.controller.ts`, `apps/backend/src/services/vocabulary.service.ts`, `apps/expo-preview/src/app/game/[type].tsx`, `apps/expo-preview/src/components/games/*`, `apps/expo-preview/src/lib/games.ts`.

Yagona hisobning yangi manbasi: `apps/backend/src/utils/mixedScoring.ts`. Productiondagi o‘zgargan uchta web fayli uchun lint tekshiruvi xato va ogohlantirishsiz o‘tdi. Mahalliy web lint paketlari bir-biriga mos kelmagani sabab mahalliy tekshiruv tasdiq bermadi; serverdagi tekshiruv ishlatildi.
