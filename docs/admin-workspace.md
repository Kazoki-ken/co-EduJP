# EduJP boshqaruv markazi

Asosiy administrator sahifasi: `/admin`. Barcha avvalgi `/admin/*` manzillar saqlangan. Admin sahifalari o‘quvchi ilovasining menyusi, yuqori paneli va pastki navigatsiyasidan mustaqil ochiladi.

## Kirish

- Mavjud administrator hisobi bilan email va parol orqali kiring.
- Shu brauzerda admin hisobi ochiq bo‘lsa, qayta kirish talab qilinmaydi.
- Oddiy foydalanuvchiga huquq yetishmasligi ko‘rsatiladi; boshqa hisobga o‘tish mumkin.
- Sessiya tugaganda admin kirish oynasi joriy sahifada ochiladi. Qayta kirilganda shu bo‘lim davom etadi.
- API avvalgidek `authenticate` va `requireAdmin` orqali tekshiriladi. Yangi frontend hech qanday admin huquqi bermaydi.

## Ishlash

- Bosh sahifa: haqiqiy API statistikasi, hafta faolligi, ligalar, yangi foydalanuvchilar va tezkor amallar.
- Yon menyu: asosiy boshqaruv, o‘quv materiallari va tizim bo‘limlari.
- “AI boshqaruvi” ostidagi “Hisobot va individual limitlar” bandi `/admin/ai/reports` sahifasini ochadi. Foydalanish va TTS statistikasi, foydalanuvchi qidiruvi va individual token limitlari shu sahifada; `/admin/ai` umumiy AI sozlamalariga ajratilgan.
- `Ctrl/Cmd + K`: bo‘lim yoki foydalanuvchi qidiruviga fokus. Enter ism/email bo‘yicha foydalanuvchilarni qidiradi.
- Foydalanuvchilar: qidiruv, rol filtri, sahifalash va **joriy sahifa** uchun CSV eksport. Filtr o‘zgarsa, birinchi sahifaga qaytiladi; oldingi so‘rov bekor qilinadi.
- Foydalanuvchi ismi: yon kartada hisob, oxirgi kirish, faollik va GIF ruxsatlari tarixi. Premium amali avvalgi muddat/to‘lovlar tarixini ochadi.
- GIF ruxsatini bekor qilish: mavjud GIF avatar va fon olib tashlanishi haqida ogohlantirish va alohida tasdiq.
- To‘lovlar: `/admin/payments` faqat ko‘rib chiqish kutilayotgan so‘rovlarni ko‘rsatadi. Tasdiqlash yoki rad etishdan oldin qaror oynasi ochiladi. Chek Telegram bot orqali tekshiriladi.
- Telefon: yon menyu tugma orqali ochiladi, Escape bilan yopiladi; jadvallar o‘z konteynerida gorizontal aylantiriladi.

## Ishga tushirish

Odatdagi backend va frontend jarayonlarini ishga tushiring, keyin frontend domenining `/admin` manzilini oching. Alohida backend, yangi baza migratsiyasi yoki yangi admin hisobi kerak emas.

## Production

2026-10-17 kuni yangi panel [edujp.uz/admin](https://edujp.uz/admin) manziliga chiqarildi. Frontend ishlayotgan server versiyasi asosida alohida release sifatida yig‘ildi; backend va baza o‘zgartirilmadi.

- Faol frontend: `/var/www/vocabjp/.admin-releases/admin-20261016T203010387Z/apps/frontend`.
- Avvalgi frontend release saqlangan. Qaytarish ma’lumotlari yangi release ichidagi `previous-service.json` faylida.
- Deploy yozuvi: `artifacts/admin-workspace/deployment.json`; deploy vositasi: `scripts/deploy-admin-workspace.cjs`.
- Yangi release vaqtinchalik portda tekshirildi, keyin frontend servisi almashtirildi. Asosiy sayt, admin sahifalari, kurslar, AI sahifasi, API health va kirishsiz admin so‘rovlariga `401` javobi tekshirildi.
- Keyingi deploy uchun frontend manzilini eski bazaviy papkadan emas, `systemctl show vocabjp-frontend --property=WorkingDirectory --value` orqali aniqlang.

2026-10-17 kuni AI hisoboti va individual limitlar alohida `/admin/ai/reports` sahifasiga ko‘chirildi va chap menyudagi AI bo‘limi ostiga joylandi. Ushbu yangilanishning deploy yozuvi `artifacts/admin-workspace/deployment-ai-reports.json` faylida.
