# EduJP — Video Shorts bo'limi: ish rejasi (beta)

2026-12-05. Maketlar: [kanvas](https://claude.ai/artifact/H5r5tEptzeob2e8mhwaQFa). Sinov sahifasi: [`prototypes/shorts-lab`](../prototypes/shorts-lab/README.md).

## Qaror (beta uchun)

| Savol | Qaror |
| --- | --- |
| Video qayerda turadi | **Bunny'siz.** Boshqalarning videolari — YouTube embed. O'zimiz suratga olganlar — Cloudflare R2 (HLS, 10 GB gacha bepul). Bunny keyin Premium uchun qolishi mumkin. |
| Pleyer | YouTube → `react-native-webview` ichida rasmiy IFrame API. R2 → mavjud `expo-video` (`contentType: 'hls'`). |
| Subtitr joyi | YouTube'da faqat video **ostida** (pleyer ustiga hech narsa qo'yilmaydi). R2'da video ustida ham bo'lishi mumkin. |
| Video shakli | Ikkalasi: vertikal short (9:16) va uzun video (16:9). |
| Ilovadagi kirish joyi | «Darslar» tabining tepasida `Video kurs \| Shorts` almashtirgichi. Pastki menyuga 6-tab qo'shilmaydi. |
| Bazada | `provider: 'youtube' \| 'r2' \| 'bunny'` + `externalId`. Subtitr, so'z, test va gapirish qismi manbaga bog'liq emas. |

**Anime haqida:** anime yoki qo'shiq kliplarini R2'ga yuklamaymiz (mualliflik huquqi). Faqat rasmiy kanallardagi, embed ruxsat etilgan videolarni YouTube orqali qo'yish mumkin. Qo'shiq matnini to'liq tarjima qilish alohida huquqiy masala — beta'da suhbat va ta'limiy videolar bilan boshlaymiz.

## Admin oqimi: video va subtitr qanday kiritiladi

| | O'z videomiz (R2) | YouTube |
| --- | --- | --- |
| Video | Admin faylni o'zi yuklaydi. Beta'da: kompyuterda ffmpeg bilan HLS ga aylantirib, R2'ga yuklash (`prototypes/shorts-lab/README.md`). Keyin: admin paneldan to'g'ridan-to'g'ri yuklash (server R2 uchun imzolangan havola beradi). | Yuklash yo'q: admin faqat havolani qo'yadi. Server o'zi tekshiradi (embed ruxsati, kanal nomi, rasm) — **avtomatik**. Kerak bo'lsa boshlanish/tugash soniyasi. |
| Subtitr | Admin kiritadi. | Admin kiritadi. Boshqalarning YouTube subtitrlarini rasmiy yo'l bilan olib bo'lmaydi (faqat video egasi yuklab oladi), audio'ni yuklab olish ham qoidaga zid. |
| Subtitrni tezlashtirish | `.srt` / `.vtt` faylni import qilish; pleyerda «Vaqtni belgilash» tugmasi (gap boshlanganda bosiladi); furigana va romaji brauzerda lug'at asosida (kuromoji) avtomatik to'ldiriladi, admin faqat tuzatadi. O'zbekcha tarjimani admin yozadi. | Xuddi shunday. Keyinroq ixtiyoriy: o'z videolarimiz uchun serverda bepul Whisper (whisper.cpp) bilan yaponcha matnni avtomatik chiqarish. |
| So'zlar | Gapdagi so'zni belgilab, `Word` bazasidan qidirib bog'lash; bazada yo'q bo'lsa qo'shish. | Xuddi shunday. |
| Nashr | «Nashr qilish» — kamida 1 gap bo'lishi va video ochilishi tekshiriladi. | Xuddi shunday + YouTube qayta tekshiriladi. Har kecha 04:10 da avtomatik tekshiruv; video yopilsa lentadan yashiriladi, qayta ochilsa qaytadi. |

## Gapirishni tekshirish: telefonning o'zida, AI API'siz

Kutubxona: [`expo-speech-recognition`](https://github.com/jamsch/expo-speech-recognition) `57.1.x` (Expo 57 uchun). Expo Go'da ishlamaydi, development build kerak (`expo-dev-client` loyihada bor).

1. Foydalanuvchi gapni aytadi → `start({ lang: 'ja-JP', requiresOnDeviceRecognition, maxAlternatives: 3 })`.
   - **iOS:** Apple'ning qurilmadagi nutq tizimi (yapon tili qurilmada ishlaydi). Internet va server kerak emas.
   - **Android:** yapon modeli o'rnatilgan bo'lsa qurilmada (`getSupportedLocales()`, kerak bo'lsa `androidTriggerOfflineModelDownload({ locale: 'ja-JP' })`). Model bo'lmasa telefonning Google nutq xizmati ishlatiladi — bu ham bizga bepul, bizning serverimiz yoki API kalitimiz ishtirok etmaydi.
2. Natijani gap bilan solishtirish (telefonda, oddiy kod):
   - ikkala matn ham normallashtiriladi: tinish belgilari olib tashlanadi, katakana → hiragana, to'liq kenglikdagi belgilar oddiyga;
   - aniqlangan har bir variant gapning **yozilishi** (`jp`, kanji bilan) va **o'qilishi** (`kana`) bilan solishtiriladi; eng yaqini olinadi;
   - ball = harflar bo'yicha o'xshashlik (Levenshtein) × 100; mos kelmagan bo'g'inlar sariq rangda ko'rsatiladi.
3. `recordingOptions.persist` yoqilsa, foydalanuvchi o'z ovozini qayta eshita oladi.
4. Ball serverga faqat statistika uchun yuboriladi (`POST /api/shorts/:id/speak`), liga va mukofotlarga ta'sir qilmaydi — chunki u telefonda hisoblanadi.

Cheklov: bu «tizim sizni tushundimi» degan tekshiruv, aksent yoki ohang (pitch) bahosi emas. Beta uchun yetarli.

## Domen (ahost) va R2

`edujp.uz` ahost'da. R2 bucket'ga o'z subdomenini (`video.edujp.uz`) ulash uchun domen DNS'ini butunlay Cloudflare'ga ko'chirish kerak — bu butun saytga ta'sir qiladi, shuning uchun beta'da qilmaymiz.

Beta'da DNS'ga tegmaymiz:
- R2 oldiga bepul **Cloudflare Worker** qo'yiladi: `https://edujp-video.<hisob>.workers.dev/shorts/<papka>/index.m3u8`. Bepul tarif: kuniga 100 000 so'rov (bitta short ko'rish ≈ 6 so'rov ≈ kuniga ~16 000 ko'rish).
- Worker keyinchalik Premium videolar uchun token tekshiruvini ham bajaradi.
- Serverda `SHORTS_HLS_BASE` shu manzilga sozlanadi.

Keyin, kerak bo'lsa: ahost panelida `edujp.uz` nameserver'larini Cloudflare'ga almashtirib, `video.edujp.uz` ulanadi (avval barcha DNS yozuvlari Cloudflare'ga ko'chiriladi).

## Mavjud koddan foydalanamiz

| Kerak | Loyihada bor |
| --- | --- |
| So'zni lug'atga qo'shish | `POST /api/words/:id/save` (`vocabulary.routes.ts`), `Word`, `SavedWord` |
| So'z talaffuzi | `GET /api/tts` (`utility.routes.ts`), mobil `src/lib/pronunciation.ts` |
| Ovoz yozish | `expo-audio` `useAudioRecorder` — `src/lib/use-sensei-call.ts` dagi kabi, mikrofon ruxsati bor |
| Ovozni baholash | AI API kerak emas: telefonning o'z nutqni aniqlash tizimi (`expo-speech-recognition`, quyida) |
| HLS pleyer | `src/components/course-video-player.tsx` (native), `.web.tsx` (hls.js) |
| Auth / Premium | `middleware/auth.middleware.ts`, `admin.middleware.ts`, `premium.middleware.ts` |
| Admin panel | `apps/frontend/app/admin/*` (Next.js) |
| Animatsiya | `react-native-reanimated` 4, `expo-haptics`, `react-native-svg`, `useReducedMotion` (`island-tab-bar.tsx`) |

## Bosqichlar

### 0. O'rganish va tayyorgarlik

- [ ] `prototypes/shorts-lab` ni ishga tushirib, YouTube va HLS ikkala rejimini sinash.
- [ ] Cloudflare hisobi → R2 bucket `edujp-videos` → `video.edujp.uz` domeni (egasi o'zi qiladi; kalitlar faqat `.env` da).
- [ ] Bitta videoni ffmpeg bilan HLS ga aylantirib, R2'dan telefonda ochib ko'rish.
- [ ] Beta uchun 20–30 ta video ro'yxati: YouTube havolalari (embed ruxsatini tekshirib) va o'zimiz suratga oladiganlar.

**Tayyor bo'ldi deganda:** ikkala manba telefonda ochiladi, kontent ro'yxati bor.

### 1. Backend: modellar va API

Prisma modellari (`apps/backend/prisma/schema.prisma`):

```prisma
model ShortVideo {
  id          String   @id @default(cuid())
  provider    String   // youtube | r2 | bunny
  externalId  String   @map("external_id")   // YouTube ID yoki R2 dagi papka
  format      String   // vertical | wide
  title       String
  jlptLevel   String?  @map("jlpt_level")
  topic       String?
  startSec    Int?     @map("start_sec")     // YouTube: uzun videodan bo'lak
  endSec      Int?     @map("end_sec")
  durationSec Int      @map("duration_sec")
  channelName String?  @map("channel_name")  // manba ko'rsatish uchun
  status      String   @default("draft")     // draft | published | broken
  checkedAt   DateTime? @map("checked_at")
  publishedAt DateTime? @map("published_at")
  lines       ShortLine[]
  // ...
}
model ShortLine     { id, shortId, idx, startMs, endMs, jp, furigana Json?, romaji, uz, shadowing Boolean }
model ShortLineWord { lineId, wordId -> Word, surface, charStart, charEnd }
model ShortQuestion { shortId, prompt, choices Json, correctIdx }
model ShortProgress { userId, shortId, watchedMs, completed, liked, saved, updatedAt }  // @@id([userId, shortId])
model ShortSpeakAttempt { userId, lineId, score, createdAt }
```

API (`apps/backend/src/shorts/routes.ts`, `app.ts` da `/api/shorts`):

| So'rov | Vazifa |
| --- | --- |
| `GET /api/shorts/feed?format=&level=&page=&limit=` | Lenta: tugatilmaganlar oldin, yangilari oldin. Vertikal shortslar subtitrlari bilan keladi |
| `GET /api/shorts/saved` | Saqlanganlar |
| `GET /api/shorts/:id` | Video + subtitrlar + so'zlar + savol |
| `POST /api/shorts/:id/progress` | `{ watchedMs, completed? }` — eng uzoq joy saqlanadi, 90% = tugatilgan |
| `POST /api/shorts/:id/reaction` | `{ liked?, saved? }` |
| `POST /api/shorts/:id/speak` | `{ score }` — telefonda hisoblangan eng yaxshi ball (faqat statistika) |

Admin API (`/api/admin/shorts`, faqat ADMIN):

| So'rov | Vazifa |
| --- | --- |
| `GET /` , `GET /:id` | Ro'yxat (holat bo'yicha) va to'liq ma'lumot |
| `POST /youtube-check` `{ source }` | Havoladan ID, embed ruxsati, sarlavha, kanal, rasm |
| `POST /`, `PUT /:id` | Yaratish / to'liq almashtirish (metama'lumot, gaplar, so'zlar, savol) — bitta tranzaksiyada |
| `POST /:id/publish`, `/unpublish`, `DELETE /:id` | Nashr, qoralamaga qaytarish, o'chirish |

YouTube tekshiruvi: `https://www.youtube.com/oembed?url=...` (kalit kerak emas). 401/403 → yopiq yoki embed taqiqlangan, 404 → topilmadi. Yosh cheklovini oEmbed ko'rsatmaydi — bunday video pleyerda 150-xato beradi, admin uni olib tashlaydi.

- [x] Migratsiya + modellar — `prisma/schema.prisma`, `migrations/20261205090000_video_shorts`
- [x] Foydalanuvchi API — `src/shorts/{policy,service,routes}.ts`
- [x] Admin API + YouTube tekshiruvi + kechki cron — `src/shorts/youtube.ts`, `src/jobs/shortsCheck.job.ts`
- [x] Unit testlar — `src/shorts/policy.test.ts`
- [x] Testlar, `prisma generate`, `tsc`: hammasi o'tdi (backend 306 test). Shorts migratsiyasi eski sxema ustiga qo'llanib, `schema.prisma` bilan farqsiz chiqdi.
- [ ] Eski muammo (shorts'ga aloqasiz): `20260806200000_performance_indexes` toza bazada `saved_topics` yo'qligi sababli to'xtaydi, lokal baza `db push` bilan tayyorlandi (docs/windows-setup.md)
- [x] Seed: 3 ta short + 1 uzun video — `prisma/seed-shorts-demo.ts` (faqat localhost; videolar haqiqiy, subtitrlar namunaviy matn, video bilan sinxron emas)

**Tayyor bo'ldi deganda:** seed qilingan 3 ta short API orqali to'liq qaytadi, testlar o'tadi.

### 2. Mobil ilova (Expo)

Yangi fayllar (`apps/expo-preview/src`):

| Fayl | Vazifa |
| --- | --- |
| `lib/shorts-api.ts` | API chaqiruvlari va turlar |
| `lib/use-subtitle-sync.ts` | Joriy vaqtdan joriy gapni topish (ikkala pleyer uchun bitta) |
| `components/shorts/youtube-player.tsx` | WebView + IFrame API; `postMessage` orqali vaqt, `seekTo`, `setPlaybackRate` |
| `components/shorts/hls-player.tsx` | `expo-video` asosida |
| `components/shorts/subtitle-view.tsx` | Furigana, romaji, tarjima; so'zni bosish |
| `components/shorts/word-sheet.tsx` | So'z kartochkasi → `POST /api/words/:id/save`, talaffuz |
| `app/shorts/index.tsx` | Vertikal lenta (`FlatList`, `pagingEnabled`) |
| `app/shorts/[id].tsx` | Uzun video: pleyer + subtitr ro'yxati + yotiq rejim |
| `app/(tabs)/lessons.tsx` | `Video kurs \| Shorts` almashtirgichi |

Muhim qoidalar:
- Lentada bir vaqtda faqat **bitta** pleyer ishlaydi; surilganda keyingi video yuklanadi (`loadVideoById` yoki `replace`).
- YouTube pleyeri ustiga hech qanday element qo'yilmaydi; surish imo-ishorasi pleyerdan pastdagi qismda ushlanadi.
- So'z kartochkasi ochilganda YouTube pleyeri kichrayadi (220 px), video ustini yopmaydi. Minimal o'lcham 200×200.
- Fondan chiqqanda yoki boshqa ekranga o'tganda video to'xtaydi (`useFocusEffect`).

- [x] API qatlami va subtitr sinxroni — `src/lib/shorts-api.ts`, `src/lib/shorts-model.ts` (+ `scripts/shorts-model.test.cjs`, 7 test)
- [x] YouTube va HLS pleyerlari — `components/shorts/{youtube,hls}-player(.web).tsx`, bufer holati pauza deb hisoblanmaydi
- [x] Vertikal lenta — `app/shorts/index.tsx` (sahifalab aylantirish, faqat ko‘rinayotgani o‘ynaydi, skeleton)
- [x] Uzun video ekrani — `app/shorts/[id].tsx` (16:9)
- [x] So‘z kartochkasi va lug‘atga qo‘shish — `components/shorts/word-sheet.tsx` (pleyer kichrayadi, belgi + haptik)
- [x] Darslar tabidan kirish — «Video shorts» banneri (kurs o‘chiq bo‘lsa ham ko‘rinadi)

**Tayyor bo'ldi deganda:** development build'da ikkala manba va ikkala shakl ishlaydi, so'z lug'atga tushadi; `npx expo lint` va `npx tsc --noEmit` toza.

### 3. Admin panel (web)

`apps/frontend/app/admin/shorts/` — ro'yxat va tahrirlash sahifasi (kanvasdagi «YT 4» va «6» maketlari):
- manba tanlash: YouTube havola yoki R2 papka nomi;
- YouTube uchun boshlanish/tugash vaqti va «Tekshirish»;
- subtitr jadvali: pleyerda «Vaqtni belgilash» (`getCurrentTime()`), yaponcha, romaji, o'zbekcha;
- so'zlarni `Word` bazasiga bog'lash (qidiruv), bazada yo'qini qo'shish;
- mini-test savoli; qoralama / nashr.

- [x] Ro‘yxat va tahrirlash — `/admin/shorts`, `/admin/shorts/[id]` (yangi: `/admin/shorts/new`)
- [x] Subtitr jadvali va vaqt belgilash — .srt/.vtt import, «Yangi gap shu yerdan», «← hozir», furigana `温[あたた]` (+ `apps/frontend/scripts/shorts-admin.test.cjs`, 4 test)
- [x] So‘zlarni bog‘lash — gapdagi shakl + lug‘atdan qidirish

### 4. Gapirish va mini-test

- [x] `expo-speech-recognition` 58.1.2 o‘rnatildi, `app.json` plagini va ruxsat matnlari. **Yangi development build kerak** (Expo Go’da «mavjud emas» deb chiqadi).
- [x] Normallashtirish va ball — `lib/shorts-model.ts` (`speechScore`, `heardMarks`) + testlar
- [x] Android: yapon modeli yo‘q bo‘lsa yuklab olish tugmasi (`lib/speech-recognizer.ts`)
- [x] «Gapirish» tabi: asl ovoz, mikrofon halqasi, ball, bo‘g‘inlar rangi (o‘z ovozini qayta eshitish — keyingi qadam)
- [x] Savol: har videoda «Savol» tabi (lentada har 5 tadan keyin alohida karta — keyingi qadam)

AI API ishlatilmaydi, shuning uchun limit va xarajat yo'q. Ball telefonda hisoblangani uchun liga XP'siga qo'shilmaydi.

### 5. Beta chiqarish

- [ ] 20–30 ta short va 5–10 ta uzun video admin orqali kiritiladi.
- [ ] EAS development build, ichki sinov (Android + iOS).
- [ ] Kuzatiladigan ko'rsatkichlar: kunlik ko'rishlar, oxirigacha ko'rish ulushi, lug'atga qo'shilgan so'zlar, gapirish urinishlari.
- [ ] Fikr-mulohazadan keyin ochiq beta.

## Animatsiyalar

Yangi kutubxona kerak emas: `react-native-reanimated`, `expo-haptics`, `react-native-svg` bor. Hammasi «harakatni kamaytirish» sozlamasini hurmat qiladi (`useReducedMotion`) — yoqilgan bo'lsa, animatsiya o'rniga darhol holat almashadi.

**Beta uchun majburiy:**

| Joy | Animatsiya | Davomiyligi |
| --- | --- | --- |
| Lenta surish | `FlatList` `pagingEnabled` — tizimning o'z snap harakati | tizim |
| Joriy gap | Yashil fon paydo bo'lishi; uzun videoda ro'yxat joriy gapga avtomatik suriladi | 150 ms |
| So'z kartochkasi | Pastdan chiqishi; YouTube'da pleyer balandligi 400 → 220 px silliq o'zgarishi | 240 ms |
| Lug'atga qo'shish | Tugmada belgi, qisqa xabar va haptic | 200 ms |
| Yozish (mikrofon) | Mikrofon atrofidagi halqa ovoz balandligiga qarab kattalashadi (metering) | jonli |
| Yuklanish | Rasm o'rnida xira skeleton | — |

**Keyin qo'shsa bo'ladi:**

| Joy | Animatsiya |
| --- | --- |
| Gapirish natijasi | Ball 0 → 82 sanaladi, halqa to'ladi (svg) |
| Yoqtirish | Yurak kattalashib-kichrayadi + haptic |
| Mini-test | To'g'ri javob yashil bo'ladi, noto'g'ri javob kichik silkinadi; «+15 XP» yuqoriga suzib chiqadi |
| Tulki-Sensei | Natijaga qarab kayfiyati o'zgaradigan rasm (mavjud `assets/ai` rasmlari) |

Lottie yoki og'ir animatsiyalar beta'da qo'shilmaydi.

## Egasidan kerak bo'ladigan narsalar

1. Cloudflare hisobi va R2 bucket (hisob, karta va kalitlarni faqat egasi kiritadi).
2. Beta kontent ro'yxati: YouTube havolalari va o'zimiz suratga oladigan videolar.
3. Bu kompyuterga Node.js, pnpm va PostgreSQL o'rnatishga ruxsat (testlar va migratsiya uchun).
