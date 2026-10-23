---
name: jlpt-savol
description: Write a JLPT practice paper for the app's question bank and hand back a CSV ready to upload in the admin panel. Use when the user asks to fill the JLPT database, write JLPT questions, add a Moji-Goi / Bunpou / Dokkai test, or says /jlpt-savol. Costs no Gemini credit — the questions are written here.
---

# JLPT savol yozish

Bitta N5 mashq testini yoz, tekshirib chiq, va admin panelga yuklashga tayyor
CSV fayl ber.

Savollarni **sen yozasan**. Gemini API'ga murojaat qilma — buning uchun alohida
generator bor (`apps/backend/prisma/jlpt-gen/`) va u pullik. Bu skillning butun
maqsadi — o'sha xarajatsiz ishlash.

## Foydalanuvchidan nima kerak

Argumentda bo'lim va test raqami bo'ladi: `/jlpt-savol MOJI_GOI 5`.
Berilmagan bo'lsa, **bitta savol bilan** so'ra — qaysi bo'lim va qaysi test
raqami. Boshqa hech narsani so'rama, mavzuni o'zing tanlaysan.

Qaysi raqamlar bo'sh ekanini bilish uchun:

```bash
docker exec vocabjp_db psql -U vocabjp -d vocabjp -c "select section, number, (select count(*) from jlpt_question_groups g join jlpt_questions q on q.group_id=g.id where g.test_id=t.id) qs from jlpt_tests t where level='N5' order by section, number;"
```

## Testning tuzilishi

| Bo'lim | もんだい | Jami |
|---|---|---|
| `MOJI_GOI` | 1: `KANJI_READING` ×7, 2: `KANJI_WRITING` ×5, 3: `CONTEXT_FILL` ×6, 4: `PARAPHRASE` ×3 | 21 |
| `BUNPOU` | 1: `GRAMMAR_FILL` ×9, 2: `SENTENCE_ORDER` ×4, 3: `CLOZE_PASSAGE` ×4 | 17 |
| `DOKKAI` | 1–3: `READING_SHORT` ×1 (har biri o'z matni bilan), 4: `READING_MID` ×2, 5: `INFO_SEARCH` ×1 | 6 |

`CHOUKAI` (tinglash) bu skill doirasida emas — u audio talab qiladi.

## Qoidalar

To'liq talablar — savol turlari bo'yicha, misollar bilan —
`apps/backend/prisma/jlpt-gen/PROMPT-moji-goi.md` faylida. Yozishdan oldin
o'sha faylni o'qi. Eng muhimlari:

- **Faqat N5.** Ruxsat etilgan kanji ro'yxati PROMPT faylida; boshqasi
  hiraganada yoziladi. Grammatika ます/です doirasida.
- **`focus` okurigana bilan to'liq**: `食べます`, `食` emas.
- **Zarrachadan oldin bo'sh joy yo'q**: `朝の おちゃ`, `朝 の おちゃ` emas.
- **Bitta もんだい ichida bir so'z ikki marta sinalmaydi**, juft so'zlar ham
  (`あけます`/`しめます`) birga kelmaydi.
- **To'g'ri javob 1/2/3/4 bo'yicha teng taqsimlanadi.** Bu o'zi bo'lmaydi —
  yozayotganda ataylab aralashtir, keyin sanab chiq.
- **`explanation` o'zbekcha**, 1–2 gap.
- Faqat yapon yozuvi; lotin/kirill harflari bo'lmasin.

Takrorlanmaslik uchun bazada nima borligini ko'r:

```bash
docker exec vocabjp_db psql -U vocabjp -d vocabjp -t -c "select q.stem from jlpt_questions q join jlpt_question_groups g on g.id=q.group_id join jlpt_tests t on t.id=g.test_id where t.level='N5' and t.section='MOJI_GOI';"
```

## Ish tartibi

1. **O'qi**: `apps/backend/prisma/jlpt-gen/PROMPT-moji-goi.md` — savol turlari
   bo'yicha aniq talablar va ko'rsatma matnlari o'sha yerda.
2. **Yoz**: to'liq testni CSV sifatida, quyidagi ustunlar bilan:

   ```
   mondai,type,instruction,instruction_uz,passage,stem,focus,choice1,choice2,choice3,choice4,answer,explanation
   ```

   `instruction`, `instruction_uz` va `passage` — faqat har もんだい ning
   **birinchi** qatorida to'ldiriladi, qolganlarida bo'sh.
   Har katakni qo'shtirnoq ichiga ol, ichidagi qo'shtirnoqni ikkilantir.
   Faylni UTF-8 da, `apps/backend/prisma/jlpt-gen/csv/<BO'LIM>-<raqam>.csv`
   yo'liga yoz.

3. **Tekshir**:

   ```bash
   npx tsx prisma/jlpt-gen/check-csv.ts prisma/jlpt-gen/csv/MOJI_GOI-05.csv
   ```

   (`apps/backend` papkasidan ishga tushiriladi.)

4. **Tuzat va qayta tekshir.** Skript nimani ko'rsatsa — o'shani to'g'rila.
   `✓ Hammasi joyida` chiqmaguncha to'xtama. Ogohlantirishni "kichik kamchilik"
   deb o'tkazib yuborma: javoblar notekis taqsimlangani ham tuzatiladi.

5. **Javobingda ayt**: fayl qayerda, nechta savol, va yuklash yo'li —
   admin panel → JLPT → N5 → kerakli bo'lim → test → **"Excel orqali yuklash"**.
   Yuklash o'sha testdagi mavjud savollarni **almashtirishini** eslat.

## Muhim

- **O'zingni tekshir.** Yozib bo'lgach, har savolni **kalitga qaramasdan**
  qaytadan yech va `answer` raqami haqiqatan to'g'ri variantni ko'rsatayotganini
  tasdiqla. Bu bosqichni o'tkazib yuborma — noto'g'ri kalitli test testsizlikdan
  yomonroq.
- **Bazaga o'zing yozma.** Bu skill CSV beradi, xolos. Yuklashni foydalanuvchi
  admin panelda o'zi qiladi — shunda u avval ko'radi.
- Bir marta bitta test yoz. Foydalanuvchi "yana" desa, keyingisini yozasan —
  o'nta testni bir javobda tiqishtirish sifatni tushiradi.
