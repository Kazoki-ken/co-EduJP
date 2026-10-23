# EduJP — native build va qabul sinovi

Holat: 2026-10-15. Web player sinovi native Android/iOS sinovini almashtirmaydi.

## Build profillari

`apps/expo-preview/eas.json`:

- `development`: expo-dev-client, ichki Android APK va jismoniy iOS qurilma.
- `development-simulator`: development asosida iOS simulator. macOS simulator kerak.
- `preview` / `production`: mavjud release profillari; haqiqiy APIga qaragan.

Development profil production profilidan API manzilini meros olmaydi. Metro ishga tushadigan muhitdagi `EXPO_PUBLIC_API_URL` qiymatini alohida tekshirish kerak: mavjud `.env.local` productionga qaragan bo‘lishi mumkin. Sinov akkauntlarini haqiqiy APIga yubormang. `EXPO_PUBLIC_*` qiymatlari ilovaga kiradi; Bunny/API/CDN maxfiy kalitlari u yerga kiritilmaydi.

EAS hisobiga kirish va loyiha mavjudligi tekshirildi. Apple signing, APNs/FCM va qurilma tayyorligi alohida tasdiqlanadi. Quyidagi buyruqlar build yuborish bosqichida ishlatiladi; ushbu hujjat build muvaffaqiyatli tugaganini bildirmaydi.

```powershell
# D:/loyiha/co/apps/expo-preview ichida
npx eas-cli@latest build --platform android --profile development
npx eas-cli@latest build --platform ios --profile development
# Jismoniy iOS o‘rniga, Macdagi simulator uchun:
npx eas-cli@latest build --platform ios --profile development-simulator
```

Rasmiy manbalar: [development profili](https://docs.expo.dev/build/eas-json/), [SDK 57 dev client](https://docs.expo.dev/versions/v57.0.0/sdk/dev-client/), [build arxivi](https://docs.expo.dev/build-reference/easignore/).

## Izolyatsiyalangan Android sinovi

1. Faqat `course_preview_20261015` lokal bazasi va `course-local-preview.ts serve-live` ishlatiladi. Production bazaga migratsiya yoki fixture yozilmaydi.
2. Lokal API/UI proxy `127.0.0.1:9051` ishlayotganini tekshiring. Android USB debugging bilan ulang.
3. Qurilma ko‘ringach ADB reverse 9051 qo‘llanadi. Development bundle API manzili `http://127.0.0.1:9051/api`, reader manzili `http://127.0.0.1:9051/course-reader` bo‘ladi. Telefonning localhosti kompyuter emas; ADB reverse bo‘lmasa bu manzil ishlamaydi.
4. Development clientni o‘rnating va lokal Metro bundle’ni oching. EAS profilidagi qiymat bilan Metro ishga tushish muhitidagi qiymatni aralashtirmang.
5. Faqat lokal preview akkauntlaridan foydalaning. iOS/iPad uchun HTTPS staging API yoki foydalanuvchi tasdiqlagan alohida test manzili kerak; localhost va USB reverse retsepti iOSga tatbiq etilmaydi.

## Qabul mezonlari

Har qatorda qurilma/OS/build ID, kutilgan va haqiqiy natija, dalil va xato yoziladi. Jadval hali native qurilmada bajarilmagan.

| Sinov | Qabul mezoni |
| --- | --- |
| Xarita va qulf | Yangi akkaunt 1-darsdan boshlaydi; yopiq dars deep link orqali ham ochilmaydi |
| To‘rt bo‘lim | Har majburiy bo‘lim 25%; hammasi bajarilgach 100%; server javobi saqlanadi |
| Video | Play/pause, ±seek, tezlik, custom fullscreen va watermark ishlaydi |
| Ruxsat yangilanishi | 10+ daqiqa ochiq qolsa ijro joyi/pause saqlanadi; eski token URL qayta ishlatilmaydi |
| Himoya | Android screenshot/recording, iOS screenshot va recording holati alohida tekshiriladi; PiP va background ijrosi yo‘q |
| Background | Video pauza bo‘ladi; imtihon 0% bilan tugaydi; qaytishda yashirin ijro yo‘q |
| Sekin tarmoq | Buffering tushunarli; qayta ulanishda progress sakramaydi; 90% server qoidasi saqlanadi |
| Sessiya | Ikkinchi qurilmadan login oldingi sessiyani yopadi; kech kelgan 401 yangi akkauntni chiqarmaydi |
| PDF/audio/rasm | Faqat ruxsatli dars/imtihon ochadi; eski sessiya yoki muddat tugashi yangilashni talab qiladi |
| Imtihon | 80% o‘tish; variantlar qayta aralashadi; 5 xato va 10:00 reset; 15 soniya tarmoq qoidasi |
| Push | Haqiqiy FCM/APNs delivery; opt-out; tanlangan lokal vaqt; bitta faol sessiya; bosilganda kerakli dars |
| iPad/rotation | Kontent va fullscreen safe-area ichida; boshqaruvlar ustma-ust tushmaydi |

## Productiondan oldin

Native qabul mezonlari, deploy/rollback, DB va private media restore, HTTPS Bunny webhook delivery, haqiqiy sarf hisoboti va 20 kishilik pilot yozma qayd bilan yopiladi. Lokal HMAC callback, birlik testi va Expo web export bu bandlarni avtomatik yopmaydi.

## 2026-10-15 — build natijalari

- Android development APK: FINISHED, build `b5640447-ffc2-4a9c-a22f-e5bb2c764578`. Bu dev client; Metro kerak.
- Android mustaqil preview APK: build `74cd5c75-58ef-42d2-abdb-8dc4055cb376`, cloud build ishga tushgan. Yakuniy holat va artifact `artifacts/course-platform/native/preview-build.json` da.
- iOS simulator: FINISHED, build `85355584-e2e9-455e-b167-a921de1789a5`. Simulator paketi iPhone/iPad uchun imzolangan o‘rnatish paketi emas.
- Production course API/PC panel joylandi; 25 dars qoralama, haqiqiy kontent nashr qilinmagan.
- Foydalanuvchi hozir Android’ni USB orqali ulay olmasligini bildirdi. Native video/fullscreen/watermark/capture/background/PDF va haqiqiy push qabul sinovi bajarilmagan. Push jo‘natish flag’i o‘chiq qoldirilgan.

Android preview APK FINISHED (2026-10-15 13:51 UTC): https://expo.dev/artifacts/eas/k8OnVN5-METFeWUTBHpDqibNkVwqPlpCbU3pRl3AiwU.apk . Metro talab qilmaydi; https://edujp.uz/api bilan ishlaydi. Qurilmada qabul sinovi ochiq.
