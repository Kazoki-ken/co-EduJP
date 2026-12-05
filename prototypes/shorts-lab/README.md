# Shorts sinov sahifasi (prototip)

Bu Expo ilovasining bir qismi emas. Bu mustaqil sahifa: ikkita video manbasi bitta subtitr tizimi bilan ishlashini tekshiradi.

| Manba | Pleyer | Subtitr qayerda |
| --- | --- | --- |
| YouTube | Rasmiy IFrame Player API | Faqat video **ostida**. YouTube qoidalari pleyer ustiga element qo'yishni taqiqlaydi |
| HLS (Cloudflare R2 va boshqalar) | `<video>` + hls.js | Video **ustida** ham, ostida ham |

Sahifada tekshiriladigan narsalar:
- subtitr video bilan sinxron yuradi;
- gapni bosganda video o'sha joyga o'tadi;
- «Takror» gapni qayta qo'yadi va gap oxirida to'xtaydi;
- tezlik 1x / 0.75x / 0.5x;
- vertikal va 16:9 shakllar;
- admin uchun «Vaqtni belgilash» tugmasi;
- subtitrlarni JSON ko'rinishida tahrirlash.

## Ishga tushirish

Node.js kerak emas. YouTube pleyeri `http://` manzilni talab qiladi, `file://` da ishlamaydi.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File prototypes/shorts-lab/serve.ps1
```

Keyin brauzerda `http://localhost:8765` ni oching.

## O'z videoni R2 ga qo'yish

### 1. Videoni HLS ga aylantirish (ffmpeg)

ffmpeg'ni rasmiy saytdan o'rnating: https://ffmpeg.org/download.html. Keyin video papkasida:

```powershell
mkdir out\konbini-01
ffmpeg -i konbini.mp4 -vf "scale=-2:1280" -c:v libx264 -crf 23 -preset veryfast -c:a aac -b:a 96k -hls_time 4 -hls_playlist_type vod -hls_segment_filename "out/konbini-01/seg_%03d.ts" out/konbini-01/index.m3u8
```

- `scale=-2:1280` — vertikal short uchun. 16:9 video uchun `scale=1280:-2` yozing.
- Natija: `index.m3u8` va 4 soniyalik `seg_000.ts`, `seg_001.ts`, … bo'laklar.
- Natijani R2'ga yuklashdan oldin ham sinab ko'rish mumkin: `out` papkasini `prototypes/shorts-lab/` ichiga ko'chiring va sahifadagi HLS maydoniga `http://localhost:8765/out/konbini-01/index.m3u8` yozing.

### 2. Cloudflare R2

1. Cloudflare hisobida **R2 → Create bucket** bosing, masalan `edujp-videos`. R2'ni yoqish uchun to'lov kartasi so'ralishi mumkin; bepul limitdan oshmasa pul yechilmaydi.
2. Bucket → **Settings → Public access**:
   - Sinov uchun **r2.dev** manzilini yoqing. Unda tezlik cheklovi bor, production uchun emas.
   - Ilova uchun **Custom domain** qo'shing, masalan `video.edujp.uz`. Buning uchun `edujp.uz` DNS'i Cloudflare'da bo'lishi kerak.
3. Bucket → **Settings → CORS policy**. Brauzer uchun kerak; native ilova CORS so'ramaydi:

```json
[{ "AllowedOrigins": ["https://edujp.uz", "http://localhost:8765"], "AllowedMethods": ["GET", "HEAD"], "AllowedHeaders": ["*"] }]
```

4. Papkani yuklash. Dashboard'da fayllarni sudrab tashlash mumkin; ko'p fayl uchun rclone qulayroq:
   - **R2 → Manage API tokens** dan «Object Read & Write» token yarating. Kalitlarni hech qayerga commit qilmang.
   - `rclone config` bilan `r2` nomli remote yarating: provider `Cloudflare`, endpoint `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`.
   - Yuklash:

```powershell
rclone copy out/konbini-01 r2:edujp-videos/shorts/konbini-01
```

5. Sahifadagi HLS maydoniga `https://video.edujp.uz/shorts/konbini-01/index.m3u8` (yoki r2.dev manzilini) yozing va «Ochish»ni bosing.

### Bepul limit (2026-12 holatiga, narxlarni qayta tekshiring)

Har oy bepul:
- 10 GB saqlash;
- 1 mln yozish so'rovi;
- 10 mln o'qish so'rovi;
- trafik (egress) uchun to'lov yo'q.

Taxminiy hisob:
- 18 soniyalik 720p short ≈ 3–4 MB, ya'ni 10 GB ≈ 2500+ short.
- Har bir ko'rish ≈ 1 ta playlist + ~5 ta bo'lak = ~6 ta o'qish so'rovi.

Manbalar:
- https://developers.cloudflare.com/r2/pricing
- https://blog.cloudflare.com/updated-tos/ — Cloudflare'da turgan video (R2/Stream) CDN orqali berilishiga ruxsat.

## YouTube cheklovlari

- Pleyer ustiga subtitr, tugma yoki boshqa element qo'yib bo'lmaydi.
- Reklama va YouTube belgisini yashirib bo'lmaydi.
- Video o'chirilsa, yopilsa yoki embed taqiqlansa, pleyer xato qaytaradi: 100, 101 yoki 150. Admin video qo'shayotganda va har kecha cron bilan tekshirish kerak.
- Vaqt hodisasi yo'q, shuning uchun `getCurrentTime()` har 200 ms da so'raladi.
- Qoidalar: https://developers.google.com/youtube/terms/required-minimum-functionality

## Ilovaga ko'chirish

| Bu sahifada | Expo ilovasida |
| --- | --- |
| YouTube | `react-native-webview` ichida IFrame API. Vaqt `postMessage` orqali uzatiladi |
| HLS | Mavjud `expo-video` (`contentType: 'hls'`). Web uchun hls.js, xuddi `course-video-player.web.tsx` dagidek |

Subtitr modeli (`start`, `end`, `jp`, `romaji`, `uz`) va sinxron mantiq ikkala manbada bir xil qoladi. Bazada `provider: 'youtube' | 'r2' | 'bunny'` va `externalId` saqlanadi.
