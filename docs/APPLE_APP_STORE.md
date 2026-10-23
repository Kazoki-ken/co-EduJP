# EduJP: Apple login, obuna va App Store tayyorgarligi

## iOS yangilanishi — 2026-10-22

- Yangilangan mahalliy koddan `production-ios` profili orqali **1.0.2 (5)** yaratildi. EAS build `53804e68-f955-4d6b-870b-ebb96e0ab1b0` — **FINISHED**; submission `5d53a931-4252-4ac3-95c2-59064e6141ef` — **FINISHED**. Mavjud remote distribution sertifikati, provisioning profili va App Store Connect API kaliti ishlatildi; Apple paroli kiritilmadi.
- Yangi Google iOS client ID `156336295197-gco1eea20e6cs2q8j1fp9ao5tkk4nkdh.apps.googleusercontent.com` build profiliga kiritilgan. Bundle `uz.edujp.app`, `usesAppleSignIn: true` va Apple authentication plagini saqlangan. Lint va TypeScript tekshiruvi o‘tdi.
- App Store Connect’da **1.0.2 (5)** 2026-10-22 17:26 (Toshkent) yuklangan va **Processing / Обработка** holatida ko‘rindi. Yangi build hali tester guruhlariga qo‘shilmadi; Apple qayta ishlashi tugamaguncha uni telefonga o‘rnatish uchun tayyor deb hisoblamang. Eski **1.0.2 (4)** tasdiqlangan va mavjud `Team (Expo)` hamda `KitsuGO Beta` guruhlarida qolgan.
- Natija: `artifacts/apple/testflight-20261022.json`; sahifa tasdig‘i: `artifacts/apple/screenshots/testflight-build-5.jpg`. Yangi buildda haqiqiy iPhone Google/Apple login sinovi hali bajarilmagan.

### Kechki tekshiruv — 2026-10-22

- Server: `node scripts/check-apple-live.cjs` o‘tdi (kamchilik yo‘q, Sandbox yoqilgan).
- TestFlight: **1.0.2 (5)** qayta ishlashdan chiqdi, **Готово к отправке**, ichki **Team (Expo)** guruhida (1 taklif). **1.0.2 (4)** **Одобрено**, `Team (Expo)` va `KitsuGO Beta` guruhlarida (1 o‘rnatish).
- Business: Paid Apps Agreement hali **Ожидание сведений о пользователе**, bank hisobi qo‘shilmagan; ikkala soliq shakli **Активно**. Sahifada EU DSA (trader status) talabi ham chiqmoqda.
- Obunalar: Monthly va Yearly **Подготовка к отправке**; ikkalasida App Review screenshoti yuklanmagan. Birinchi obunalar 1.0.2 versiyasi bilan birga yuboriladi. Streamlined Purchasing hali **Включено**.

### Bank hisobi — 2026-10-23

- Foydalanuvchi Ipak Yo‘li bankida (SWIFT `INIPUZ22`) USD hisob ochdi va hisob raqamini o‘zi kiritdi. App Store Connect’da **Ipak Yuli USD** hisobi qo‘shildi; Paid Apps Agreement **Активно** bo‘ldi.
- Hisob egasi ismi bankdagidek **SAIDXON SODIQOV** ga tuzatildi (Apple yuridik nomi `Saidkhon Sodikov` bo‘lib qoladi); tahrirdan keyin bank hisobi qayta **Обработка** holatida.
- Bank tasdig‘i: kiruvchi SWIFT komissiyasi 0,5%; yuridik shaxsdan tushum uchun tasdiqlovchi hujjat yoki invoys so‘ralishi mumkin. Minimal komissiya bor-yo‘qligi hali aniqlanmagan.

### iOS sotib olish tugmasi — 2026-10-23

- 2026-10-16 da iOS Premium ekraniga qo‘yilgan "Premium’ni ilova ichida sotib olib bo‘lmaydi" yozuvi App Store to‘lov oynasini butunlay yopib qo‘ygan edi: **1.0.2 (5)** da xarid qilishning iloji yo‘q.
- `src/app/premium.tsx`: yozuv olib tashlandi; iOS’da Android’dagidek "Premiumni boshlang" tugmasi ("Oylik va yillik tariflar App Store’da") `ApplePremiumStore` oynasini ochadi. Premium foydalanuvchiga "App Store obunasini boshqarish yoki bekor qilish" havolasi qo‘shildi. Web narxlari (so‘m) iOS’da ko‘rsatilmaydi.
- Typecheck va lint o‘tdi. EAS build **1.0.2 (7)** `f55a9ca6-afc7-4bfa-940e-53bfe8196681`, TestFlight submission `ac3341f2-85fe-436a-a745-33d1914d7e54` rejalashtirildi.

### Build 7 sinovi va tuzatishlar — 2026-10-23

- **Kirish saqlanmasdi.** Server `/auth/refresh` da cookie’ni body’dagi tokendan ustun qo‘yardi. iOS eski javoblardan qolgan `refreshToken` cookie’sini o‘zi yuboradi; Apple login cookie yangilamagani uchun ilova qayta ochilganda server eski token bilan `SESSION_ENDED` qaytarardi (Google login cookie yangilagani uchun ishlardi). Tuzatish: `auth.controller.ts` da refresh, logout va parol endpointlari body tokenini birinchi o‘qiydi (`auth.refresh-source.test.ts`); ilova (`src/lib/api.ts`) native’da `credentials: 'omit'` bilan cookie yubormaydi. Backend release `kitsugo-20261022T223126323Z` production’da (zaxira `/var/backups/vocabjp/kitsugo-promotion-20261022T223325226Z`).
- **Tariflar chiqmadi.** `/premium/apple/account` 200 qaytardi, lekin StoreKit mahsulot bermadi: Paid Apps Agreement shu kuni faollashgan, Apple tomonida tarqalishi vaqt oladi. To‘lov oynasiga "App Store tariflarni hozircha bermadi…" xabari qo‘shildi (avval faqat o‘chiq tugma ko‘rinardi).
- **Kirish ekrani:** sarlavha ostidagi va Telegram haqidagi izohlar olib tashlandi; rozilik katakchasi o‘rniga "Davom etsangiz, Foydalanish shartlari va Maxfiylik siyosatiga rozi bo‘lasiz" qatori (havolalar bilan), telefon ekranida ham.
- EAS build **1.0.2 (8)** `b0cdfd0e-6028-4965-9ae6-0a155d194737`, submission `d4349e51-24d6-4224-95e8-e02a4c44be5b`.

## Joriy tekshiruv — 2026-10-20

- App Store nomi foydalanuvchi tanlovi bilan **KitsuGO — Yapon tili** ga o‘zgartirildi va sahifa qayta yuklanganda saqlangani tekshirildi. `KitsuGO` qisqa nomini Apple band deb rad etdi. Bundle ID, Apple ID va product IDlar avvalgicha ishlatiladi.
- Ishlayotgan production backendda ikkala P-256 Apple private key, token shifrlash kaliti, root sertifikatlar, App ID va Sandbox ruxsati tekshirildi. Kamchilik topilmadi: `node scripts/check-apple-live.cjs`; hisobot `artifacts/apple/current-live-check.json`.
- Apple Sandbox API kalitni qabul qildi. Yangi imzolangan V2 notification uchun Apple `SUCCESS` qaytardi: `artifacts/apple/notification-check.json`. Bu xarid sinovining o‘rnini bosmaydi.
- Mobil kod StoreKit hisob ma’lumoti yuklanishidan oldin yuborgan tranzaksiyalarni navbatda saqlaydi, tugatilmagan tranzaksiyalarni qayta o‘qiydi, tarmoq/finish xatosidan keyin qayta urinadi. `pending` xarid tasdiqlanmaydi. Hisob almashganda to‘lov komponenti qayta yaratiladi.
- Yangi navbat uchun 6 ta regressiya testi, Apple serveri uchun 24 ta unit test, backend build, Expo typecheck va lint o‘tdi. iPhone’dagi haqiqiy login, xarid va restore hali bajarilishi kerak.
- Business sahifasida ikkala AQSh soliq shakli **Active**. Bank hisobi qo‘shilmagan; Paid Apps Agreement **Waiting for User Info**. Foydalanuvchi Uzum Bank hisobining USD ekanini tasdiqladi va bank rekvizitlarini Apple formasida tekshirishga ruxsat berdi. O‘zbekiston + USD uchun Apple formasida **SWIFT/BIC** va hisob raqami talab qilinadi; bank bergan mahalliy MFO kodi SWIFT/BIC o‘rniga kiritilmadi. Foydalanuvchi yuborgan 2026-10-20 bank chat javobida Uzum Bank SWIFT kodi borligi, ammo hozir SWIFT o‘tkazmalari amalga oshirilmasligi aytilgan. Kiruvchi Apple tushumini qabul qilish tasdiqlanmaguncha bu hisobni yakuniy ulamang; xizmat mavjud bo‘lmasa, bunday tushumni qabul qiladigan boshqa bankdagi o‘z nomidagi hisob kerak. Forma yakuniy yuborilmadi; shaxsiy bank rekvizitlari bu hujjatga yozilmaydi.
- Apple [TN3186](https://developer.apple.com/documentation/technotes/tn3186-troubleshooting-in-app-purchases-availability-in-the-sandbox) bo‘yicha Sandbox/TestFlight mahsulotlari ishlashi uchun ham shartnoma, bank va soliq ma’lumotlari to‘liq va faol bo‘lishi kerak. Bank yakunlanmaguncha haqiqiy StoreKit obuna sinovini tugallangan deb hisoblamang. TestFlight buildini tayyorlash va ilovaning boshqa funksiyalarini sinash davom etishi mumkin.
- App Store provisioning foydalanuvchining interaktiv Apple kirishi bilan yakunlandi. **1.0.2 (4)** store buildi yaratildi: `6bdb8bfb-0c7a-4930-9147-905077941afb`; EAS build **FINISHED**, 2026-10-20 14:37:26 (Toshkent). TestFlight submission `d7dfef88-f04f-4aff-851f-6b7ce27d6041` **Succeeded**; build App Store Connect’da **Processing** sifatida ko‘rindi. Foydalanuvchi `APP_MANAGER` rolidagi App Store Connect kalitini EAS serverlariga uladi. Bu yangi kalit IAP server kalitidan alohida, uning private qiymati repo yoki mobil buildga kiritilmadi. `scripts/windows/apple-testflight.ps1` build va uploadni birga boshlaydi. EAS `--auto-submit-with-profile` parametrini alohida ishlatadi; uni `--auto-submit` bilan birlashtirmang.
- TestFlight beta tavsifi, yordam emaili va ochiq URLlar saqlandi. Maxsus **KitsuGOAppleReview** oddiy foydalanuvchi hisobi yaratildi; login va 180 kunlik demo Premium huquqi tekshirildi. Bu pullik Apple tranzaksiyasi emas. Parol gitignored `.env.apple-review` da. Foydalanuvchi test hisobini Apple bilan ulashishga aniq ruxsat berdi. Telefon dastlab berilmagani uchun Apple review formasini rad etdi; keyin foydalanuvchi aloqa raqamini taqdim etib kiritishga ruxsat berdi. Telefon va review ma’lumotlari muvaffaqiyatli saqlandi (**Saved**). Telefonni bu hujjatga ko‘chirmang.
- TestFlight’da tashqi testerlar uchun birinchi beta build Apple Beta App Review’dan o‘tishi kerak. Build yuklanmaguncha tester havolasini tayyor deb e’lon qilmang.

### TestFlight natijasi

**1.0.2 (4)** tashqi **KitsuGO Beta** guruhiga qo‘shilib Apple Beta App Review’ga yuborildi. Holat: **Waiting for Review**. Tester havolasi: **https://testflight.apple.com/join/6w4GHsYx**, limit **100**. Apple guruhda tasdiqlangan build bo‘lmaguncha havolaga qo‘shilishni to‘xtatadi; hozir uni ishlaydigan o‘rnatish havolasi deb e’lon qilmang. Ommaviy App Store relizi bajarilmadi. Tester email takliflari yuborilmadi.

EAS yaratgan **Team (Expo)** ichki guruhida build **Testing** holatida; hisob egasi **Invited**. Hisob egasi emaildagi taklif orqali TestFlight’da o‘rnatishi mumkin. Biz qo‘shimcha email takliflari yubormadik. Qurilmada o‘rnatish va ishlash hali alohida tasdiqlanishi kerak.

Review kontaktlari, berilgan telefon va alohida test hisobining login/paroli foydalanuvchining aniq ruxsati bilan saqlandi. Review izohlarida Apple obunalarining bank sozlamasi hali yakunlanmagani va demo Premium grant haqiqiy Apple xaridi emasligi ochiq yozildi. Bank rekvizitlari hamda iPhone’da haqiqiy Apple login/xarid/restore tekshiruvi hali qolmoqda.

Mobil xarid navbati testlari: `pnpm --filter backend exec tsx --test ../../scripts/apple-purchase-queue.test.mjs` (tsx mavjud Node versiyalarida TypeScript yuklashni ta’minlaydi).

Apple’ning [individual enrollment](https://developer.apple.com/programs/enroll/) talablari jismoniy shaxsdan kompaniya yoki D-U-N-S talab qilmaydi. App Store sotuvchi nomida shaxsning qonuniy ismi ko‘rsatiladi. Bu O‘zbekistondagi daromadni rasmiylashtirish/soliq maqomi bo‘yicha xulosa emas; uni bank yoki mahalliy soliq maslahatchisi bilan aniqlash kerak.

Quyidagi 2026-10-17 yozuvlar avvalgi tayyorgarlik tarixi sifatida saqlandi.

Holat (2026-10-17): Apple login va obuna kodi serverga joylandi, migratsiya qo‘llandi. App Store Connect’da EduJP (`6823886636`), Premium guruhi (`22486926`) va oylik/yillik mahsulotlar yaratildi. Ikkala maxfiy kalit serverga ulandi. Apple Sandbox V2 test bildirishnomasi serverga muvaffaqiyatli yetib keldi. Native iPhone login/xarid sinovi va App Review hali bajarilmagan; ilova nashr qilinmagan.

Paid Apps Agreement foydalanuvchining alohida tasdig‘i bilan qabul qilindi. Apple holati: «Ожидание сведений о пользователе»; bank hisobi hali qo‘shilmagan. Ikkala soliq hujjati esa 2026-10-17 kuni yuborilib, «Активно» holatiga o‘tdi.

Foydalanuvchi bankka hali bormaganini bildirdi; hech qanday bank hisobi qo‘shilmadi. Hisob egasi bankdan App Store Connect tushumlari uchun o‘z nomidagi hisob rekvizitlarini va xalqaro tushum qabul qilish shartlarini olishi kerak. AQSh fuqarosi/soliq rezidenti emasligi va AQShdagi tegishli xodim/aktivlari yo‘qligi foydalanuvchi javoblari bilan belgilandi. Foydalanuvchi Apple Account nomini qonuniy ismiga o‘zgartirgach, imzolovchi Saidkhon Sodikov ekani tekshirildi. Uning aniq ruxsati bilan U.S. Form W-8BEN hamda U.S. Certificate of Foreign Status of Beneficial Owner yuborildi; ikkala hujjat «Активно». Soliq identifikatori va tug‘ilgan sana bu hujjatlarda saqlanmaydi. Holat tasdig‘i: `artifacts/apple/screenshots/tax-forms-active.jpg`.

## To‘lovlarni qayerda boshqarasiz?

Apple Developer uchun ishlatgan Apple hisobingiz bilan [App Store Connect](https://appstoreconnect.apple.com/) saytiga kiring. Yangi Apple hisobini yaratish kerak emas.

- **Apps → EduJP → Subscriptions**: oylik/yillik mahsulotlar, narxlar, hududlar va obuna ma’lumotlari.
- **Sales and Trends**, **Payments and Financial Reports**: sotuv va tushumlar.
- **Business**: Paid Apps Agreement, bank va soliq ma’lumotlari. Hisob egasi shartnomani o‘zi ko‘rib qabul qiladi va o‘zining haqiqiy bank/soliq ma’lumotlarini kiritadi.
- EduJP admin paneli: foydalanuvchining Premium huquqi va grant tarixi. Web/Telegram narxini o‘zgartirish Apple obunasi narxini o‘zgartirmaydi.

Parol yoki ikki bosqichli tasdiqlash kodini chatga yubormang. Apple `.p8` fayllari va maxfiy server qiymatlari Git, Expo public env yoki mobil buildga kirmaydi.

## 1. Ilova yozuvi

App Store Connect → **Apps → + → New App**:

| Maydon | Qiymat |
| --- | --- |
| Platform | iOS |
| Name | EduJP, agar nom band bo‘lmasa |
| Primary Language | English (U.S.); tayyorlangan metadata shu tilda |
| Bundle ID | `uz.edujp.app` |
| SKU | `edujp-ios` |

Ilova yaratilgach **App Information → Apple ID** dagi raqamni `APPLE_APP_ID` ga qo‘ying. Bu raqam Team ID yoki Apple hisobining emaili emas. Tavsif va mahsulot matnlari: `artifacts/apple/app-store-metadata.json`.

## 2. Apple orqali kirish

Apple Developer → **Certificates, Identifiers & Profiles → Identifiers → uz.edujp.app**: **Sign in with Apple** yoqilganini tekshiring. Expo konfiguratsiyasida `ios.usesAppleSignIn: true` va `expo-apple-authentication` plagini bor; keyingi native build capability’ni sinxronlaydi.

**Keys → +** orqali Sign in with Apple yoqilgan kalit yarating va asosiy App ID sifatida EduJP’ni tanlang. Yuklangan `.p8` faylini serverning maxfiy katalogida saqlang. Serverga:

```dotenv
APPLE_BUNDLE_ID=uz.edujp.app
APPLE_TEAM_ID=<Developer hisobidagi Team ID>
APPLE_SIGNIN_KEY_ID=<Sign in with Apple kalit IDsi>
APPLE_SIGNIN_PRIVATE_KEY_PATH=/etc/edujp/secrets/apple-signin.p8
APPLE_TOKEN_ENCRYPTION_KEY=<32 tasodifiy baytning 64 belgili hex ko‘rinishi>
```

Encryption key serverda yaratiladi va zaxiralanadi. Uni almashtirish avval saqlangan Apple tokenlarini ochishni imkonsiz qiladi. Ilova Apple authorization code’ni serverga yuboradi; server uni Apple bilan almashib, qaytarilgan refresh tokenni AES-256-GCM bilan shifrlaydi. Hisob o‘chirilganda Apple tokeni bekor qilinadi.

Apple emaili mavjud EduJP hisobiga to‘g‘ri kelsa, avtomatik birlashtirish bajarilmaydi. Avval mavjud hisobga kiring va **Profil** orqali Apple hisobini ulang. Emailni yashirish va keyingi kirishlarda email kelmasligi qo‘llab-quvvatlanadi; asosiy identifikator Apple `sub` hisoblanadi.

## 3. App Store obunalari

Paid Apps Agreement, bank va soliq sozlamalarini hisob egasi yakunlasin. So‘ng EduJP → **Subscriptions** da **EduJP Premium** nomli bitta subscription group yarating.

| Mahsulot | Product ID | Davr |
| --- | --- | --- |
| EduJP Premium Monthly | `uz.edujp.premium.monthly` | 1 oy |
| EduJP Premium Yearly | `uz.edujp.premium.yearly` | 1 yil |

Ikkalasi bir xil Premium imkoniyatlarini beradi va bir guruhning 1-darajasida saqlandi. O‘zbekiston uchun oylik **$3.19**, yillik **$32.90** belgilandi; 175 hudud uchun Apple narxlari yaratildi. Apple ko‘rsatgan sof tushum mos ravishda $2.42 va $24.97; 2026-10-17 CBU kursi 12055.90 bilan taxminan 29175 va 301037 so‘m. Boshqa hududlardagi soliq va narxlar farq qiladi. **Family Sharing’ni hozir yoqmang**: bir xarid bir EduJP hisobiga bog‘lanadi. Umrbod tarif iOS xarid oynasiga chiqarilmaydi.

**Narxlar hali qoralama.** Yuqoridagi jadval tushumlari 15% komissiyaga mos, ammo Small Business dasturiga qabul qilingani tekshirilmagan. Apple’ning standart obuna komissiyasi birinchi yil 30%, keyin 15%; tegishli dasturga tasdiqlanganlar uchun kamaytirilgan stavka qo‘llanadi. Bank/soliq va shartnoma faollashgach haqiqiy komissiyani tasdiqlab, web tariflariga teng sof tushum maqsadiga narxlarni qayta moslash shart. Kalkulyator qiymati tasdiqlangan hisob rejimi yoki kafolatlangan tushum hisoblanmaydi. [Apple komissiya qoidasi](https://developer.apple.com/app-store/subscriptions/).

Ikkala mahsulotda ko‘p foydalanuvchili xarid o‘chirildi; sotuv faqat App Store uchun qoldirildi. Streamlined Purchasing’ni o‘chirishga Apple hali ruxsat bermadi: birinchi tasdiqlangan native buildda PurchaseIntent API bo‘lishi talab qilinmoqda. `expo-iap` OpenIAP orqali iOS 16.4+ PurchaseIntent’ni qo‘llab-quvvatlaydi. Birinchi build Review’dan o‘tgach, **manual release’dan oldin** bu sozlamani o‘chiring: xarid oldidan EduJP hisobi va `appAccountToken` kerak.

Har bir mahsulot uchun nom, qisqa tavsif va App Review screenshot’ini kiriting. Birinchi obunalarni birinchi ilova versiyasi bilan birga review’ga yuborish kerak. Mahsulotni yaratishning o‘zi haqiqiy to‘lovni yoqmaydi.

## 4. Server to‘lov kaliti va bildirishnomalar

App Store Connect → **Users and Access → Integrations → In-App Purchase** orqali In-App Purchase kalitini yarating. Bu APNs push kaliti yoki Sign in with Apple kaliti bilan bir xil vazifani bajarmaydi.

```dotenv
APPLE_APP_ID=<EduJP ilovasining raqamli Apple IDsi>
APPLE_IAP_KEY_ID=<In-App Purchase kalit IDsi>
APPLE_IAP_ISSUER_ID=<Issuer ID>
APPLE_IAP_PRIVATE_KEY_PATH=/etc/edujp/secrets/apple-iap.p8
APPLE_PREMIUM_MONTHLY_ID=uz.edujp.premium.monthly
APPLE_PREMIUM_YEARLY_ID=uz.edujp.premium.yearly
APPLE_ALLOW_SANDBOX=true
```

`APPLE_ALLOW_SANDBOX=true` TestFlight va App Review xaridlarini tekshirish uchun kerak. Bu faqat Apple tomonidan imzolangan, aynan EduJP va aynan tegishli hisob uchun bo‘lgan xaridlarni qabul qiladi. Production tekshiruvi faqat Apple’ning aniq `TransactionIdNotFound` xatosidan keyin Sandbox’da qayta bajariladi; imzo xatosi yoki API uzilishi Sandbox’ga o‘tish sababi emas.

StoreKit `environmentIOS=Sandbox` qaytarsa, server Sandbox API’ga to‘g‘ridan-to‘g‘ri murojaat qiladi. Bu faqat marshrut tanlash: API imzosi, bundle, mahsulot va hisobga tegishli `appAccountToken` baribir tekshiriladi. Apple birinchi Production relizigacha Production API’ga `401` qaytaradi; shu sabab TestFlight xaridlarini avval Production orqali tekshirishga majburlash mumkin emas. [Apple Commerce muhandisining izohi](https://developer.apple.com/forums/thread/806452).

App Store Connect’dagi **App Store Server Notifications** uchun Production va Sandbox manzili:

```text
https://edujp.uz/api/premium/apple/notifications
```

Ikkala URL saqlandi. Joriy Apple dialogida versiya tanlovi ko‘rinmadi; Sandbox API orqali yuborilgan test **imzolangan V2 payload** va `sendAttemptResult=SUCCESS` qaytardi (`artifacts/apple/notification-check.json`). Endpoint Apple’ning imzosini tekshiradi va obuna holatini App Store Server API’dan qayta o‘qiydi; eski yoki takroriy bildirishnoma eski Premium holatini qaytarmaydi. Telefon xaridni tasdiqlashdan oldin tarmoq uzilsa ham, notification serverdagi `appAccountToken` bilan hisobni topadi. Ishlamay qolgan notification’lar uchun soatlik qayta tekshirish ham mavjud.

## 5. Serverni yangilash

Yangi migratsiya: `20261017090000_apple_identity_and_subscriptions`. Avval baza zaxirasi va alohida muhitda migratsiya tekshiruvi, so‘ng shu migratsiyani qo‘llash, Prisma generate va backend build bajariladi. Yangi `apps/backend/certs` katalogi release bilan birga chiqishi shart. Private key fayllari esa public upload yoki release arxiviga kirmaydi.

```powershell
node scripts/check-apple-readiness.cjs
pnpm --filter backend build
pnpm --filter expo-preview typecheck
pnpm --filter expo-preview lint
```

Readiness skripti kalitning mazmunini chiqarmaydi; yetishmayotgan sozlamalar nomini ko‘rsatadi. `CONFIGURED` natijasi hali haqiqiy Sandbox xaridi muvaffaqiyatli o‘tganini bildirmaydi.

## 6. iPhone / TestFlight sinovlari

```powershell
cd apps/expo-preview
npx eas-cli@latest build --platform ios --profile production-ios
```

Bu App Store/TestFlight uchun store build. Oldingi `preview` build faqat ro‘yxatdan o‘tkazilgan qurilmalarga o‘rnatiladigan ad hoc build edi. Expo Go’da StoreKit to‘lovlari sinalmaydi. Apple loginning ham haqiqiy EduJP bundle IDsi bilan native buildida sinovdan o‘tishi kerak; Expo Go identifikatorlari boshqacha bo‘lishi mumkin.

2026-10-17 build urinishida EAS remote credentials topildi, ammo App Store provisioning tayyor emas; Apple lokal sessiyasi eskirgan. Hisob egasi uchun «EduJP App Store build - Apple login» terminali ochildi. U yerda qayta autentifikatsiya va imzolashni yakunlash kerak. `eas.json` remote build number’dan foydalanadi. Hali yangi build yaratilgani yoki TestFlight’ga yuklangani tasdiqlanmagan.

Ilova yozuvi, server kalitlari va testlar tayyor bo‘lgach, tayyor store buildni TestFlight’ga yuklash alohida bajariladi. Bu hujjat yoki build buyrug‘i ilovani ommaga nashr qilmaydi.

Tekshiring: Apple bilan yangi hisob, emailni yashirish, keyingi kirish, mavjud hisobga Apple ulash, noto‘g‘ri hisobni ulashni rad etish, oylik/yillik xarid, foydalanuvchi bekor qilishi, xaridni tiklash, renewal, expiration, billing retry, grace period, refund/revocation va hisobni ilova ichidan o‘chirish. Xarid boshqa EduJP hisobida tiklanmasligi kerak. Hisob o‘chirilishi obunani avtomatik bekor qilmaydi — foydalanuvchiga App Store obunalariga havola ko‘rsatiladi.

## App Review oldidan qoladigan ishlar

- Kalitlar va App ID ulangan; haqiqiy native Apple login / xarid hali alohida sinalishi kerak.
- Privacy, support va hisobni o‘chirish sahifalari HTTPS serverda yangilandi; App Store maxfiylik URL’i saqlandi.
- Haqiqiy iPhone va, `supportsTablet: true` saqlansa, iPad screenshotlari kerak. O‘lchamlarni Apple’ning joriy screenshot talablaridan oling; mockup’ni ishlayotgan ilova screenshoti sifatida yubormang.
- Age Rating savollarini haqiqiy AI kinoyasi, qo‘pol til va ommaviy materiallarga qarab halol to‘ldiring. 18+ tugmasi Apple reytingini avtomatik belgilamaydi.
- App Privacy’da hisob identifikatori, email/telefon, xarid, o‘quv faoliyati, foydalanuvchi kontenti va AI orqali qayta ishlanadigan audio/matnni baholang. Google’ning ishlatilayotgan xizmat darajasi va saqlash qoidalari tekshirilmasdan «audio yig‘ilmaydi» deb javob bermang. Ilova maqsadida ishlatiladigan ma’lumotni reklama tracking’i bilan tenglashtirmang.
- Ommaviy foydalanuvchi materiallari mavjud. Kod auditi community’da shikoyat yuborish va foydalanuvchini bloklash endpointlarini topmadi; UGC moderatsiyasi va App Review 1.2 talablari ommaga nashrdan oldin alohida hal qilinishi kerak.
- Review uchun ishlaydigan test hisobi va aniq yo‘riqnoma kerak. Shaxsiy admin hisobini bermang. Login, obunalar va barcha ko‘rinadigan tugmalar ishlashi kerak. iOS Google client IDsi berilmasa, iOS’da Google tugmasi chiqarilmaydi; Apple, email va telefon kirishi qoladi.

## Rasmiy manbalar

- [App yaratish](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/)
- [Shartnomalar](https://developer.apple.com/help/app-store-connect/manage-agreements/sign-and-update-agreements/)
- [In-App Purchase kaliti](https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/generate-keys-for-in-app-purchases/)
- [Apple server kutubxonasi](https://github.com/apple/app-store-server-library-node)
- [Expo SDK 57 Apple login](https://docs.expo.dev/versions/v57.0.0/sdk/apple-authentication/)
- [Apple tokenini bekor qilish](https://developer.apple.com/documentation/technotes/tn3194-handling-account-deletions-and-revoking-tokens-for-sign-in-with-apple)
- [App Review qoidalari](https://developer.apple.com/app-store/review/guidelines/)
