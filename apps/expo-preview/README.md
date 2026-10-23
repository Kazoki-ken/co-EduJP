# VocabJP native Expo Go ilovasi

Bu React Native ilovasi webdan alohida quriladi. WebView ishlatilmaydi. Webning mobil menyu va bo‘lim dizayni namuna sifatida olingan; ekranlar telefonga mos native komponentlardan iborat. API `https://edujp.uz/api` serverida ishlaydi. APK/IPA build qilinmaydi.

Workspace ildizida eski Expo SDK ham bor. `babel.config.js` shu ilovaning SDK 57 presetini tanlaydi; uni olib tashlash Metro'da React Native codegen xatosiga olib keladi.

## Kun va tun rejimi

Dastlab kun rejimi ishlaydi. **Profilim → Rejim → Kun / Tun** orqali almashtiriladi.
Tanlov shu qurilmada saqlanadi (telefonda SecureStore, webda localStorage).
Rejim sahifalarni qayta ochmasdan almashtiriladi; navigatsiya va formalar holati saqlanadi.
Fon, matn, kartochka, o‘yin, oynalar va telefonning standart oynalari tanlangan rejimga moslashadi.

## Birinchi ochilish va hisob

Hisobsiz birinchi ochilishda to‘rtta qisqa tanishtiruv ekrani chiqadi: namuna
kartochka, namuna statistika, maqsad va kunlik vaqt tanlovi. Ko‘rsatilgan
statistika va haftalik vaqt hisob-kitobi namuna ekanligi yozib qo‘yilgan.
Tanishtiruv yakunlangach, uning holati qurilmada saqlanadi va keyingi safar
asosiy kirish va ro‘yxatdan o‘tish ekraniga o‘tiladi. Alohida `/login` va
`/register` sahifalari yo‘q.

Ro‘yxatdan o‘tishda Apple hozircha qulfli. Google native ilova buildida ishlaydi. Telefon raqami
`/auth/phone/check` bilan tekshiriladi: mavjud hisobda parol kiritiladi,
yangi raqamda maxfiylik siyosatiga rozilik berilgach Telegram bot tasdiqlashi
boshlanadi. Email orqali
yangi hisob yaratish ham qolgan; mavjud email va to‘g‘ri parol kiritilsa,
hisobga kiriladi. Serverdagi telefon va email tekshiruvlari haqiqiy hisob
ma’lumotlarini ishlatadi; ilova maketdagi natijalarni auth uchun ishlatmaydi.

## Expo Go orqali sinov

1. `apps/expo-preview/.env.local` faylida `EXPO_PUBLIC_API_URL=https://edujp.uz/api` bo‘lsin. Telefon serverdagi HTTPS APIga ulanadi; backend va webni kompyuterda ishga tushirish shart emas.
2. `apps/expo-preview` ichida `.\node_modules\.bin\expo.cmd start --go --lan --port 8081` bilan Metro'ni ishga tushiring. Telefonda Expo Go orqali QR kodni oching.
   Metro'ni aynan shu ilovaning CLI'i bilan ishga tushiring (`.\node_modules\.bin\expo.cmd` ham ishlaydi). Repo ildizidagi `node_modules/.bin/expo` eski SDKga tegishli; u iPhone manifestiga `expoGo.username` ni qo‘shmaydi va Expo Go “CLI hisobga kirmagan” xatosini ko‘rsatadi.
3. Haqiqiy iPhone'da Expo CLI va Expo Go bir xil **shaxsiy username** bilan kirgan bo‘lishi kerak. Kompyuterda `.\node_modules\.bin\expo.cmd whoami` bilan CLI hisobini tekshiring. Kerak bo‘lsa shu CLI orqali qayta kiring. Brauzerda Expo saytiga kirishning o‘zi yetmaydi: `Allow expo-cli to access your Expo account?` oynasida **Approve** bosilgandan keyin CLI `edujp` ni ko‘rsatishi kerak. Haqiqiy iPhone sinovida Metro'ni `EXPO_OFFLINE=1` bilan boshlamang.

LAN rejimida telefon va kompyuter bir lokal tarmoqda bo‘lsin. Metro manzili kompyuter IP manziliga bog‘liq; `ipconfig` bilan joriy manzilni tekshiring. API manzili LAN IPga bog‘liq emas. Yangi DNS yozuvi ayrim lokal resolverlarda kechikib yangilanishi mumkin.

Expo Webda o‘zgarishlar chiqmasa, Metro terminalida `CI mode, reloads are disabled`
yozuvi borligini tekshiring. Ishlab chiqish serverida `CI` o‘zgaruvchisi bo‘lmasin:
PowerShellda `Remove-Item Env:CI -ErrorAction SilentlyContinue` bajaring va serverni
`.\node_modules\.bin\expo.cmd start --go --lan --port 8081 --clear` bilan qayta boshlang.
Brauzerda `Ctrl+F5` bosing. Metro ilova va umumiy kodni kuzatadi; ildizdagi katta
`node_modules` katalogi SDK 57 orqali kerak bo‘lganda o‘qiladi.

Lug‘at, mavzu kartochkalari, birinchi dars va kana jadvalidagi talaffuz
`/api/tts` orqali webdagi `ja-JP-NanamiNeural` MP3 ovozidan foydalanadi.
So‘z uchun hiragana o‘qilishi tanlanadi, tezlik tabiiy holatda saqlanadi.
Internet kerak; yuklash xatosi sahifada ko‘rsatiladi. Yangi talaffuz avvalgisini
to‘xtatadi va sahifadan chiqilganda ijro to‘xtaydi.

Test, yozish, juftlash, aralash mashq, flashcard va shooter o‘yinlarida javob
va yakun uchun alohida ovoz effektlari bor. Ular ilovaga qo‘shilgan WAV
fayllaridan ijro etiladi, internet yoki TTS so‘rovi kerak emas. O‘yin
sarlavhasidagi karnay tugmasi effektlarni o‘chiradi/yoqadi. Sahifadan chiqishda
ovoz to‘xtaydi; natijani qayta yuborish yakuniy kuyni takrorlamaydi.
Effektlar Kenney’ning CC0 litsenziyali Interface Sounds va Music Jingles
to‘plamlaridan olingan; manba va litsenziya `assets/sounds/games/README.md` da.
O‘yin boshlanishidan oldin ovozlar yuklanadi. Tez javoblar uchun bir nechta
pleyer ishlatiladi; native ijro ovozning boshiga aniq qaytgandan keyin boshlanadi.

## Premium profil dizayni

`Profilim → Profil dizayni` sahifasida avatar va profil fonini tanlash mumkin.
Avatar yoki fon ustiga bosish ham shu sahifani ochadi. Premium holati serverda
tekshiriladi; Premium tugaganidan keyin mavjud rasmlarni olib tashlash mumkin.

Har bir yuklanadigan rasm ko‘pi bilan 5 MB va 16 megapiksel bo‘lsin: JPG, PNG
yoki WebP. Server EXIF ma’lumotlarini olib tashlab, avatarni 512×512, fonni
1440×600 WebP rasmga aylantiradi. Eski fayl almashtirilganda o‘chiriladi.
Avatar va fon muallifning ochiq profilida ham ko‘rinadi. Buzilgan rasm o‘rniga
standart avatar yoki bezakli fon chiqadi.

### Avatar va banner uchun GIF

Admin `Profilim → GIF ruxsatlari` sahifasida foydalanuvchini qidirib, izoh bilan
GIF ruxsatini beradi yoki bekor qiladi. Bu Premiumdan alohida huquq; dastlab
hamma hisoblarda yopiq. Ruxsat egasi `Profil dizayni`da `GIF tanlash` orqali
faylni tanlaydi. GIF fayli galereyada qayta siqilmasligi uchun Files tanlagichi
ishlatiladi. `expo-image` va `expo-document-picker` SDK 57 Expo Go’ga kiritilgan.

Limitlar: kiruvchi GIF 4 MB, 60 kadr, bir aylanishi 8 soniyagacha, jami
24 megapiksel. Server GIFni qayta kodlaydi: avatar 384×384 (1 MB gacha), banner
960×400 (4 MB gacha). Animatsiya saqlanadi; yashirin sahifalarda ijro qilinmaydi.
Ruxsatni bekor qilish foydalanuvchining GIFlarini o‘chiradi, oddiy rasmlarini
saqlaydi. Admin, vaqt va izoh `profile_gif_permission_changes` jadvalida qayd
etiladi. Server tekshiruvi `/api/profile/design-access` orqali yangilanadi.

Metro konfiguratsiyasi Expo’ning avtomatik workspace sozlamasidan foydalanadi,
ammo mustaqil backend, Next.js web va eski Capacitor loyiha papkalarini
skanerlashdan chiqaradi. Native ilova ularning kodini import qilmaydi.

## Tunnel kerak bo‘lsa

Telefon boshqa tarmoqda bo‘lsa Expo Go uchun `.\node_modules\.bin\expo.cmd start --go --tunnel --port 8081` ishlating. API baribir `https://edujp.uz/api` orqali ishlaydi; unga alohida tunnel kerak emas. Sinovdan keyin Metro tunnelini to‘xtating.

Expo Go Apple/Google do‘kon to‘lovlari va Google OAuth qaytish URLini to‘liq sinay olmaydi. Bu oqimlar birinchi native builddan keyin tekshiriladi. Email va Telegram telefon orqali kirish Expo Go’da sinab boriladi.

## Google orqali kirish

Android uchun @react-native-google-signin/google-signin ishlatiladi. Google ID token
POST /auth/google ga yuboriladi; backend Google imzosi va Web client ID auditoriyasini
tekshiradi. Refresh token SecureStore orqali saqlanadi. Yangi hisob foydalanuvchi
nomini tanlaydi va onboardingga o‘tadi; mavjud hisob asosiy sahifaga kiradi.

Profil tugallanmagan hisob `googleProfilePending` orqali sessiya tiklanganda ham
username tanlash sahifasiga qaytadi. Ushbu versiyadan oldin backendga
`20261004090000_google_profile_pending` migrationini va yangilangan auth kodini
birgalikda chiqarish kerak. Web access tokenning audience va muddati ham
tekshiriladi; Google vakolatli bo‘lmagan uchinchi tomon emaili mavjud hisobga
avtomatik bog‘lanmaydi. Bunday holatda foydalanuvchi avvalgi kirish usulidan
foydalanishi kerak.

Web client ID: 156336295197-pjb6ocbui8t994dhdg4nv827a22f8e84.apps.googleusercontent.com
Android package: uz.edujp.app
Google Play SHA-1: 9B:A6:F1:5A:77:6A:56:5B:7D:39:75:B0:87:E1:1A:49:F6:E4:F6:E4
Upload/preview SHA-1: B5:63:C3:8A:B5:3F:30:CD:83:51:5B:6E:1F:E4:1E:26:20:25:B8:84

Bu ikkala package + SHA-1 juftligi Google Cloud'da Android OAuth klienti sifatida
ro‘yxatga olinishi kerak. Preview APK imzosi o‘zgarsa, yangi SHA-1 ham qo‘shiladi.
Ilovaga client secret qo‘yilmaydi. Firebase bu oqim uchun kerak emas.

Google kirish Expo Go ichida sinov qilinmaydi: Android uchun yangi preview APK
yoki store AAB, iOS uchun esa yangi native build kerak. EAS preview va production
profillarida Web va iOS client ID bor; production-ios production profilidan oladi.
iOS client ID: 156336295197-gco1eea20e6cs2q8j1fp9ao5tkk4nkdh.apps.googleusercontent.com
(`EduJP iOS`, `edujp-498307` loyihasi, bundle `uz.edujp.app`). Mahalliy ishlashda
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ni .env.local faylida ham bering; app.config.ts
uning qaytish URL sxemasini sozlaydi. Expo web previewda mavjud edujp.uz
web ilovasidan foydalaning.

### Mahalliy Android APK va AAB

Mavjud Android imzolash kaliti credentials.json va credentials/android/keystore.jks fayllarida lokal saqlanadi va Gitga kiritilmaydi. JDK, SDK hamda Gradle keshi monorepo .tmp/android-build papkasida saqlanadi. Shu papkani EDUJP_ANDROID_BUILD_ROOT orqali almashtirish mumkin.

    node scripts/build-local-android.cjs [APK chiqish manzili] [AAB chiqish manzili]

Mahalliy release build API URL va Google Web client IDni `eas.json` dagi
production profildan oladi; development `.env.local` bu qiymatlarni almashtirmaydi.

Skript Expo prebuild orqali Android loyihasini generatsiya qiladi, Gradle bilan release APK va AAB tayyorlaydi, mavjud upload kaliti bilan imzolaydi va ikkala artefakt imzosini tekshiradi. AAB Play Console ichki test trekiga yuklanadi. Kod bulutga yuklanmaydi. Google Play orqali olingan ilovaning imzosi boshqa bo‘lgani uchun lokal APK uning ustiga o‘rnatilmaydi.
