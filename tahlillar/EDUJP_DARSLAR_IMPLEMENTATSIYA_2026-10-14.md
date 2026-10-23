# EduJP kurs tizimi — implementatsiya holati

2026-10-14. Birinchi bosqich: backend poydevori va ikkita PC panel. Bu to‘liq platforma yakunlandi degani emas.

## Talablar

Asosiy reja `EDUJP_DARSLAR_REJA_2026-10-14.md`da javoblarga moslashtirildi. Siz yozgan 12 ta javob matni o‘zgartirilmagan. Tahrirdan oldingi fayl, mavjud Prisma schema va app.ts nusxalari `.tmp/course-system-before-20261014/`da.

Qabul qilingan asosiy o‘zgarishlar: 5 bosqich/25 dars; vocab ≥60%; imtihon ≥80%; level2 kurs sozlamasi bilan boshqariladi; Toshkent 10:00–10:00 urinish oynasi; yangi login eski sessiyani chiqarishi; kurs muddati uchun Premium; ishchi va tekshiruvchiga auditli dars ochish/sinov huquqi; faqat PC panellar; qat’iy 14 kunlik cheklov yo‘q.

## Yozilgan kod

### Backend

`apps/backend/src/course/`:

- `policy.ts`: bo‘lim foizlari, imtihon sharti, 60/80 aniq chegara, 90% video nuqtasi, barcha so‘zlar level2 va optional switch, ochilgan darsni qayta yopmaslik, vaqt oynasi, 15 soniya heartbeat siyosati, variantlar tartibi, kurs oylarini hisoblash.
- `content.ts`: tekshiriladigan draft kontent shakli; to‘liq bo‘lmagan savolni ham qoralama sifatida saqlash; nashrda majburiy kontentni tekshirish; o‘quvchi metadata javobida imtihon savollari va javob kalitini bermaslik.
- `service.ts`: kursga alohida xodim vakolati, 5×5 N5 initialize, draft yozish, stale-save himoyasi, tekshiruvga yuborish/qaytarish/tasdiqlash, butun kursni nashr qilish, auditli level2 switch, xodim vakolatini biriktirish, enrollment asosidagi map va darsga kirish, qo‘lda ochish.
- `enrollment.ts`: sinov huquqi + Premium; kelajakdagi tasdiqlangan Click callback uchun kurs muddatini va Premiumni bir tranzaksiyada beradigan helper. Takroriy transaction ID ikki marta muddat bermaydi. Avvalgi uzoqroq/lifetime Premium qisqarmaydi. **Click callbackning o‘zi hali yozilmagan.**
- `routes.ts`: `/api/courses` student va staff API, kirish/vakolat, payload tekshiruvi, rate limit, cache taqiqi, feature flag.
- `initialize.ts`: mavjud ADMIN user ID bilan N5ni yaratish uchun CLI. Qayta bajarish mavjud kontent/progressni tozalamaydi.

Prisma schema va yangi qo‘shuvchi migratsiya: `apps/backend/prisma/migrations/20261014220000_course_platform_foundation/migration.sql`. Faqat kurs jadvallari, enumlar, FK/indexlar va cheklovlar qo‘shildi. SQL tranzaksiyada. DB darajasida bir learner/lesson uchun bitta ACTIVE exam cheklovi mavjud.

**Migratsiya DBga qo‘llanmagan. Initialize DBda bajarilmagan.** Kod feature flag orqali yopiq: `COURSES_ENABLED=false`. Amaldagi migratsiyalarni tekshirish, DB zaxirasi/tiklash va tegishli muhitda migratsiya sinovi ishga tushirishdan oldin bajarilishi kerak.

### PC panellar

- `/course-workspace/operator`: ishchi muharriri.
- `/course-workspace/reviewer`: o‘quv bo‘limining tekshiruv paneli.
- Alohida layout: mavjud umumiy admin/sidebar bilan aralashmaydi.
- Kurs/bosqich/dars ro‘yxati, holat va umumiy hisoblar.
- Dars nomi, bo‘lim nomi, tavsif, matn bloklari va ko‘rsatish/yashirish/tartib.
- Mavjud kitob mavzularini izlash/bog‘lash.
- Oddiy to‘rtta variantli savollar, javob kaliti va izohni tahrirlash.
- Avtomatik draft saqlash; saqlash xatosida yozilgan kontent saqlanib qoladi; parallel tahrirni 409 bilan aniqlash.
- O‘quvchi ko‘rinishi previewi, shu sessiyadagi oxirgi tahrirni qaytarish.
- Tekshiruvga yuborish, izoh bilan qaytarish/tasdiqlash, barcha darslar tasdiqlangach kursni nashr qilish.
- Sabab bilan dars ochish va sinov huquqi berish; level2 switch.
- 1000 px dan tor oynada PCda ochish xabari. Telefon uchun panel yaratilmagan.

Bu **boshlang‘ich ishchi interfeys**. Video/fayl upload, Excel import, boy JLPT savol turlari, xodimlarni boshqarish ekrani va qulay o‘quvchi qidiruvi keyingi qismlardir. Hozir yordam amali aniq o‘quvchi IDsi bilan ishlaydi; barcha amallar serverda kurs doirasida tekshiriladi.

## Tekshirish natijalari

- Prisma validate va client generate o‘tdi.
- Backend va frontend `tsc --noEmit` o‘tdi.
- 8 test faylida **72 ta test o‘tdi**: 28 yangi kurs testi va 44 mavjud auth/lug‘at/o‘yin/JLPT regressiya testi.
- Kurs testi bo‘sh/partial saved-word bypass, yaxlitlab noto‘g‘ri o‘tkazish, stale draft, noto‘g‘ri kurs vakolati, ishchining nashr/tasdiq qilishga urinishlari, o‘z tahririni tasdiqlash, qisman release, initialize takrorlash, trial/purchase idempotency va Premium qisqarishini tekshiradi.
- Kurs testlari DB client mocklari va sof qoidalarga asoslangan. **Haqiqiy Postgres integratsiya/yuk sinovi hali bajarilmagan.**
- Frontendning oddiy lint bu repodagi ESLint/@typescript-eslint moslik xatosida to‘xtaydi: `no-unused-expressions → allowShortCircuit`. Yangi panel fayllari uchun faqat shu ishlamayotgan rule CLI orqali o‘chirilib, qolgan lint qoidalari bilan tekshirildi; xato yoki warning qolmadi. Repo lint konfiguratsiyasi va dependencylar o‘zgartirilmadi.
- Brauzer: alohida fixture muhitida 1440×900 PC panel, dars ochish, tavsifni avtomatik saqlash va qayta ochganda qolishi, tekshiruvchi panel va izoh bilan qaytarish oqimi tekshirildi. Bu fixturelar production API yoki DBga so‘rov yubormaydi.
- Migratsiya diffi tahrirdan oldingi amaldagi schemaga nisbatan hosil qilindi; DROP/DELETE/TRUNCATE yo‘q. Mavjud lug‘at/JLPT jadvallari tozalanmaydi.

## Hali bajariladigan ishlar

1. Haqiqiy test DBda migratsiya, bootstrap va HTTP API integratsiya testi; release versiyalarini to‘liq arxivlash/tiklash oqimi.
2. Bunny provider adapter, direkt/resumable upload, imzolangan webhook, video/fayl readiness, yopiq rasm/PDF, qisqa playback token va sarf kuzatuvi. Provider hisobi hozir tayyor emas.
3. Excel import, rasm/audio/passage kabi to‘liq JLPT savol turlari, upload navbati, operator/reviewer UIga boy media ulash.
4. Expo xaritasini 5 bosqich/25 darsga va server APIga ulash; mahalliy progressni authoritative progress sifatida ishlatishni tugatish. Hozir Expo kodi o‘zgartirilmagan.
5. Video player, watermark, custom fullscreen, screen-capture, haqiqiy video progress. Media siyosatining sof testi playbackning native qurilmada ishlashi o‘rniga o‘tmaydi.
6. Course MIXED sessiyasini lesson manbasiga bog‘lash va natijadan vocabulary progress yozish. Hozir foydalanuvchi bo‘limni tugatadigan ochiq client-controlled API yo‘q.
7. Course imtihonining haqiqiy start/answer/heartbeat/finish/review API va Expo ekranlari; server snapshot, 5 urinish, disconnect/background va natijalar. Hozir uning schema va qoidalari tayyor, runner hali ulanmagan.
8. Butun akkaunt uchun yagona faol login: yangi login oldingi access va refresh sessiyalarini bekor qilishi. Qat’iy hardware binding ishlatilmaydi. **Hozir mavjud auth bu qoida bilan hali o‘zgartirilmagan.**
9. Push, native development/release build, Android/iPhone/iPad sinovi; Expo/EAS/Apple hisoblari siz tayyorlagach.
10. Feature flag ostida 20 kishilik haqiqiy pilot, xavfsizlik/regressiya/yuk, backup restore va rollback. Keyingi alohida ish: Click to‘lovi.

## Mahalliy ko‘rinish

`http://127.0.0.1:9050/course-workspace/operator` — DBsiz, faqat panel UI sinov ko‘rinishi. Next dev 3050-portda, fixture proxy 9050-portda. Bu serverlar foydalanuvchilar uchun ishlab turgan backendni almashtirmaydi va 127.0.0.1ga bog‘langan.

Saqlangan screenshotlar: `artifacts/course-platform-2026-10-14/`.
