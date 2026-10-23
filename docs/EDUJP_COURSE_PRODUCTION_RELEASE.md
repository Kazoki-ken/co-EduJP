# Kurs tizimi — amaldagi server release’i

Yangilandi: 2026-10-16. Host: `13.140.169.200`, domen: `https://edujp.uz`.

## Amaldagi joylashuv

Systemd drop-in orqali backend va frontend quyidagi sinovdan o‘tgan release’dan ishlaydi:

`/var/www/vocabjp/.course-releases/course-20261016T045233432Z/apps/`

`/var/www/vocabjp/apps/backend/.env` — markaziy production konfiguratsiya; maxfiy, repoga kiritilmaydi. Private kurs fayllari: `/var/www/vocabjp/private-course-media`. Mavjud `uploads` katalogi release ichidan oldingi umumiy katalogga symlink orqali ulanadi. Asl dependency kataloglari saqlangan.

**Muhim:** eski umumiy deploy skriptlari `/var/www/vocabjp/apps/*` ni yangilaydi. Ularni tekshirmasdan ishlatish faol release’ni yangilamaydi. Keyingi deploy oldidan `systemctl show ... --property=WorkingDirectory` orqali haqiqiy faol katalogni tekshiring. Course prepare skripti amaldagi systemd source katalogidan kurs doirasidagi lokal overlay bilan yangi release tayyorlaydi va manba hashlarini qayd etadi; promotion boshqa release/source bilan almashmaganini tekshiradi. Butun dirty working tree avtomatik yuborilmaydi.

## Tekshirilgan natija

- Production DB zaxirasi yangi alohida bazaga tiklandi; migratsiyalar avval shu nusxada bajarildi.
- Asosiy bazada 32 migration qo‘llangan, unfinished migration yo‘q.
- N5: 5 bosqich, 25 draft, 0 nashr. Mavjud aniq ADMIN akkauntga course OWNER berildi. Test o‘quvchi/enrollment yaratilmagan.
- Backend/frontend yig‘ildi; alohida canary’da haqiqiy HTTP staff 200 va 25 dars, ruxsatsiz 401, imzosiz webhook 401 tekshirildi.
- Live HTTPS health/panellar 200, staff ruxsatsiz 401, private file noto‘g‘ri ticket bilan 401, imzosiz webhook 401.
- Bunny serverdan HTTP 200, kutubxonada 3 video: asl video va 2 texnik sinov nusxasi.
- PDF.js worker/wasm 200 va to‘g‘ri MIME. Worker Next minifierdan o‘tkazilmaydi, o‘rnatilgan versiya bilan birga statik tayyorlanadi.
- Private fayllar uchun nginx ticket query’ni access logga yozmaydi; kurs staff upload yo‘li 32 MB, backend fayl limiti 30 MB.
- Private media arxivi alohida katalogga tiklandi; o‘zimizning 64 baytli marker hash’i mos. Marker app katalogidan olib tashlandi; haqiqiy private kontent hali yo‘q.
- Backend/frontend/nginx/PostgreSQL active, app restart soni 0. Push o‘chiq; single session yoqilgan.

## Zaxiralar va qaytish

Promotion oldidagi himoyalangan zaxira:

`/var/backups/vocabjp/course-promotion-20261016T045511384Z/`

Unda `before-course.dump`, oldingi `.env`, nginx va mavjud bo‘lgan systemd override nusxalari bor. Asl app manbalari va dist saqlangan. Har kuni ishlaydigan backup skriptga private media ham qo‘shildi.

Promotion skriptida health tekshiruvi yiqilsa eski env/nginx/drop-in tiklanadi va xizmatlar qayta boshlanadi. DB avtomatik eski dump ustiga qaytarilmaydi: bu yangi o‘quvchi yozuvlarini yo‘qotishi mumkin. Migratsiyalar qo‘shimcha jadval/ustunlardan iborat; code rollback paytida ular saqlanadi.

Keyingi deploy yoki rollbackda avval eng yangi DB/media zaxirasini oling. Nginx `-t` va xizmat health’ini tasdiqlang. Kurs nashr rollback’i PC paneldagi kontent versiyalari uchun alohida tranzaksion amal; u dastur code rollback’i emas.

## Qayta bajariladigan vositalar

- `scripts/course-production-preflight.cjs` — readonly konfiguratsiya/migration holati.
- `scripts/course-production-backup-smoke.cjs` — aniq opt-in, yangi dump va alohida restore.
- `scripts/course-production-migration-rehearsal.cjs` — faqat restore bazada migrate deploy.
- `scripts/course-release-prepare.cjs` — alohida source/build/canary. Mavjud test nusxasiga bog‘langan; primary’ga ishlamaydi.
- `scripts/course-release-promote.cjs` — aniq opt-in, yangi backup, migrate, bootstrap, reversible service switch va live tekshiruv.
- `scripts/course-production-verify.cjs` — readonly API/DB/provider va alohida private media restore marker sinovi.

Oxirgi hisobotlar: `artifacts/course-platform/production/`. Kalitlar va signed media havolalari hisobotlarga yozilmaydi.

## Ochiq qabul bandlari

Bunny HTTPS webhook 2026-10-16 kuni dashboard’da saqlandi; texnik video READY 4 soniya va 9 callback 200. Android standalone preview APK ham FINISHED. Ochiq bandlar: native qurilmalardagi ijro/capture/push, haqiqiy N5 kontenti va 20 kishilik pilot. Telefonni hozir ulash imkoni yo‘qligi foydalanuvchi tomonidan tasdiqlandi. Haqiqiy kontent tayyor bo‘lmaguncha kurs nashr qilinmaydi.

## Billing monitor — 2026-10-16

Foydalanuvchi umumiy hisob kalitini serverga ulashga alohida rozilik berdi. Kalit `/etc/vocabjp/bunny-billing.env` da root:root, 0600; asosiy backend `.env`iga qo‘shilmadi. Vaqtinchalik lokal nusxa olib tashlangan. Mobil/cloud buildga kirmagan.

`edujp-bunny-budget.timer` har 5 daqiqada `edujp-bunny-budget.service`ni boshlaydi. Xizmat alohida `edujp-billing` Unix foydalanuvchisi bilan ishlaydi, faqat GET `https://api.bunny.net/billing` yuboradi. Fayl tizimida faqat `/var/lib/edujp-billing` yozishga ochiq. Hech qanday to‘lov, email, auto-recharge yoki playback bloklash qilmaydi.

Sanitizatsiya qilingan status: `/var/lib/edujp-billing/status.json`, 0640, `edujp-billing:vocabjp`. Unda faqat raqamlar, tekshiruv vaqti va $15/$20 threshold yozuvlari bor. Karta/invoice/manzil/key saqlanmaydi. Shu holat daily backup’ga kiritilgan; hisob kaliti ushbu backup’ga qo‘shilmagan.

Kurs API `/api/courses/staff/billing` faqat ADMIN + course OWNERga ochiq. PC panelda ham faqat OWNER kartani ko‘radi. 20 ta haqiqiy DB testi ichida ruxsatsiz 401, worker/student 403, owner natijasi, stale/unsafe file tekshiruvi bor. Monitor uchun 6 test: nonnumeric/negative/missing charge, ikki chegara, bir oyda dedupe, oy almashishi, kupon sarfi, provider xatosida oldingi qiymatni saqlash va sensitive payment maydonlarini tashlamaslik.

Haqiqiy billing GET 200, `ThisMonthCharges=0`. Bu provider hisoblagan oy xarajati, trial kredit qoldig‘i emas. Dashboard’dagi $20 trial krediti va 13 kunlik muddat alohida; trial summasini legacy billing kuponi bilan almashtirmadik. Canary owner HTTP 200 va live owner xizmat o‘qishi READY, public auth gate 401; timer active. Yuqori haqiqiy sarf yoki real tashqi email jo‘natish sinovi qilinmagan; threshold xatti-harakati sintetik testlarda tekshirildi.
