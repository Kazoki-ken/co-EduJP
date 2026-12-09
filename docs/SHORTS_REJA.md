# Darslar: Shorts, videolar va podkastlar — reja

Ilova markazidagi **Darslar** tabi: tepada `🔒 Video kurs | Shorts`, banner,
qiyinlik (Oson / O'rtacha / Qiyin), Shorts javoni va YouTube'dagidek videolar
ro'yxati. Dizayn: artifact kanvasi (Entry, «2 · Shorts lentasi», Word, Long,
Admin*).

## Kelishilgan qarorlar (2026-12-06)

| Masala | Qaror |
| --- | --- |
| Video manbasi | **Faqat YouTube havolasi.** O'zimiz video yuklamaymiz va saqlamaymiz (R2, Bunny, ffmpeg yo'q). Podkast ham YouTube'dagi video sifatida. |
| Pleyer | YouTube IFrame pleyeri **orqada** ishlaydi; ustida o'z dizaynimiz: subtitr, so'zlar, tugmalar («2 · Shorts lentasi» dizayni). |
| Subtitr | Admin kiritadi. YouTube'da transkript bo'lsa — admin uni **«Transkriptni ko'rsatish»** oynasidan nusxalaydi va Claude (Claude Code desktop, `video-paket` skill) to'g'rilaydi. Server YouTube'dan subtitr/audio olmaydi. |
| AI | Claude Code desktop'da, `.claude/skills/video-paket`. API kaliti va qo'shimcha xarajat yo'q. |
| So'zlar | Paketda so'z lug'at shakli + o'qilishi bilan beriladi; server bog'laydi. Lug'atda yo'q so'z — to'liq karta bilan **nomzod**, admin tasdiqlagach lug'atga kiradi. Mavjud kartalar hech qachon qayta yozilmaydi. |
| Saqlash | Faqat qo'shadi (toggle emas). «Hammasini qo'shish» — butun video yoki bir qismi. «Videodan so'zlar» — Lug'atlarim ichida. |
| Qiyinlik | `EASY / MEDIUM / HARD`. So'zning o'z JLPT darajasi kartada qoladi. |

### YouTube qoidalari — ongli tanlov

YouTube API qoidalari pleyer ustiga faqat boshqaruv tugmalari (play, pauza,
ovoz, to'liq ekran) qo'yishga ruxsat beradi, pleyer ko'rinishini o'zgartirish va
standart funksiyalarni yopishni taqiqlaydi. Subtitr va so'zlarni video ustiga
qo'yish shu qoidalarga to'liq mos emas — egasi bu xavfni bilgan holda dizaynni
tanladi. Xavfni kamaytirish uchun:

- YouTube logotipi va reklamasiga tegmaymiz, ularni yopmaymiz; pleyer ≥ 200×200.
- Har videoda kanal nomi va **«YouTube'da ochish»** tugmasi.
- Embed o'chirilgan videolar tungi tekshiruvda avtomatik yashiriladi.
- Kanal egasi so'rasa — admin paneldan bir bosishda olib tashlanadi.
- Ilova ichidagi pleyer to'g'ri `origin`/referer bilan yuklanadi (aks holda
  YouTube «pleyer sozlamasi xatosi» beradi).

## Ish oqimi (admin)

1. Admin YouTube havolasini va transkriptni Claude Code'ga beradi (`/video-paket`).
2. Claude `data/videos/<nom>.json` video faylini (2-versiya,
   `.claude/skills/video-paket/example.json` shaklida) yozadi va
   `apps/backend/scripts/check-video-file.ts` bilan tekshiradi. Faylda baza
   id'lari va lug'at kartalari yo'q: har bir so'z `word` + `reading` + qisqa
   `meaning` bilan, gap to'liq bo'laklarga ajratilgan (yuklamalar
   `grammar: true`, ismlar `note`).
3. Admin → **Claude paketi**: fayl tashlanadi → **hisobot** (hech narsa
   yozilmaydi): xatolar joyi bilan, bazaga ulanadigan va yangi so'zlar.
4. «Yuklash» → video DRAFT. Bazadagi so'zlar ulanadi, yo'qlari **Yangi
   so'zlar**ga nomzod bo'lib tushadi. Shu video qayta yuklansa qoralamasi
   yangilanadi (nashr qilingani — admin tasdig'i bilan).
5. Muharrir: subtitr, so'z vaqtlari («Vaqtni belgilash»), savollar.
6. Yangi so'zlar kartasi to'ldirilib tasdiqlanadi — so'z hamma videolarga o'zi ulanadi.
7. Nashr faqat qo'lda: hamma gap tarjima qilingan va tasdiqlanmagan so'z qolmagan bo'lsa.
   Qoralamani o'chirish — import'ni to'liq bekor qilish (nomzodlari bilan).

## Backend (`apps/backend/src/shorts/`)

| Fayl | Vazifa |
| --- | --- |
| `policy.ts` | Sof qoidalar: YouTube ID, gaplar, so'z o'rni, savollar (testlar bilan) |
| `service.ts` | Lenta, video, progress, admin CRUD, nashr |
| `words.ts` | Karta sxemasi, faqat-qo'shish saqlash, holatlar, nomzodlarni ko'rib chiqish, lug'at ro'yxati |
| `import.ts` | Paket: reja / yozish |
| `banners.ts` | Darslar banneri |
| `routes.ts` | `/api/shorts/*`, `/api/admin/shorts/*` |
| `jobs/shortsCheck.job.ts` | Tungi embed tekshiruvi |

Migratsiya: `prisma/migrations/20261206120000_darslar_videos`.

## Keyingi bosqichlar

- [x] Backend: sxema, migratsiya, API, paket importi, nomzodlar, bannerlar, testlar
- [x] `video-paket` skill va oflayn tekshiruv skripti
- [x] Admin panel: Videolar ro'yxati + bannerlar, muharrir, Yangi so'zlar, Claude paketi
- [x] Mobil: Darslar tabi (Entry), Shorts lentasi, so'z kartasi, savollar, uzun video, «Videodan so'zlar» (tsc toza; telefonda hali sinalmagan)
- [ ] «Gapirib ko'r» (nutq mashqi): expo-speech-recognition + dev build kerak — egasining ruxsati bilan
- [ ] Mahalliy PostgreSQL'da to'liq sinov (o'rnatish egasining ruxsati bilan)
- [ ] Beta: 20–30 short, 5–10 uzun video
