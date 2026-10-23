# KitsuGO Premium — qayta ko'rib chiqish va suzib chiquvchi oyna (taklif)

Sana: 2026-10-20. Holat: taklif, kodga hali tegilmagan.

---

## 1. Hozir nima Premium bilan yopiq

| Imkoniyat | Bepul | Premium | Foydalanuvchi limitga yetganda nima ko'radi |
|---|---|---|---|
| O'yinlar | kuniga 5 ta | cheksiz | to'liq ekranli karta (`game-premium-offer`) |
| AI Sensei | kuniga 10 javob | kuniga 100 | server xato matni |
| Shaxsiy mavzular | 3 ta, har birida 50 so'z | 30 ta, 200 so'z | server xato matni |
| Saqlangan so'zlar | 500 ta | cheksiz | server xato matni |
| Talaffuz | "kuniga 50 ta" | cheksiz | **hech narsa — limit ishlamaydi** |
| Mavzuni ommaga ochish | ❌ | ✅ | menyuda Premium belgisi |
| Kartochkaga rasm qo'yish | ❌ | ✅ | qizil xato matni |
| Profil rasmi va muqovasi | ❌ | ✅ | Premium sahifasiga o'tkazadi |
| JLPT imtihonlari | ❌ | ✅ | alohida "yangilang" holati (**testlar hali 0 ta**) |
| Video kurs | — | — | alohida mahsulot, "Tez orada" |

**Muammolar:**
1. Har cheklov boshqacha ko'rinadi — foydalanuvchi bir joyda karta, boshqa joyda qizil xato, uchinchisida boshqa sahifani ko'radi.
2. Bepul foydalanuvchi Minna no Nihongo I'ni (1 056 so'z) saqlay olmaydi — 500 chegarasi. Bu "takrorlash doim bepul" va'dasiga zid.
3. Kunlik maqsad (Test + Juftlik + Yozish) bepul 5 ta o'yindan 3 tasini yeydi.
4. JLPT eng ko'p sotiladigan Premium imkoniyati, lekin unda hali test yo'q.
5. Talaffuz limiti yolg'on — ishlamaydi.

---

## 2. Suzib chiquvchi oyna (paywall) — dizayn

Skrinshotdagi tuzilma asosida, KitsuGO uslubida:

```
┌──────────────────────────────┐
│ ✕                            │  ← yopish (yuqori chap)
│   SARLAVHA (ilova matni,     │  ← rasmga yozilmaydi, ilova o'zi yozadi
│   rasm ustida, oq, katta)    │
│                              │
│        [ tulki rasmi ]       │  ← vaziyatga mos rasm (§4)
│                              │
├──────────────────────────────┤  ← oq varaq pastdan suzib chiqadi
│ Bugungi 5 ta bepul o'yin     │  ← sabab: nima uchun to'xtadi
│ tugadi. Cheksiz o'ynash      │
│ uchun Premiumga o'ting.      │
│                              │
│ [Bepul]  [Oylik]  [Yillik]   │  ← 3 ta karta, o'rtadagi ajratilgan
│ hozirgi  29 000   299 000    │
│          so'm     −14%       │
│                              │
│ [   Premiumga o'tish   ]     │  ← asosiy tugma
│      Hozir emas              │  ← ikkinchi darajali
│ Takrorlash doim bepul        │  ← kichik ishonch yozuvi
└──────────────────────────────┘
```

- **Bitta komponent**, hamma joyda: `PremiumSheet({ reason })`. `reason` rasm, sarlavha va sabab matnini tanlaydi.
- **To'lov yo'li platformaga qarab:** Android — Google Play, iPhone — Apple, web — Telegram bot. Oyna bir xil, faqat tugma bosilgandagi amal boshqa.
- **Faqat Premium uchun sahifalar** (masalan JLPT): sahifa orqada ko'rinib turadi, oyna ustidan chiqadi. "Hozir emas" bosilsa — orqaga qaytadi.
- **Limitli joylar** (o'yin, AI, mavzu, so'z): oyna faqat limitga yetganda chiqadi. Qizil xato matnlari o'rniga shu oyna.
- **Web'da ham** xuddi shu oyna (pastdan chiqadi, kompyuterda markazda).

### Oyna qayerda chiqadi va nima deydi

| `reason` | Qachon | Sarlavha (rasm ustida) | Sabab matni |
|---|---|---|---|
| `games` | 5 ta o'yin tugaganda | CHEKSIZ O'YNANG | Bugungi bepul o'yinlar tugadi. Limit ertaga yangilanadi. |
| `ai` | AI javoblari tugaganda | SENSEI BILAN KO'PROQ GAPLASHING | Bugungi bepul AI javoblari tugadi. |
| `jlpt` | JLPT bo'limiga kirganda | JLPT'GA TAYYORLANING | JLPT sinov imtihonlari Premium bilan ochiladi. |
| `images` | Kartochkaga rasm qo'shganda | SO'ZLARNI RASM BILAN YODLANG | Kartochkaga rasm qo'yish Premium imkoniyati. |
| `profile` | Profil rasmini o'zgartirganda | PROFILINGIZNI BEZANG | Profil rasmi va muqovasi Premium bilan. |
| `library` | Mavzu, so'z yoki saqlash limitida | LUG'ATINGIZNI KENGAYTIRING | 3 ta mavzu chegarasiga yetdingiz. |
| `share` | Mavzuni ommaga ochganda | LUG'ATINGIZNI ULASHING | Boshqalar bilan ulashish Premium bilan. |

---

## 3a. Qabul qilingan qarorlar (2026-10-20)

| Mavzu | Qaror |
|---|---|
| Saqlangan so'zlar | Bepulda **500** qoladi. Limitga yetganda Premium oynasi chiqadi. |
| O'yinlar | O'rganish o'yinlari (Flashcard, Test, Juftlik, Yozish, Aralash) **bepul va cheksiz**. **Blok jumboq va Kosmik otishma — Premium.** |
| Talaffuz | **Bepulda cheksiz** — kodda allaqachon shunday (so'z talaffuzi limitga hisoblanmaydi). `dailyTts` limiti endi faqat AI Sensei'ning ovozli javoblariga tegishli va o'zgartirilmadi. |
| JLPT | Premium ro'yxatida qoladi, **"Tez orada"** belgisi bilan. |
| Sensei AI (2026-10-21) | **Faqat Premium.** Bepul limit 0; server bepul foydalanuvchini 402 bilan qaytaradi, ekran oyna ortida yopiladi. |
| JLPT (2026-10-21) | Testlar bor-yo'qligidan qat'i nazar, bepul foydalanuvchiga **oyna ortida yopiq**. |
| Oyna tugmasi (2026-10-21) | "Premiumga o'tish" endi to'g'ridan-to'g'ri xarid oynasini emas, **Premium ma'lumot sahifasini** ochadi (iOS'dagi qotishni yo'qotish uchun). |
| XP va liga | **Hozircha o'zgarmaydi** (keyinroq ko'riladi). XP faqat Blok jumboq va Kosmik otishmada beriladi, ikkalasi ham Premium — demak bepul foydalanuvchi haftalik ligada ball olmaydi. |

## 3. Premium imkoniyatlari — qaror kerak bo'lgan savollar (tarix)

1. **Saqlangan so'zlar chegarasi (500).** Variantlar: (a) bepulda cheksiz qilish — takrorlash va'dasiga mos; (b) 1 500 ga ko'tarish — Minna I sig'adi; (c) qoldirish.
2. **Kunlik o'yin limiti (5).** Variantlar: (a) kunlik maqsad o'yinlari limitga hisoblanmasin; (b) limitni 8–10 ga ko'tarish; (c) qoldirish.
3. **Talaffuz.** Variantlar: (a) bepulda cheksiz qilib, Premium ro'yxatidan olib tashlash; (b) limitni haqiqatan ishlatish.
4. **JLPT.** Testlar qo'shilguncha: (a) Premium ro'yxatida "tez orada" deb ko'rsatish; (b) hozirgidek sotish.
5. **Yangi Premium imkoniyatlari** (agar xohlasangiz): masalan reklamasiz, oflayn rejim, kengaytirilgan statistika, AI Sensei'ning barcha xarakterlari.

---

## 4. Rasm promptlari (AI uchun)

**Tavsiya:** rasmga hech qanday yozuv qo'ymang. Sarlavhani ilova o'zi rasm ustiga yozadi — AI o'zbekcha va yaponcha harflarni ko'pincha buzadi, keyin matnni o'zgartirib ham bo'lmaydi.

**O'lcham:** 1080 × 1920 (9:16, vertikal). Tulki rasmning **yuqori yarmida** — pastki 45% ni oq varaq yopadi. Eng yuqori 18% bo'sh qolsin (sarlavha uchun).

**Tulki uchun namuna:** `apps/expo-preview/assets/mascot/fox-v1/fox-welcome-v1.png` faylini rasm generatoriga "reference image" sifatida bering — shunda tulki boshqa rasmlardagi bilan bir xil chiqadi.

### Umumiy uslub (har bir promptning boshiga qo'shing)

```
Vertical 9:16 mobile app paywall hero illustration, 1080x1920. Character: the same cream-white ORIGAMI PAPER FOX mascot as the reference image — folded ivory paper planes, oversized angular triangular head, tall pointed ears with coral-red inner triangles, simple charcoal eyes, short faceted paper body and paws, ONE large pointed faceted cream tail, coral-red neckerchief with a short triangular end. Not a furry fox, no orange fur. Polished softly shaded 3D game-art rendering, warm light from upper left.
Background: smooth vertical gradient from fresh leaf green (#9BC25A) at the top to deeper olive green (#5E7F2A) at the bottom, with a few large soft abstract paper-fold shapes and subtle light rays; calm and premium, not busy.
Composition: fox centred horizontally, its whole body between 22% and 58% of the image height; top 18% of the image is clean empty background for a headline; bottom 42% is plain gradient because a white panel will cover it.
Absolutely no text, no letters, no Japanese characters, no numbers, no logos, no watermark, no UI elements, no frames.
```

### Har bir oyna uchun sahna (umumiy uslubdan keyin qo'shing)

**games — Cheksiz o'ynang**
```
Scene: the fox jumps joyfully mid-air, both front paws raised, happy closed crescent eyes. Around it float colourful folded-paper game pieces: tetromino-like paper blocks in green, coral and gold, a paper game controller, small paper stars. Energetic, playful mood.
```

**ai — Sensei bilan ko'proq gaplashing**
```
Scene: the fox sits facing slightly left with one paw raised as if speaking, mouth slightly open in a friendly smile. Beside it float two rounded empty paper speech bubbles (one cream, one coral) and soft sound-wave ribbons made of folded paper, suggesting a voice conversation. Warm, friendly mood.
```

**jlpt — JLPT'ga tayyorlaning**
```
Scene: the fox stands proudly holding a rolled paper diploma tied with a coral ribbon in one paw and a small golden paper star in the other. Behind it a stack of three thick closed books (green, cream, coral covers with blank spines) and a simple paper stopwatch. Confident, achievement mood.
```

**images — So'zlarni rasm bilan yodlang**
```
Scene: the fox holds up a large blank flashcard showing a small simple picture of a red apple on it (picture only, no words). Around it float three more flashcards with tiny simple pictures: a cup of tea, a house, a cherry blossom branch. Bright, creative mood.
```

**profile — Profilingizni bezang**
```
Scene: the fox stands in front of a large round empty picture frame made of folded paper with a golden border, holding a small paintbrush with a coral tip; a few floating paper confetti shapes and a small golden crown made of folded paper hovering above the frame. Stylish, personal mood.
```

**library — Lug'atingizni kengaytiring**
```
Scene: the fox sits on top of a tall neat stack of closed books and folded paper cards that grows upward like a staircase, the fox holding one open green book. Small paper cards gently fly out of the book upward. Growth and abundance mood.
```

**share — Lug'atingizni ulashing**
```
Scene: the fox hands an open green book toward two smaller simple paper-craft figures (a rabbit and a crane, both cream origami, no faces of real people). Between them float a few folded paper hearts and paper airplanes. Friendly community mood.
```

**Umumiy (Premium sahifasi uchun) — KitsuGO Premium**
```
Scene: the fox stands centred wearing a small golden folded-paper crown, front paws open in a welcoming gesture, happy closed eyes. Around it in a gentle arc float small symbolic paper objects: a game block, a speech bubble, a diploma scroll, a flashcard and a book — all without any text. Celebratory, premium mood with soft golden glints.
```

Rasmlar tayyor bo'lgach: `apps/expo-preview/assets/premium/` papkasiga `games.png`, `ai.png`, `jlpt.png`, `images.png`, `profile.png`, `library.png`, `share.png`, `premium.png` nomlari bilan qo'ying. Men WebP'ga siqib, ikkala ilovaga ulayman.
