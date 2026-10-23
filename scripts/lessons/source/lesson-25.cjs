/**
 * Minna no Nihongo I, 25-dars — source for data/minna-no-nihongo/lesson-25.json.
 * Word list and order follow the textbook's "Yangi so'zlar". This is the last
 * lesson of the book; it teaches 「～たら」 (if / when, after), 「もし～たら」,
 * 「～ても」 (even if) and 「いくら～ても」, so the examples lean on those
 * patterns, and it closes with farewell phrases (「いろいろお世話になりました」,
 * 「どうぞお元気で」). Verb nuances give the group, the た-form and the ～たら
 * form; verb pitch accents are the dictionary-form accents (考える④, 着く①,
 * 取る①, 頑張る③). 取ります here is the "grow old" sense of 「年を取ります」
 * and gets its own card, apart from 14-darsdagi 取ります (olmoq).
 * Build with scripts/lessons/build-lesson.cjs.
 */
const { word, k, ex, c } = require('./helpers.cjs');

const verb = (w) => word({ partOfSpeech: "fe'l", ...w });
const noun = (w) => word({ partOfSpeech: 'ot', ...w });
const adv = (w) => word({ partOfSpeech: 'ravish', ...w });
const phrase = (w) => word({ partOfSpeech: 'ibora', ...w });

const DAI = k('大', 'katta', 'oo(kii)', 'dai, tai', 3);
const GEN = k('元', 'asos, kelib chiqish', 'moto', 'gen, gan', 4);
const KI = k('気', 'havo, ruh, kayfiyat', '-', 'ki, ke', 6);

module.exports = [
  verb({
    japaneseWord: '考えます', hiragana: 'かんがえます', meaning: "o'ylamoq, mulohaza qilmoq",
    frequency: 'Top 500', pitchAccent: '④',
    forms: ['考えて', '考えた', '考えない', '考えます'],
    example: ex('もし時間があったら、もう一度よく考えてください。', 'もしじかんがあったら、もういちどよくかんがえてください。', "Agar vaqtingiz bo'lsa, yana bir bor yaxshilab o'ylab ko'ring."),
    more: [
      ex('いくら考えても、答えがわかりません。', 'いくらかんがえても、こたえがわかりません。', "Qancha o'ylasam ham, javobini topolmayapman."),
      ex('「転勤の話、どうするの？」「まだ考えている。」', '「てんきんのはなし、どうするの？」「まだかんがえている。」', "\"Boshqa shaharga o'tkazish taklifini nima qilasan?\" — \"Hali o'ylayapman.\" (og'zaki)"),
    ],
    synonyms: ['思います'], antonyms: [],
    nuance: "Ⅱ guruh: 考えて, た-shakli 考えた, ～たら — 考えたら. Biror masala ustida bosh qotirish, tahlil qilish: 「よく考えてください」. 21-darsdagi 「思います」 — tayyor fikr yoki his (\"menimcha\"); 「考えます」 esa o'ylash jarayoni.",
    compounds: [c('考え', 'かんがえ', "fikr, g'oya"), c('考え方', 'かんがえかた', 'fikrlash tarzi')],
    kanjiInfo: [k('考', "o'ylamoq", 'kanga(eru)', 'kou', 6)],
  }),
  verb({
    japaneseWord: '着きます', hiragana: 'つきます', meaning: 'yetib kelmoq, yetib bormoq [駅に～]',
    frequency: 'Top 500', pitchAccent: '①',
    forms: ['着いて', '着いた', '着かない', '着きます'],
    example: ex('駅に着いたら、電話してください。', 'えきについたら、でんわしてください。', "Bekatga yetib kelganingizda, qo'ng'iroq qiling."),
    more: [
      ex('この電車は何時に京都に着きますか。', 'このでんしゃはなんじにきょうとにつきますか。', 'Bu poyezd Kiotoga soat nechada yetib boradi?'),
      ex('「もう空港に着いた？」「うん、今着いたよ。」', '「もうくうこうについた？」「うん、いまついたよ。」', "\"Aeroportga yetib keldingmi?\" — \"Ha, hozirgina yetib keldim.\" (og'zaki)"),
    ],
    synonyms: [], antonyms: ['出ます'],
    nuance: "Ⅰ guruh, き → いて: 着いて, た-shakli 着いた, ～たら — 着いたら. Manzil 「に」 bilan: 「駅に着きます」. 22-darsdagi 「着ます」 (kiymoq, Ⅱ guruh) bilan kanjisi bir, o'qilishi boshqa: 着いて — ついて, 着て — きて.",
    compounds: [c('到着', 'とうちゃく', 'yetib kelish (rasmiy, aeroport va bekatda)'), c('着いたら', 'ついたら', 'yetib kelgach')],
    kanjiInfo: [k('着', 'kiymoq; yetib kelmoq', 'ki(ru), tsu(ku)', 'chaku', 12)],
  }),
  verb({
    japaneseWord: '留学します', hiragana: 'りゅうがくします', meaning: "chet elda o'qimoq",
    frequency: 'Top 2000', pitchAccent: '⓪',
    forms: ['留学して', '留学した', '留学しない', '留学します'],
    example: ex('来年、日本へ留学します。', 'らいねん、にほんへりゅうがくします。', "Kelasi yili Yaponiyaga o'qishga boraman."),
    more: [
      ex('もしお金があったら、アメリカに留学したいです。', 'もしおかねがあったら、あめりかにりゅうがくしたいです。', "Agar pulim bo'lsa, Amerikada o'qishni xohlardim."),
      ex('「留学したら、何を勉強するの？」「経済を勉強したい。」', '「りゅうがくしたら、なにをべんきょうするの？」「けいざいをべんきょうしたい。」', "\"Chet elga o'qishga borsang, nimani o'qiysan?\" — \"Iqtisodni o'qimoqchiman.\" (og'zaki)"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅲ guruh: 留学して, た-shakli 留学した, ～たら — 留学したら. Mamlakat 「へ」 yoki 「に」 bilan: 「日本へ留学します」. 16-darsdagi 「留学生」 — chet ellik talaba; 「留学」 — chet elda o'qish.",
    compounds: [c('留学生', 'りゅうがくせい', 'chet ellik talaba'), c('留学', 'りゅうがく', "chet elda o'qish")],
    kanjiInfo: [k('留', "qolmoq, to'xtamoq", 'to(meru)', 'ryuu, ru', 10), k('学', "o'qish, ilm", 'mana(bu)', 'gaku', 8)],
  }),
  verb({
    newCard: true, japaneseWord: '取ります', hiragana: 'とります', meaning: "(yoshi) ulg'aymoq, qarimoq [年を～]",
    frequency: 'Top 1000', pitchAccent: '①',
    forms: ['取って', '取った', '取らない', '取ります'],
    example: ex('年を取ったら、田舎で静かに生活したいです。', 'としをとったら、いなかでしずかにせいかつしたいです。', 'Qariganimda qishloqda tinch yashashni xohlayman.'),
    more: [
      ex('父は年を取りましたが、まだ元気です。', 'ちちはとしをとりましたが、まだげんきです。', 'Otam qarib qoldi, lekin hali baquvvat.'),
      ex('いくら年を取っても、勉強は楽しいです。', 'いくらとしをとっても、べんきょうはたのしいです。', "Odam qancha qarisa ham, o'qish zavqli."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅰ guruh, り → って: 取って, た-shakli 取った, ～たら — 取ったら. Bu ma'no faqat 「年を取ります」 birikmasida: \"yoshi ulg'aymoq\". 14-darsdagi 「取ります」 (olmoq) bilan bir fe'l. 8-darsdagi 「古い」 odamga aytilmaydi — 「年を取った人」 deyiladi.",
    compounds: [c('年を取ります', 'としをとります', "qarimoq, yoshi ulg'aymoq"), c('年', 'とし', 'yil; yosh')],
    kanjiInfo: [k('取', 'olmoq', 'to(ru)', 'shu', 8)],
  }),
  noun({
    japaneseWord: '田舎', hiragana: 'いなか', meaning: "qishloq; (o'z) tug'ilgan yurt",
    frequency: 'Top 2000', pitchAccent: '⓪',
    example: ex('夏休みに田舎へ帰ります。', 'なつやすみにいなかへかえります。', "Yozgi ta'tilda tug'ilgan yurtimga qaytaman."),
    more: [
      ex('わたしの田舎は小さい町ですが、静かでいい所です。', 'わたしのいなかはちいさいまちですが、しずかでいいところです。', 'Mening yurtim kichik shaharcha, lekin tinch va yaxshi joy.'),
      ex('「田舎へ帰ったら、何をするの？」「両親とゆっくり話したい。」', '「いなかへかえったら、なにをするの？」「りょうしんとゆっくりはなしたい。」', "\"Yurtingga qaytsang, nima qilasan?\" — \"Ota-onam bilan bemalol gaplashmoqchiman.\" (og'zaki)"),
    ],
    synonyms: [], antonyms: ['都会'],
    nuance: "Ikki ma'no: katta shahardan uzoq qishloq joy va o'z tug'ilgan yurti: 「田舎へ帰ります」. O'qilishi alohida: 田 (た, でん) va 舎 (しゃ) ning odatiy o'qilishi ishlamaydi — butun so'z いなか deb o'qiladi. Ziddi — katta shahar, 「都会」.",
    compounds: [c('田舎料理', 'いなかりょうり', 'qishloq taomlari'), c('田んぼ', 'たんぼ', 'sholipoya')],
    kanjiInfo: [k('田', 'sholipoya', 'ta', 'den', 5), k('舎', 'uy, bino', '-', 'sha', 8)],
  }),
  noun({
    japaneseWord: '大使館', hiragana: 'たいしかん', meaning: 'elchixona',
    frequency: 'Top 2000', pitchAccent: '③',
    example: ex('大使館へビザをもらいに行きます。', 'たいしかんへびざをもらいにいきます。', 'Elchixonaga viza olgani boraman.'),
    more: [
      ex('パスポートをなくしたら、すぐ大使館に電話してください。', 'ぱすぽーとをなくしたら、すぐたいしかんにでんわしてください。', "Pasportingizni yo'qotib qo'ysangiz, darhol elchixonaga qo'ng'iroq qiling."),
      ex('兄はタイの日本大使館で働いています。', 'あにはたいのにほんたいしかんではたらいています。', 'Akam Tailanddagi Yaponiya elchixonasida ishlaydi.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Bir davlatning boshqa davlatdagi vakolatxonasi: 「日本大使館」 — Yaponiya elchixonasi. 「大使」 (elchi) + 「館」 (bino) — 4-darsdagi 「図書館」, 「美術館」 dagi 「館」. Viza (20-darsdagi 「ビザ」) odatda shu yerda olinadi.",
    compounds: [c('大使', 'たいし', 'elchi'), c('領事館', 'りょうじかん', 'konsullik')],
    kanjiInfo: [DAI, k('使', 'ishlatmoq; elchi', 'tsuka(u)', 'shi', 8), k('館', 'katta bino, saroy', 'yakata', 'kan', 16)],
  }),
  noun({
    japaneseWord: 'グループ', hiragana: 'グループ', meaning: 'guruh',
    frequency: 'Top 1000', pitchAccent: '②',
    example: ex('グループで京都を旅行しました。', 'ぐるーぷできょうとをりょこうしました。', "Guruh bo'lib Kiotoga sayohat qildik."),
    more: [
      ex('このグループの人はみんな留学生です。', 'このぐるーぷのひとはみんなりゅうがくせいです。', 'Bu guruhdagilarning hammasi chet ellik talabalar.'),
      ex('「日曜日、グループで山に登るけど、一緒に行かない？」「いいね。」', '「にちようび、ぐるーぷでやまにのぼるけど、いっしょにいかない？」「いいね。」', "\"Yakshanba kuni guruh bo'lib toqqa chiqamiz, birga bormaysanmi?\" — \"Zo'r.\" (og'zaki)"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Bir maqsadda birlashgan bir necha kishi. 「グループで」 — \"guruh bo'lib\": 5-darsdagi 「一人で」 kabi, ish qanday tarkibda qilinishini bildiradi. Inglizcha \"group\" dan; musiqa guruhi ham 「グループ」.",
    compounds: [c('グループ旅行', 'グループりょこう', "guruh bo'lib sayohat"), c('グループで', 'グループで', "guruh bo'lib")],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: 'チャンス', hiragana: 'チャンス', meaning: 'imkoniyat, qulay fursat',
    frequency: 'Top 2000', pitchAccent: '①',
    example: ex('いいチャンスですから、頑張ってください。', 'いいちゃんすですから、がんばってください。', 'Bu yaxshi imkoniyat, shuning uchun astoydil harakat qiling.'),
    more: [
      ex('チャンスがあったら、日本へ留学したいです。', 'ちゃんすがあったら、にほんへりゅうがくしたいです。', "Imkoniyat bo'lsa, Yaponiyada o'qishni xohlayman."),
      ex('この町には日本語を話すチャンスがあまりありません。', 'このまちにはにほんごをはなすちゃんすがあまりありません。', 'Bu shaharda yaponcha gapirish imkoniyati kam.'),
    ],
    synonyms: ['機会'], antonyms: [],
    nuance: "Biror narsani qilish uchun qulay fursat: 「チャンスがあります」, 「いいチャンスです」. Nimaning imkoniyati ekanini oldidagi gap bildiradi (22-dars): 「日本語を話すチャンス」. Inglizcha \"chance\" dan; rasmiyrog'i — 「機会」.",
    compounds: [c('いいチャンス', 'いいチャンス', 'qulay fursat'), c('チャンスがあったら', 'チャンスがあったら', "imkoniyat bo'lsa")],
    kanjiInfo: [],
  }),
  word({
    japaneseWord: '億', hiragana: 'おく', meaning: 'yuz million (一億 — 100 000 000)',
    partOfSpeech: 'son', frequency: 'Top 1000', pitchAccent: '①',
    example: ex('日本には一億二千万人ぐらいの人が住んでいます。', 'にほんにはいちおくにせんまんにんぐらいのひとがすんでいます。', 'Yaponiyada taxminan yuz yigirma million kishi yashaydi.'),
    more: [
      ex('この町の新しい空港は八百億円かかりました。', 'このまちのあたらしいくうこうははっぴゃくおくえんかかりました。', 'Bu shaharning yangi aeroporti sakson milliard iyenaga tushdi.'),
      ex('「このビル、いくらだと思う？」「十億円ぐらいだと思う。」', '「このびる、いくらだとおもう？」「じゅうおくえんぐらいだとおもう。」', "\"Bu bino necha pul turadi deb o'ylaysan?\" — \"Taxminan bir milliard iyena bo'lsa kerak.\" (og'zaki)"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Yaponcha katta sonlar to'rt xonadan sanaladi: 3-darsdagi 「万」 (10 000) dan keyingi bosqich — 「億」. 一億 — 100 000 000, 十億 — bir milliard. Yolg'iz aytilmaydi, 「一億」 deyiladi. Million esa 「百万」.",
    compounds: [c('一億', 'いちおく', 'yuz million'), c('十億', 'じゅうおく', 'bir milliard')],
    kanjiInfo: [k('億', 'yuz million', '-', 'oku', 15)],
  }),
  adv({
    japaneseWord: 'もし[～たら]', hiragana: 'もし[～たら]', meaning: 'agar (～たら bilan)',
    frequency: 'Top 1000', pitchAccent: '①',
    example: ex('もし雨が降ったら、試合はありません。', 'もしあめがふったら、しあいはありません。', "Agar yomg'ir yog'sa, o'yin bo'lmaydi."),
    more: [
      ex('もし時間があったら、うちへ遊びに来てください。', 'もしじかんがあったら、うちへあそびにきてください。', "Agar vaqtingiz bo'lsa, uyimizga mehmonga keling."),
      ex('「もし一億円あったら、何をする？」「世界を旅行する。」', '「もしいちおくえんあったら、なにをする？」「せかいをりょこうする。」', "\"Agar yuz million iyenang bo'lsa, nima qilasan?\" — \"Dunyo bo'ylab sayohat qilaman.\" (og'zaki)"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Gap boshida, 「～たら」 bilan: \"agar ~ bo'lsa\". Gap faraz ekanini oldindan bildiradi: 「もし雨が降ったら」. Albatta bo'ladigan ishda qo'shilmaydi: 「十時になったら、出かけましょう」 — 「もし」 siz.",
    compounds: [c('もし～たら', 'もし～たら', "agar ~ bo'lsa"), c('もしよかったら', 'もしよかったら', "agar ma'qul bo'lsa")],
    kanjiInfo: [],
  }),
  adv({
    japaneseWord: 'いくら[～ても]', hiragana: 'いくら[～ても]', meaning: 'qancha ~sa ham (～ても bilan)',
    frequency: 'Top 2000', pitchAccent: '①',
    example: ex('いくら高くても、この辞書を買います。', 'いくらたかくても、このじしょをかいます。', "Qanchalik qimmat bo'lsa ham, bu lug'atni sotib olaman."),
    more: [
      ex('いくら練習しても、上手になりません。', 'いくられんしゅうしても、じょうずになりません。', 'Qancha mashq qilsam ham, mahoratim oshmayapti.'),
      ex('いくら呼んでも、だれも来ません。', 'いくらよんでも、だれもきません。', 'Qancha chaqirsam ham, hech kim kelmayapti.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "「～ても」 bilan: \"qancha ~sa ham\" — harakat yoki holat qanchalik kuchli bo'lsa ham, natija o'zgarmaydi: 「いくら高くても、買います」. 3-darsdagi 「いくら」 (necha pul) bilan bir so'z, lekin bu yerda narx emas, daraja.",
    compounds: [c('いくらですか', 'いくらですか', 'necha pul?'), c('いくらでも', 'いくらでも', "xohlagancha, qancha bo'lsa ham")],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: '転勤', hiragana: 'てんきん', meaning: "boshqa joyga (shaharga) ishga o'tkazilish (～します)",
    frequency: 'Top 5000', pitchAccent: '⓪',
    example: ex('来月、大阪へ転勤します。', 'らいげつ、おおさかへてんきんします。', "Kelasi oy Osakaga ishga o'tkazilaman."),
    more: [
      ex('もし転勤したら、家族と一緒に行きますか。', 'もしてんきんしたら、かぞくといっしょにいきますか。', "Agar boshqa shaharga o'tkazilsangiz, oilangiz bilan birga borasizmi?"),
      ex('父は転勤が多かったですから、わたしはいろいろな町に住みました。', 'ちちはてんきんがおおかったですから、わたしはいろいろなまちにすみました。', "Otam tez-tez boshqa shaharga ishga o'tkazilardi, shuning uchun men turli shaharlarda yashaganman."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Bir kompaniya ichida boshqa shahar yoki filialga ishga o'tkazilish. Fe'li 「転勤します」, joy 「へ」 yoki 「に」: 「大阪へ転勤します」. Ishni almashtirish emas — kompaniya o'sha, faqat ish joyi boshqa.",
    compounds: [c('転勤します', 'てんきんします', "boshqa joyga ishga o'tkazilmoq"), c('単身赴任', 'たんしんふにん', "oilasiz, yolg'iz boshqa shaharga ishga ketish")],
    kanjiInfo: [k('転', "aylanmoq, ag'darilmoq", 'koro(bu)', 'ten', 11), k('勤', 'xizmat qilmoq, ishlamoq', 'tsuto(meru)', 'kin, gon', 12)],
  }),
  noun({
    newCard: true, japaneseWord: 'こと', hiragana: 'こと', meaning: "ish, masala, narsa (「～のこと」 — ~ haqidagi gap, ~ masalasi)",
    frequency: 'Top 100', pitchAccent: '②',
    example: ex('時々田舎の家族のことを思い出します。', 'ときどきいなかのかぞくのことをおもいだします。', 'Ba\'zan qishloqdagi oilamni eslayman.'),
    more: [
      ex('仕事のことで、ちょっと話があります。', 'しごとのことで、ちょっとはなしがあります。', 'Ish masalasida biroz gapim bor.'),
      ex('「日本のこと、どう思う？」「いい国だと思う。」', '「にほんのこと、どうおもう？」「いいくにだとおもう。」', "\"Yaponiya haqida nima deb o'ylaysan?\" — \"Yaxshi davlat deb o'ylayman.\" (og'zaki)"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ot + 「のこと」 — o'sha narsa yoki kishi haqidagi gap, uning ishlari: 「家族のことが心配です」, 「ミラーさんのこと」 — Miller haqida. Kanjida 「事」. 18-darsdagi 「～ことができます」 dagi 「こと」 ham shu so'z.",
    compounds: [c('事', 'こと', 'ish, narsa (kanjida)'), c('～のこと', '～のこと', '~ haqida, ~ masalasi')],
    kanjiInfo: [],
  }),
  phrase({
    japaneseWord: '一杯飲みましょう', hiragana: 'いっぱいのみましょう', meaning: 'Bir qadah ichaylik! (birga ichishga taklif)',
    frequency: 'Boshqa', pitchAccent: '',
    example: ex('仕事が終わったら、一杯飲みましょう。', 'しごとがおわったら、いっぱいのみましょう。', 'Ish tugagach, bir qadah ichaylik.'),
    more: [
      ex('転勤の前に、みんなで一杯飲みましょう。', 'てんきんのまえに、みんなでいっぱいのみましょう。', 'Boshqa shaharga ketishingizdan oldin hammamiz bir qadah ichaylik.'),
      ex('「試合に勝ちましたね。」「ええ。今晩、一杯飲みましょう。」', '「しあいにかちましたね。」「ええ。こんばん、いっぱいのみましょう。」', "\"O'yinda yutdik-a!\" — \"Ha. Bugun kechqurun bir qadah ichaylik.\""),
    ],
    synonyms: [], antonyms: [],
    nuance: "「一杯」 — bir piyola, bir qadah (8-darsdagi 「もう一杯いかがですか」 dagi kabi). Odatda ishdan keyin birga ichishga, ko'pincha spirtli ichimlikka taklif. 「～ましょう」 — taklif shakli.",
    compounds: [c('一杯', 'いっぱい', "bir piyola; to'la"), c('もう一杯', 'もういっぱい', 'yana bir piyola')],
    kanjiInfo: [k('一', 'bir', 'hito(tsu)', 'ichi, itsu', 1), k('杯', 'piyola, qadah (sanoq)', 'sakazuki', 'hai', 8), k('飲', 'ichmoq', 'no(mu)', 'in', 12)],
  }),
  phrase({
    japaneseWord: '[いろいろ]お世話になりました', hiragana: '[いろいろ]おせわになりました', meaning: "Ko'rsatgan yordamlaringiz uchun rahmat",
    frequency: 'Top 2000', pitchAccent: '',
    example: ex('先生、いろいろお世話になりました。', 'せんせい、いろいろおせわになりました。', "Ustoz, ko'rsatgan barcha yordamlaringiz uchun rahmat."),
    more: [
      ex('三年間、ほんとうにお世話になりました。', 'さんねんかん、ほんとうにおせわになりました。', "Uch yil davomidagi g'amxo'rligingiz uchun chin dildan rahmat."),
      ex('「来週、国へ帰ります。いろいろお世話になりました。」「こちらこそ。どうぞお元気で。」', '「らいしゅう、くにへかえります。いろいろおせわになりました。」「こちらこそ。どうぞおげんきで。」', "\"Kelasi hafta vatanimga qaytaman. Hamma yordamlaringiz uchun rahmat.\" — \"Sizga ham rahmat. Sog'-salomat bo'ling!\""),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ketish, ishdan bo'shash yoki ko'chishda aytiladi: \"menga qilgan yaxshiliklaringiz uchun rahmat\". 2-darsdagi 「これからお世話になります」 — kelganda, oldinga qarab; bu esa o'tgan zamonda, xayrlashuvda. 「いろいろ」 — \"har tomonlama\".",
    compounds: [c('お世話になります', 'おせわになります', "g'amxo'rligingizga tayanaman (kelganda)"), c('世話', 'せわ', "g'amxo'rlik, qarash")],
    kanjiInfo: [k('世', 'dunyo, avlod', 'yo', 'sei, se', 5), k('話', 'gapirmoq; gap', 'hana(su), hanashi', 'wa', 13)],
  }),
  verb({
    japaneseWord: '頑張ります', hiragana: 'がんばります', meaning: 'harakat qilmoq, tirishmoq',
    frequency: 'Top 500', pitchAccent: '③',
    forms: ['頑張って', '頑張った', '頑張らない', '頑張ります'],
    example: ex('「来月、大阪へ転勤します。」「そうですか。頑張ってください。」', '「らいげつ、おおさかへてんきんします。」「そうですか。がんばってください。」', "\"Kelasi oy Osakaga ishga o'tkazilaman.\" — \"Shunaqami. Omad tilayman!\""),
    more: [
      ex('日本へ留学したら、毎日日本語の勉強を頑張ります。', 'にほんへりゅうがくしたら、まいにちにほんごのべんきょうをがんばります。', "Yaponiyaga o'qishga borsam, har kuni yapon tilini astoydil o'rganaman."),
      ex('「疲れた…」「もう少しだよ。頑張って！」', '「つかれた…」「もうすこしだよ。がんばって！」', "\"Charchadim…\" — \"Ozgina qoldi. Bo'sh kelma!\" (og'zaki)"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅰ guruh, り → って: 頑張って, た-shakli 頑張った, ～たら — 頑張ったら. Kuch-g'ayrat bilan tirishish: 「勉強を頑張ります」. 「頑張ってください」 — dalda: \"omad, bo'sh kelmang\"; do'stga qisqasi 「頑張って！」.",
    compounds: [c('頑張ってください', 'がんばってください', "Omad! Bo'sh kelmang!"), c('頑張れ', 'がんばれ', "Bo'sh kelma! (muxlislar hayqirig'i)")],
    kanjiInfo: [k('頑', "qaysar, qat'iy", '-', 'gan', 13), k('張', 'tortmoq, yoymoq', 'ha(ru)', 'chou', 11)],
  }),
  phrase({
    japaneseWord: 'どうぞお元気で', hiragana: 'どうぞおげんきで', meaning: "Sog'-salomat bo'ling! (uzoq xayrlashuvda)",
    frequency: 'Top 5000', pitchAccent: '',
    example: ex('「あした国へ帰ります。」「そうですか。どうぞお元気で。」', '「あしたくにへかえります。」「そうですか。どうぞおげんきで。」', "\"Ertaga vatanimga qaytaman.\" — \"Shunaqami. Sog'-salomat bo'ling!\""),
    more: [
      ex('皆さん、いろいろお世話になりました。どうぞお元気で。', 'みなさん、いろいろおせわになりました。どうぞおげんきで。', "Hammangizga yordamlaringiz uchun rahmat. Sog'-salomat bo'linglar!"),
      ex('「じゃ、元気でね。」「うん、そっちも元気でね。」', '「じゃ、げんきでね。」「うん、そっちもげんきでね。」', "\"Xo'p, sog' bo'l.\" — \"Ha, sen ham sog' bo'l.\" (og'zaki)"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Uzoq vaqtga ajralayotganda aytiladi: kimdir ko'chib ketsa, vataniga qaytsa; har kungi xayrlashuvda emas. 8-darsdagi 「お元気ですか」 — uzoq ko'rishmaganda so'raladi; 「お元気で」 esa uzoq ayriliq oldidan tilak.",
    compounds: [c('お元気ですか', 'おげんきですか', 'Yaxshimisiz?'), c('元気でね', 'げんきでね', "sog' bo'l (og'zaki)")],
    kanjiInfo: [GEN, KI],
  }),
];
