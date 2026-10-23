# Prompt — 文字・語彙 (Iyerogliflar & So'z) testi

Quyidagi matnni **to'liq nusxalab**, istalgan AI'ga (ChatGPT, Gemini, DeepSeek,
Claude) bering. U bitta tayyor CSV qaytaradi — uni saqlab, admin panelda
**JLPT → N5 → Iyerogliflar & So'z → test → "Excel orqali yuklash"** orqali
yuklaysiz.

Har safar `[MAVZU]` va `[KANJILAR]` ni almashtiring — shunda testlar
bir-birini takrorlamaydi. Tavsiya etilgan ro'yxat eng oxirida.

Yuklashdan oldin faylni tekshirib oling:

```bash
npx tsx prisma/jlpt-gen/check-csv.ts ~/Downloads/test3.csv
```

---

## NUSXALANADIGAN QISM (shu chiziqdan keyin)

Sen — JLPT imtihon savollarini tuzuvchi tajribali metodistsan. Menga JLPT **N5**
darajasi uchun 文字・語彙 (iyeroglif va so'z boyligi) bo'limining bitta to'liq
testini yozib ber.

### Mavzu va kanjilar

- Mavzu: **[MAVZU]**
- Ushbu testda quyidagi kanjilar sinaladi: **[KANJILAR]**

### Testning tuzilishi — jami 21 ta savol

| もんだい | Tur (`type` ustuni) | Savol | Nima sinaladi |
|---|---|---|---|
| 1 | `KANJI_READING` | 7 | Kanji berilgan → o'qilishini tanlash |
| 2 | `KANJI_WRITING` | 5 | Hiragana berilgan → kanji yozilishini tanlash |
| 3 | `CONTEXT_FILL` | 6 | Bo'sh joyga mos **so'z**ni tanlash |
| 4 | `PARAPHRASE` | 3 | Bir xil ma'noli gapni tanlash |

Berilgan kanjilarning **birinchi 7 tasi** — 1-もんだい uchun, **keyingi 5 tasi**
— 2-もんだい uchun. 3- va 4-もんだい boshqa so'zlarni sinaydi va bu 12 ta
kanjiga **qaytib tegmaydi**.

### N5 darajasi — qat'iy chegara

Faqat quyidagi kanjilarni ishlatishing mumkin. Boshqa har qanday kanji
**hiraganada** yozilishi shart:

```
一二三四五六七八九十百千万円口目耳手足人子女男父母先生学校友本日月火水木金土
山川天気雨空花国会社車駅電店名語何前後上下中外右左東西南北時分半週年今毎間午
食飲買見聞書読話出入立休行来帰大小高安新古長多少白道田開閉方勉強朝昼夜夕魚赤
青黒言曜元明親切辞便利質問階
```

Grammatika ham N5: faqat ます/です shakllari. Qo'llanmaydi: oddiy (og'zaki)
shakl, keigo, majhul nisbat, orttirma nisbat, 〜ば, 〜ようだ, 〜そうだ, 〜らしい.

### Yozuv qoidalari

- Gaplar **bo'g'inlar orasida bo'sh joy** bilan yoziladi, imtihon qog'ozidagidek:
  `わたしは まいあさ 六時に おきます。`
- **Zarrachadan oldin bo'sh joy qo'yilmaydi.** To'g'ri: `朝の おちゃ`.
  Noto'g'ri: `朝 の おちゃ`.
- Faqat yapon yozuvi. Lotin yoki kirill harflari **umuman** bo'lmasin
  (`nanoka`, `なnaげつ` kabi aralashmalar — qo'pol xato).

### Har もんだい uchun alohida talablar

**1-もんだい — `KANJI_READING`**

- `stem` — kanji bilan yozilgan gap. `focus` — sinaladigan so'z, gapdagi
  **aynan o'sha ko'rinishda**.
- `focus` **okurigana bilan to'liq** olinadi: `食べます` — to'g'ri, `食` —
  **xato**. Ot bo'lsa butun ot: `学校`, `日よう日`.
- 4 ta variant ham **faqat hiragana**. To'g'ri variant — `focus`ning to'liq
  o'qilishi (`食べます` → `たべます`).
- Noto'g'ri variantlar ishonarli bo'lsin: on/kun o'qilishi almashtirilgan,
  dakuten farqi (`はんぶん`/`はんふん`), cho'ziq unli farqi
  (`がっこう`/`がっこ`). Ma'nosiz harflar to'plami bo'lmasin.

**2-もんだい — `KANJI_WRITING`**

- `stem` — sinaladigan so'z **hiraganada** yozilgan gap. `focus` — o'sha
  hiragana so'z.
- To'g'ri variant — uning kanji (yoki katakana) yozilishi.
- Noto'g'ri variantlar — **ko'rinishi o'xshash** iyerogliflar: 学/宇, 校/枚,
  会/公, 社/仕, 見/貝. Katakana so'zlar uchun: ツ/ソ, シ/ン, ワ/ウ.
- Bu yerda noto'g'ri variantlar N5 ro'yxatidan tashqarida bo'lsa ham mayli —
  ular ataylab xato yozuvlar. Lekin `stem` va **to'g'ri javob** ro'yxatga
  bo'ysunadi.

**3-もんだい — `CONTEXT_FILL`**

- `stem` da **aynan bitta** bo'sh joy bo'ladi va u `（　）` ko'rinishida
  yoziladi (qavs ichida bitta keng bo'shliq).
- Javob — **so'z** (ot, fe'l, sifat, ravish). Zarracha yoki fe'l qo'shimchasi
  **bo'lmasin** — u 3-もんだい emas, grammatika bo'limining ishi.
- Noto'g'ri variantlar — **o'sha so'z turkumidan**, grammatik jihatdan
  joylashadigan, lekin ma'nan mos kelmaydigan so'zlar.

**4-もんだい — `PARAPHRASE`**

- `stem` — bitta qisqa gap.
- To'g'ri javob — **boshqacha aytilgan, ammo shu ma'nodagi** gap.
  Masalan: `へやが きれいです` → `へやを そうじしました`.
- Noto'g'ri variantlar — tabiiy yapon gaplari, lekin ma'nosi aniq boshqa.

### Takrorlanmaslik — buni alohida tekshir

- Bitta もんだい ichida **bir so'z ikki marta** sinalmasin.
- Bir-biriga juft so'zlar ham bir もんだい ichida bo'lmasin:
  `あけます`/`しめます`, `おきます`/`ねます` — bittasi yetarli.
- 3- va 4-もんだい yuqoridagi 12 ta kanjini qaytarmasin.

### To'g'ri javob o'rni

To'g'ri javob 1, 2, 3, 4-o'rinlar orasida **taxminan teng** taqsimlansin —
21 ta savolda har bir o'rin 4–6 martadan. Ketma-ket bir xil raqam
takrorlanmasin. Bu muhim: bir o'rin ko'payib ketsa, o'quvchi savolni
o'qimasdan taxmin qilishni o'rganadi.

### Javob formati — CSV

Faqat CSV qaytar. Hech qanday izoh, sarlavha yoki ```-belgi qo'shma.

Birinchi qator — **aynan shu**:

```
mondai,type,instruction,instruction_uz,stem,focus,choice1,choice2,choice3,choice4,answer,explanation
```

Keyin 21 ta qator, har biri bitta savol.

Ustunlar:

| Ustun | Nima yoziladi |
|---|---|
| `mondai` | もんだい raqami: 1, 2, 3 yoki 4 |
| `type` | `KANJI_READING` / `KANJI_WRITING` / `CONTEXT_FILL` / `PARAPHRASE` |
| `instruction` | Yaponcha ko'rsatma — **faqat har もんだい ning birinchi qatorida**, qolganlarida bo'sh |
| `instruction_uz` | O'zbekcha ko'rsatma — xuddi shunday, faqat birinchi qatorda |
| `stem` | Savol gapi |
| `focus` | Chizilgan so'z (1- va 2-もんだい uchun; 3- va 4-da bo'sh) |
| `choice1`…`choice4` | 4 ta variant |
| `answer` | To'g'ri variant raqami: `1`, `2`, `3` yoki `4` |
| `explanation` | **O'zbekcha** izoh — nega shu javob to'g'ri, 1–2 gap |

Ko'rsatma matnlari (o'zgartirmasdan ishlat):

| もんだい | `instruction` | `instruction_uz` |
|---|---|---|
| 1 | `＿＿＿の ことばは ひらがなで どう かきますか。1・2・3・4から いちばん いい ものを ひとつ えらんで ください。` | `Chizilgan so'z hiragana bilan qanday yoziladi? 1–4 dan bittasini tanlang.` |
| 2 | `＿＿＿の ことばは どう かきますか。1・2・3・4から いちばん いい ものを ひとつ えらんで ください。` | `Chizilgan so'z qanday yoziladi? 1–4 dan bittasini tanlang.` |
| 3 | `（　）に 何を 入れますか。1・2・3・4から いちばん いい ものを ひとつ えらんで ください。` | `Qavs ichiga qaysi so'z mos keladi? 1–4 dan bittasini tanlang.` |
| 4 | `つぎの 文と だいたい おなじ いみの 文が あります。1・2・3・4から いちばん いい ものを ひとつ えらんで ください。` | `Berilgan gap bilan deyarli bir xil ma'noli gapni tanlang.` |

**CSV qoidasi:** har bir katakni qo'shtirnoq ichiga ol — `"食べます"`. Katak
ichida qo'shtirnoq kerak bo'lsa, uni ikkilantir (`""`). Bu yapon tinish
belgilari (`、` `。`) tufayli qator buzilib ketmasligi uchun.

Namuna (birinchi ikki qator):

```
mondai,type,instruction,instruction_uz,stem,focus,choice1,choice2,choice3,choice4,answer,explanation
"1","KANJI_READING","＿＿＿の ことばは ひらがなで どう かきますか。1・2・3・4から いちばん いい ものを ひとつ えらんで ください。","Chizilgan so'z hiragana bilan qanday yoziladi? 1–4 dan bittasini tanlang.","あしたは 雨ですか。","雨","ゆき","はれ","くもり","あめ","4","雨 — «ame», yomg'ir."
"1","KANJI_READING","","","きょうしつで 書いて ください。","書いて","かいて","きいて","はいて","ひいて","1","書く — «kaku», yozmoq."
```

### Yuborishdan oldin o'zingni tekshir

CSV'ni yozib bo'lgach, quyidagilarni **bittalab** ko'zdan kechir va xato topsang
o'sha qatorni tuzatib, **tuzatilgan to'liq CSV**ni qaytar:

1. Qatorlar soni 21 tami? もんだい bo'yicha 7 / 5 / 6 / 3 tami?
2. Har qatorda aynan 12 ta katak bormi?
3. Ruxsat etilgan ro'yxatdan **tashqari kanji** ishlatilmaganmi? (2-もんだい ning
   noto'g'ri variantlaridan tashqari)
4. 1-もんだい: hamma variantlar **faqat hiragana**mi? `focus` gapda bormi va
   okurigana bilan to'liqmi?
5. 2-もんだい: `focus` **hiragana**mi va gapda aynan shundaymi?
6. 3-もんだい: har `stem` da aynan bitta `（　）` bormi? Javoblar so'zmi
   (zarracha emasmi)?
7. Har savolda 4 ta variant **bir-biridan farq qiladimi**?
8. `answer` raqami haqiqatan to'g'ri variantni ko'rsatyaptimi? Har birini
   qaytadan yechib chiq.
9. Zarracha oldida bo'sh joy qolib ketmaganmi?
10. Bir so'z bir もんだい ichida ikki marta sinalmayaptimi?
11. `explanation` **o'zbekcha**mi va bo'sh emasmi?
12. To'g'ri javoblar 1/2/3/4 bo'yicha teng taqsimlanganmi?

## NUSXALANADIGAN QISM TUGADI

---

## Testlar uchun mavzu va kanji ro'yxati

Har test uchun bitta qator oling. Kanjilarning birinchi 7 tasi 1-もんだい,
keyingi 5 tasi 2-もんだい uchun.

| Test | `[MAVZU]` | `[KANJILAR]` |
|---|---|---|
| 3 | maktab va o'qish: dars, kitob, sinf, o'qituvchi | 分 青 利 父 手 言 田 · 学 国 火 水 日 |
| 4 | oila va do'stlar: qarindoshlar, tug'ilgan kun, mehmon | 半 名 二 安 先 毎 友 · 右 四 勉 来 南 |
| 5 | do'kon va xarid: narx, pul, meva-sabzavot, kiyim | 元 五 百 空 川 魚 三 · 前 飲 入 六 上 |
| 6 | transport va yo'l: poyezd, avtobus, bekat, yo'nalish | 駅 語 出 左 気 母 土 · 立 中 便 木 年 |
| 7 | ob-havo va fasllar: yomg'ir, qor, issiq, sovuq | 電 休 質 一 多 切 小 · 間 夕 足 東 見 |
| 8 | ish va idora: kompaniya, yig'ilish, telefon, xat | 週 書 新 赤 雨 生 校 · 月 会 七 曜 万 |
| 9 | salomatlik: kasalxona, shifokor, dori, dam olish | 山 長 午 階 外 辞 後 · 黒 朝 強 北 少 |
| 10 | sayohat: mehmonxona, foto, tog', dengiz | 天 道 店 開 耳 九 十 · 西 買 閉 口 花 |
| 11 | shahar: bank, pochta, kutubxona, park | 問 男 円 聞 時 明 話 · 白 本 何 大 車 |
| 12 | ovqat va restoran: menyu, ichimlik, ta'm, buyurtma | 帰 読 金 親 食 古 下 · 今 高 社 子 夜 |
| 13 | vaqt va reja: soat, hafta kunlari, uchrashuv | 昼 八 方 目 女 千 行 · 人 分 青 利 父 |
| 14 | sport va mashg'ulot: futbol, musiqa, suzish, kino | 手 言 田 学 国 火 水 · 日 半 名 二 安 |
| 15 | uy va buyumlar: xona, deraza, stol, kalit | 先 毎 友 右 四 勉 来 · 南 元 五 百 空 |
| 16 | tabiat: hayvonlar, gullar, daryo, osmon | 川 魚 三 前 飲 入 六 · 上 駅 語 出 左 |

2-test allaqachon yozilgan, shuning uchun ro'yxat 3-testdan boshlanadi.
