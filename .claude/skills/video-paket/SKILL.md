---
name: video-paket
description: Turn a YouTube link plus the user's own copy of that video (a file on this PC) into one Darslar video file (version 2 JSON — timed Japanese lines with inline furigana, romaji, Uzbek translation, every word as a tappable piece with dictionary form, reading and meaning, grammar words and notes, the time of every word from the audio, questions) ready to upload in the admin panel's "Claude paketi" page. Transcribes the video locally with faster-whisper; can also work from a pasted transcript. Use when the user gives a YouTube link with a video file or a transcript, asks to add a video, short or podcast to Darslar, or says /video-paket.
---

# Video fayli yasash

Foydalanuvchi **YouTube havolasini** va shu videoning **o'z kompyuteridagi
faylini** beradi (yoki fayl o'rniga vaqtli transkriptni). Sen videodan matnni
va har bir so'z aytilgan vaqtni chiqarasan, bitta JSON fayl yozasan, uni
tekshirasan va topshirasan. Foydalanuvchi faylni admin paneldagi **Darslar →
Claude paketi** sahifasiga tashlaydi. Shundan keyin:

- avval tekshiruv hisoboti ko'rinadi, bazaga hech narsa yozilmaydi;
- «Yuklash» bosilganda video **qoralama** bo'ladi;
- server har bir so'zni bazadan qidiradi: bori ulanadi, yo'g'i **Yangi
  so'zlar** bo'limiga tushadi va tasdiqlanganda videoga o'zi ulanadi;
- nashrni foydalanuvchi muharrirda qo'lda qiladi.

Namuna fayl: [example.json](example.json). Har doim shu shaklda yoz.

## Qat'iy qoidalar

- **YouTube'dan hech narsa yuklab olma**: audio, video, subtitr ham, norasmiy
  manzillar (timedtext va h.k.) ham. Faqat foydalanuvchi bergan fayl yoki
  matn ishlatiladi. Fayl ham, transkript ham bo'lmasa, birini so'ra: video
  faylning yo'lini yoki YouTube'dagi **«Transkriptni ko'rsatish»** oynasidan
  vaqtlari bilan nusxalangan matnni.
- **Vaqtni o'ylab topma.** Gap va so'z vaqtlari faqat Whisper chiqargan
  transkriptdan (`*.transcript.json`) yoki foydalanuvchi bergan matndan
  olinadi. So'z vaqtini qo'lda yozma: `align` buyrug'i qo'yadi.
- **Video faylni repoga qo'yma va nusxalama.** U foydalanuvchining joyida
  qoladi; repoga faqat `.json` fayllar yoziladi.
- **Bazaga tegma.** Server, SSH, `DATABASE_URL` kerak emas. So'zlarni bazaga
  ulash serverning ishi; lug'at kartasi yozma.
- Hech narsani foydalanuvchidan so'ramay o'rnatma (pip, winget). Yetishmasa,
  nima kerakligini va buyrug'ini ayt.
- Qo'shiq matnini to'liq tarjima qilma (mualliflik huquqi). Suhbat, ta'limiy
  video, podkast — mumkin.

## Kerakli ma'lumot

1. YouTube havolasi (ilova videoni shu havola orqali qo'yadi).
2. **Shu videoning fayli** (mp4, webm, m4a…) — kompyuterdagi yo'li yoki chatga
   tashlangan fayl. Fayl YouTube'dagi videoning faqat bir qismi bo'lsa, qaysi
   soniyadan boshlanishini so'ra (`--offset`). Fayl o'rniga vaqtli transkript
   ham bo'ladi, lekin unda so'z vaqtlari chiqmaydi.
3. Sarlavha, format, qiyinlik, bo'lim. Berilmasa o'zing tanla va har birining
   sababini bir gapda ayt.
4. Ixtiyoriy: uzun videoning qaysi bo'lagi kerakligi (`clip`).

Boshqa narsani so'rama.

## Fayl tuzilmasi

### `video`

| Maydon | Qiymat |
|---|---|
| `youtube` | Havola (shorts, watch, youtu.be) |
| `title` | O'zbekcha sarlavha |
| `format` | `short` (9:16, `/shorts/` havola) yoki `video` (16:9, podkast ham) |
| `difficulty` | `oson`, `o'rtacha` yoki `qiyin` |
| `category` | `anime`, `musiqa`, `ovqat`, `sayohat`, `kundalik` yoki `null` |
| `clip` | Uzun videoning bo'lagi: `"1:20 - 2:05"`. Butun video bo'lsa `null` |

### `lines` — gaplar

| Maydon | Qoida |
|---|---|
| `time` | `"0:02.8 - 0:06.2"` — videoning o'z vaqti (clip bo'lsa ham). Gaplar ketma-ket, ustma-ust tushmaydi. Transkriptda faqat boshlanish bo'lsa, tugash = keyingi gap boshlanishi |
| `jp` | To'g'rilangan yaponcha matn. **Har bir kanjidan keyin o'qilishi kvadrat qavsda**: `私[わたし]の名前[なまえ]`, `来[き]ました`, `少々[しょうしょう]`. Kana shundan avtomatik chiqadi |
| `romaji` | Hepburn: `ō`, `ū`, `shi`, `tsu`, `ji`. Yuklamalar o'qilishicha: は → `wa`, へ → `e`, を → `o` |
| `uz` | Tabiiy o'zbekcha (lotin), so'zma-so'z emas. Apostrof: `o‘`, `g‘`, `’` |
| `grammar` | Ixtiyoriy: gapdagi muhim qolip — `"〜てください — muloyim iltimos"` |
| `words` | Bo'laklar — pastda |

Bitta gap ≈ 1–8 soniya, ekranda 2 qatordan oshmasin; uzunini vergul joyidan
bo'l. Hamma gap «Gapirib ko'r»ga chiqadi.

### `words` — gapdagi bo'laklar

**Gapdagi har bir so'z bo'lak bo'ladi**: o'quvchi gapning istalgan so'zini
bosa oladi. Qoidalar:

- Bo'laklar **gapdagi tartibda** yoziladi va gapni **to'liq qoplaydi**
  (tinish belgilaridan tashqari). Qolib ketgan harf bo'lsa, server xato
  beradi.
- `text` — gapda **aynan** qanday yozilgan bo'lsa, furiganasiz: `来ました`.
- Har bir bo'lak **uch turdan biri**:

| Tur | Yozilishi | Qachon |
|---|---|---|
| Lug'at so'zi | `"word": "来る", "reading": "くる", "meaning": "kelmoq"` | Ot, fe'l, sifat, ravish, ibora, olmosh, son |
| Grammatika | `"grammar": true` | Yuklama va qo'shimchalar (ro'yxat pastda) — izohni server qo'yadi |
| Izoh | `"note": "ism — Said"` | Ismlar, joy nomlari, tovushlar va ro'yxatda yo'q grammatika |

Lug'at so'zi:

- `word` — **lug'at shakli**: fe'l `-u` shaklda (`行く`, `食べる`), sifat
  `-i` shaklda; `reading` — uning hiragana o'qilishi (katakana so'zda
  katakana ham bo'ladi).
- `meaning` — qisqa o'zbekcha ma'no, **har doim yoz**. Bazada so'z bo'lsa
  server uni e'tiborsiz qoldiradi; yo'q bo'lsa «Yangi so'zlar»ga shu ma'no
  bilan tushadi.
- `form` — so'z gapda o'zgargan bo'lsa: `"ました — muloyim o'tgan zamon"`,
  `"て-shakl"`, `"ない — inkor"`, `"ています — davomli"`.
- Fe'l qo'shimchalari bilan **bitta** bo'lak: `来ました`, `食べています`,
  `行きたい` → `word` lug'at shakli, `form` qo'shimchaning ma'nosi. Lekin
  `ください`, `です`, `か` alohida grammatika bo'lagi: `温めて` | `ください`.
- Turg'un iboralar bitta so'z: `よろしくお願いします`, `いらっしゃいませ`,
  `すみません`.
- Bir xil yozilib, har xil o'qiladigan so'zda (今日 きょう / こんにち) gapdagi
  ma'noga mos o'qilishni yoz.

Grammatika (`"grammar": true`) faqat shu bo'laklar uchun, qolganiga `note` yoz:

`は が を に で へ の も と か ね よ や から まで より です でした だ ます ました ません ください けど でも ので でしょう ましょう ませんか たい って`

Har bir bo'lakdagi `"time": "0:01.90 - 0:02.40"` — so'z aytilgan vaqt, gap
vaqti ichida. Uni `align` buyrug'i Whisper transkriptidan qo'yadi; o'zing
yozma.

### `questions` — savollar

- Short uchun 3–5 ta, uzun video uchun 10–20 ta (eng ko'pi 20).
- `question`, `options` (2–4 ta), `answer` — to'g'ri variantning **aynan
  matni**, `line` — savol qaysi gap haqida (1 dan sanaladi). Ilova savol
  ustida shu gapni qo'yadi.
- Turlarini aralashtir: so'z ma'nosi, gap tarjimasi, bo'sh joyni to'ldirish
  (`私の名前＿サイドです`), eshitib topish («Qaysi gapni eshitdingiz?»).
- Noto'g'ri variantlar ishonarli bo'lsin (qayerda / qachon / kim), bir xil
  variant ikki marta yozilmasin.

## Ish tartibi

Fayl yo'llari va buyruqlar **KitsuGOcode reposi ildizidan** (ichida `apps/`
va `data/` papkalari bor) hisoblanadi.

### 0. Tayyorgarlik

1. **Repo.** Hozirgi papka repo bo'lmasa, uni top (odatda ish stolida
   `KitsuGOcode`). Umuman yo'q bo'lsa, foydalanuvchidan so'rab
   `git clone https://github.com/Kazoki-ken/KitsuGOcode.git` qil (repo yopiq:
   kompyuterdagi git hisobi bilan ochiladi).
2. **Yangilash.** `git fetch` qil. Joriy branch orqada bo'lsa va
   `git status` toza bo'lsa — `git pull --ff-only`. O'zgartirilgan fayllar bor
   bo'lsa, hech narsani tortma va buni foydalanuvchiga bir gapda ayt.
3. **Asboblar.** `python -c "import faster_whisper"` va `ffmpeg -version`
   ishlashini tekshir. Yetishmasa: `pip install faster-whisper` va ffmpeg —
   foydalanuvchi roziligi bilan.

### 1. Videodan matn va so'z vaqtlari

```
python apps/backend/scripts/video-transcript.py transcribe "<video fayl>" --out data/videos/<qisqa-nom>.transcript.json
```

- Birinchi marta `large-v3-turbo` modeli (~1.6 GB) bir marta yuklab olinadi;
  buni oldindan ayt. Qisqa video bir necha daqiqada tayyor bo'ladi; uzun video
  uchun `run_in_background` ishlat yoki tezroq `--model small` (sifati past).
- Fayl YouTube videoning bir qismi bo'lsa: `--offset <soniya>`.
- Chiqqan qatorlar: `0:01.90 - 0:04.80  私の名前はサイドです`.
  `[shubhali: …]` — Whisper ishonmagan so'zlar: ularni mazmunga qarab tekshir.

### 2. Faylni yozish

1. Transkriptni gaplarga ajrat: Whisper qatorlari — boshlang'ich nuqta. Xato
   eshitilgan so'zlarni to'g'rila; uzun qatorni vergul joyidan bo'l (vaqtini
   ichidagi so'z vaqtlaridan ol), juda qisqalarini birlashtir. Gap `time` i
   transkriptdagi so'z vaqtlaridan olinadi.
2. Har gapga furigana, romaji, tarjima, bo'laklar va kerak bo'lsa grammatika
   yoz. Bo'laklarga `time` **yozma** — keyingi qadam qo'yadi.
3. Savollarni yoz.
4. Faylni `data/videos/<qisqa-nom>.json` ga saqla.

### 3. So'z vaqtlarini qo'yish

```
python apps/backend/scripts/video-transcript.py align data/videos/<qisqa-nom>.json data/videos/<qisqa-nom>.transcript.json
```

Har bir bo'lakka Whisper eshitgan vaqtni qo'yadi (matn to'g'rilangan bo'lsa ham
harflarni moslab topadi). Vaqt qo'yilmagan gaplarni ro'yxat qilib chiqaradi:
ular muharrirda «Vaqtni belgilash» bilan belgilanadi.

### 4. Tekshirish

```
cd apps/backend
npx tsx scripts/check-video-file.ts ../../data/videos/<qisqa-nom>.json
```

`✓ Fayl tayyor` chiqmaguncha xatolarni tuzat. Fayl o'zgarsa (gap bo'lindi,
bo'lak qo'shildi), `align` ni qayta ishlat.

### 5. Topshirish

Foydalanuvchiga qisqa xabar: fayl yo'li, gaplar va bo'laklar soni, nechta
bo'lakka vaqt qo'yilgani, savollar, Whisper adashgan va sen to'g'rilagan
joylar, o'zing tanlagan format/qiyinlik/bo'lim. So'ng: «Admin panel → Darslar
→ Claude paketi → faylni tashlang → hisobotni ko'rib «Yuklash»». Vaqtsiz
qolgan bo'laklar bo'lsa, muharrirda «Vaqtni belgilash»ni eslat.

Transkript bilan ishlaganda (video fayl yo'q) 1- va 3-qadam bo'lmaydi: gap
vaqtlari transkriptdan olinadi, so'z vaqtlari muharrirda belgilanadi.

Admin panel hisobotida xato chiqsa, foydalanuvchi uni senga beradi: faylni
tuzatib, qayta tekshir. Shu video qayta yuklansa, qoralamasi yangilanadi.
