# Windows 10 ishlab chiqish muhiti — EduJP / VocabJP

Tekshiruv sanasi: 2026-10-05. Windows 10 Pro 22H2, x64.
Loyiha tuzilishi, paket manifestlari, lockfile, Prisma, mobil build skriptlari va mahalliy vositalar tekshirildi.

## Loyiha xaritasi

| Qism | Texnologiya | Vazifa |
| --- | --- | --- |
| apps/backend | TypeScript, Express 4, Prisma 5, PostgreSQL 16 | Auth, lug'at, SRS, o'yinlar, JLPT, Premium, Telegram, Gemini, TTS |
| apps/frontend | Next.js 14, React 18, Tailwind CSS 3 | Asosiy veb va admin panel |
| apps/expo-preview | Expo SDK 57, React Native 0.86, React 19, Expo Router | Faol native Android/iOS ilova |
| apps/mobile | Capacitor 8, React, Vite | Saqlangan avvalgi tajriba |
| packages/shared | TypeScript | Umumiy API tiplari |
| infra/vps | Bash, nginx, systemd | Linux server infratuzilmasi |

Asosiy dasturlash tili TypeScript/JavaScript. TypeScript, React, Next.js, Expo, Prisma va test vositalari loyiha ichida o'rnatiladi; ularni alohida global o'rnatish kerak emas. Python, PHP, .NET va Go bu loyiha ishlashi uchun talab qilinmaydi. Android uchun Java, SDK, NDK va CMake kerak. Gradle wrapper kerakli Gradle versiyasini o'zi tanlaydi.

## Windows'da tayyorlangan vositalar

| Vosita | Versiya / holat |
| --- | --- |
| Node.js LTS | 24.21.0; npm 11.19.0 |
| pnpm | 10.33.4 — packageManager bilan mos |
| Git for Windows | 2.56.0 |
| Visual Studio Code | 1.140.0 |
| PostgreSQL | 16.15; localhost:5432; vocabjp bazasi |
| Temurin JDK | Mavjud 17.0.20.1 ulab qo'yildi |
| Android SDK | Platform 36 va 36.1, build-tools, platform-tools |
| Android NDK / CMake | Mavjud 27.1.12297006 / 3.22.1 |
| Android command-line tools | 23.0; SDK Manager qo'shildi |
| VS Code kengaytmalari | ESLint, Prettier, Tailwind CSS IntelliSense, Prisma |

Node.js, Git va VS Code yuklamalari rasmiy SHA-256 bilan; Android command-line tools Google repository checksum'i bilan tekshirildi. PostgreSQL rasmiy EDB HTTPS manzilidan olindi.

Dasturlar foydalanuvchi hisobining AppData/Local/Programs papkasida. Java va Android vositalari D:/loyiha/co/.tmp/android-build ichida saqlanadi. Windows foydalanuvchi PATH, JAVA_HOME va ANDROID_HOME sozlandi. .tmp/android-build papkasini vositalar kerak bo'lsa o'chirmang.

## Ishga tushirish

Terminal yoki editorni qayta oching. PowerShell'da .cmd qo'shimchasi execution policy sabab npm/pnpm .ps1 to'silishining oldini oladi.

```powershell
cd D:\loyiha\co
node --version
pnpm.cmd --version
git --version
java -version
adb version

# PostgreSQL lokal baza jarayonini ishga tushirish:
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/windows/local-db.ps1 -Action Start

# Alohida terminallarda:
pnpm.cmd dev:backend
pnpm.cmd dev:frontend
pnpm.cmd dev:mobile
```

Veb: http://localhost:3000. Backend: http://localhost:4000/api/health.
Mobil klient .env.local orqali HTTPS APIga ulanadi; telefonda Expo Go va kompyuter bilan bir Wi-Fi kerak. Google Sign-In va Play Billing native buildda tekshiriladi.

Lokal PostgreSQL Windows service sifatida emas, ishlab chiqish jarayoni sifatida sozlangan. Kompyuter qayta yoqilgandan keyin yuqoridagi Start buyrug'ini bajaring.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/windows/local-db.ps1 -Action Status
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/windows/local-db.ps1 -Action Stop
```

Qayta o'rnatish skriptlari: scripts/windows/setup-dev.ps1 va scripts/windows/setup-android-tools.ps1.
iOS'ni mahalliy kompilyatsiya qilish macOS/Xcode muhitida bajariladi. Windows'da mobil JavaScript va Android ishlari tayyor.

## Aniqlangan va tuzatilgan muammolar

- React 18 veb va React 19 native tiplari hoist qilinib to'qnashgan. Root devDependencies React 18 tiplari bilan aniq belgilandi; Expo React 19 tiplari o'z workspace'ida saqlandi.
- Mobil privacy-consent.tsx ichida colors e'lon qilinmagan. useTheme'dan colors olish tiklandi.
- Node va Git boshida faqat Codex'ning ichki runtime'ida bor edi; oddiy Windows terminali uchun mustaqil vositalar o'rnatildi.
- PostgreSQL yo'q edi; yangi lokal klaster mavjud backend .env qiymatlari bilan yaratildi. Avvalgi SQL backup avtomatik tiklanmadi.
- README'da faol Expo ilova eski WebView tavsifi bilan berilgan; amaldagi kod native React Native ekranlardan iborat.
- Backend javob baholash testi o'chirilgan apps/mobile/src/utils/answerCheck.ts yo'liga murojaat qiladi. Bu testdagi eskirgan yo'l alohida kod kamchiligi.
- Ishchi papkada avvaldan ko'p commit qilinmagan o'zgarishlar bor.

## Yakuniy tekshiruv natijalari

| Tekshiruv | Natija |
| --- | --- |
| Backend TypeScript va build | O'tdi |
| Frontend TypeScript va Next.js production build | O'tdi; 39 static sahifa yaratildi |
| Expo TypeScript va lint | O'tdi |
| Backend Vitest | 144 o'tdi, 1 yiqildi; sabab eski mobile fayl yo'li |
| Lokal API /api/health | HTTP 200, database=connected |
| PostgreSQL boshqaruvi | Standart Windows PowerShell 5 orqali tekshirildi |
| Android Gradle | 9.3.1 JDK 17 bilan ishga tushdi |

### Migratsiya tarixidagi kamchilik

20260806200000_performance_indexes migratsiyasi mavjud bo'lmagan saved_topics jadvaliga indeks yaratadi. Toza bazada migrate deploy shu joyda P3018 bilan to'xtadi. Bu Windows vositalari yetishmasligidan kelib chiqmaydi.

Yangi localhost bazasidagi barcha 20 ilova jadvali bo'shligi tekshirildi, keyin joriy schema.prisma asosida db push bajarildi va seed kiritildi. API hamda bazaga bog'liq integration testlar ishladi. Migratsiya tarixi alohida tuzatishni talab qiladi; db:migrate:deploy hozir bu lokal bazada xatosiz yakunlanmaydi.

### Paketlar va ish tartibi

React 18 veb tiplari root package.json ichida aniq 18.3.30/18.3.7 bilan belgilandi. Expo o'zining React 19 tiplarini va 19.2.3 React DOM tiplarini saqlaydi. React DOM tiplari Expo CLI orqali SDK talabiga mos o'rnatildi.

Paketlarni workspace ildizida pnpm bilan boshqaring. Mahalliy backendni haqiqiy Telegram bot tokenlari bilan boshlash o'rniga alohida test botini sozlang; botlar kerak bo'lmasa shu terminalda TELEGRAM_BOT_TOKEN va PAYMENT_BOT_TOKEN ni bo'sh qilib ishlating. Expo Go uchun CLI hisobini expo whoami bilan tekshiring, zarur bo'lsa expo login bajaring. LAN sinovida Windows Firewall Node.js uchun Private networks ruxsatini so'rashi mumkin.

Eski paketlarning zaxirasi .tmp/windows-setup/old-node_modules-20261005-132027 ichida qoldirildi. APK/AAB release build va haqiqiy telefon UI sinovi bu tayyorlash doirasida bajarilmadi.

## Rasmiy manbalar

- [Node.js](https://nodejs.org/en/download)
- [Git for Windows](https://git-scm.com/install/windows)
- [VS Code Windows](https://code.visualstudio.com/docs/setup/windows)
- [PostgreSQL Windows](https://www.postgresql.org/download/windows/)
- [Expo Android muhiti](https://docs.expo.dev/workflow/android-studio-emulator/)
