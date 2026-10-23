# EduJP — Bunny ulanishi

2026-10-15. Kalitlar bu hujjatga kiritilmaydi. Lokal maxfiy sozlama: `apps/backend/.env.course.local`; Git uni ignore qiladi. Production serverga hali ko‘chirilmagan.

## Hozir tekshirilgan

- Library `780131`, CDN `vz-c78d595a-a23.b-cdn.net`.
- Read-only API va library API key bilan o‘qish: HTTP 200.
- Dastlab 1 video (300 soniya) bor edi. Qo‘shimcha ravishda 128 592 baytli, 4 soniyalik texnik upload sinov videosi yaratildi. Hozir kutubxonada 2 video.
- CDN token kaliti lokal maxfiy sozlamaga kiritildi. Token Authentication Chrome orqali yoqildi va reload bilan saqlangani tasdiqlandi. IP validation o‘chiq.
- Imzolangan master playlist, rendition playlist va segment HEAD: HTTP 200. Kalitsiz manifest, buzilgan token va unsigned embed: HTTP 403. HLS CORS: `*`.
- Kutubxonada `Block direct url file access` yoqilgan. Native so‘rovga server bergan Referer kiritildi; keyingi token yangilanishida ham beriladi. Bu brauzer/ilovaning o‘rnini bosuvchi autentifikatsiya emas; asosiy himoya server huquqi va CDN tokeni.
- Direct play o‘chirildi; unsigned embed tashqaridan 403 qaytarishi tekshirildi.
- Haqiqiy TUS testi: birinchi 65 536 bayt yuborilib to‘xtatildi; HEAD server offsetini qaytardi, keyingi PATCH shu joydan davom etdi. Video qayta ishlanib READY, 4 soniya bo‘ldi. Asl video o‘zgartirilmadi. Providerdagi texnik test nusxasi saqlangan.
- Operator paneli keyin Codex brauzerida ochildi: haqiqiy web video ijrosi, seek, pause va avtomatik ruxsat yangilanishida joy/pause saqlanishi tekshirildi. Native ijro hali tekshirilmagan. Avvalgi Chrome localhost urinishida `ERR_BLOCKED_BY_CLIENT` bo‘lgan.

Hisobotlar: `artifacts/course-platform/bunny/live-check.json`, `upload-check.json`. Maxfiy kalitsiz tasdiq rasmi: `token-security-enabled.png`.

## Sozlamalar

| Server muhiti | Manba/vazifa |
| --- | --- |
| `BUNNY_STREAM_LIBRARY_ID` | Stream kutubxona IDsi |
| `BUNNY_STREAM_API_KEY` | Kutubxona API Key: video yaratish va holatini olish |
| `BUNNY_STREAM_READ_ONLY_KEY` | Read-only kalit: webhook imzosini tekshirish |
| `BUNNY_STREAM_CDN_HOST` | Kutubxonaning CDN hostname qiymati |
| `BUNNY_STREAM_TOKEN_KEY` | Bog‘langan Pull Zone CDN token authentication kaliti; yuqoridagi ikki API kalitidan alohida |
| `COURSE_PLAYER_ORIGIN` | Native HLS so‘rovining Referer origini, dastlab `https://edujp.uz` |

Upload imzosi serverda yaratiladi; operator brauzeri videoni TUS orqali bevosita Bunny’ga yuboradi. Bu katta video oqimini VPSdan o‘tkazmaydi. [Bunny TUS](https://bunny.net/docs/stream/tus-resumable-uploads)

EduJP playeri to‘g‘ridan-to‘g‘ri HLS ishlatgani uchun CDN token himoyasi kerak. Bunny iframe tokeni alohida qatlam. [Bunny security](https://bunny.net/docs/stream/security)

Webhook URL server chiqarilgach: `https://edujp.uz/api/course-webhooks/bunny`. Router JSON parserdan oldin raw body oladi; read-only kalit bilan HMAC tekshiradi va keyin videoning joriy holatini API’dan qayta oladi. [Bunny webhooks](https://bunny.net/docs/stream/webhooks)

GET Video’dagi holat uchun rasmiy SDK: 3 — transcoding, 4 — finished, 5 — error, 6 — upload failed. Webhook voqea raqamlarini shu joyga ko‘chirish mumkin emas. [Bunny rasmiy VideoModelStatus](https://github.com/BunnyWay/bunny-stream-android/blob/main/bunny-stream-api/src/main/java/net/bunny/api/model/VideoModelStatus.kt)

## Player tanlovi

Bunny tayyor web playerida sifat, tezlik, seek, pause va fullscreen bor; iframe orqali ishlatiladi. EduJP’da Expo native player orqali shu HLS manbasi ijro etiladi: ekran himoyasi, o‘quvchi IDsi, maxsus fullscreen va server progressi bilan birga ishlash uchun. Bu encoding/strimingni qayta yozish emas. [Bunny Player](https://bunny.net/docs/stream/player), [Expo 57 Video](https://docs.expo.dev/versions/v57.0.0/sdk/video/)

## Keyingi tekshiruvlar

1. Web ijro, seek, pause va avtomatik lease yangilanishida joy/pause saqlanishi 2026-10-15 da tasdiqlandi. Native qabul alohida.
2. Brauzer TUS navbatining to‘liq pause/resume va batch mapping sikli. Ko‘p fayl tanlash, mustaqil dars/bo‘lim selectorlari va bo‘sh faylni rad etish vizual tekshirildi. Protokol darajasida upload/resume va READY sinovi o‘tdi.
3. Server deploydan keyin Bunny webhook URLni ulash va callbackni tekshirish. Hozir provider webhook delivery tasdiqlanmagan.
4. Android/iPhone/iPad native build: ijro, background, fullscreen, watermark, capture va sekin tarmoq.
5. Haqiqiy billing va $15/$20 ogohlantirishlari. Hozir o‘qish kaliti bilan billing tekshirilgani yo‘q.

Lokal o‘qish tekshiruvi:

```powershell
# Repo ildizida; Node tizim sertifikatlarini tekshiradi.
$env:NODE_OPTIONS='--use-system-ca'
pnpm --filter backend exec tsx scripts/course-bunny-check.ts
```

Kalitlar CLI argumenti, javob, screenshot hisobot yoki Gitga chiqarilmaydi. Production qiymatlari serverning maxfiy muhiti orqali beriladi; `COURSES_ENABLED` va `AUTH_SINGLE_SESSION_ENABLED` migration/tekshiruvdan keyin yoqiladi.

## Lokal webhook transport dalili

`course-bunny-webhook-smoke.ts` faqat `127.0.0.1:5439/course_preview_YYYYMMDD` bazasiga ruxsat beradi. Mavjud texnik assetdan foydalanadi; yangi video yaratmaydi. Haqiqiy kalit bilan lokal HTTP callback imzolanadi, router esa real Bunny GET Video orqali joriy holatni tekshiradi. Signed/duplicate 200, o‘zgartirilgan bytes 401, READY 4 soniya: `artifacts/course-platform/bunny/webhook-check.json`.

Bu o‘zimiz yuborgan lokal callback. Deploydan keyingi Bunny → HTTPS endpoint delivery bandi ochiq qoladi. Yangi uploadni yaratishsiz shu tekshiruvni qaytarish mumkin:

```powershell
$env:NODE_OPTIONS='--use-system-ca'
$env:COURSE_LOCAL_PREVIEW_DATABASE_URL='postgresql://course_test@127.0.0.1:5439/course_preview_20261015'
pnpm --filter backend exec tsx scripts/course-bunny-webhook-smoke.ts
```

Resumable uploadda vaqtinchalik so‘rov xatosi mavjud checkpointni o‘chirmaydi. Serverdagi asset READY bo‘lsa, `resign` faqat `completed` javobini beradi va Bunny’da takroriy video yaratilmaydi.

## 2026-10-15 — asosiy server holati

Kurs release’i `https://edujp.uz` ga joylandi. Bunny kalitlari himoyalangan production sozlamada, API/CDN ulanishi asosiy serverdan HTTP 200 bilan tasdiqlandi. Library’da 3 video: bitta asl 300 soniyalik video, 4 soniyalik protokol sinovi va 4 soniyalik brauzer navbati sinovi. Ular o‘chirilmadi yoki haqiqiy dars sifatida nashr qilinmadi.

HTTPS callback: `https://edujp.uz/api/course-webhooks/bunny`. Live endpoint imzosiz so‘rovni 401 bilan rad etadi. Bunny dashboardida endpointni saqlash va providerning o‘zi yuborgan haqiqiy xabarni tasdiqlash hali qolgan. Chrome’dagi hisob login sahifasiga qaytgan; qayta kirish so‘raldi. Qo‘lda status refresh ishlaydi.

Billing uchun $15/$20 chegaralaridagi haqiqiy xarajat ogohlantirishlari hali yoqilmagan. Video soni, views, storage yoki trafikdan taxmin chiqarib, uni real billing deb ko‘rsatmadik. Hisobdagi billing/notification sozlamasi yoki tegishli readonly account API ruxsati kerak; library readonly key hisobning billing key’i emas.

Production release va rollback dalillari `EDUJP_COURSE_PRODUCTION_RELEASE.md`; xodim qo‘llanmasi `EDUJP_COURSE_STUDIO_QOLLANMA.md`.

### 2026-10-16: dashboard va haqiqiy delivery

Webhook URL library’da saqlandi va reload bilan tekshirildi. Yangi alohida 127 464 baytli texnik upload’dan keyin **3 haqiqiy provider callback HTTP 200** oldi; imzo/library tekshiruvi oldin bajariladi. `bunny/provider-delivery-proof.json` va `bunny/webhook-configured.png` dalil. Bu fixture prod DBga kiritilmagan: callback uni tasdiqlab qaytaradi, hech bir dars o‘zgarmaydi. Kutubxonada endi 4 video; eski videolar saqlangan.

Oddiy Bunny account/balance notification email allaqachon yoqilgan. Dashboard trial kredit $20.00 va trial usage $0.00 ko‘rsatdi; avtomatik to‘lov yoqilmadi. Custom $15/$20 monitorga umumiy hisob kaliti kerak; u account/zone boshqaruvini ham beradi. Kalit ko‘chirilmagan, alohida rozilik kutilmoqda. Billing probe kodi faqat fixed GET, numeric allowlist; bu hali tekshirilgan, ishlab turgan cost monitor emas.

### Billing monitor yakunlandi

Hisob kalitini serverga ulashga foydalanuvchi alohida rozilik berdi. Fixed GET /billing 200; key faqat root-only dedicated monitor env’da, backend/Expo/Git’da emas. Timer har 5 daqiqa, OWNER panelida $15/$20 threshold yozuvlari, oy bo‘yicha dedupe. Bular email yuborish emas; Bunny’ning odatiy balans email’i avvaldan yoqilgan. Haqiqiy provider oy charges $0; dashboard trial kredit $20 alohida ko‘rsatkich. `production/budget-live.json`, `bunny/budget-monitor.json` va release runbookga qarang.
