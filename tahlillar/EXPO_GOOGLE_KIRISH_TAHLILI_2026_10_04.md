# Expo ilovasida Google orqali kirish tahlili

Tekshiruv sanasi: 2026-10-04. Loyiha: `apps/expo-preview`, Expo SDK 57.0.26, React Native 0.86.3, Google Sign-In 16.1.5.

**Xulosa:** Google tugmasi funksional kirish oqimiga ulangan. Android uchun asosiy integratsiya mavjud, lekin xavfsizlik, profilni yakunlash va tugma dizaynida tuzatishlar kerak. Haqiqiy qurilma va Google Cloud sozlamalari tekshirilmagani uchun productionda muvaffaqiyatli kirishni to‘liq tasdiqlab bo‘lmaydi.

## To‘g‘ri bajarilgan qismlar

- Tugma `submitGoogle()` ni chaqiradi; u Google SDK orqali ID token olib, backendning `POST /auth/google` endpointiga yuboradi. Bu oddiy dekorativ tugma emas.
- `GoogleSignin.configure()` Web client ID bilan chaqirilgan. Androidda Google Play xizmatlari tekshiriladi. Bekor qilish, token yo‘qligi va SDK xatolari boshqarilgan. [SDK hujjati](https://react-native-google-signin.github.io/docs/original).
- Backend ID tokenni `google-auth-library` orqali tekshiradi. Web client ID mavjud bo‘lsa, imzo, audience, issuer va amal qilish muddati tekshiriladi. [Google hujjati](https://developers.google.com/identity/sign-in/web/backend-auth).
- Lokal mobil `.env.local`, backend `.env` va ikkala EAS profilidagi Web client ID bir xil. Tekshiruvda boshqa maxfiy konfiguratsiya qiymatlari chiqarilmadi. Bu lokal moslik; ishlayotgan server muhiti alohida tekshirilishi kerak.
- Refresh token mobil qurilmada SecureStore orqali saqlanadi. Logout Google SDK va lokal sessiyani tozalaydi.
- Yangi hisobga username tanlash sahifasi, mavjud hisobga asosiy sahifaga o‘tish yozilgan.
- Takroriy Google bosishlari `googleInFlight` va `busy` bilan cheklangan; yuklanish indikatori va accessibility atributlari bor.
- Generatsiya qilingan Android `PackageList.java` ichida `RNGoogleSigninPackage` ro‘yxatdan o‘tgan. Package nomi `uz.edujp.app`. Bu native ulanish dalili, tayyor APK ishlashining isboti emas.

## Aniqlangan muammolar

### 1. P1 — mavjud hisob email bo‘yicha avtomatik bog‘lanadi

[auth.service.ts:403](D:/loyiha/co/apps/backend/src/services/auth.service.ts:403) va [auth.service.ts:429](D:/loyiha/co/apps/backend/src/services/auth.service.ts:429).

Token ichidan `email` olinadi, lekin `email_verified` va `hd` baholanmaydi. Mavjud hisob `googleId OR email` bilan topiladi va Google ID bo‘lmasa avtomatik bog‘lanadi. Gmail yoki Google Workspace bo‘lmagan manzillarda Google tokeni emailning hozirgi egasini tasdiqlash uchun har doim yetarli emas. Google bunday holatda qo‘shimcha parol yoki boshqa tasdiqlashni tavsiya qiladi. [Google tushuntirishi](https://developers.google.com/identity/sign-in/web/backend-auth).

Natija: ayrim uchinchi tomon email holatlarida boshqa mavjud EduJP hisobiga kirish xavfi bor. Bu barcha Google hisoblari buziladi degani emas; muammo email orqali bog‘lash shartlarida.

Tavsiya: avval `googleId` bo‘yicha izlash; email mos kelganda xavfsiz bog‘lash siyosati qo‘llash. Google email uchun vakolatli bo‘lmagan holatda mavjud EduJP hisobi egasidan qo‘shimcha tasdiq olish. Boshqa `googleId` bilan bog‘langan hisobni email sabab qabul qilmaslik.

### 2. P1 — shu endpointdagi access token yo‘li clientni tekshirmaydi

[auth.controller.ts:140](D:/loyiha/co/apps/backend/src/controllers/auth.controller.ts:140) va [auth.service.ts:407](D:/loyiha/co/apps/backend/src/services/auth.service.ts:407).

Mobil ilova ID token yuborishi to‘g‘ri. Ammo backend shu endpointda `accessToken` ham qabul qiladi. Bu yo‘l faqat Google `userinfo` dan profil oladi; token aynan EduJP OAuth clientiga berilganini tekshirmaydi. Shuning uchun mobil ID token tekshiruvining mavjudligi endpointning barcha yo‘llari bir xil darajada himoyalanganini bildirmaydi.

Tavsiya: web oqimini ham tekshiriladigan ID token bilan ishlatish yoki access tokenning client/audience, muddati va tegishli ma’lumotlarini Google token ma’lumotlari orqali tekshirish. Web integratsiya shu yo‘ldan foydalansa, o‘zgarish u bilan birga qilinishi kerak.

### 3. P2 — profilni tugatish holati qayta kirishda tiklanmaydi

[auth-entry.tsx:73](D:/loyiha/co/apps/expo-preview/src/components/auth-entry.tsx:73), [index.tsx:17](D:/loyiha/co/apps/expo-preview/src/app/index.tsx:17), [auth.service.ts:437](D:/loyiha/co/apps/backend/src/services/auth.service.ts:437).

Username sahifasi faqat hisob ilk marta yaratilgandagi `isNewUser` bilan ochiladi. Foydalanuvchi username tanlashdan oldin ilovani yopsa, keyingi sessiya tiklanganda `index.tsx` uni to‘g‘ridan-to‘g‘ri asosiy sahifaga yuboradi. Qayta Google login ham mavjud hisob uchun `isNewUser: false` qaytaradi.

Natija: vaqtinchalik `user_...` username saqlanib qolishi va kerakli profil bosqichi chetlab o‘tilishi mumkin.

Tavsiya: serverda alohida `needsProfileSetup` yoki `profileCompletedAt` holatini saqlab, login hamda sessiyani tiklashda routingni shu holatga bog‘lash. Hozircha bu koddan aniqlangan oqim muammosi; qurilmada qayta ochish testi bajarilmadi.

### 4. P2 — vaqtinchalik username noyobligi kafolatlanmagan

[auth.service.ts:442](D:/loyiha/co/apps/backend/src/services/auth.service.ts:442), [schema.prisma:94](D:/loyiha/co/apps/backend/prisma/schema.prisma:94).

Username Google IDning dastlabki 8 belgisidan tuziladi: `user_${googleId.slice(0, 8)}`. Ikki turli ID bir xil prefiksga ega bo‘lishi yoki shu username oldindan band bo‘lishi mumkin. Bazada username unique, lekin yaratishda to‘qnashuv uchun qayta urinish yo‘q.

Natija: bunday holatda yangi Google hisobini yaratish bazaning unique constraint xatosi bilan to‘xtaydi. To‘qnashuv amalda topilmadi; ehtimol kod tuzilishidan kelib chiqadi.

Tavsiya: tasodifiy noyob username generatsiyasi va unique constraint to‘qnashuvida cheklangan qayta urinish.

### 5. P2 — Google tugmasi rasmiy dizayn qoidalariga mos emas

[auth-entry.tsx:133](D:/loyiha/co/apps/expo-preview/src/components/auth-entry.tsx:133) va [auth-entry.tsx:165](D:/loyiha/co/apps/expo-preview/src/components/auth-entry.tsx:165).

Google belgisi oddiy `<Text>G</Text>` bilan chizilgan va bitta rangda. Tugma matni faqat `Google`. Google rasmiy standart rangli logoni talab qiladi va harakatni anglatmaydigan yolg‘iz `Google` yozuvini ishlatmaslikni ko‘rsatadi. [Google branding qoidalari](https://developers.google.com/identity/branding-guidelines).

Tavsiya: rasmiy logo yoki tayyor SDK tugmasi; matnni `Google bilan davom etish` yoki `Google orqali kirish` qilish. Joriy tugmaning bosilishi va loading holati ishlash jihatidan to‘g‘ri ulangan.

### 6. Platforma cheklovi — iOS sozlamasi hozir yetarli emas

[google-signin.ts:13](D:/loyiha/co/apps/expo-preview/src/lib/google-signin.ts:13), [app.config.ts:4](D:/loyiha/co/apps/expo-preview/app.config.ts:4), [eas.json:4](D:/loyiha/co/apps/expo-preview/eas.json:4).

Tekshirilgan lokal muhit va EAS profil fayllarida `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` yo‘q. Shu sabab iOS uchun client ID, URL scheme va shartli bundle identifier konfiguratsiyasi faollashmaydi; ilova Google login uchun tushunarli xato beradi. EASdagi tashqi environment qiymatlari tekshirilmadi.

Android uchun iOS client ID yo‘qligi alohida nosozlik emas: o‘rnatilgan paketning Firebase ishlatilmaydigan config plugini asosan iOS URL schemeni qo‘shadi, Android native moduli esa autolinking orqali ro‘yxatdan o‘tgan.

Tavsiya: iOS chiqishi rejalashtirilsa, alohida iOS OAuth client va URL scheme konfiguratsiyasi bilan yangi native build tayyorlash. [Kutubxonaning Expo sozlamalari](https://react-native-google-signin.github.io/docs/setting-up/expo).

### 7. P2 — backend client ID yo‘q bo‘lsa tekshiruv xavfsiz tarzda to‘xtamaydi

[auth.service.ts:396](D:/loyiha/co/apps/backend/src/services/auth.service.ts:396).

`process.env.GOOGLE_WEB_CLIENT_ID` majburiy tekshirilmagan. O‘rnatilgan `google-auth-library` kodi `requiredAudience` undefined/null bo‘lsa audience solishtirishni o‘tkazib yuboradi. Hozirgi lokal `.env` da qiymat bor, shuning uchun lokal sozlamada bu kamchilik faol emas; noto‘g‘ri deployment konfiguratsiyasida xavf tug‘iladi.

Tavsiya: backend ishga tushganda client IDni majburiy tekshirish yoki qiymat bo‘lmasa Google kirishini rad etish.

## Expo Go, web va haqiqiy build

- Expo Go: bu native kutubxona bilan Google login ishlamaydi. Kod buni aniqlab xabar chiqaradi. Bu platforma cheklovi. [Expo qo‘llanmasi](https://docs.expo.dev/guides/google-authentication/).
- Expo web preview: kod Google loginni ataylab rad etadi va mobil ilova yoki `edujp.uz` saytini tavsiya qiladi.
- Android APK/Play: kod va lokal client ID mosligi tekshirildi. Google Cloudda `uz.edujp.app` + APK imzo SHA-1 hamda Play App Signing SHA-1 juftliklari ro‘yxatdan o‘tganini tekshirish kerak. READMEda ikkala fingerprint yozilganligi Cloudda ular ro‘yxatdan o‘tganini isbotlamaydi. [Expo SHA-1 izohi](https://docs.expo.dev/guides/google-authentication/).
- Tekshirilgan build output papkalarida tayyor release APK/AAB topilmadi. Qurilmada Google account tanlash va production APIga kirish testi bajarilmadi.

## Tekshiruv natijalari

- `node --test scripts/google-signin.test.cjs`: **7/7 o‘tdi**. Android token olish, bekor qilish, tokensiz natija, Expo Go, client ID yo‘qligi, iOS va logout tekshirildi. Testlar native SDKni mock qiladi; Google Cloud va qurilmadagi haqiqiy loginni tekshirmaydi.
- TypeScript `tsc --noEmit`: **o‘tdi**.
- ESLint `src app.config.ts`: **0 xato, 1 ogohlantirish**. `privacy-consent.tsx:8` ichida `colors` ishlatilmagan. Bu Google kirishini bloklamaydi.
- Kengroq ESLint `.`: **63 xato, 3 ogohlantirish**. Xatolar `.expo/qa` va `scripts` yordamchi CommonJS fayllarida `__dirname`/`Buffer` globals uchun chiqdi; Google test faylida ham lint konfiguratsiyasining shu muammosi bor. Shu sabab butun loyiha lintini toza deb bo‘lmaydi. Yuqoridagi manba kodi tekshiruvi bu yordamchi fayllarni qamramaydi.
- `pnpm` va Expo lint wrapperi Corepack keshiga kirishda sandbox `EPERM` xatosiga uchradi. Typecheck va ESLint uchun o‘rnatilgan lokal CLI fayllari to‘g‘ridan-to‘g‘ri ishlatildi.

**Tuzatish tartibi:** avval backendda hisob bog‘lash va token client tekshiruvlari; keyin profil bosqichini tiklash va username to‘qnashuvi; keyin rasmiy tugma dizayni. Android APK va Play internal test buildida haqiqiy Google login bilan yakuniy tekshiruv zarur.

Ushbu tekshiruvda ilova kodiga tuzatish kiritilmadi; faqat tahlil fayli yaratildi.
