---
name: soz-kartalari
description: Fill complete dictionary cards for Japanese words in the KitsuGO word table (CSV with the admin template's columns — reading, Uzbek meaning, part of speech, JLPT, frequency, pitch accent, verb forms, examples with readings, synonyms, nuance, kanji analysis, compounds) and check the file offline. Use when the user gives the CSV downloaded from «Yangi so'zlar» (words waiting from videos) to fill, asks for a word table for «Ommaviy yuklash», asks to prepare word cards, or says /soz-kartalari.
---

# So'z kartalari (jadval)

Foydalanuvchi so'zlar jadvalini beradi va sen har bir so'zga **to'liq lug'at
kartasini** yozasan. Ikki holat:

| Holat | Kirish | Natija qayerga yuklanadi |
|---|---|---|
| **Yangi so'zlar** (videodan kelgan, kutayotgan so'zlar) | Admin panel → Darslar → Yangi so'zlar → «CSV yuklab olish» fayli: `id`, so'z, o'qilishi, ma'nosi bor, qolgani bo'sh; `video_context` — so'z uchragan gaplar | Shu sahifa → «To'ldirilgan faylni yuklash» (✓ «To'liq kartalarni darrov tasdiqlash»). Karta lug'atga qo'shiladi va videolardagi so'z o'zi ulanadi |
| **Ommaviy yuklash** (oddiy so'zlar, mavzu bo'yicha) | So'zlar ro'yxati yoki mavzu nomi | Admin panel → Ommaviy yuklash |

Fayl yo'llari va buyruqlar **KitsuGOcode reposi ildizidan** (ichida `apps/`
va `data/` papkalari bor) hisoblanadi.

## Qat'iy qoidalar

- **Ustunlar va tartib o'zgarmaydi.** «Yangi so'zlar» faylida `id` va
  `video_context` ustunlarini va qiymatlarini **tegma** — server so'zni `id`
  orqali topadi. Qator qo'shma yoki o'chirma; so'zni bilmasang, qatorni
  bo'sh qoldirib, foydalanuvchiga ayt.
- **Bazaga tegma.** Server, SSH, `DATABASE_URL` kerak emas. Fayl admin panel
  orqali yuklanadi.
- **O'qilishlar faqat kanada.** Hech qayerda romaji yo'q (`しょくdou`, `ta`,
  `shoku` — xato).
- Ishonchsiz joy (kanji chiziqlari, urg'u, JLPT darajasi) bo'lsa, eng to'g'ri
  bilganingni yoz va oxirida foydalanuvchiga ro'yxat qilib ayt.

## Ustunlar

| Ustun | Qoida |
|---|---|
| `id` | Faqat «Yangi so'zlar» faylida. O'zgartirma |
| `japanese_word` | **Lug'at shakli**: fe'l `-u` (`行く`), i-sifat `-い`, na-sifat `な` siz (`静か`). Kanjisi odatda yoziladigan so'z kanjida, aks holda kanada. «Yangi so'zlar»da yozilishi aniq xato bo'lsagina tuzat (`id` uni baribir topadi) |
| `hiragana` | To'liq o'qilishi: hiragana; katakana so'zda katakana (`コーヒー`) |
| `meaning` | O'zbekcha (lotin), 1–3 asosiy ma'no vergul bilan: `isitmoq, qizdirmoq`. Apostrof `‘ ’` yoki `'`, **`` ` `` emas** |
| `part_of_speech` | Aynan bittasi: `ot`, `fe'l`, `i-sifat`, `na-sifat`, `ravish`, `olmosh`, `ibora`, `qo'shimcha`, `undov`, `bog'lovchi`, `zarracha`, `son` |
| `jlpt_level` | `N5` … `N1` |
| `frequency` | Aynan bittasi: `Top 100`, `Top 500`, `Top 1000`, `Top 2000`, `Top 5000`, `Boshqa` |
| `pitch_accent` | `⓪` `①` `②` `③` `④` `⑤` `⑥` `⑦` dan bittasi (bilmasang bo'sh) |
| `te_form` `ta_form` `nai_form` `masu_form` | **Fe'lda to'rttasi ham shart**: `温めて`, `温めた`, `温めない`, `温めます`. Boshqa turkumda bo'sh |
| `example_sentence` | So'z ishtirok etgan tabiiy gap, darajasiga mos. **Oxirida qavs ichida to'liq o'qilishi**: `お弁当を温めてください。(おべんとうをあたためてください。)` |
| `example_translation` | Gapning tabiiy o'zbekcha tarjimasi |
| `synonyms` / `antonyms` | Yaponcha so'zlar vergul bilan (0–10 ta). Yo'q bo'lsa bo'sh |
| `nuance` | **Shart.** O'zbekcha 1–3 gap: qachon ishlatiladi, sinonimlaridan farqi, rasmiy/so'zlashuv. `「召し上がる」 — hurmat shakli…` |
| `kanji_info` | JSON massiv: so'zdagi **har bir kanji** bir marta: `{"kanji":"温","meaning":"iliq","kunReading":"あたた","onReading":"オン","strokes":12}`. `kunReading` hiragana, `onReading` katakana, bo'lmasa `"-"`, `strokes` — chiziqlar soni (son). Kanjisiz so'z: `[]` |
| `additional_examples` | JSON massiv, 2 ta: `{"sentence":"…。(…。)","translation":"…"}` — har birida qavsda o'qilishi |
| `compounds` | JSON massiv, 0–3 ta birikma: `{"word":"食事","hiragana":"しょくじ","meaning":"ovqatlanish"}` |
| `topic_name` | «Yangi so'zlar» faylida bo'sh qoldir. Ommaviy yuklashda — mavzu nomi (yo'q bo'lsa yaratiladi) |
| `video_context` | Faqat o'qish uchun: so'z videoda qanday ma'noda kelganini shundan bil va kartani **shu ma'noga mos** yoz. O'zgartirma |

## Ish tartibi

1. **Faylni o'qi.** «Yangi so'zlar» fayli bo'lsa, odatda
   `C:\Users\<foydalanuvchi>\Downloads\yangi-sozlar-<sana>.csv`. Har so'zning
   `video_context` ini ko'r.
2. **Kartalarni yoz.** Har qatorni to'ldir. So'z ko'p bo'lsa, 10–15 talab
   bo'lib ishla.
3. **Faylni Python `csv` moduli bilan yoz** — JSON ustunlaridagi qo'shtirnoq
   va vergullarni o'zi to'g'ri o'raydi. Qo'lda CSV yozma:

   ```python
   import csv, json
   columns = [...]  # kirish faylidagi ustunlar, aynan shu tartibda
   with open('data/words/<nom>.csv', 'w', encoding='utf-8-sig', newline='') as f:
       w = csv.DictWriter(f, fieldnames=columns)
       w.writeheader()
       for row in rows:   # JSON ustunlar: json.dumps(list, ensure_ascii=False)
           w.writerow(row)
   ```

   Saqlash joyi: `data/words/<qisqa-nom>.csv` (masalan
   `data/words/yangi-sozlar-2026-12-07.csv`).
4. **Tekshir:**

   ```
   cd apps/backend
   npx tsx scripts/check-word-file.ts ../../data/words/<qisqa-nom>.csv
   ```

   `✓ Fayl tayyor` chiqmaguncha tuzat. `✗` — server qatorni qabul qilmaydi;
   `!` — qabul qiladi, lekin karta to'liq emas va tasdiqlanmaydi.
5. **Topshir.** Qisqa xabar: fayl yo'li, nechta so'z, ishonchsiz joylar
   ro'yxati. So'ng:
   - «Yangi so'zlar» fayli: «Admin panel → Darslar → Yangi so'zlar → ✓ To'liq
     kartalarni darrov tasdiqlash → To'ldirilgan faylni yuklash». Hisobotda
     xato chiqsa, foydalanuvchi senga beradi: tuzatib qayta tekshir.
   - Oddiy so'zlar: «Admin panel → Ommaviy yuklash». Bu yo'l faylni tekshirmay
     yozadi, shuning uchun 4-qadam majburiy. Shu yo'l bilan yuklangan so'z
     «Yangi so'zlar»da kutayotgan bo'lsa, u ham lug'atga ulanadi.
