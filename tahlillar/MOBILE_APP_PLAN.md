# VocabJP iPhone va Android ilovasi rejasi

## Talab

Ilova `apps/expo-preview` ichida **React Native va Expo Router yordamida alohida yoziladi**. WebView yoki web sahifani ilova ichida ochish ishlatilmaydi. Webning telefon ko‘rinishi faqat menyu, bo‘limlar va ranglar uchun dizayn namunasi. Kirish va ro‘yxatdan o‘tish ham native ekranlar bo‘ladi.

Web va backend `edujp.uz` serverida ishlaydi. Expo Go sinovida Metro kompyuterda ishlaydi, ilova esa APIga `https://edujp.uz/api` orqali ulanadi. LAN rejimida Metro URL kompyuterning joriy IP manziliga bog‘liq. Hozir APK/IPA build qilinmaydi.

## Ish ketma-ketligi

| Bosqich | Mazmuni | Qabul mezoni |
| --- | --- | --- |
| 1. Native asos | Expo Router, pastki menyu, safe area, ranglar, loading/xato/bo‘sh holatlar, API klienti va SecureStore sessiyasi | iPhone va Android Expo Go’da WebViewsiz ekranlar ochiladi |
| 2. Hisob | Email/parol kirish, email ro‘yxatdan o‘tish, Telegram raqam bilan ro‘yxatdan o‘tish, sessiyani tiklash va chiqish | Yopib ochganda hisob saqlanadi; noto‘g‘ri ma’lumot foydali xato ko‘rsatadi |
| 3. Asosiy oqim | Bosh sahifa, lug‘at, so‘z/kitob/mavzu, shaxsiy kutubxona, saqlangan so‘zlar va reyting | Har bir bo‘lim haqiqiy backend ma’lumotini ko‘rsatadi va tugmalari ishlaydi |
| 4. Mashqlar | Flashcard, test, write, match, mixed, shooter, blocks, JLPT, AI suhbat | Natija backendga bir marta yuboriladi, vaqt/audio va xato holatlari ishlaydi |
| 5. Telefon sifati | Animatsiya, haptik, klaviatura, audio/TTS, qayta ulanish, iPhone va Androiddagi sinov | Bir nechta haqiqiy qurilmada skroll, tugmalar va navigatsiya silliq |
| 6. Build oldi | Qolgan web funksiyalarining zarur qismini nativega ko‘chirish, dizayn solishtirish, xavfsizlik va regression tekshiruv | Expo Go’da bajariladigan barcha oqimlar qabul qilingan |
| 7. Native build | Faqat yuqoridagilar tugagach birinchi build; StoreKit/Google Play Billing va do‘kon testlari | iOS/Android build sinovi va to‘lov restore tekshiruvi o‘tgan |

## Hozirgi holat (2026-09-26)

- 2026-09-27: `edujp.uz` ommaviy DNS orqali `13.140.169.200` ga yo‘naltirilgan. Serverdagi HTTPS `/api/health` va asosiy ochiq endpointlar HTTP 200, database `connected`. Expo API manzili serverga almashtirildi; Expo Go Metro lokal ishlaydi. Haqiqiy telefon sinovi davom etadi.
- Native Expo Router ilovasi ishlayapti. WebView va `EXPO_PUBLIC_WEB_URL` olib tashlandi.
- Standart Expo ikonkalari o‘rniga ilova ranglariga mos VocabJP ikonkalari qo‘yildi.
- Email/telefon-parol kirish, email va Telegram telefon ro‘yxatdan o‘tish ekranlari, token yangilash va SecureStore sessiyasi yozildi.
- Bosh sahifa, to‘rt bo‘limli lug‘at (so‘zlar, mavzular, kitoblar, foydalanuvchilar), ochiq ulashilgan profillar/mavzular/kitoblar, shaxsiy kutubxona, o‘yinlar, profil, saqlangan so‘zlar, reyting, JLPT, AI suhbat, kana, Pomodoro va Premium holati native ekranlar bilan ulandi. Yangi hisob uchun onboarding va birinchi dars ham native.
- Shaxsiy/rasmiy kitob va mavzudan bevosita flashcard mashqiga o‘tish, native Space Shooter hamda shakl joylanadigan Blok jumboq qo‘shildi. Shaxsiy kitob, mavzu va kartani tahrirlash/o‘chirish mavjud. Premium foydalanuvchi shaxsiy kitob va mavzuni ochiq ulashishi, boshqa foydalanuvchi esa uni ko‘rib saqlashi mumkin. Qaytilgan ekranda bosh sahifa, lug‘at va kutubxona yangilanadi.
- iOS va Android Metro JavaScript paketlari HTTP 200 bilan yig‘ildi; TypeScript va ESLint xatosiz. Lokal API HTTP 200 qaytaryapti. Ilova konfiguratsiyasida Expo loyiha egasi `edujp`; CLI ham shu hisobga kirgan. Workspace ildizidagi eski Babel preset bilan to‘qnashuv `babel.config.js` orqali SDK 57 presetini tanlash bilan tuzatildi.
- iPhone’dagi Expo Go “CLI hisobga kirmagan” xatosining sababi repo ildizidagi eski Expo CLI ekani aniqlandi. Metro endi `apps/expo-preview/node_modules/.bin/expo` orqali ishga tushirilgan; manifestdagi `extra.expoGo.username` = `edujp`, iOS paketi va lokal API HTTP 200 qaytaryapti.
- Haqiqiy iPhone va Android qurilmalarida UI hamda barcha tugmalar hali yakuniy tekshiruvdan o‘tmagan. AI javobi `expo/fetch` orqali kelishi bilan ko‘rinadi, lekin haqiqiy telefonda oqim sinovi hali kerak. Google kirish va o‘yinlarning yanada silliq animatsiyasi keyingi ishlar. Premium mobil xaridi birinchi builddan keyin do‘kon to‘lovlari orqali sinovdan o‘tadi.
- `apps/mobile` ichidagi eski Capacitor tajribasi faol ilova emas. Uni avtomatik o‘chirish urinishini ruxsat tekshiruvi rad etgan; foydalanuvchi web va native kodiga tegilmagan.
