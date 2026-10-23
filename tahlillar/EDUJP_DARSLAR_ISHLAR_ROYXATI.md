# EduJP darslari — bajarilgan va qolgan ishlar

Boshlangan: 2026-10-14. Qat’iy 14 kunlik muddat yo‘q. Ish bog‘liqliklar bo‘yicha ketma-ket bajariladi; tashqi hisob talab qilmaydigan ishlar kutmaydi.

Belgilar: `[x]` kod va ko‘rsatilgan tekshiruv tayyor; `[~]` bajarilmoqda; `[ ]` hali bajarilmagan. Lokal test, native qurilma va production holatlari alohida.

## Avval bajarilgan

- [x] 12 ta yakuniy javob rejaga ko‘chirildi, asl javoblar saqlandi.
- [x] Kurs/schema poydevori: 5 bosqich, 25 dars, 4 majburiy bo‘lim.
- [x] Kurs doirasidagi ishchi/tekshiruvchi/egasi vakolatlari; umumiy ADMIN huquqi berilmaydi.
- [x] Draft, tekshiruv, tasdiq, paket nashri, stale-save himoyasi, audit APIlari.
- [x] Enrollment va qo‘lda dars ochish; optional level2 switch.
- [x] Kurs muddati + Premium uchun idempotent tranzaksion helper; Click callback alohida.
- [x] Boshlang‘ich PC ishchi va tekshiruvchi panellari, autosave, matnlar, oddiy savollar, topic selector, preview.
- [x] Dastlabki 72 test, backend/frontend typecheck. Bular oldingi bosqichdagi unit/mock va regressiya tekshiruvlari; real DB sinovi o‘rniga o‘tmaydi.

## Endi bajariladigan ketma-ketlik

1. [x] Alohida lokal PostgreSQLda migration, bootstrap va haqiqiy kurs API sinovi. Productionga tegmaslik.
2. [x] Kurs draft/release versiyalarini saqlash, rollback; enrollment va course-map izchilligini tekshirish.
3. [x] Yagona faol akkaunt sessiyasi: yangi login eski access/refreshni yopadi; eski token yangi sessiyani bekor qilmaydi; Expo/web avtomatik chiqish.
4. [x] Boy savol kontenti, Excel import/preview/xatolar; PC panelga xodimlar va o‘quvchi qidiruvi. Import va DB testlari o‘tdi; yangi navbat UI tekshiruvi alohida.
5. [x] Haqiqiy course exam start/answer/heartbeat/finish/review. Snapshot, 80%, 5 xato, 10:00 reset, 15 soniya tarmoq, background 0%.
6. [x] Course MIXEDni dars/mavzuga serverda bog‘lash; natijadan vocab 25%; mavjud SRSni saqlash.
7. [x] Bunny adapter: haqiqiy TUS upload/resume, signed HLS, provider HTTPS webhook, web preview/READY va sarf monitori ishlaydi. $15/$20 xatti-harakati sintetik testda, haqiqiy provider oy charges $0 da tekshirildi. Kalitlar faqat serverda; native playback alohida qabul bandi.
8. [~] Yopiq rasm/PDF/audio fayllari; PC panelda upload navbati, almashtirish, preview va bloklar.
9. [~] Expo server kurs xaritasi: 5×5, authoritative progress, qulf, level2 sababi, kontent va topic-save.
10. [~] Expo video: tezlik, seek, pause, custom fullscreen, suzuvchi ID, capture himoyasi, video progress.
11. [~] Expo kurs imtihoni, natija/sharh va MIXED oynasi; mavjud dars dizaynini saqlash.
12. [~] Push: ruxsat/vaqt/o‘chirish, server jo‘natish, takroriy xabar himoyasi yozildi. Provider ticket/receipt DB sinovi o‘tdi; haqiqiy EAS qurilmasida jo‘natish qolgan.
13. [~] Android development/preview APK va iOS simulator build FINISHED. Native playback/recording/background, iPhone/iPad va sekin tarmoq sinovi ochiq.
14. [~] Regressiya/yuk, backup restore, release rollback: 87 backend testi, lokal 150 o‘quvchili API sinovi, haqiqiy production DB restore va private media hash restore o‘tdi. Code rollback yo‘li tayyor; majburiy rollback qo‘zg‘atilmadi. Native regressiya va 20 kishilik pilot qolgan.
15. [~] Production migration/deploy bajarildi: 5×5 draft, egaga OWNER, himoyalangan media, PC panellar. Haqiqiy kontent va tashqi/native qabul bandlarisiz kurs nashr qilinmagan; 20 kishilik pilot hali boshlanmagan.

## Tashqi bog‘liqliklar

- Bunny hisobi 2026-10-15 da ulandi: library/read-only API HTTP 200. Kalitlar faqat ignored lokal sozlamada. Token Authentication yoqildi; signed HLS master/rendition va segment HEAD 200, unsigned/tampered/unsigned-embed 403. Real TUS upload/resume → READY va haqiqiy web ijro/seek/pause/lease yangilanishi o‘tdi; provider webhook delivery va native vizual sinovi qolgan.
- Expo/EAS: `edujp` hisobiga kirish tasdiqlandi. Hozirgi kurs kodi bilan Android development APK va iOS simulator build FINISHED; mustaqil Android preview build ishga tushirildi. Haqiqiy Apple qurilma signing/playback sinovi tasdiqlanmagan.
- Haqiqiy N5 videolari: kontent hali yo‘q; sinov materiallari va 25 ta draft bilan sistema tekshiriladi.
- Click to‘lovi va asosiy admin panelning alohida ishlari bu kurs implementatsiyasidan keyingi integratsiya.

## Dalillar va keyingi qaydlar

Dastlabki batafsil qayd: `EDUJP_DARSLAR_IMPLEMENTATSIYA_2026-10-14.md`. Yangi tekshiruvlar va bajarilgan bandlar shu ro‘yxatda yangilanadi; kod yozilganligi productionda ishga tushganligi deb olinmaydi.

### 2026-10-15 yangilanishi

- Alohida PostgreSQL: localhost:5439, `course_system_20261014`; UI uchun `course_preview_20261015`. Asosiy bazaga tegilmadi. Kurs poydevori, single session, draft revisions, push/reminder, receipt token hash va media title migratsiyalari lokal bazalarda qo‘llandi.
- 19 haqiqiy DB testi: 5×5 bootstrap, staff chegarasi, draft konflikt/tarix/tiklash, atomik batch video mapping, paket nashri, Premium/trial, level2, sticky unlock, release rollback, parallel login/refresh, exam snapshot/80%/10:00/15s/background, darsga bog‘langan MIXED, private file/playback lease va push queue/ticket/receipt.
- Backendning oldingi umumiy tekshiruvi: 88 test o‘tdi; keyingi media tekshiruvi 16 DB + 4 Bunny testi o‘tdi. Provider mock sinovi haqiqiy CDN sinovi emas.
- Expo API sessiyasi uchun 5 concurrency testi o‘tdi: kech kelgan eski 401 va refresh yangi loginni o‘chirmaydi.
- Boy savol matni/yo‘riqnoma/passage/focus/audio/rasm/transkript, XLSX/CSV shablon va all-or-none import preview kodi; 6 import testi o‘tdi.
- PC panel: username qidiruv, trial/manual unlock, egaga staff tayinlash/olish, nashr tarixi/rollback, qoralama tarixi/tiklash, savol importi, fayl va resumable video upload interfeysi yozildi. Haqiqiy lokal API bilan 5 bosqich/25 dars va tarix brauzerda ko‘rildi; `artifacts/course-platform/operator-preview.png` saqlandi.
- Yangi video navbati: 75 tagacha fayl, ketma-ket yuklash, har fayl foizi/xatosi, pause/resume, sahifa yopilgach shu fayllarni qayta tanlab davom ettirish. Fayl nomlari DBda saqlanib, dars bo‘limidagi selectda ko‘rinadi. Har faylga dars/bo‘lim tanlab, bir amal bilan qoralamalarga biriktirish bor. Server barcha versiyalarni tranzaksiyada tekshiradi: stale dars, begona video yoki duplicate target bo‘lsa butun amal bekor bo‘ladi. DB sinovi o‘tdi; TUS protokoli real hisobda tekshirildi, brauzer navbatining yakuniy vizual sinovi qolgan.
- READY video uchun xodimga yopiq HLS preview, vaqtinchalik ruxsatni yangilash va watermark yozildi; xodim/o‘quvchi ruxsat chegarasi DB testida tekshirildi. Haqiqiy provider videosida ijro qolgan.
- Darslar ro‘yxatida 3 videodan nechtasi tayyorligi, mavzu/savollar soni va oxirgi tahrirlangan darsni davom ettirish qo‘shildi.
- Bunny adapter: TUS SHA256 upload, HMAC directory HLS, raw-body webhook signature; webhookda joriy provider holati qayta olinadi. Live Bunny hisobi talab qilinadi.
- Lokal private media tashqaridan static ochilmaydi; 5 daqiqali sessiyaga bog‘langan file ticket. Video lease grammatika/misollarni 90% nuqtada serverda tugatadi; vocab faqat MIXED.
- Mobil server catalog/map/progress va server qulfi ulandi; beta SecureStore natijalari haqiqiy kursni ochmaydi. 25 dars uchun beshinchi alohida map sahnasi qo‘shildi.
- Mobil native/web player, imtihon/natija/sharh, yopiq PDF va push sozlamalari kodi yozildi. Native qurilma va provider tekshiruvlari hali tugamagan.
- Push opt-in, lokal vaqt/mintaqa, opt-out, faol login SIDga bog‘lanish, kun/nashr dedupe, Expo ticket/receipt va eski token receipt himoyasi bor. Worker uzilganda holat UNKNOWN: takror yuborilmaydi. Feature flag dastlab o‘chiq.
- Yakuniy DB/media/import tekshiruvi: **30/30 test** (19 DB + 5 Bunny adapter + 6 import). Provider transporti shu testlarda mock; jonli Bunny o‘qish sinovi alohida hisobotda.
- Backend build, frontend typecheck va Expo web export o‘tdi. Expo lint player mutatsiyasi bo‘yicha xatoni ko‘rsatdi; documented imperative seek/rate API bilan tuzatildi. HLS import tuzatildi. Jonli hisobdagi Referer/processing tuzatishidan keyin yakuniy **30/30 test**, backend build, mobil typecheck va mobil lint o‘tdi. Kurs komponentlari linti qayd etilgan plugin qoidasidan tashqari o‘tdi.
- Frontend ESLint standart ishga tushganda mavjud `@typescript-eslint/no-unused-expressions` plugin mosligi xatosi bor. Faqat shu qoida o‘chirilgan holda kurs komponentlari linti o‘tdi; umumiy frontend lint yashil deb belgilanmaydi.
- Lokal backup/restore: `scripts/windows/course-local-backup-smoke.ps1`. Dump yangi `course_restore_20261015_093218` bazaga tiklandi; 1 kurs, 25 dars, 1 release, 3 foydalanuvchi, 3 media va versiya hash mos. Hisobot: `artifacts/course-platform/backup/latest-result.json`. Production backup/restore hali bajarilmagan.
- 150 alohida fixture o‘quvchi bilan **1 050 HTTP so‘rov, 0 xato**, lokal 6.8 s. Xarita/dars/playback/progress hamda exam start/heartbeat/finish sinovlari. P95: xarita 1692 ms, playback 1310 ms, progress 1057 ms, imtihon yakuni 455 ms. Hisobot: `artifacts/course-platform/load/latest-result.json`. Bu CDN trafik, sekin mobil internet yoki production quvvati kafolati emas.

### Qolgan ishlar — keyingi aniq tartib

1. Navbatning to‘liq brauzer TUS upload/pause/resume → READY → batch biriktirish sikli. Ikki fayl tanlash, alohida dars/bo‘lim tanlovlari va bo‘sh faylni providerga yubormasdan rad etish brauzerda ko‘rildi. Server atomik mapping va TUS protokoli alohida tekshirildi.
2. Providerning HTTPS webhook delivery va native player ijrosi. Webda haqiqiy video ijrosi, seek, pause va avtomatik ruxsat yangilanishida joy/pause saqlanishi tasdiqlandi. Lokal imzolangan callback real Bunny GET Video bilan o‘tdi; bu provider delivery tasdig‘i emas.
3. Providerning haqiqiy sarfi va $15/$20 ogohlantirishlari. Hisob statistikasi yoki qo‘lda kiritilgan taxmin haqiqiy billing deb ko‘rsatilmaydi.
4. Android/iPhone/iPad development build; video/fullscreen/watermark/capture/background/PDF va sekin tarmoq tekshiruvi. Expo Go tekshiruvi native qabul sinovi o‘rniga olinmaydi.
5. EAS/FCM/APNs bilan haqiqiy push, foydalanuvchi tanlagan vaqt va boshqa qurilmadan yangi login holati.
6. Production DB/media zaxirasi va alohida tiklash, migration/deploy rejasi, sozlamalar va provider holati tekshiruvi.
7. 20 kishilik yopiq pilot, xatolarni tuzatish, keyin haqiqiy N5 kontenti bilan chiqarish. Click integratsiyasi va asosiy admin panel alohida scope.

### Jonli Bunny sinovida topilgan tuzatish

GET Video API’da `status=4` — FINISHED; webhook voqea raqamida esa `3` — Finished. Adapter ilgari bu ikki enumni aralashtirgan. Rasmiy Bunny Android SDK modeli bilan tekshirilib, API 3 → PROCESSING, 4 → READY, 5/6 → FAILED qilindi; JIT 8 upload xatosi deb olinmaydi. Unit va haqiqiy DB refresh sinovlari qo‘shildi. Jonli hisobdagi 300 soniyalik video endi READY deb taniladi. `EDUJP_BUNNY_ULASH.md` va `artifacts/course-platform/bunny/live-check.json` ga qarang.

- Jonli TUS sinovi yana bir xatoni topdi: processing boshida provider `length=0` qaytaradi, bazada esa davomiylik musbat yoki NULL bo‘lishi shart. Processing davomida 0 → NULL qilindi; DB regressiya testi qo‘shildi.
- 128 592 baytlik texnik video 65 536 baytda to‘xtatilib, server HEAD offsetidan davom ettirildi; qayta ishlanib 4 soniyalik READY video bo‘ldi. Hisobot `artifacts/course-platform/bunny/upload-check.json`. Kutubxonada endi asl video + texnik test nusxasi = 2 video.
- Native HLS source va `replaceAsync` server bergan Refererni oladi. Signed manifest/rendition/segment 200, unsigned/tampered token/unsigned embed 403; CORS `*`. Video playerning haqiqiy native ijrosi bu HTTP dalilining o‘rniga olinmaydi.
- Chrome keyin ulandi va Bunny sozlamalari boshqarildi. Lokal panel tabini Chrome `ERR_BLOCKED_BY_CLIENT` bilan ochmadi; keyin ulangan Chrome tablari mavjud bo‘lmadi. Bu qabul tekshiruvining ochiq bandi.
- Expo web dev serverini lokal API override bilan ishga tushirishga ikki urinish automatic approval review tomonidan `blocked by policy` bilan rad etilgan; boshqa aniq sabab berilmagan. Expo web eksporti muqobil build tekshiruvi sifatida muvaffaqiyatli o‘tdi. Bu vizual/native qabul sinovining o‘rniga olinmaydi.
- Expo konfiguratsiyasida EAS project ID mavjud. EAS hisob/signing tayyorligi hali tekshirilmagan; ADB orqali ulangan Android qurilmalari soni 0. Android/iPhone/iPad ijro/capture/push sinovlari ochiq.

### Qayta davom ettirish uchun lokal dalillar

- `docs/EDUJP_BUNNY_ULASH.md`: amaldagi ulanish va qolgan provider tekshiruvlari.
- `scripts/windows/course-local-backup-smoke.ps1`: faqat lokal preview bazasi uchun backup/restore.
- `apps/backend/scripts/course-local-load.ts`: faqat lokal restore nusxasida 150 alohida o‘quvchi/API sinovi.
- `apps/backend/scripts/course-bunny-check.ts`: kalitlarni loglamaydigan jonli o‘qish/HLS/negative kirish tekshiruvi.
- `apps/backend/scripts/course-bunny-upload-smoke.ts`: aniq opt-in bilan qisqa real upload; joriy checkpointni `COURSE_BUNNY_UPLOAD_RESUME=true` bilan yangi video yaratmasdan tekshirish mumkin.
- `apps/backend/scripts/course-local-preview.ts`: alohida localhost:5439 preview bazasi guardi, `seed-live` va `serve-live` bilan haqiqiy Bunny’ni faqat shu muhitga ulash.
- `apps/backend/.env.course.local`: Git ignore qilgan maxfiy qiymatlar. Production serverga hali kiritilmagan; hujjat yoki hisobotlarga qiymatlar ko‘chirilmaydi.

Rasm: `apps/expo-preview/assets/course/study-meadow-v1.webp`, built-in imagegen. Prompt: mavjud creek sahnasining yumshoq game-art uslubida davom etadigan o‘quv ustaxonasi/yashil meadow; beshta bo‘sh platforma markazlari (0.678,0.158), (0.337,0.343), (0.689,0.499), (0.353,0.651), (0.713,0.811); yo‘lak ikkala chetdan davom etadi; START/finish/matn yo‘q. Generatsiya keyin WebPga optimallashtirildi.

### 2026-10-15 — keyingi bajarilgan bosqich

- Haqiqiy lokal operator paneli Codex brauzerida ochildi: 5×5, dars muharriri, video navbati va ikkita fayl uchun mustaqil dars/bo‘lim tanlovlari ko‘rildi. Ikki bo‘sh texnik fayl yordamida preflight rad etish tekshirildi; ular Bunny’ga yuborilmadi va yangi provider videosi yaratilmadi. To‘liq brauzer upload/pause/resume/batch sikli hali alohida qabul bandi.
- Amaliy sinov xato xabari yo‘qolishini topdi: lokal validatsiya endi aniq ko‘rinadi. Faqat o‘zimiz yaratgan validatsiya xatosi chiqariladi; TUS transportining xom signed URL/xato matni ko‘rsatilmaydi. Dalil: `artifacts/course-platform/operator-queue-validation.png`.
- Bunny’dagi 300 soniyalik video real web playerda ijro etildi. HLS readyState 4, error yo‘q; play va seek ishladi. Pause 222.108755 soniyada qo‘yildi; keyingi avtomatik lease yangilanishidan so‘ng shu joy va pause saqlandi. Dalil: `artifacts/course-platform/operator-video-playing.png`. Native sinov o‘rnini bosmaydi.
- Muhim resumable-upload tuzatishi: oldingi checkpointni qayta imzolashda tarmoq/401/403/409/502 xatolari yangi video yaratmaydi. Faqat tasdiqlangan 404 yangi upload boshlashi mumkin. Server allaqachon READY videoni `completed` deb qaytaradi: brauzer qayta yuklash o‘rniga navbatni tugatadi. Student buni chaqirolmaydi. **9 ta client regressiya testi** va haqiqiy DB ruxsat/processing/READY tekshiruvi o‘tdi.
- Webhook uchun **7 ta HTTP test**: raw bytes, buzilgan imzo, format/schema/library, noma’lum video, takroriy xabar, provider xatosidan keyingi retry, feature flag, 8 KB limit va content type. Lokal preview serveriga ham JSON parserdan oldin webhook router qo‘shildi.
- `course-bunny-webhook-smoke.ts`: mavjud 4 soniyalik texnik assetda haqiqiy kalit + HTTP router + haqiqiy Bunny GET Video; signed/duplicate 200, tampered 401, READY 4 soniya. Faqat lokal preview DB yangilandi. Hisobot: `artifacts/course-platform/bunny/webhook-check.json`. Bunny o‘zi HTTPS endpointga xabar yuborgani hali tekshirilmagan.
- Yakuniy regressiya: **31 backend testi** (19 DB + 7 webhook HTTP + 5 Bunny), backend build; **9 client upload testi**; frontend typecheck; bitta avvalgi plugin qoidasi o‘chirilgan kurs komponentlari linti; mobil typecheck va mobil lint — o‘tdi. Birinchi DB qayta sinovi sovuq import vaqtida 30 soniyalik setup limitiga yetdi; setup uchun 90 soniya ajratilgach testlar 9.27 soniyada o‘tdi.
- SDK 57 uchun `expo-dev-client ~57.0.20` Expo installer bilan o‘rnatildi. Android/iOS `development` va iOS `development-simulator` EAS profillari qo‘shildi. Production API dev profilga meros berilmadi; Metro muhiti alohida tekshiriladi.
- `eas whoami` hisobga kirishni, `build:list` oldingi Android build mavjudligini tasdiqladi. Yangi cloud build ishga tushirilmagan, Apple signing va native playback/push hali ochiq.
- EAS arxivi lokal inspect qilindi: 240 fayl, maxfiy env/credential/private-key/dump/backend/frontend/docs yo‘llari yo‘q; app package va lockfile mavjud. Arxivdagi barcha fayllarda uchta amaldagi Bunny maxfiy kaliti qidirildi: 0 moslik. `.easignore`ga artifacts/docs/brag-output/root hisobotlari va dump qo‘shildi. Hisobotlar: `artifacts/course-platform/native/archive-check.json`, `archive-secret-check.json`. Cloudga yuborilmadi.
- Native qabul tartibi: `docs/EDUJP_NATIVE_QABUL_SINOVI.md`. Qurilma/build ID, video/capture/background, PDF, single session, imtihon va haqiqiy push mezonlari yozildi. Production deployment bajarilmadi.

### 2026-10-15 — productionga joylash va cloud build

- Productionga alohida release joylandi: `https://edujp.uz/course-workspace/operator` va `/course-workspace/reviewer`. Mavjud aniq `kazokiADMIN` akkauntiga N5 OWNER berildi. 5 bosqich/25 draft; nashr, test enrollment yoki soxta production o‘quvchi yaratilmagan. Single session yoqilgan; eski sessiyaga qayta login talab qilinishi mumkin.
- Yangi production dump alohida `course_restore_20261015t081515810z` bazaga tiklandi; migration avval shu nusxada o‘tdi. 7 pending migration asosiy bazaga qo‘llandi: jami 32, unfinished 0. Eski tarixiy checksum yozuvi o‘zgartirilmadi; amaldagi server/local migration SQL LF normalizatsiyasidan keyin bir xil ekanligi tekshirildi.
- Backend/frontend alohida candidate’da yig‘ildi va restored DB’da staff HTTP 200/25 dars, unauth 401, unsigned webhook 401 tasdiqlandi. Keyin yangi primary dump olib, systemd drop-in bilan o‘tkazildi. Eski code/env/nginx saqlangan; xatoda code/env rollback bor, jonli DB dump ustiga avtomatik qaytarilmaydi. Bu rollbackni ataylab qo‘zg‘atish sinovi emas.
- Live HTTPS: health/operator/reviewer/reader 200; ruxsatsiz staff, noto‘g‘ri private ticket va imzosiz callback 401. Backend/frontend/nginx/PostgreSQL active; app NRestarts 0. Productiondan Bunny GET 200, library’da 3 video.
- Daily backup skriptiga yopiq kurs media arxivi qo‘shildi. Private root’da o‘zimizning 64 baytli tekshiruv markeri bilan arxiv/restore hash mosligi o‘tdi; marker ilova katalogidan olib tashlandi. Haqiqiy private kontent hali yo‘q. Nginx private file ticket’larini access logga yozmaydi; course staff fayl upload’i uchun 32 MB transport limiti, backendda 30 MB.
- Brauzer navbatida bitta yangi 4 soniyalik texnik video haqiqiy TUS bilan yuklandi, Misollar qoralamasiga biriktirildi, READY bo‘ldi va web player metadata/ijro tekshirildi. Nashrdagi kontent saqlangan; DBda aynan bitta UI upload va assignment auditi tekshirildi. Juda qisqa fayl pause bosilishidan oldin tugadi: brauzerning mid-transfer pause/resume dalili yo‘q; protokol pause/resume avval alohida real sinovda o‘tgan.
- Client creation-pause race tuzatildi: provider asset yaratish tugagach checkpoint saqlanadi, keyin pause bajariladi. Pre-aborted so‘rov asset yaratmaydi. Upload client **11 test** o‘tdi.
- Qisqa videolar `4 soniya`, uzunlari `5:00` ko‘rinadi. Tayyorlik yangilanganda yon ro‘yxatdagi 3/3 video holati ham yangilanadi. `operator-final-preview.png` lokal fixture panelida tekshirildi.
- Server production build PDF worker’dagi `import.meta` minifier mosligini aniqladi. PDF.js worker/wasm/cmaps/fontlar mos versiya bilan statik tayyorlanadi; Next worker’ni minify qilmaydi. Backend/frontend candidate build va frontend typecheck o‘tdi. Live worker/wasm 200 va MIME to‘g‘ri; bu native PDF qabul sinovi emas.
- Kengroq yakuniy regressiya: **87 backend testi / 9 fayl**, jumladan haqiqiy DB, webhook, import, Google/password/identity auth va game generation/idempotency. Frontend typecheck va targeted lint o‘tdi; avval qayd etilgan bitta ESLint plugin qoidasi shu targeted tekshiruvda o‘chirilgan.
- Hozirgi kod EAS’ga yuborildi. Android development build `b5640447-ffc2-4a9c-a22f-e5bb2c764578` FINISHED; Metro talab qiladi. iOS simulator `85355584-e2e9-455e-b167-a921de1789a5` FINISHED. Mustaqil Android preview `74cd5c75-58ef-42d2-abdb-8dc4055cb376` hali yig‘ilmoqda. EAS arxiviga Bunny kalitlari kirmaganligi oldindan tekshirilgan.
- Foydalanuvchi Android USB qurilmasini hozir ulay olmasligini bildirdi. Native ijro/capture/background/push ochiq, push server flag’i o‘chiq.
- Chrome’da Bunny login sahifasi turibdi; qayta kirish so‘raldi. Providerning o‘zi HTTPS webhook yuborishi va haqiqiy hisob sarfi/$15/$20 ogohlantirishlari hali bajarilmagan. Manual video status refresh ishlaydi; Stream views hisobning billing’i sifatida olinmadi.
- Qo‘llanma: `EDUJP_COURSE_STUDIO_QOLLANMA.md`. Release, faol katalog, backup va keyingi deploy cheklovlari: `EDUJP_COURSE_PRODUCTION_RELEASE.md`. Dalillar: `artifacts/course-platform/production/` va `native/`. Haqiqiy N5 kontenti, native qabul va 20 kishilik pilot tayyor bo‘lmaguncha to‘liq ommaviy launch deb olinmaydi.

### 2026-10-16 — haqiqiy provider webhook va tayyor APK

- Android standalone preview build FINISHED (13:51 UTC, 2026-10-15), 2026-10-16 kuni artifact HEAD 200: 122 000 148 bayt. Metro kerak emas. Telefon mavjud bo‘lmagani sabab native qabul sinovi ochiq.
- Foydalanuvchi Bunny hisobiga qayta kirdi. Library 780131 uchun `https://edujp.uz/api/course-webhooks/bunny` saqlandi; sahifani qayta yuklaganda qiymat saqlanganligi tasdiqlandi. Dalil: `artifacts/course-platform/bunny/webhook-configured.png`.
- Mavjud texnik videoni re-encode qilish bekor qilindi. Alohida 127 464 baytli yangi `EduJP HTTPS webhook technical test 2026-10-16` nusxasi yaratildi. Kutubxonada endi 4 video. Hech bir oldingi video o‘zgartirilmadi; production kursga test asset/enrollment yoki nashr qo‘shilmadi.
- Shu upload’dan keyin real HTTPS endpointda **3 ta yangi HTTP 200** callback qayd qilindi. Router 200 dan oldin raw-body imzo va library tekshiradi. Provider yuborishi tasdiqlandi. Bu yangi fixture production DBda yo‘q, shuning uchun callback uni faqat tasdiqlaydi; known-asset refresh alohida haqiqiy provider/lokal DB testida o‘tgan. Dalil: `bunny/provider-delivery-proof.json`.
- Bunny dashboard hozir trial: 20 dollar kredit, 13 kun qolgan; ko‘rsatilgan trial usage $0.00. Balans/hisob bo‘yicha notification emails allaqachon yoqilgan. Auto-recharge va to‘lov sozlamalari o‘zgartirilmadi.
- $15/$20 avtomatik billing monitori uchun library key yetmaydi. Hisob sahifasida umumiy API key zone va account sozlamalarini ham o‘zgartirishi aytilgan; readonly hisob kaliti ko‘rinmadi. Keng kalit serverga ko‘chirilmagan. Chrome qoidasi bo‘yicha alohida rozilik so‘raldi. Fixed GET `/billing` probe kodi tayyor, hali ishga tushmagan; raw billing/card/address ma’lumoti chiqarilmaydi. API contract/trial hisobi dashboard bilan solishtirilmaguncha threshold alert yoqilmaydi.
- 2026-10-16 qayta tashqi tekshiruv: public health va operator route HTTP 200. Operator qo‘llanmasi va release runbook yangilandi.

### 2026-10-16 — billing monitori ham productionda

- Foydalanuvchi hisobning umumiy API kalitini serverga ulashga aniq rozilik berdi. Key root-only `/etc/vocabjp/bunny-billing.env` da 0600; alohida `edujp-billing` xizmatiga beriladi. Asosiy backend, APK va Git’ga kiritilmagan; vaqtinchalik lokal nusxa o‘chirildi.
- Billing fixed GET 200, provider `ThisMonthCharges=0`. Dashboard trial $20 krediti boshqa hisob: monitor uni legacy kupon qoldig‘iga tenglashtirmaydi.
- `edujp-bunny-budget.timer` active, har 5 daqiqa; asosiy hisob ma’lumotidan faqat numeric whitelist snapshot, payment/invoice/address/key yo‘q. $15/$20 har biriga UTC oyda bitta yozuv. Provider xatosida oldingi qiymat/stale holati saqlanadi; yangi $0 o‘ylab topilmaydi. O‘zgaruvchan kupon sarfi alohida kuzatiladi, xarajatga ikki marta qo‘shilmaydi. Alert OWNER PC panelidagi kartada; tashqi email yoki push yuborilmagan. To‘lov va auto-recharge o‘zgarmagan.
- 6 billing regressiya testi; backend build va frontend typecheck/lint. Yangi owner billing endpointi uchun haqiqiy HTTP ruxsat/stale/malformed test qo‘shildi. Birinchi test eski `CourseStaff.id` selectini topdi; composite modeldagi `userId`ga tuzatildi. Qayta **32/32** kurs/DB/webhook/Bunny testi o‘tdi.
- Yangi candidate amaldagi source’dan yig‘ildi. Restored DB owner HTTP billing 200/READY, haqiqiy numeric status $0, stale=false. Keyin yangi DB backup bilan release `course-20261016T045233432Z` productionga o‘tkazildi. 5 bosqich/25 draft; kurs nashr qilinmagan. Live xizmat orqali haqiqiy owner permission + numeric status va public 401 tasdiqlandi; hech qanday production login/token chiqarilmadi.
- Yakuniy services active va NRestarts=0; 32 migration/0 unfinished. Private media marker restore yangi release’da qayta o‘tdi. Billing holati/dedupe fayli daily backup’ga qo‘shildi; hisob kaliti backup’ga qo‘shilmagan.
- Yakuniy Bunny kutubxona: 4 video. Yangi mustaqil 4 soniyalik delivery fixture READY; 9 haqiqiy signed callback 200, deploydagi unsigned probe 401. Asl videolar saqlangan; production darslarga test material nashr qilinmagan.
- Yakuniy qolgan bandlar: haqiqiy N5 kontenti, telefon/iPhone/iPad qabul/capture/background/push, sekin tarmoq va 20 kishilik pilot. Telefon hozir mavjud emasligi sabab push jo‘natish o‘chiq. Click va asosiy admin panel alohida scope.
