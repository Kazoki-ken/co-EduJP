/**
 * Minna no Nihongo I, 20-dars — source for data/minna-no-nihongo/lesson-20.json.
 * Word list and order follow the textbook's "Yangi so'zlar". This lesson
 * teaches the plain (casual) style, so many examples are casual speech between
 * friends or family, and nuances name the polite counterpart of each casual
 * word. Verb nuances give the group and the plain forms; verb pitch accents
 * are the dictionary-form accents (要る⓪, 調べる③, 直す②).
 * Build with scripts/lessons/build-lesson.cjs.
 */
const { word, k, ex, c, fromLesson } = require('./helpers.cjs');

const verb = (w) => word({ partOfSpeech: "fe'l", ...w });
const noun = (w) => word({ partOfSpeech: 'ot', ...w });
const pron = (w) => word({ partOfSpeech: 'olmosh', ...w });
const phrase = (w) => word({ partOfSpeech: 'ibora', ...w });

const DEN = k('電', 'elektr, chaqmoq', '-', 'den', 13);
const WA = k('話', 'gapirmoq; gap', 'hana(su), hanashi', 'wa', 13);
const MONO = k('物', 'narsa, buyum', 'mono', 'butsu, motsu', 8);

module.exports = [
  verb({
    japaneseWord: '要ります', hiragana: 'いります', meaning: "kerak bo'lmoq [ビザが～]",
    frequency: 'Top 500', pitchAccent: '⓪',
    forms: ['要って', '要った', '要らない', '要ります'],
    example: ex('日本で働きますから、ビザが要ります。', 'にほんではたらきますから、びざがいります。', 'Yaponiyada ishlayman, shuning uchun viza kerak.'),
    more: [
      ex('「コーヒー、要る？」「ううん、要らない。」', '「こーひー、いる？」「ううん、いらない。」', '"Qahva kerakmi?" — "Yo\'q, kerak emas." (og\'zaki)'),
      ex('お金が要るから、銀行へ行く。', 'おかねがいるから、ぎんこうへいく。', "Pul kerak, shuning uchun bankka boraman. (og'zaki)"),
    ],
    synonyms: [], antonyms: [],
    nuance: "～iru bilan tugasa ham Ⅰ guruh: り → って — 要って, 要らない (いない emas). Oddiy shakli 要る. Kerakli narsa 「が」 bilan: 「ビザが要ります」. 10-darsdagi 「います」 (いる, Ⅱ guruh) bilan o'qilishi bir xil — adashtirmang.",
    compounds: [c('要らない', 'いらない', 'kerak emas (rad etish)'), c('必要', 'ひつよう', 'zarur, kerakli')],
    kanjiInfo: [k('要', 'kerak; asosiy', 'i(ru), kaname', 'you', 9)],
  }),
  verb({
    japaneseWord: '調べます', hiragana: 'しらべます', meaning: "tekshirmoq, qidirib topmoq (lug'atdan va h.k.)",
    frequency: 'Top 1000', pitchAccent: '③',
    forms: ['調べて', '調べた', '調べない', '調べます'],
    example: ex('この漢字の読み方を辞書で調べます。', 'このかんじのよみかたをじしょでしらべます。', "Bu kanjining o'qilishini lug'atdan qarayman."),
    more: [
      ex('電車の時間をパソコンで調べた。', 'でんしゃのじかんをぱそこんでしらべた。', "Poyezd vaqtini kompyuterdan qaradim. (og'zaki)"),
      ex('「ホテルの電話番号、わかる？」「ちょっと待って。調べるね。」', '「ほてるのでんわばんごう、わかる？」「ちょっとまって。しらべるね。」', '"Mehmonxonaning telefon raqamini bilasanmi?" — "Bir daqiqa. Qarab ko\'raman."'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅱ guruh: 調べて, 調べない; oddiy shakli 調べる. Nimani — 「を」, nima orqali — 「で」: 「辞書で調べます」. Noma'lum ma'lumotni izlab topish ham, sababini tekshirish ham. 16-darsdagi 「確認」 esa — bilgan narsaning to'g'riligini tasdiqlash.",
    compounds: [c('調べ物', 'しらべもの', "ma'lumot qidirish (ishi)"), c('調査', 'ちょうさ', "tadqiqot, so'rov")],
    kanjiInfo: [k('調', 'tekshirmoq; ohang', 'shira(beru)', 'chou', 15)],
  }),
  verb({
    japaneseWord: '直します', hiragana: 'なおします', meaning: "tuzatmoq, to'g'rilamoq",
    frequency: 'Top 1000', pitchAccent: '②',
    forms: ['直して', '直した', '直さない', '直します'],
    example: ex('先生がわたしのレポートを直しました。', 'せんせいがわたしのれぽーとをなおしました。', "O'qituvchi mening hisobotimni tuzatdi."),
    more: [
      ex('父がラジオを直しました。', 'ちちがらじおをなおしました。', 'Otam radioni tuzatdi.'),
      ex('「この漢字、ちょっと違うよ。」「あ、すぐ直す。」', '「このかんじ、ちょっとちがうよ。」「あ、すぐなおす。」', '"Bu kanji biroz noto\'g\'ri." — "Voy, hozir tuzataman." (og\'zaki)'),
    ],
    synonyms: ['修理します'], antonyms: [],
    nuance: "Ⅰ guruh, し → して: 直して; oddiy shakli 直す, 直さない. Buzilgan narsani ham (「ラジオを直します」), xatoni ham (「字を直します」) tuzatish. Mashina, kompyuter kabi mexanizmni usta ta'mirlashi rasmiyroq — 「修理します」.",
    compounds: [c('直ります', 'なおります', "tuzalmoq, to'g'rilanmoq (o'zi)"), c('書き直します', 'かきなおします', 'qayta yozmoq')],
    kanjiInfo: [k('直', "to'g'ri; tuzatmoq", 'nao(su), nao(ru)', 'choku, jiki', 8)],
  }),
  verb({
    japaneseWord: '修理します', hiragana: 'しゅうりします', meaning: "ta'mirlamoq",
    frequency: 'Top 2000', pitchAccent: '①',
    forms: ['修理して', '修理した', '修理しない', '修理します'],
    example: ex('この時計屋は古い時計も修理します。', 'このとけいやはふるいとけいもしゅうりします。', "Bu soat ustaxonasi eski soatlarni ham ta'mirlaydi."),
    more: [
      ex('この冷蔵庫はもう古いから、修理しない。新しい冷蔵庫を買う。', 'このれいぞうこはもうふるいから、しゅうりしない。あたらしいれいぞうこをかう。', "Bu muzlatgich allaqachon eski, ta'mirlatmayman. Yangisini sotib olaman. (og'zaki)"),
      ex('エアコンを修理しましたから、部屋は涼しいです。', 'えあこんをしゅうりしましたから、へやはすずしいです。', "Konditsionerni ta'mirlatdik, shuning uchun xona salqin."),
    ],
    synonyms: ['直します'], antonyms: [],
    nuance: "Ⅲ guruh: 修理して; oddiy shakli 修理する, 修理しない. Faqat buyum va mexanizm uchun: mashina, kompyuter, soat, uy. 「直します」 kengroq — xatoni, yozuvni ham tuzatadi; 「修理」 esa faqat buzilgan narsani ta'mirlash.",
    compounds: [c('修理屋', 'しゅうりや', "ta'mirlash ustaxonasi"), c('修理代', 'しゅうりだい', "ta'mirlash haqi")],
    kanjiInfo: [k('修', "tuzatmoq; o'rganmoq", 'osa(meru)', 'shuu, shu', 10), k('理', 'mantiq, tartib', '-', 'ri', 11)],
  }),
  verb({
    japaneseWord: '電話します', hiragana: 'でんわします', meaning: "qo'ng'iroq qilmoq",
    frequency: 'Top 500', pitchAccent: '⓪',
    forms: ['電話して', '電話した', '電話しない', '電話します'],
    example: ex('夜、母に電話します。', 'よる、ははにでんわします。', "Kechqurun onamga qo'ng'iroq qilaman."),
    more: [
      ex('「あとで電話する。」「うん、わかった。」', '「あとででんわする。」「うん、わかった。」', '"Keyinroq qo\'ng\'iroq qilaman." — "Xo\'p, tushundim." (og\'zaki)'),
      ex('きのう友達のうちに電話したけど、いなかった。', 'きのうともだちのうちにでんわしたけど、いなかった。', "Kecha do'stimning uyiga qo'ng'iroq qildim, lekin u uyda yo'q ekan. (og'zaki)"),
    ],
    synonyms: ['電話をかけます'], antonyms: [],
    nuance: "Ⅲ guruh: 電話して; oddiy shakli 電話する, 電話しない. Kimga — 「に」: 「母に電話します」. 7-darsdagi 「電話をかけます」 bilan ma'nosi bir xil; 「電話します」 qisqaroq, so'zlashuvda ko'proq. 3-darsdagi 「電話」 (telefon) dan yasalgan.",
    compounds: [c('電話番号', 'でんわばんごう', 'telefon raqami'), c('携帯電話', 'けいたいでんわ', 'mobil telefon')],
    kanjiInfo: [DEN, WA],
  }),
  pron({
    japaneseWord: '僕', hiragana: 'ぼく', meaning: "men (erkaklar, og'zaki)",
    frequency: 'Top 500', pitchAccent: '①',
    example: ex('「何、飲む？」「僕はコーヒー。」', '「なに、のむ？」「ぼくはこーひー。」', '"Nima ichasan?" — "Men qahva." (og\'zaki)'),
    more: [
      ex('僕の兄は銀行員です。', 'ぼくのあにはぎんこういんです。', 'Akam bank xodimi.'),
      ex('「あした、京都へ行く。」「僕も行く。」', '「あした、きょうとへいく。」「ぼくもいく。」', '"Ertaga Kiotoga boraman." — "Men ham boraman." (og\'zaki)'),
    ],
    synonyms: ['私'], antonyms: [],
    nuance: "Erkaklar va o'g'il bolalar o'zini shunday ataydi: 「わたし」 dan erkinroq, lekin yumshoq va odobli. Do'stlar, oila orasida; rasmiy vaziyatda — 1-darsdagi 「私（わたし）」. 「俺」 — dag'alroq. Ayollar odatda 「わたし」 deydi.",
    compounds: [c('僕たち', 'ぼくたち', "biz (erkaklar, og'zaki)"), c('俺', 'おれ', "men (erkaklar, juda erkin)")],
    kanjiInfo: [k('僕', 'men (erkak); xizmatkor', 'shimobe', 'boku', 14)],
  }),
  pron({
    japaneseWord: '君', hiragana: 'きみ', meaning: "sen (erkaklar, og'zaki)",
    frequency: 'Top 1000', pitchAccent: '⓪',
    example: ex('君も来る？', 'きみもくる？', "Sen ham kelasanmi? (og'zaki)"),
    more: [
      ex('これは君の傘？', 'これはきみのかさ？', "Bu sening soyaboningmi? (og'zaki)"),
      ex('「君はどうするの？」「僕も帰る。」', '「きみはどうするの？」「ぼくもかえる。」', '"Sen nima qilasan?" — "Men ham uyga qaytaman."'),
    ],
    synonyms: ['あなた'], antonyms: [],
    nuance: "Asosan erkaklar tengdosh yoki o'zidan kichikka aytadi; yuqoridan, mensimay gapirgandek eshitilishi mumkin — kattalarga aytilmaydi. Ko'pincha ism + 「さん」 bilan murojaat qilinadi. Kanjisi 1-darsdagi 「～君」 bilan bir xil.",
    compounds: [c('君たち', 'きみたち', "sizlar (og'zaki)")],
    kanjiInfo: [k('君', 'sen; hukmdor', 'kimi', 'kun', 7)],
  }),
  fromLesson(1, '～君'),
  word({
    japaneseWord: 'うん', hiragana: 'うん', meaning: "ha, xo'p (og'zaki)",
    partOfSpeech: 'undov', frequency: 'Top 500', pitchAccent: '①',
    example: ex('「あした来る？」「うん、来る。」', '「あしたくる？」「うん、くる。」', '"Ertaga kelasanmi?" — "Ha, kelaman."'),
    more: [
      ex('「おなか、すいた？」「うん、すいた。」', '「おなか、すいた？」「うん、すいた。」', '"Qorning ochdimi?" — "Ha, ochdi."'),
      ex('「じゃ、またあした。」「うん、またね。」', '「じゃ、またあした。」「うん、またね。」', '"Xo\'p, ertagacha." — "Ha, ko\'rishguncha."'),
    ],
    synonyms: ['はい', 'ええ'], antonyms: ['ううん'],
    nuance: "「はい」 ning og'zaki shakli: faqat do'stlar va oila bilan. Kattalarga, o'qituvchiga 「うん」 deyish qo'pol — 1-darsdagi 「はい」 yoki 6-darsdagi 「ええ」 deyiladi. Rad javobi — 「ううん」; ikkalasini adashtirmang.",
    compounds: [],
    kanjiInfo: [],
  }),
  word({
    japaneseWord: 'ううん', hiragana: 'ううん', meaning: "yo'q (og'zaki)",
    partOfSpeech: 'undov', frequency: 'Top 1000', pitchAccent: '',
    example: ex('「コーヒー飲む？」「ううん、いらない。」', '「こーひーのむ？」「ううん、いらない。」', '"Qahva ichasanmi?" — "Yo\'q, kerak emas."'),
    more: [
      ex('「きのう、学校へ行った？」「ううん、行かなかった。」', '「きのう、がっこうへいった？」「ううん、いかなかった。」', '"Kecha maktabga bordingmi?" — "Yo\'q, bormadim."'),
      ex('「今、忙しい？」「ううん、暇だよ。」', '「いま、いそがしい？」「ううん、ひまだよ。」', '"Hozir bandmisan?" — "Yo\'q, bo\'shman."'),
    ],
    synonyms: ['いいえ'], antonyms: ['うん'],
    nuance: "1-darsdagi 「いいえ」 ning og'zaki shakli, faqat yaqinlar bilan; kattalarga 「いいえ」 deyiladi. 「うん」 (ha) bilan adashtirmang: 「ううん」 — ikki bo'g'inli, cho'ziqroq aytiladi. Yana bir og'zaki shakli — 「いや」.",
    compounds: [c('いや', 'いや', "yo'q (og'zaki, ko'proq erkaklar)")],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: 'サラリーマン', hiragana: 'サラリーマン', meaning: 'idora xodimi (oylik oluvchi)',
    frequency: 'Top 2000', pitchAccent: '③',
    example: ex('父はサラリーマンです。', 'ちちはさらりーまんです。', 'Otam idora xodimi.'),
    more: [
      ex('朝の電車はサラリーマンが多い。', 'あさのでんしゃはさらりーまんがおおい。', "Ertalabki poyezdda idora xodimlari ko'p. (og'zaki)"),
      ex('兄はサラリーマンをやめて、店を始めた。', 'あにはさらりーまんをやめて、みせをはじめた。', "Akam idoradagi ishini tashlab, do'kon ochdi. (og'zaki)"),
    ],
    synonyms: ['会社員'], antonyms: [],
    nuance: "Inglizcha \"salary\" + \"man\" dan yasalgan yaponcha so'z: kompaniyada oylik maosh oluvchi xodim, asosan erkak. 1-darsdagi 「会社員」 — rasmiyroq, hujjatlarda yoziladi. Ayol idora xodimi — 「OL」.",
    compounds: [c('会社員', 'かいしゃいん', 'firma xodimi'), c('OL', 'オーエル', 'ayol idora xodimi')],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: 'ことば', hiragana: 'ことば', meaning: "so'z; til",
    frequency: 'Top 500', pitchAccent: '③',
    example: ex('このことばは辞書にない。', 'このことばはじしょにない。', "Bu so'z lug'atda yo'q. (og'zaki)"),
    more: [
      ex('このことばの読み方を調べます。', 'このことばのよみかたをしらべます。', "Bu so'zning o'qilishini qarab chiqaman."),
      ex('いろいろな国のことばを勉強したい。', 'いろいろなくにのことばをべんきょうしたい。', "Turli mamlakatlarning tillarini o'rganmoqchiman. (og'zaki)"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ikki ma'no: alohida so'z (「このことば」) va til (「国のことば」). Kanjida 「言葉」. Aniq til nomi uchun 2-darsdagi 「～語」 ishlatiladi: 「日本語」. 「ことば」 kengroq — nutq, so'z boyligini ham bildiradi.",
    compounds: [c('言葉', 'ことば', "so'z; til (kanjida)"), c('話しことば', 'はなしことば', "og'zaki nutq")],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: '物価', hiragana: 'ぶっか', meaning: 'narx-navo',
    frequency: 'Top 2000', pitchAccent: '⓪',
    example: ex('東京は物価が高いです。', 'とうきょうはぶっかがたかいです。', 'Tokioda narx-navo qimmat.'),
    more: [
      ex('「日本は物価が高い？」「うん、ちょっと高い。」', '「にほんはぶっかがたかい？」「うん、ちょっとたかい。」', '"Yaponiyada narx-navo qimmatmi?" — "Ha, biroz qimmat."'),
      ex('わたしの国は日本より物価が安いです。', 'わたしのくにはにほんよりぶっかがやすいです。', 'Mening mamlakatimda narx-navo Yaponiyadagidan arzon.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Umumiy narxlar darajasi, bitta narsaning narxi emas: 「物価が高い／安い」. Bitta narsaning narxi — 「値段」; so'rash — 3-darsdagi 「いくら」. 「物」 bu yerda ぶつ emas, ぶっ deb o'qiladi.",
    compounds: [c('値段', 'ねだん', 'narx (bitta narsaning)'), c('物価高', 'ぶっかだか', 'qimmatchilik')],
    kanjiInfo: [MONO, k('価', 'narx, qiymat', 'atai', 'ka', 8)],
  }),
  noun({
    japaneseWord: '着物', hiragana: 'きもの', meaning: 'kimono (yapon milliy kiyimi)',
    frequency: 'Top 2000', pitchAccent: '⓪',
    example: ex('京都で着物の人をたくさん見ました。', 'きょうとできもののひとをたくさんみました。', "Kiotoda kimono kiygan odamlarni ko'p ko'rdim."),
    more: [
      ex('「その着物、きれいだね。」「ありがとう。母のだよ。」', '「そのきもの、きれいだね。」「ありがとう。ははのだよ。」', '"Kimonong chiroyli-ya." — "Rahmat. Onamniki."'),
      ex('日本のお土産に着物を買いました。', 'にほんのおみやげにきものをかいました。', "Yaponiyadan esdalik sovg'a qilib kimono sotib oldim."),
    ],
    synonyms: [], antonyms: [],
    nuance: "So'zma-so'z \"kiyiladigan narsa\": 「着」 (kiymoq) + 「物」. Hozir bayram, to'y, choy marosimida kiyiladi. Yozgi yengil turi — 「浴衣（ゆかた）」. G'arbcha kiyim — 「洋服」; umuman kiyim — 15-darsdagi 「服」.",
    compounds: [c('浴衣', 'ゆかた', 'yukata (yozgi yengil kimono)'), c('洋服', 'ようふく', "g'arbcha kiyim")],
    kanjiInfo: [k('着', 'kiymoq; yetib kelmoq', 'ki(ru), tsu(ku)', 'chaku', 12), MONO],
  }),
  noun({
    japaneseWord: 'ビザ', hiragana: 'ビザ', meaning: 'viza',
    frequency: 'Top 5000', pitchAccent: '①',
    example: ex('わたしのビザは来年の三月までです。', 'わたしのびざはらいねんのさんがつまでです。', 'Mening vizam kelasi yilning martigacha.'),
    more: [
      ex('「日本に行くの？ビザは？」「もうもらった。」', '「にほんにいくの？びざは？」「もうもらった。」', '"Yaponiyaga borasanmi? Viza-chi?" — "Allaqachon oldim."'),
      ex('留学生はビザが要ります。', 'りゅうがくせいはびざがいります。', 'Chet ellik talabalarga viza kerak.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Chet davlatga kirish va u yerda yashash ruxsati. 「ビザが要ります」 — viza kerak, 「ビザをもらいます」 — viza olmoq (7-darsdagi 「もらいます」). Turlari: 「留学ビザ」, 「観光ビザ」. 14-darsdagi 「パスポート」 ga qo'yiladi.",
    compounds: [c('留学ビザ', 'りゅうがくビザ', 'talabalik vizasi'), c('観光ビザ', 'かんこうビザ', 'turistik viza')],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: '初め', hiragana: 'はじめ', meaning: 'boshi, boshlanishi',
    frequency: 'Top 1000', pitchAccent: '⓪',
    example: ex('来月の初めに国へ帰ります。', 'らいげつのはじめにくにへかえります。', 'Kelasi oyning boshida vatanimga qaytaman.'),
    more: [
      ex('この映画、初めはおもしろくなかったけど、終わりはよかった。', 'このえいが、はじめはおもしろくなかったけど、おわりはよかった。', "Bu kinoning boshi qiziq emas edi, lekin oxiri yaxshi bo'ldi. (og'zaki)"),
      ex('四月の初めは桜がきれいです。', 'しがつのはじめはさくらがきれいです。', 'Aprel boshida sakura chiroyli bo\'ladi.'),
    ],
    synonyms: [], antonyms: ['終わり'],
    nuance: "Vaqt yoki voqeaning boshlanish qismi: 「来月の初め」, 「初めは～」. 12-darsdagi 「初めて」 (birinchi marta) bilan adashtirmang. Ziddi — 「終わり」. Ish boshlanishi 「始め」 deb ham yoziladi (14-darsdagi 「始めます」 dan).",
    compounds: [c('初めに', 'はじめに', 'avvalida, eng avval'), c('月初め', 'つきはじめ', 'oy boshi')],
    kanjiInfo: [k('初', 'birinchi, boshlanish', 'haji(me), hatsu', 'sho', 7)],
  }),
  noun({
    japaneseWord: '終わり', hiragana: 'おわり', meaning: 'oxiri, tugashi',
    frequency: 'Top 1000', pitchAccent: '⓪',
    example: ex('今月の終わりに試験があります。', 'こんげつのおわりにしけんがあります。', 'Shu oyning oxirida imtihon bor.'),
    more: [
      ex('「映画、どうだった？」「終わりがよかった。」', '「えいが、どうだった？」「おわりがよかった。」', '"Kino qanday bo\'ldi?" — "Oxiri yaxshi ekan."'),
      ex('夏休みの終わりに宿題をしました。', 'なつやすみのおわりにしゅくだいをしました。', "Yozgi ta'til oxirida uy vazifasini qildim."),
    ],
    synonyms: [], antonyms: ['初め'],
    nuance: "4-darsdagi 「終わります」 (tugamoq) fe'lining ot shakli — ます oldidagi negiz. 「月の終わり」 — oy oxiri. Ziddi — 「初め」. Ish tugaganini e'lon qilish: 「きょうはこれで終わりです」 — bugun shu bilan tamom.",
    compounds: [c('終わります', 'おわります', 'tugamoq'), c('おしまい', 'おしまい', "tamom, oxiri (og'zaki)")],
    kanjiInfo: [k('終', 'tugamoq, oxir', 'o(waru)', 'shuu', 11)],
  }),
  pron({
    japaneseWord: 'こっち', hiragana: 'こっち', meaning: "bu yer, bu tomon (「こちら」 ning og'zaki shakli)",
    frequency: 'Top 1000', pitchAccent: '③',
    example: ex('こっちに来て。', 'こっちにきて。', "Bu yoqqa kel. (og'zaki)"),
    more: [
      ex('「どっちがいい？」「こっちがいい。」', '「どっちがいい？」「こっちがいい。」', '"Qaysi biri yaxshi?" — "Mana bunisi."'),
      ex('こっちの店のほうが安いよ。', 'こっちのみせのほうがやすいよ。', "Bu yerdagi do'kon arzonroq. (og'zaki)"),
    ],
    synonyms: ['こちら'], antonyms: [],
    nuance: "3-darsdagi 「こちら」 ning og'zaki shakli: do'stlar va oila bilan. Ma'nolari bir xil: yo'nalish (「こっちに来て」), so'zlovchi yonidagi joy va ikkitadan biri (「こっちがいい」). Mijozga, kattalarga — 「こちら」.",
    compounds: [c('こちら', 'こちら', 'bu tomon (muloyim)')],
    kanjiInfo: [],
  }),
  pron({
    japaneseWord: 'そっち', hiragana: 'そっち', meaning: "o'sha yer, o'sha tomon (「そちら」 ning og'zaki shakli)",
    frequency: 'Top 1000', pitchAccent: '③',
    example: ex('「そっちは寒い？」「うん、とても寒い。」', '「そっちはさむい？」「うん、とてもさむい。」', '"U yoqda sovuqmi?" — "Ha, juda sovuq." (telefonda)'),
    more: [
      ex('そっちのかばん、取って。', 'そっちのかばん、とって。', "O'sha sumkani olib ber. (og'zaki)"),
      ex('あとでそっちに行くね。', 'あとでそっちにいくね。', "Keyinroq oldingga boraman. (og'zaki)"),
    ],
    synonyms: ['そちら'], antonyms: [],
    nuance: "3-darsdagi 「そちら」 ning og'zaki shakli. Suhbatdosh yonidagi joy yoki narsa: 「そっちのかばん」. 4-darsdagi 「そちら」 kabi telefonda suhbatdosh turgan joy: 「そっちは寒い？」 — u yoqda sovuqmi? Muloyim — 「そちら」.",
    compounds: [c('そちら', 'そちら', "o'sha tomon (muloyim)")],
    kanjiInfo: [],
  }),
  pron({
    japaneseWord: 'あっち', hiragana: 'あっち', meaning: "u yer, u tomon (「あちら」 ning og'zaki shakli)",
    frequency: 'Top 1000', pitchAccent: '③',
    example: ex('トイレはあっちだよ。', 'といれはあっちだよ。', "Hojatxona u yoqda. (og'zaki)"),
    more: [
      ex('あっちに大きい公園がある。', 'あっちにおおきいこうえんがある。', "U yoqda katta bog' bor. (og'zaki)"),
      ex('「駅はどっち？」「あっち。」', '「えきはどっち？」「あっち。」', '"Bekat qaysi tomonda?" — "Ana u yoqda."'),
    ],
    synonyms: ['あちら'], antonyms: [],
    nuance: "3-darsdagi 「あちら」 ning og'zaki shakli: so'zlovchidan ham, tinglovchidan ham uzoq joy yoki tomon. Do'kon xodimi mijozga 「あちら」 deydi; 「あっち」 — do'stlar va oila orasida. Ko'rsatkich barmoq bilan birga ko'p aytiladi.",
    compounds: [c('あちら', 'あちら', 'u tomon (muloyim)')],
    kanjiInfo: [],
  }),
  pron({
    japaneseWord: 'どっち', hiragana: 'どっち', meaning: "qaysi biri; qayer (「どちら」 ning og'zaki shakli)",
    frequency: 'Top 1000', pitchAccent: '①',
    example: ex('「コーヒーと紅茶、どっちがいい？」「コーヒー。」', '「こーひーとこうちゃ、どっちがいい？」「こーひー。」', '"Qahva yoki choy — qaysi birini xohlaysan?" — "Qahva."'),
    more: [
      ex('駅はどっち？', 'えきはどっち？', "Bekat qaysi tomonda? (og'zaki)"),
      ex('「野球とサッカー、どっちが好き？」「どっちも好き。」', '「やきゅうとさっかー、どっちがすき？」「どっちもすき。」', '"Beysbol va futbol — qaysi biri senga yoqadi?" — "Ikkalasi ham."'),
    ],
    synonyms: ['どちら'], antonyms: [],
    nuance: "3- va 12-darsdagi 「どちら」 ning og'zaki shakli: ikkitadan tanlash (「どっちがいい？」) va yo'nalish (「駅はどっち？」). 12-darsdagi 「どちらも」 o'rniga — 「どっちも」. Uch va undan ko'pdan tanlashda — 8-darsdagi 「どれ」.",
    compounds: [c('どっちも', 'どっちも', "ikkalasi ham (og'zaki)")],
    kanjiInfo: [],
  }),
  word({
    japaneseWord: 'この間', hiragana: 'このあいだ', meaning: "yaqinda, o'tgan kuni",
    partOfSpeech: 'ravish', frequency: 'Top 1000', pitchAccent: '⓪',
    example: ex('この間、京都へ行きました。', 'このあいだ、きょうとへいきました。', 'Yaqinda Kiotoga bordim.'),
    more: [
      ex('この間はありがとう。', 'このあいだはありがとう。', "O'tgan safar uchun rahmat. (og'zaki)"),
      ex('「この間の映画、どうだった？」「おもしろかったよ。」', '「このあいだのえいが、どうだった？」「おもしろかったよ。」', '"O\'tgan kungi kino qanday bo\'ldi?" — "Qiziq bo\'ldi."'),
    ],
    synonyms: ['先日'], antonyms: [],
    nuance: "Yaqin o'tmishdagi noaniq vaqt — bir necha kun yoki hafta oldin; o'tgan zamon bilan keladi. Ot oldida 「の」: 「この間の映画」. Qayta uchrashganda: 「この間はありがとうございました」. 10-darsdagi 「間」 (ora) dan.",
    compounds: [c('この間はどうも', 'このあいだはどうも', "o'tgan safar uchun rahmat"), c('先日', 'せんじつ', "yaqinda, o'tgan kuni (rasmiy)")],
    kanjiInfo: [k('間', 'oraliq, orasi', 'aida, ma', 'kan, ken', 12)],
  }),
  word({
    japaneseWord: 'みんなで', hiragana: 'みんなで', meaning: 'hammamiz birga',
    partOfSpeech: 'ravish', frequency: 'Top 2000', pitchAccent: '',
    example: ex('週末、みんなで海へ行かない？', 'しゅうまつ、みんなでうみへいかない？', "Dam olish kuni hammamiz birga dengizga bormaymizmi? (og'zaki)"),
    more: [
      ex('きのうはみんなで晩ごはんを食べた。', 'きのうはみんなでばんごはんをたべた。', "Kecha hammamiz birga kechki ovqat yedik. (og'zaki)"),
      ex('日曜日は家族みんなで公園へ行きます。', 'にちようびはかぞくみんなでこうえんへいきます。', "Yakshanba kuni butun oila bilan bog'ga boramiz."),
    ],
    synonyms: ['一緒に'], antonyms: ['一人で'],
    nuance: "11-darsdagi 「みんな」 + 「で」: hamma bir guruh bo'lib, birgalikda qiladi. 「みんなが来ました」 — hamma keldi (ega). 5-darsdagi 「一人で」 (yolg'iz) ning ziddi. Taklifda ko'p: 「みんなで行きませんか」.",
    compounds: [c('家族みんなで', 'かぞくみんなで', 'butun oila bilan'), c('二人で', 'ふたりで', 'ikkovlon, ikki kishi bo\'lib')],
    kanjiInfo: [],
  }),
  word({
    japaneseWord: '～けど', hiragana: '～けど', meaning: "~, lekin ~ (「が」 ning og'zaki shakli)",
    partOfSpeech: "bog'lovchi", frequency: 'Top 100', pitchAccent: '',
    example: ex('この店は安いけど、おいしくない。', 'このみせはやすいけど、おいしくない。', "Bu do'kon arzon, lekin taomi mazali emas. (og'zaki)"),
    more: [
      ex('行きたいけど、時間がない。', 'いきたいけど、じかんがない。', "Borgim keladi-yu, vaqtim yo'q. (og'zaki)"),
      ex('「あした暇？」「暇だけど、どうして？」', '「あしたひま？」「ひまだけど、どうして？」', '"Ertaga bo\'shmisan?" — "Bo\'shman, nimaga edi?"'),
    ],
    synonyms: ['～が、～'], antonyms: [],
    nuance: "8-darsdagi 「～が、～」 ning og'zaki shakli: 「安いけど、おいしくない」. Oddiy shakl bilan ham, です／ます bilan ham keladi. Gapni yumshatib, savolga o'tishda ham: 「暇だけど、どうして？」. To'liqroq shakli — 「けれども」.",
    compounds: [c('けれども', 'けれども', "lekin, ammo (to'liqroq)"), c('だけど', 'だけど', "lekin (gap boshida, og'zaki)")],
    kanjiInfo: [],
  }),
  phrase({
    japaneseWord: '国へ帰るの？', hiragana: 'くにへかえるの？', meaning: "Vataningga qaytasanmi? (og'zaki)",
    frequency: 'Boshqa', pitchAccent: '',
    example: ex('「夏休みは国へ帰るの？」「うん、帰る。」', '「なつやすみはくにへかえるの？」「うん、かえる。」', '"Yozgi ta\'tilda vataningga qaytasanmi?" — "Ha, qaytaman."'),
    more: [
      ex('「いつ国へ帰るの？」「来月の初め。」', '「いつくにへかえるの？」「らいげつのはじめ。」', '"Vataningga qachon qaytasan?" — "Kelasi oy boshida."'),
      ex('「冬休みは国へ帰るの？」「ううん、帰らない。日本にいる。」', '「ふゆやすみはくにへかえるの？」「ううん、かえらない。にほんにいる。」', '"Qishki ta\'tilda vataningga qaytasanmi?" — "Yo\'q, qaytmayman. Yaponiyada qolaman."'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Oddiy shakl + 「の？」 — do'stona savol, 「国へ帰りますか」 ning og'zaki muqobili. 「の」 qiziqish bilan so'rashni bildiradi, ko'tarilgan ohangda aytiladi. Javob oddiy shaklda: 「うん、帰る」. 3-darsdagi 「[お]国」, 5-darsdagi 「帰ります」.",
    compounds: [c('帰ります', 'かえります', 'qaytmoq'), c('[お]国', '[お]くに', 'vatan, mamlakat')],
    kanjiInfo: [k('国', 'davlat, mamlakat', 'kuni', 'koku', 8), k('帰', 'qaytmoq', 'kae(ru)', 'ki', 10)],
  }),
  phrase({
    japaneseWord: 'どうするの？', hiragana: 'どうするの？', meaning: "Nima qilasan? (og'zaki)",
    frequency: 'Top 5000', pitchAccent: '',
    example: ex('「あしたの休み、どうするの？」「うちで寝る。」', '「あしたのやすみ、どうするの？」「うちでねる。」', '"Ertangi dam olish kunida nima qilasan?" — "Uyda uxlayman."'),
    more: [
      ex('「会社をやめて、どうするの？」「国へ帰る。」', '「かいしゃをやめて、どうするの？」「くにへかえる。」', '"Ishdan ketib, nima qilasan?" — "Vatanimga qaytaman."'),
      ex('「晩ごはん、どうするの？」「外で食べる。」', '「ばんごはん、どうするの？」「そとでたべる。」', '"Kechki ovqatni nima qilasan?" — "Tashqarida yeyman."'),
    ],
    synonyms: [], antonyms: [],
    nuance: "「どうしますか」 ning og'zaki shakli: 6-darsdagi 「します」 ning oddiy shakli 「する」 + 「の？」. Suhbatdoshning rejasi yoki qarori haqida qiziqib so'raydi. 「の」 siz 「どうする？」 ham deyiladi. Muloyim vaziyatda — 「どうしますか」.",
    compounds: [c('どうしますか', 'どうしますか', 'Nima qilasiz? (muloyim)')],
    kanjiInfo: [],
  }),
  phrase({
    japaneseWord: 'どうしようかな', hiragana: 'どうしようかな', meaning: 'Nima qilsam ekan-a?',
    frequency: 'Top 5000', pitchAccent: '',
    example: ex('「パーティー、行く？」「どうしようかな。」', '「ぱーてぃー、いく？」「どうしようかな。」', '"Ziyofatga borasanmi?" — "Nima qilsam ekan-a."'),
    more: [
      ex('お金がないけど、このカメラが欲しい。どうしようかな。', 'おかねがないけど、このかめらがほしい。どうしようかな。', "Pulim yo'q, lekin shu kamerani olgim keladi. Nima qilsam ekan-a."),
      ex('「夏休みは国へ帰るの？」「まだわからない。どうしようかな。」', '「なつやすみはくにへかえるの？」「まだわからない。どうしようかな。」', '"Yozgi ta\'tilda vataningga qaytasanmi?" — "Hali bilmayman. Nima qilsam ekan-a."'),
    ],
    synonyms: [], antonyms: [],
    nuance: "O'ziga-o'zi gapirgandek ikkilanishni bildiradi: 「しよう」 — 「する」 ning niyat shakli (keyingi darslarda), 「かな」 — \"ekan-a\". Javobni biroz kechiktirish uchun ham qulay. Faqat og'zaki, yaqinlar orasida.",
    compounds: [c('どうするの？', 'どうするの？', "Nima qilasan? (og'zaki)")],
    kanjiInfo: [],
  }),
  phrase({
    japaneseWord: 'よかったら', hiragana: 'よかったら', meaning: "agar xohlasangiz, mumkin bo'lsa",
    frequency: 'Top 2000', pitchAccent: '',
    example: ex('よかったら、一緒に行かない？', 'よかったら、いっしょにいかない？', "Xohlasang, birga bormaymizmi? (og'zaki)"),
    more: [
      ex('よかったら、これ、食べて。', 'よかったら、これ、たべて。', "Xohlasang, buni ye. (og'zaki)"),
      ex('よかったら、うちへ遊びに来てください。', 'よかったら、うちへあそびにきてください。', "Mumkin bo'lsa, uyimizga mehmonga keling."),
    ],
    synonyms: [], antonyms: [],
    nuance: "8-darsdagi 「いい」 ning shart shakli — \"yaxshi bo'lsa\" (bu shakl keyingi darslarda). Taklif yoki iltimosni yumshatadi, suhbatdoshga rad etish imkonini qoldiradi. Do'stlarga ham, kattalarga ham; rasmiyroq — 「よろしかったら」.",
    compounds: [c('よろしかったら', 'よろしかったら', "agar ma'qul bo'lsa (muloyim)")],
    kanjiInfo: [],
  }),
  word({
    japaneseWord: 'いろいろ', hiragana: 'いろいろ', meaning: 'turli xil, har xil (ravish)',
    partOfSpeech: 'ravish', frequency: 'Top 1000', pitchAccent: '⓪',
    example: ex('いろいろ教えてください。', 'いろいろおしえてください。', "Har xil narsalarni o'rgatib turing."),
    more: [
      ex('きのう友達といろいろ話した。', 'きのうともだちといろいろはなした。', "Kecha do'stim bilan har xil narsalar haqida gaplashdik. (og'zaki)"),
      ex('いろいろありがとうございました。', 'いろいろありがとうございました。', 'Hamma narsa uchun rahmat.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "10-darsdagi 「いろいろ[な]」 ning ravish qo'llanishi: fe'l oldida 「な」 siz — 「いろいろ話しました」. Ot oldida esa 「いろいろな物」. Minnatdorchilikda: 「いろいろありがとうございました」 — hamma narsa uchun rahmat.",
    compounds: [c('いろいろな', 'いろいろな', 'har xil (ot oldida)'), c('色', 'いろ', 'rang')],
    kanjiInfo: [],
  }),
];
