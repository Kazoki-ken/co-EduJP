# JLPT savol generatori

N5 mashq testlarini yozadi, tekshiradi va bazaga qo'yadi.

## Ikki yo'l bor

**A — Bepul.** Savollarni AI chat oynasida (yoki `/jlpt-savol` skilli orqali
shu yerda) yozdirasiz, CSV olasiz, tekshirasiz, admin panelda yuklaysiz.
Gemini API kerak emas, ya'ni pul ketmaydi.

```bash
# 1. PROMPT-moji-goi.md ni istalgan AI ga bering, CSV oling
# 2. Yuklashdan oldin tekshiring:
npx tsx prisma/jlpt-gen/check-csv.ts prisma/jlpt-gen/csv/MOJI_GOI-03.csv
# 3. Admin panel → JLPT → N5 → bo'lim → test → "Excel orqali yuklash"
```

**B — Avtomatik.** Gemini API bilan 15 ta testni ketma-ket yozdiradi. Tezroq,
lekin pullik (quyida "Narx" bo'limiga qarang). Qolgan hujjat shu haqda.

---

## Avtomatik yo'l (Gemini API)

Ishlab chiqarish uch bosqichda boradi va **hech qachon to'g'ridan-to'g'ri bazaga
yozmaydi** — avval `out/` papkasiga JSON fayl tushadi, siz uni ko'rasiz, keyin
import qilinadi. Yoqmagan testni o'chirish — faylni o'chirish demak.

## 1. Yozdirish

```bash
npx tsx prisma/jlpt-gen/generate.ts --section MOJI_GOI --from 2 --to 16
```

`--section` — `MOJI_GOI` (Iyeroglif & So'z), `BUNPOU` (Grammatika) yoki
`DOKKAI` (O'qish). `--from` / `--to` — test raqamlari. Fayli bor test o'tkazib
yuboriladi; qayta yozdirish uchun `--force` qo'shing.

Har もんだい quyidagi to'siqlardan o'tadi va o'tmasa **qaytadan yoziladi**
(3 urinishgacha):

| Tekshiruv | Nimani ushlaydi |
|---|---|
| Tuzilish | 4 ta variant, takrorlanmagan, javob raqami joyida, ★ va 【n】 belgilar o'z o'rnida |
| N5 darajasi | Ruxsat etilgan 117 ta kanjidan tashqarisi ishlatilgan bo'lsa |
| Takror | Savol avvalgi testlarda yoki shu もんだい ichida uchragan bo'lsa |
| Mustaqil javob | Boshqa model (`gemini-3.6-flash`) savolni **kalitsiz** yechadi. Javobi mos kelmasa — bo'lim tashlanadi |

Uch urinishdan keyin ham o'tmagan もんだい testga qo'shilmaydi va test "kam
savolli" deb belgilanadi — noto'g'ri kalitli test qisqa testdan yomonroq.

## 2. Ko'zdan kechirish

```bash
npx tsx prisma/jlpt-gen/report.ts
```

Butun to'plam bo'yicha hisobot: qaysi testda nechta savol, to'g'ri javob
1/2/3/4-o'rinlarda qanchadan marta turadi (bir o'rin ko'payib ketsa
o'quvchi taxmin qilishni o'rganadi), testlar orasida takroriy savol bormi.

Bitta testni to'liq o'qish uchun:

```bash
npx tsx prisma/jlpt-gen/report.ts --print MOJI_GOI-05
```

## 3. Bazaga qo'yish

```bash
npx tsx prisma/jlpt-gen/import.ts
```

Testlar **qoralama (draft)** holida tushadi — admin panelda ko'rib,
o'zingiz nashr qilasiz. Darhol nashr qilish uchun `--publish`.

Qayta import qilish testni **almashtiradi**, ikkilantirmaydi: xato topsangiz
JSON'ni tuzatib, shu buyruqni qayta ishlatishingiz mumkin.

Savoli kam chiqqan test import qilinmaydi; baribir kerak bo'lsa
`--allow-short`.

## Sozlamalar

| O'zgaruvchi | Vazifasi | Standart |
|---|---|---|
| `GEMINI_API_KEY` | `.env` dan olinadi | — |
| `JLPT_GEN_MODEL` | savollarni yozuvchi model | `gemini-3.1-flash-lite` |
| `JLPT_CHECK_MODEL` | javoblarni tekshiruvchi model | `gemini-2.5-flash-lite` |
| `JLPT_CONCURRENCY` | bir vaqtda ketadigan so'rovlar | `2` |

## Narx

Har testdan keyin sarf ekranda ko'rinadi, oxirida esa model bo'yicha jadval
chiqadi. `--budget 2` (standart) — belgilangan summaga yetilganda generator
**o'zi to'xtaydi**.

Uchta qoida narxni ushlab turadi:

- **`lite` modellar.** Birinchi variant `gemini-3.5-flash` ishlatgan edi —
  chiqish tokeni ~10 barobar qimmat. N5 savoli yozish og'ir mulohaza talab
  qilmaydi: cheklovlar promptda, xatolar esa baribir keyin tekshiriladi.
- **"O'ylash" o'chirilgan** (`thinkingBudget: 0`). O'ylash tokenlari javobda
  ko'rinmaydi, lekin chiqish sifatida hisoblanadi — hisobga sezdirmay
  yetib boradigan eng katta xarajat shu.
- **Tekshiruv bir marta.** Birinchi mustaqil yechim kalitga to'la mos kelsa,
  ikkinchi so'rov yuborilmaydi. Nomuvofiqlik chiqqandagina ikkinchi marta
  so'raladi — yaxshi bo'limni bitta tasodifiy xato tufayli yo'qotmaslik uchun.

Tekshiruvchi model yozuvchidan **boshqa** bo'lishi shart. O'zi yozgan savolni
o'zi tekshirsa, xatosini deyarli hech qachon topmaydi.

## Fayllar

| Fayl | Vazifasi |
|---|---|
| `generate.ts` | boshqaruvchi: test tuzilishi, mavzular, qayta urinishlar |
| `prompts.ts` | har もんだい turi uchun alohida topshiriq |
| `validate.ts` | tuzilish va N5 darajasi tekshiruvlari |
| `verify.ts` | mustaqil model bilan javoblarni qayta yechish |
| `import.ts` | JSON → baza |
| `report.ts` | to'plam bo'yicha hisobot |
| `out/` | avtomatik yozilgan testlar (JSON) |
| `PROMPT-moji-goi.md` | **bepul yo'l**: istalgan AI ga beriladigan topshiriq |
| `check-csv.ts` | **bepul yo'l**: CSV ni yuklashdan oldin tekshiradi |
| `csv/` | qo'lda/AI bilan yozilgan CSV fayllar |

`check-csv.ts` `validate.ts` dagi **aynan o'sha** tekshiruvlarni ishlatadi.
Ya'ni bepul chat oynasida yozilgan test ham avtomatik generator chiqargan test
bilan bir xil talabga bo'ysunadi. Admin panelning o'z tekshiruvi bundan ancha
yumshoq — u faqat yuklab bo'lmaydigan narsani rad etadi, N3 kanji yoki
qiyshaygan javob taqsimotini emas.

## Nega variantlarni model o'zi raqamlamaydi

Modeldan "qaysi variant to'g'ri" deb so'ralmaydi. U to'g'ri javobni va noto'g'ri
variantlarni **alohida maydonlarda** qaytaradi, aralashtirish va raqamlash esa
kodda bo'ladi. Model raqamni adashtirishi — keng tarqalgan xato; o'z
maydonining qaysi biri javob ekanini adashtirishi — deyarli uchramaydi.

Shu sabab ★ savollari ham boshqacha ishlanadi: model to'rt bo'lakni va ularning
**to'g'ri tartibini** beradi, ★ ustiga tushgan bo'lak esa kodda hisoblanadi.
Tekshiruvchidan ham bo'sh joy sanash emas, gapni tartiblash so'raladi.
