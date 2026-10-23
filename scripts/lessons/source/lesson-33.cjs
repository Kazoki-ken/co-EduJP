/**
 * Minna no Nihongo II, 33-dars (on the site: 8-dars) — source for
 * data/minna-no-nihongo-2/lesson-33.json (build with
 * LESSON_DATA=minna-no-nihongo-2). Word list and order follow the textbook's
 * "Yangi so'zlar". This lesson teaches the imperative and prohibitive forms
 * (逃げろ, 急げ, 止まれ; 騒ぐな, 入るな), 「～と書いてあります」,
 * 「～と読みます」, 「XはYという意味です」, 「～と言っていました」 and
 * 「～と伝えていただけませんか」, so many examples use them. Verb nuances give
 * the group and the imperative／prohibitive pair (逃げろ／逃げるな); verb
 * pitch accents are the dictionary-form accents. Every entry is JLPT N4.
 * もう ("no longer", with a negative) and また ("also, moreover") are new
 * cards next to Minna I lesson 7's もう and lesson 14's また.
 * 無料 and 例えば reuse lesson 28's and 27's cards.
 * Examples use only Minna I (1–25), Minna II 26–29 and this lesson's words.
 */
const { word, k, ex, c, fromLesson } = require('./helpers.cjs');

const N4 = { jlptLevel: 'N4' };
const verb = (w) => word({ partOfSpeech: "fe'l", ...N4, ...w });
const noun = (w) => word({ partOfSpeech: 'ot', ...N4, ...w });
const adv = (w) => word({ partOfSpeech: 'ravish', ...N4, ...w });
const naAdj = (w) => word({ partOfSpeech: 'na-sifat', ...N4, ...w });
const pron = (w) => word({ partOfSpeech: 'olmosh', ...N4, ...w });
const phrase = (w) => word({ partOfSpeech: 'ibora', ...N4, ...w });
const suffix = (w) => word({ partOfSpeech: "qo'shimcha", ...N4, ...w });
const interj = (w) => word({ partOfSpeech: 'undov', ...N4, ...w });
const conj = (w) => word({ partOfSpeech: "bog'lovchi", ...N4, ...w });

const MAMORU = k('守', "qo'riqlamoq, rioya qilmoq", 'mamo(ru), mori', 'shu, su', 6);
const KI = k('機', 'mashina, apparat', 'hata', 'ki', 16);
const TSUKAU = k('使', 'ishlatmoq', 'tsuka(u)', 'shi', 8);
const YOU = k('用', 'foydalanmoq; ish', 'mochi(iru)', 'you', 5);
const KIN = k('禁', 'taqiqlamoq', '-', 'kin', 13);
const TOMARU = k('止', "to'xtamoq", 'to(maru), to(meru)', 'shi', 4);
const IRU = k('入', 'kirmoq', 'hai(ru), i(reru)', 'nyuu', 2);
const KUCHI = k('口', "og'iz; kirish-chiqish joyi", 'kuchi', 'kou, ku', 3);
const HI = k('日', 'kun; quyosh', 'hi, ka', 'nichi, jitsu', 4);
const GYOU = k('業', 'ish, kasb', 'waza', 'gyou, gou', 13);
const NAKA = k('中', "o'rta, ichi", 'naka', 'chuu', 4);
const DEN = k('電', 'elektr', '-', 'den', 13);
const HOU = k('報', 'xabar', 'muku(iru)', 'hou', 12);
const RU = k('留', "to'xtatmoq, qolmoq", 'to(meru)', 'ryuu, ru', 10);

module.exports = [
  verb({
    japaneseWord: '逃げます', hiragana: 'にげます', meaning: 'qochmoq',
    frequency: 'Top 1000', pitchAccent: '②',
    forms: ['逃げて', '逃げた', '逃げない', '逃げます'],
    example: ex('地震だ。逃げろ！', 'じしんだ。にげろ！', 'Zilzila! Qochinglar!'),
    more: [
      ex('猫が逃げてしまいました。', 'ねこがにげてしまいました。', 'Mushuk qochib ketdi.'),
      ex('逃げるな。もう少し頑張れ。', 'にげるな。もうすこしがんばれ。', 'Qochma! Yana ozgina harakat qil.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅱ guruh: 逃げて, 逃げない; oddiy shakli 逃げる. Buyruq — 「逃げろ」, taqiq — 「逃げるな」. Xavfdan qochish — qayerdan 「から」, qayerga 「へ／に」: 「外へ逃げます」. Hayvon qochib ketishi ham: 「猫が逃げました」. Qiyinchilikdan qochish ham shu fe'l.",
    compounds: [c('逃げ道', 'にげみち', "qochish yo'li"), c('夜逃げ', 'よにげ', 'tunda yashirincha qochib ketish')],
    kanjiInfo: [k('逃', 'qochmoq', 'ni(geru), noga(su)', 'tou', 9)],
  }),
  verb({
    japaneseWord: '騒ぎます', hiragana: 'さわぎます', meaning: 'shovqin solmoq',
    frequency: 'Top 2000', pitchAccent: '②',
    forms: ['騒いで', '騒いだ', '騒がない', '騒ぎます'],
    example: ex('もう夜だよ。騒ぐな。', 'もうよるだよ。さわぐな。', "Kech bo'ldi-ku. Shovqin solma!"),
    more: [
      ex('子どもたちが教室で騒いでいます。', 'こどもたちがきょうしつでさわいでいます。', 'Bolalar sinfxonada shovqin solyapti.'),
      ex('電車の中で騒がないでください。', 'でんしゃのなかでさわがないでください。', 'Poyezd ichida shovqin qilmang.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅰ guruh, ぎ → いで: 騒いで, 騒がない; oddiy shakli 騒ぐ. Buyruq — 「騒げ」, taqiq — 「騒ぐな」. Ko'pchilik baqir-chaqir qilishi: 「教室で騒ぎます」. Minna I 8-darsdagi 「にぎやか」 — ijobiy gavjumlik, 「騒ぎます」 esa ko'pincha salbiy.",
    compounds: [c('騒ぎ', 'さわぎ', "shovqin-suron; to'polon"), c('大騒ぎ', 'おおさわぎ', "katta to'polon")],
    kanjiInfo: [k('騒', "shovqin, g'alayon", 'sawa(gu)', 'sou', 18)],
  }),
  verb({
    japaneseWord: 'あきらめます', hiragana: 'あきらめます', meaning: 'voz kechmoq, umidni uzmoq',
    frequency: 'Top 1000', pitchAccent: '④',
    forms: ['あきらめて', 'あきらめた', 'あきらめない', 'あきらめます'],
    example: ex('あきらめるな。まだ時間があるよ。', 'あきらめるな。まだじかんがあるよ。', "Taslim bo'lma! Hali vaqt bor."),
    more: [
      ex('雨でしたから、旅行をあきらめました。', 'あめでしたから、りょこうをあきらめました。', "Yomg'ir yog'di, shuning uchun sayohatdan voz kechdim."),
      ex('日本の大学に入る夢をあきらめないでください。', 'にほんのだいがくにはいるゆめをあきらめないでください。', "Yaponiyadagi universitetga kirish orzuingizdan voz kechmang."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅱ guruh: あきらめて, あきらめない; oddiy shakli あきらめる. Buyruq — 「あきらめろ」, taqiq — 「あきらめるな」 (\"taslim bo'lma!\" — juda ko'p ishlatiladi). Voz kechilgan narsa 「を」 bilan: 「旅行をあきらめます」. Kanjida 「諦めます」, darslikda kana.",
    compounds: [c('諦めます', 'あきらめます', 'voz kechmoq (kanjida)'), c('あきらめが悪い', 'あきらめがわるい', "oson taslim bo'lmaydigan")],
    kanjiInfo: [],
  }),
  verb({
    japaneseWord: '投げます', hiragana: 'なげます', meaning: 'otmoq, uloqtirmoq',
    frequency: 'Top 2000', pitchAccent: '②',
    forms: ['投げて', '投げた', '投げない', '投げます'],
    example: ex('ボールを投げろ！', 'ぼーるをなげろ！', "To'pni ot!"),
    more: [
      ex('公園で子どもとボールを投げて遊びました。', 'こうえんでこどもとぼーるをなげてあそびました。', "Bog'da bola bilan to'p otib o'ynadik."),
      ex('窓からごみを投げないでください。', 'まどからごみをなげないでください。', 'Derazadan axlat otmang.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅱ guruh: 投げて, 投げない; oddiy shakli 投げる. Buyruq — 「投げろ」, taqiq — 「投げるな」. Otilgan narsa 「を」, qayerga — 「に／へ」: 「ボールを投げます」. Beysbolda to'p otuvchi — 「投手」 (ピッチャー). Oyoq bilan tepish esa — 「蹴ります」.",
    compounds: [c('投手', 'とうしゅ', "pitcher (beysbolda to'p otuvchi)"), c('投票', 'とうひょう', 'ovoz berish')],
    kanjiInfo: [k('投', 'otmoq', 'na(geru)', 'tou', 7)],
  }),
  verb({
    japaneseWord: '守ります', hiragana: 'まもります', meaning: 'rioya qilmoq; himoya qilmoq [規則を～]',
    frequency: 'Top 1000', pitchAccent: '②',
    forms: ['守って', '守った', '守らない', '守ります'],
    example: ex('規則を守ってください。', 'きそくをまもってください。', 'Qoidaga rioya qiling.'),
    more: [
      ex('約束を守らない人は嫌いです。', 'やくそくをまもらないひとはきらいです。', "Va'dasiga vafo qilmaydigan odamni yoqtirmayman."),
      ex('父はいつも「時間を守れ」と言っていました。', 'ちちはいつも「じかんをまもれ」といっていました。', "Otam doim \"Vaqtga rioya qil!\" der edi."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅰ guruh, り → って: 守って, 守らない; oddiy shakli 守る. Buyruq — 「守れ」, taqiq — 「守るな」 (kam). 「規則を守ります」, 「約束を守ります」 — rioya qilmoq; 「家族を守ります」 — himoya qilmoq. Qoidani buzish — 「破ります」 (4-darsdagi 「破れます」 jufti).",
    compounds: [c('お守り', 'おまもり', "tumor (ma'baddan olinadigan)"), c('留守', 'るす', "uyda yo'qlik")],
    kanjiInfo: [MAMORU],
  }),
  verb({
    japaneseWord: '上げます', hiragana: 'あげます', meaning: "ko'tarmoq",
    frequency: 'Top 500', pitchAccent: '⓪',
    forms: ['上げて', '上げた', '上げない', '上げます'],
    example: ex('わかった人は手を上げてください。', 'わかったひとはてをあげてください。', "Tushunganlar qo'lini ko'tarsin."),
    more: [
      ex('手を上げろ！', 'てをあげろ！', "Qo'lingni ko'tar!"),
      ex('会社は給料を上げてくれませんでした。', 'かいしゃはきゅうりょうをあげてくれませんでした。', 'Kompaniya maoshni oshirib bermadi.'),
    ],
    synonyms: [], antonyms: ['下げます'],
    nuance: "Ⅱ guruh: 上げて, 上げない; oddiy shakli 上げる. Buyruq — 「上げろ」, taqiq — 「上げるな」. Pastdan yuqoriga ko'tarish: 「手を上げます」; narx, maoshni oshirish ham. Minna I 7-darsdagi 「あげます」 (bermoq) bilan o'qilishi bir, kanji va ma'nosi boshqa.",
    compounds: [c('上がります', 'あがります', "ko'tarilmoq, oshmoq"), c('値上げ', 'ねあげ', 'narx oshishi')],
    kanjiInfo: [k('上', 'ust, yuqori', 'ue, a(geru), a(garu), nobo(ru)', 'jou', 3)],
  }),
  verb({
    japaneseWord: '下げます', hiragana: 'さげます', meaning: 'tushirmoq, pasaytirmoq',
    frequency: 'Top 1000', pitchAccent: '②',
    forms: ['下げて', '下げた', '下げない', '下げます'],
    example: ex('頭を下げて、「すみません」と言いました。', 'あたまをさげて、「すみません」といいました。', "Boshini egib, \"Kechirasiz\" dedi."),
    more: [
      ex('この店は値段を下げました。', 'このみせはねだんをさげました。', "Bu do'kon narxlarni tushirdi."),
      ex('熱を下げる薬をもらいました。', 'ねつをさげるくすりをもらいました。', 'Isitmani tushiradigan dori oldim.'),
    ],
    synonyms: [], antonyms: ['上げます'],
    nuance: "Ⅱ guruh: 下げて, 下げない; oddiy shakli 下げる. Buyruq — 「下げろ」, taqiq — 「下げるな」. Yuqoridan pastga tushirish, kamaytirish — 「を」: 「値段を下げます」, 「熱を下げます」. Ta'zim qilish — 「頭を下げます」. Ziddi — 「上げます」.",
    compounds: [c('下がります', 'さがります', 'tushmoq, pasaymoq'), c('値下げ', 'ねさげ', 'narx tushishi')],
    kanjiInfo: [k('下', 'ost, past', 'shita, sa(geru), o(rosu), kuda(saru)', 'ka, ge', 3)],
  }),
  verb({
    japaneseWord: '伝えます', hiragana: 'つたえます', meaning: 'yetkazmoq (xabarni)',
    frequency: 'Top 500', pitchAccent: '⓪',
    forms: ['伝えて', '伝えた', '伝えない', '伝えます'],
    example: ex('すみませんが、課長に「会議に少し遅れます」と伝えていただけませんか。', 'すみませんが、かちょうに「かいぎにすこしおくれます」とつたえていただけませんか。', "Kechirasiz, bo'lim boshlig'iga \"Majlisga biroz kechikaman\" deb yetkazib qo'ya olmaysizmi?"),
    more: [
      ex('わかりました。そう伝えます。', 'わかりました。そうつたえます。', "Tushundim. Shunday deb yetkazaman."),
      ex('先生に何か伝えましょうか。', 'せんせいになにかつたえましょうか。', "O'qituvchiga biror narsa yetkazib qo'yaymi?"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅱ guruh: 伝えて, 伝えない; oddiy shakli 伝える. Buyruq — 「伝えろ」, taqiq — 「伝えるな」. Kimga — 「に」, gap — 「と」: 「課長に『遅れます』と伝えます」. Iltimos — 「～と伝えていただけませんか」. Minna I 21-darsdagi 「言います」 — o'zi aytish.",
    compounds: [c('伝言', 'でんごん', 'birovga qoldirilgan xabar'), c('手伝います', 'てつだいます', 'yordam bermoq')],
    kanjiInfo: [k('伝', 'yetkazmoq, uzatmoq', 'tsuta(eru), tsuta(waru)', 'den', 6)],
  }),
  verb({
    japaneseWord: '注意します', hiragana: 'ちゅういします', meaning: "ehtiyot bo'lmoq [車に～]",
    frequency: 'Top 1000', pitchAccent: '①',
    forms: ['注意して', '注意した', '注意しない', '注意します'],
    example: ex('車に注意してください。', 'くるまにちゅういしてください。', "Mashinalardan ehtiyot bo'ling."),
    more: [
      ex('この道は車が多いですから、注意してください。', 'このみちはくるまがおおいですから、ちゅういしてください。', "Bu yo'lda mashina ko'p, ehtiyot bo'ling."),
      ex('道を渡るとき、車に注意しろ。', 'みちをわたるとき、くるまにちゅういしろ。', "Yo'ldan o'tayotganda mashinadan ehtiyot bo'l!"),
    ],
    synonyms: ['気をつけます'], antonyms: [],
    nuance: "Ⅲ guruh: 注意して, 注意しない; buyruq — 「注意しろ」, taqiq — 「注意するな」 (deyarli ishlatilmaydi). Xavf manbai 「に」: 「車に注意します」. Minna I 23-darsdagi 「気をつけます」 bilan bir ma'noda, rasmiyroq. Boshqaga tanbeh bermoq ma'nosi ham bor.",
    compounds: [c('注意書き', 'ちゅういがき', 'ogohlantirish yozuvi'), c('不注意', 'ふちゅうい', "e'tiborsizlik")],
    kanjiInfo: [k('注', "quymoq; e'tibor", 'soso(gu)', 'chuu', 8), k('意', "fikr, ma'no", '-', 'i', 13)],
  }),
  verb({
    newCard: true, japaneseWord: '外します', hiragana: 'はずします', meaning: "(joyidan) vaqtincha chiqib turmoq [席を～]",
    frequency: 'Top 2000', pitchAccent: '⓪',
    forms: ['外して', '外した', '外さない', '外します'],
    example: ex('課長は今、席を外しています。', 'かちょうはいま、せきをはずしています。', "Bo'lim boshlig'i hozir joyida yo'q (chiqib turibdi)."),
    more: [
      ex('すみません、ちょっと席を外します。', 'すみません、ちょっとせきをはずします。', 'Kechirasiz, bir daqiqaga chiqib kelaman.'),
      ex('眼鏡を外してください。', 'めがねをはずしてください。', "Ko'zoynagingizni yeching."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅰ guruh, し → して: 外して, 外さない; oddiy shakli 外す. Buyruq — 「外せ」, taqiq — 「外すな」. 「席を外します」 — ish joyidan vaqtincha chiqib turmoq. Yechmoq ham: 「眼鏡を外します」. O'timsiz jufti — 4-darsdagi 「外れます」.",
    compounds: [c('外れます', 'はずれます', 'chiqib ketmoq, yechilib qolmoq'), c('取り外します', 'とりはずします', 'yechib olmoq')],
    kanjiInfo: [k('外', 'tashqari; chiqmoq', 'soto, hazu(su)', 'gai, ge', 5)],
  }),
  naAdj({
    japaneseWord: 'だめ[な]', hiragana: 'だめ[な]', meaning: 'mumkin emas, yaramaydi',
    frequency: 'Top 500', pitchAccent: '②',
    example: ex('ここでたばこを吸ってはだめです。', 'ここでたばこをすってはだめです。', "Bu yerda chekish mumkin emas."),
    more: [
      ex('このパソコンは古いですから、もうだめです。', 'このぱそこんはふるいですから、もうだめです。', 'Bu kompyuter eski, endi yaramaydi.'),
      ex('あしたはだめですが、あさってはいいです。', 'あしたはだめですが、あさってはいいです。', "Ertaga bo'lmaydi, lekin indinga mumkin."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Taqiq — 「～てはだめです」 (Minna I 15-darsdagi 「～てはいけません」 ning og'zakiroq shakli). Yaroqsiz, umidsiz holat — 「もうだめです」. Ot oldida — 「だめな人」. Minna I 9-darsdagi 「だめですか」 dagi so'z. Kanjida 「駄目」.",
    compounds: [c('駄目', 'だめ', 'mumkin emas (kanjida)'), c('だめになります', 'だめになります', "buzilmoq, yaroqsiz bo'lib qolmoq")],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: '席', hiragana: 'せき', meaning: "joy, o'rindiq",
    frequency: 'Top 1000', pitchAccent: '①',
    example: ex('この席、いいですか。', 'このせき、いいですか。', "Bu joyga o'tirsam maylimi?"),
    more: [
      ex('電車は込んでいましたから、席がありませんでした。', 'でんしゃはこんでいましたから、せきがありませんでした。', "Poyezd tiqilinch edi, shuning uchun bo'sh joy yo'q edi."),
      ex('窓側の席に座りたいです。', 'まどがわのせきにすわりたいです。', "Deraza tomondagi o'rindiqqa o'tirmoqchiman."),
    ],
    synonyms: [], antonyms: [],
    nuance: "O'tiriladigan joy, o'rindiq: 「席に座ります」. Ishxonadagi o'z joyi ham: 「席を外します」 (vaqtincha chiqib turmoq). Poyezd, teatrda: 「指定席」, 「自由席」. 4-darsdagi 「～側」 bilan: 「窓側の席」.",
    compounds: [c('指定席', 'していせき', "band qilingan o'rindiq"), c('自由席', 'じゆうせき', "erkin (band qilinmaydigan) o'rindiq")],
    kanjiInfo: [k('席', "o'rin, joy", '-', 'seki', 10)],
  }),
  interj({
    newCard: true, japaneseWord: 'ファイト', hiragana: 'ファイト', meaning: "Harakat qil! Bo'sh kelma! (tetiklantirish)",
    frequency: 'Top 5000', pitchAccent: '',
    example: ex('「ファイト」は「頑張れ」という意味です。', '「ふぁいと」は「がんばれ」といういみです。', "\"Faito\" — \"Harakat qil!\" degani."),
    more: [
      ex('ファイト！あきらめるな。', 'ふぁいと！あきらめるな。', "Bo'sh kelma! Taslim bo'lma!"),
      ex('試合の前に、みんなで「ファイト！」と言いました。', 'しあいのまえに、みんなで「ふぁいと！」といいました。', "O'yin oldidan hammamiz birga \"Faito!\" deb qichqirdik."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Inglizcha \"fight\" dan, lekin yaponchada asosan tetiklantirish undovi: 「ファイト！」 — \"harakat qil, bo'sh kelma\" (「頑張れ」 ma'nosida). Sport musobaqasida, imtihon oldidan aytiladi. \"Jang\" ma'nosida kam ishlatiladi.",
    compounds: [c('ファイトがあります', 'ファイトがあります', "g'ayrati bor, jangovar ruhi bor"), c('頑張れ', 'がんばれ', "Harakat qil! Bo'sh kelma!")],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: 'マーク', hiragana: 'マーク', meaning: 'belgi',
    frequency: 'Top 2000', pitchAccent: '①',
    example: ex('このマークはどういう意味ですか。', 'このまーくはどういういみですか。', "Bu belgi nimani bildiradi?"),
    more: [
      ex('このマークは「洗濯機で洗ってはいけない」という意味です。', 'このまーくは「せんたくきであらってはいけない」といういみです。', "Bu belgi \"kir yuvish mashinasida yuvish mumkin emas\" degani."),
      ex('地図の赤いマークは駅です。', 'ちずのあかいまーくはえきです。', "Xaritadagi qizil belgi — bekat."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Inglizcha \"mark\": belgi, ramz — yo'l belgilari, kiyim yorlig'idagi yuvish belgilari. Ma'nosini so'rash — 「このマークはどういう意味ですか」. Belgi qo'ymoq — 「マークを付けます」 (2-darsdagi 「付けます」).",
    compounds: [c('マークを付けます', 'マークをつけます', "belgi qo'ymoq"), c('トレードマーク', 'トレードマーク', 'savdo belgisi; o\'ziga xos belgi')],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: 'ボール', hiragana: 'ボール', meaning: "to'p",
    frequency: 'Top 2000', pitchAccent: '⓪',
    example: ex('ボールを投げてください。', 'ぼーるをなげてください。', "To'pni oting."),
    more: [
      ex('子どもたちが公園でボールで遊んでいます。', 'こどもたちがこうえんでぼーるであそんでいます。', "Bolalar bog'da to'p o'ynayapti."),
      ex('ボールをよく見ろ！', 'ぼーるをよくみろ！', "To'pga yaxshi qara!"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Inglizcha \"ball\": o'yin to'pi — futbol, beysbol, tennis to'pi. 「ボールを投げます」 (otmoq). Minna I 2-darsdagi 「ボールペン」 ham uchidagi kichik sharcha (ball) uchun shunday ataladi. Karton 「段ボール」 dagi 「ボール」 — boshqa so'z (board).",
    compounds: [c('サッカーボール', 'サッカーボール', "futbol to'pi"), c('ボール遊び', 'ボールあそび', "to'p o'yini")],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: '洗濯機', hiragana: 'せんたくき', meaning: 'kir yuvish mashinasi',
    frequency: 'Top 5000', pitchAccent: '',
    example: ex('洗濯機が壊れてしまいました。', 'せんたくきがこわれてしまいました。', 'Kir yuvish mashinasi buzilib qoldi.'),
    more: [
      ex('このマンションの洗濯機は無料で使えます。', 'このまんしょんのせんたくきはむりょうでつかえます。', "Bu uy-joy binosidagi kir yuvish mashinasidan bepul foydalansa bo'ladi."),
      ex('このシャツは洗濯機で洗えません。', 'このしゃつはせんたくきであらえません。', "Bu ko'ylakni kir yuvish mashinasida yuvib bo'lmaydi."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Minna I 19-darsdagi 「洗濯します」 ＋ 「～機」 (mashina). Kirni 「洗濯機で洗います」. Kir quritish mashinasi — 「乾燥機」. Yaponiyada ko'pincha balkon yoki vannaxona oldida turadi. Kiyim yorlig'idagi yuvish belgilari — bu darsdagi 「マーク」.",
    compounds: [c('乾燥機', 'かんそうき', 'quritish mashinasi'), c('全自動洗濯機', 'ぜんじどうせんたくき', 'avtomat kir yuvish mashinasi')],
    kanjiInfo: [k('洗', 'yuvmoq', 'ara(u)', 'sen', 9), k('濯', 'chayqamoq', 'susu(gu)', 'taku', 17), KI],
  }),
  suffix({
    japaneseWord: '～機', hiragana: '～き', meaning: '～ mashinasi, apparati',
    frequency: 'Top 2000', pitchAccent: '',
    example: ex('自動販売機でジュースを買いました。', 'じどうはんばいきでじゅーすをかいました。', 'Avtomatdan sharbat sotib oldim.'),
    more: [
      ex('飛行機の切符を買いました。', 'ひこうきのきっぷをかいました。', 'Samolyot chiptasini sotib oldim.'),
      ex('洗濯機と冷蔵庫を買わなければなりません。', 'せんたくきとれいぞうこをかわなければなりません。', "Kir yuvish mashinasi va muzlatgich sotib olishim kerak."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ot oxirida — \"～ mashinasi, apparati\": 「洗濯機」, 2-darsdagi 「自動販売機」, Minna I 5-darsdagi 「飛行機」. 「き」 deb o'qiladi. Minna I 23-darsdagi 「機械」 dagi kanji. Kichik uy jihozlarida ko'p: 「掃除機」.",
    compounds: [c('掃除機', 'そうじき', 'changyutgich'), c('扇風機', 'せんぷうき', 'ventilyator')],
    kanjiInfo: [KI],
  }),
  noun({
    japaneseWord: '規則', hiragana: 'きそく', meaning: 'qoida',
    frequency: 'Top 2000', pitchAccent: '①',
    example: ex('会社の規則を守らなければなりません。', 'かいしゃのきそくをまもらなければなりません。', 'Kompaniya qoidalariga rioya qilish kerak.'),
    more: [
      ex('規則ですから、ここに車を止めてはいけません。', 'きそくですから、ここにくるまをとめてはいけません。', "Qoida shunday, bu yerga mashina qo'yish mumkin emas."),
      ex('この学校にはどんな規則がありますか。', 'このがっこうにはどんなきそくがありますか。', 'Bu maktabda qanday qoidalar bor?'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Tashkilot, maktab, yotoqxona va h.k. qoidasi: 「会社の規則」. Rioya qilish — bu darsdagi 「守ります」, buzish — 「破ります」. Og'zakida 「ルール」 ham deyiladi. Davlat qonuni esa — 「法律」.",
    compounds: [c('交通規則', 'こうつうきそく', "yo'l harakati qoidalari"), c('規則正しい', 'きそくただしい', 'tartibli, muntazam')],
    kanjiInfo: [k('規', "me'yor, qoida", '-', 'ki', 11), k('則', 'qoida, qonun', '-', 'soku', 9)],
  }),
  noun({
    japaneseWord: '使用禁止', hiragana: 'しようきんし', meaning: 'foydalanish taqiqlangan',
    frequency: 'Boshqa', pitchAccent: '',
    example: ex('このトイレのドアに「使用禁止」と書いてあります。', 'このといれのどあに「しようきんし」とかいてあります。', "Bu hojatxona eshigida \"Foydalanish taqiqlangan\" deb yozilgan."),
    more: [
      ex('「使用禁止」は「使ってはいけない」という意味です。', '「しようきんし」は「つかってはいけない」といういみです。', "\"Shiyō kinshi\" — \"foydalanish mumkin emas\" degani."),
      ex('エレベーターが壊れていますから、使用禁止です。', 'えれべーたーがこわれていますから、しようきんしです。', "Lift buzilgan, undan foydalanish taqiqlangan."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Yozuv, e'lonlarda: \"foydalanish mumkin emas\". 「使用」 — foydalanish (Minna I 15-darsdagi 「使います」), 「禁止」 — taqiq. Og'zakida — 「使ってはいけません」, 「使うな」. Shu qolipda: 「駐車禁止」, 「撮影禁止」.",
    compounds: [c('禁止', 'きんし', 'taqiq'), c('駐車禁止', 'ちゅうしゃきんし', "mashina qo'yish taqiqlangan")],
    kanjiInfo: [TSUKAU, YOU, KIN, TOMARU],
  }),
  noun({
    japaneseWord: '立入禁止', hiragana: 'たちいりきんし', meaning: 'kirish taqiqlangan',
    frequency: 'Boshqa', pitchAccent: '',
    example: ex('あそこに「立入禁止」と書いてあります。', 'あそこに「たちいりきんし」とかいてあります。', "U yerda \"Kirish taqiqlangan\" deb yozilgan."),
    more: [
      ex('「立入禁止」は「入るな」という意味です。', '「たちいりきんし」は「はいるな」といういみです。', "\"Tachiiri kinshi\" — \"kirma\" degani."),
      ex('危ないですから、ここは立入禁止です。', 'あぶないですから、ここはたちいりきんしです。', 'Xavfli, bu yerga kirish taqiqlangan.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Qurilish maydoni, xavfli yoki xususiy joydagi yozuv: \"kirish mumkin emas\". 「立ち入ります」 (ichkariga kirmoq) ＋ 「禁止」. 「立ち入り禁止」 deb ham yoziladi. Ma'nosi — 「入るな」, 「入ってはいけません」.",
    compounds: [c('立ち入ります', 'たちいります', 'ichkariga kirmoq'), c('関係者以外立入禁止', 'かんけいしゃいがいたちいりきんし', 'Begonalarga kirish taqiqlangan')],
    kanjiInfo: [k('立', 'turmoq', 'ta(tsu)', 'ritsu', 5), IRU, KIN, TOMARU],
  }),
  noun({
    japaneseWord: '入口', hiragana: 'いりぐち', meaning: 'kirish joyi',
    frequency: 'Top 2000', pitchAccent: '⓪',
    example: ex('入口はどこですか。', 'いりぐちはどこですか。', 'Kirish joyi qayerda?'),
    more: [
      ex('入口の前に車を止めないでください。', 'いりぐちのまえにくるまをとめないでください。', "Kirish oldiga mashina qo'ymang."),
      ex('駅の入口で待っています。', 'えきのいりぐちでまっています。', 'Bekatning kirish joyida kutib turaman.'),
    ],
    synonyms: [], antonyms: ['出口'],
    nuance: "Bino, bog', bekatning kirish joyi. Minna I 13-darsdagi 「入ります」 ＋ 「口」 (og'iz; teshik) — 「ぐち」 deb o'qiladi. 「入り口」 deb ham yoziladi. Ziddi — 「出口」.",
    compounds: [c('入り口', 'いりぐち', 'kirish joyi (boshqa yozilishi)'), c('出入口', 'でいりぐち', 'kirish-chiqish joyi')],
    kanjiInfo: [IRU, KUCHI],
  }),
  noun({
    japaneseWord: '出口', hiragana: 'でぐち', meaning: 'chiqish joyi',
    frequency: 'Top 2000', pitchAccent: '①',
    example: ex('出口はあちらです。', 'でぐちはあちらです。', "Chiqish u tomonda."),
    more: [
      ex('地下鉄の出口がわかりません。', 'ちかてつのでぐちがわかりません。', "Metrodan chiqish joyini topa olmayapman."),
      ex('出口の近くの席に座りました。', 'でぐちのちかくのせきにすわりました。', "Chiqish yonidagi o'rindiqqa o'tirdim."),
    ],
    synonyms: [], antonyms: ['入口'],
    nuance: "Bino, bekatdan chiqish joyi. Minna I 13-darsdagi 「出ます」 ＋ 「口」. Ziddi — 「入口」. Katta bekatlarda chiqishlar raqamlanadi va tomonlarga bo'linadi: 「東口」, 「西口」 (4-darsdagi 「西」).",
    compounds: [c('東口', 'ひがしぐち', 'sharqiy chiqish'), c('西口', 'にしぐち', "g'arbiy chiqish")],
    kanjiInfo: [k('出', 'chiqmoq', 'de(ru), da(su)', 'shutsu', 5), KUCHI],
  }),
  noun({
    japaneseWord: '非常口', hiragana: 'ひじょうぐち', meaning: "favqulodda chiqish yo'li",
    frequency: 'Top 5000', pitchAccent: '②',
    example: ex('地震のときは、非常口から逃げてください。', 'じしんのときは、ひじょうぐちからにげてください。', "Zilzila paytida favqulodda chiqish yo'lidan qoching."),
    more: [
      ex('非常口はどこにありますか。', 'ひじょうぐちはどこにありますか。', "Favqulodda chiqish yo'li qayerda?"),
      ex('非常口の前に物を置くな。', 'ひじょうぐちのまえにものをおくな。', "Favqulodda chiqish oldiga narsa qo'yma!"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Yong'in, zilzila kabi favqulodda holatda qochish uchun chiqish yo'li. 「非常」 — favqulodda holat, 「口」 — chiqish joyi. Yashil rangdagi yugurayotgan odam belgisi bilan ko'rsatiladi. Oldiga narsa qo'yish mumkin emas.",
    compounds: [c('非常ベル', 'ひじょうベル', "xavf qo'ng'irog'i"), c('非常時', 'ひじょうじ', 'favqulodda holat')],
    kanjiInfo: [k('非', "emas, noto'g'ri", '-', 'hi', 8), k('常', 'doimiy, odatiy', 'tsune', 'jou', 11), KUCHI],
  }),
  fromLesson(28, '無料'),
  noun({
    japaneseWord: '本日休業', hiragana: 'ほんじつきゅうぎょう', meaning: 'bugun dam olish kuni (yopiq)',
    frequency: 'Boshqa', pitchAccent: '',
    example: ex('店のドアに「本日休業」と書いてありました。', 'みせのどあに「ほんじつきゅうぎょう」とかいてありました。', "Do'kon eshigida \"Bugun ishlamaymiz\" deb yozilgan edi."),
    more: [
      ex('「本日休業」は「今日は休みです」という意味です。', '「ほんじつきゅうぎょう」は「きょうはやすみです」といういみです。', "\"Honjitsu kyūgyō\" — \"bugun dam olish kuni\" degani."),
      ex('レストランへ行きましたが、本日休業でした。', 'れすとらんへいきましたが、ほんじつきゅうぎょうでした。', 'Restoranga bordim, lekin bugun yopiq ekan.'),
    ],
    synonyms: [], antonyms: ['営業中'],
    nuance: "Do'kon, restoran eshigidagi yozuv: \"bugun ishlamaydi\". 「本日」 — 「今日」 ning rasmiy shakli, 「休業」 — ish to'xtatilishi. Har haftalik doimiy dam olish kuni — 「定休日」. Ziddi — 「営業中」.",
    compounds: [c('本日', 'ほんじつ', 'bugun (rasmiy)'), c('定休日', 'ていきゅうび', 'doimiy dam olish kuni')],
    kanjiInfo: [k('本', 'asl; kitob', 'moto', 'hon', 5), HI, k('休', 'dam olmoq', 'yasu(mu)', 'kyuu', 6), GYOU],
  }),
  noun({
    japaneseWord: '営業中', hiragana: 'えいぎょうちゅう', meaning: 'ochiq (ishlayapti)',
    frequency: 'Top 5000', pitchAccent: '',
    example: ex('店の前に「営業中」と書いてあります。', 'みせのまえに「えいぎょうちゅう」とかいてあります。', "Do'kon oldida \"Ochiq\" deb yozilgan."),
    more: [
      ex('「営業中」は「店が開いています」という意味です。', '「えいぎょうちゅう」は「みせがあいています」といういみです。', "\"Eigyōchū\" — \"do'kon ochiq\" degani."),
      ex('営業中の店を探しています。', 'えいぎょうちゅうのみせをさがしています。', "Ochiq do'kon qidiryapman."),
    ],
    synonyms: [], antonyms: ['本日休業'],
    nuance: "Do'kon, restoran eshigidagi yozuv: \"ochiq, ishlayapti\". 「営業」 — savdo, xizmat faoliyati; 「～中」 — jarayonida. Ziddi — 「本日休業」 yoki 「準備中」 (tayyorlanmoqda). Fe'li — 「営業します」.",
    compounds: [c('営業時間', 'えいぎょうじかん', 'ish vaqti'), c('準備中', 'じゅんびちゅう', 'tayyorlanmoqda (hali ochilmagan)')],
    kanjiInfo: [k('営', 'yuritmoq, boshqarmoq', 'itona(mu)', 'ei', 12), GYOU, NAKA],
  }),
  noun({
    japaneseWord: '使用中', hiragana: 'しようちゅう', meaning: 'band (ishlatilmoqda)',
    frequency: 'Top 5000', pitchAccent: '',
    example: ex('トイレのドアに「使用中」と書いてあります。', 'といれのどあに「しようちゅう」とかいてあります。', "Hojatxona eshigida \"Band\" deb yozilgan."),
    more: [
      ex('会議室は今、使用中です。', 'かいぎしつはいま、しようちゅうです。', 'Majlislar zali hozir band.'),
      ex('「使用中」は「今、だれかが使っています」という意味です。', '「しようちゅう」は「いま、だれかがつかっています」といういみです。', "\"Shiyōchū\" — \"hozir kimdir foydalanyapti\" degani."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Hojatxona, majlislar zali, kir yuvish mashinasi va h.k. band ekanini bildiruvchi yozuv. 「使用」 (foydalanish) ＋ 「～中」. Bo'sh bo'lsa — 「空き」. Bu darsdagi 「使用禁止」 — umuman foydalanib bo'lmaydi.",
    compounds: [c('空き', 'あき', "bo'sh (joy, xona)"), c('使用料', 'しようりょう', 'foydalanish haqi')],
    kanjiInfo: [TSUKAU, YOU, NAKA],
  }),
  suffix({
    japaneseWord: '～中', hiragana: '～ちゅう', meaning: '～ jarayonida',
    frequency: 'Top 500', pitchAccent: '',
    example: ex('会議中ですから、静かにしてください。', 'かいぎちゅうですから、しずかにしてください。', "Majlis ketyapti, jim bo'ling."),
    more: [
      ex('課長は今、電話中です。', 'かちょうはいま、でんわちゅうです。', "Bo'lim boshlig'i hozir telefonda gaplashyapti."),
      ex('旅行中に財布を落としてしまいました。', 'りょこうちゅうにさいふをおとしてしまいました。', "Sayohat paytida hamyonimni tushirib qo'ydim."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Harakat otidan keyin — \"～ jarayonida, hozir ～ bilan band\": 「会議中」, 「電話中」, 「営業中」, 「使用中」. 「ちゅう」 deb o'qiladi. 「一日中」 (いちにちじゅう — butun kun) dagi 「じゅう」 — boshqa ma'no.",
    compounds: [c('会議中', 'かいぎちゅう', 'majlis ketyapti'), c('電話中', 'でんわちゅう', 'telefonda gaplashyapti')],
    kanjiInfo: [NAKA],
  }),
  pron({
    japaneseWord: 'どういう～', hiragana: 'どういう～', meaning: 'qanday ～',
    frequency: 'Top 1000', pitchAccent: '①',
    example: ex('これはどういう意味ですか。', 'これはどういういみですか。', 'Bu nima degani?'),
    more: [
      ex('どういう人と結婚したいですか。', 'どういうひととけっこんしたいですか。', 'Qanday odamga turmushga chiqmoqchisiz (uylanmoqchisiz)?'),
      ex('それはどういうことですか。', 'それはどういうことですか。', 'Bu qanday gap? (Nima demoqchisiz?)'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Turini, mazmunini so'rash: \"qanday ～\". Ketidan ot keladi: 「どういう意味ですか」 — \"nima degani?\". Minna I 8-darsdagi 「どんな～」 ga yaqin, lekin mazmun va sababni so'rashda ko'proq. 1-darsdagi 「こんな～」 bilan bir qator.",
    compounds: [c('どういう意味', 'どういういみ', "qanday ma'no, nima degani"), c('どういうこと', 'どういうこと', 'nima demoqchi, qanday gap')],
    kanjiInfo: [],
  }),
  adv({
    newCard: true, japaneseWord: 'もう', hiragana: 'もう', meaning: "endi (inkor bilan: もう～ません — boshqa ～ emas)",
    frequency: 'Top 100', pitchAccent: '①',
    example: ex('もう歩けません。', 'もうあるけません。', 'Endi yura olmayman.'),
    more: [
      ex('もうたばこは吸いません。', 'もうたばこはすいません。', 'Endi sigaret chekmayman.'),
      ex('もう時間がありません。急げ！', 'もうじかんがありません。いそげ！', 'Vaqt qolmadi. Shoshil!'),
    ],
    synonyms: [], antonyms: ['まだ'],
    nuance: "Inkor bilan — \"endi (boshqa) ～ emas\": 「もう吸いません」 — avvalgi holat tugadi. Minna I 7-darsdagi 「もう」 — \"allaqachon\": 「もう食べました」. Ziddi — 「まだ」: 「まだ歩けます」 (hali yura olaman).",
    compounds: [c('もう二度と', 'もうにどと', 'endi hech qachon'), c('もう一度', 'もういちど', 'yana bir marta')],
    kanjiInfo: [],
  }),
  adv({
    japaneseWord: 'あと～', hiragana: 'あと～', meaning: 'yana ～ qoldi (あと5分)',
    frequency: 'Top 500', pitchAccent: '',
    example: ex('あと5分で電車が来ます。', 'あとごふんででんしゃがきます。', 'Yana 5 daqiqadan keyin poyezd keladi.'),
    more: [
      ex('あと3日で誕生日です。', 'あとみっかでたんじょうびです。', "Tug'ilgan kunimga yana 3 kun qoldi."),
      ex('あと少しです。頑張れ！', 'あとすこしです。がんばれ！', "Ozgina qoldi. Bo'sh kelma!"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Son, miqdor oldidan — \"yana ～ qoldi\": 「あと5分」. 「で」 bilan — shuncha vaqtdan keyin: 「あと5分で始まります」. Kanjida 「後」. Minna I 14-darsdagi 「あとで」 (keyinroq) bilan adashtirmang.",
    compounds: [c('あと少し', 'あとすこし', 'ozgina qoldi'), c('あと一つ', 'あとひとつ', 'yana bitta')],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: '駐車違反', hiragana: 'ちゅうしゃいはん', meaning: "mashina to'xtatish qoidasini buzish",
    frequency: 'Boshqa', pitchAccent: '',
    example: ex('駐車違反の罰金を払いました。', 'ちゅうしゃいはんのばっきんをはらいました。', "Mashina to'xtatish qoidasini buzganim uchun jarima to'ladim."),
    more: [
      ex('ここに車を止めると、駐車違反になります。', 'ここにくるまをとめると、ちゅうしゃいはんになります。', "Bu yerga mashina qo'ysangiz, qoidabuzarlik bo'ladi."),
      ex('これは駐車違反の紙です。1週間以内に警察へ行ってください。', 'これはちゅうしゃいはんのかみです。いっしゅうかんいないにけいさつへいってください。', "Bu — to'xtash qoidasini buzganlik qog'ozi. Bir hafta ichida politsiyaga boring."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Taqiqlangan joyda mashina qoldirish — qoidabuzarlik. 「駐車」 (Minna I 23-darsdagi 「駐車場」) ＋ 「違反」 (buzish). Yaponiyada mashina oynasiga sariq yorliq yopishtiriladi, keyin jarima — 「罰金」 to'lanadi. Belgisi — 「駐車禁止」.",
    compounds: [c('違反', 'いはん', 'qoidabuzarlik'), c('スピード違反', 'スピードいはん', 'tezlikni oshirish')],
    kanjiInfo: [k('駐', "to'xtab turmoq", '-', 'chuu', 15), k('車', 'mashina, arava', 'kuruma', 'sha', 7), k('違', 'farq qilmoq; buzmoq', 'chiga(u)', 'i', 13), k('反', 'qarshi, teskari', 'so(ru)', 'han', 4)],
  }),
  phrase({
    japaneseWord: 'そりゃあ', hiragana: 'そりゃあ', meaning: "Bo'lmasa-chi! Albatta-da! (それは ning og'zaki shakli)",
    frequency: 'Top 5000', pitchAccent: '',
    example: ex('そりゃあ、だめですよ。', 'そりゃあ、だめですよ。', "Bo'lmasa-chi, albatta mumkin emas!"),
    more: [
      ex('日本語は難しいですか。――そりゃあ、難しいですよ。', 'にほんごはむずかしいですか。――そりゃあ、むずかしいですよ。', 'Yapon tili qiyinmi? — Bo\'lmasa-chi, qiyin-da!'),
      ex('ここに車を止めたら、そりゃあ駐車違反ですよ。', 'ここにくるまをとめたら、そりゃあちゅうしゃいはんですよ。', "Bu yerga mashina qo'ysangiz, albatta qoidabuzarlik-da."),
    ],
    synonyms: [], antonyms: [],
    nuance: "「それは」 ning og'zaki qisqargan shakli: \"bo'lmasa-chi, albatta-da\" — ravshan narsani ta'kidlaganda. Faqat yaqin, norasmiy suhbatda. Ko'pincha 「よ」 bilan: 「そりゃあ、そうですよ」. Qisqaroq — 「そりゃ」.",
    compounds: [c('それは', 'それは', "bu (narsa) — to'liq shakli"), c('そりゃそうだ', 'そりゃそうだ', "albatta, shunday-da")],
    kanjiInfo: [],
  }),
  suffix({
    japaneseWord: '～以内', hiragana: '～いない', meaning: '～ ichida (vaqt, miqdor)',
    frequency: 'Top 2000', pitchAccent: '',
    example: ex('1週間以内に罰金を払わなければなりません。', 'いっしゅうかんいないにばっきんをはらわなければなりません。', "Bir hafta ichida jarimani to'lash kerak."),
    more: [
      ex('レポートは3枚以内で書いてください。', 'れぽーとはさんまいいないでかいてください。', "Hisobotni ko'pi bilan 3 varaqda yozing."),
      ex('1時間以内に来てください。', 'いちじかんいないにきてください。', 'Bir soat ichida keling.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Vaqt, miqdordan keyin — \"～ ichida, ～dan oshmasdan\": 「1週間以内に」 (shu muddat ichida), 「3枚以内で」 (ko'pi bilan). Chegaraning o'zi ham kiradi. Teskarisi — 「～以上」 (～ va undan ko'p).",
    compounds: [c('以上', 'いじょう', "～ va undan ko'p"), c('以下', 'いか', '～ va undan kam')],
    kanjiInfo: [k('以', '-dan (chegara)', '-', 'i', 5), k('内', 'ichki, ichi', 'uchi', 'nai, dai', 4)],
  }),
  noun({
    japaneseWord: '警察', hiragana: 'けいさつ', meaning: 'politsiya',
    frequency: 'Top 1000', pitchAccent: '⓪',
    example: ex('財布を落としたとき、警察へ行きました。', 'さいふをおとしたとき、けいさつへいきました。', "Hamyonimni yo'qotganimda politsiyaga bordim."),
    more: [
      ex('すぐ警察に電話しろ！', 'すぐけいさつにでんわしろ！', "Darhol politsiyaga qo'ng'iroq qil!"),
      ex('警察の人に道を聞きました。', 'けいさつのひとにみちをききました。', "Politsiyachidan yo'l so'radim."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Politsiya (idora sifatida): 「警察へ行きます」, 「警察に電話します」. Politsiyachi — 「警察官」, og'zakida 「お巡りさん」. Mahalladagi kichik post — 「交番」. Yaponiyada politsiya raqami — 110 (ひゃくとおばん).",
    compounds: [c('警察官', 'けいさつかん', 'politsiyachi'), c('交番', 'こうばん', 'politsiya posti')],
    kanjiInfo: [k('警', "ogohlantirmoq, qo'riqlamoq", '-', 'kei', 19), k('察', 'kuzatmoq, payqamoq', '-', 'satsu', 14)],
  }),
  noun({
    japaneseWord: '罰金', hiragana: 'ばっきん', meaning: 'jarima',
    frequency: 'Top 5000', pitchAccent: '⓪',
    example: ex('駐車違反の罰金は1万5千円でした。', 'ちゅうしゃいはんのばっきんはいちまんごせんえんでした。', "To'xtash qoidasini buzganlik uchun jarima 15 ming iyen bo'ldi."),
    more: [
      ex('罰金はどこで払えますか。', 'ばっきんはどこではらえますか。', "Jarimani qayerda to'lasa bo'ladi?"),
      ex('規則を守らないと、罰金を払わなければなりません。', 'きそくをまもらないと、ばっきんをはらわなければなりません。', "Qoidaga rioya qilmasangiz, jarima to'lashingiz kerak."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Qoida buzganlik uchun to'lanadigan pul: 「罰金を払います」. 「罰」 — jazo, 「金」 — pul (Minna I 7-darsdagi 「お金」). Yaponiyada yo'l harakati jarimasi odatda bank yoki pochta orqali to'lanadi.",
    compounds: [c('罰', 'ばつ', 'jazo'), c('料金', 'りょうきん', "to'lov, haq")],
    kanjiInfo: [k('罰', 'jazo', '-', 'batsu, bachi', 14), k('金', 'pul; oltin', 'kane', 'kin, kon', 8)],
  }),
  noun({
    japaneseWord: '電報', hiragana: 'でんぽう', meaning: 'telegramma',
    frequency: 'Top 5000', pitchAccent: '⓪',
    example: ex('友達が結婚しましたから、お祝いの電報を打ちました。', 'ともだちがけっこんしましたから、おいわいのでんぽうをうちました。', "Do'stim turmush qurdi, shuning uchun tabrik telegrammasi yubordim."),
    more: [
      ex('電報は短く書いてください。', 'でんぽうはみじかくかいてください。', 'Telegrammani qisqa yozing.'),
      ex('今は電子メールがありますから、電報はあまり使いません。', 'いまはでんしめーるがありますから、でんぽうはあまりつかいません。', "Hozir elektron pochta bor, shuning uchun telegrammadan kam foydalaniladi."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Tez yetkaziladigan qisqa yozma xabar. Yuborish — 「電報を打ちます」. Ilgari har bir harf uchun pul to'langani uchun juda qisqa yozilgan: 「ハハキトク スグカエレ」. Bugun asosan to'y tabrigi va ta'ziya uchun.",
    compounds: [c('祝電', 'しゅくでん', 'tabrik telegrammasi'), c('電報代', 'でんぽうだい', 'telegramma haqi')],
    kanjiInfo: [DEN, HOU],
  }),
  noun({
    japaneseWord: '人々', hiragana: 'ひとびと', meaning: 'odamlar',
    frequency: 'Top 1000', pitchAccent: '②',
    example: ex('この町の人々はみんな優しいです。', 'このまちのひとびとはみんなやさしいです。', "Bu shaharchaning odamlari hammasi mehribon."),
    more: [
      ex('昔の人々は電報で急用を伝えました。', 'むかしのひとびとはでんぽうできゅうようをつたえました。', 'Qadimgi odamlar shoshilinch ishni telegramma bilan yetkazgan.'),
      ex('地震のとき、人々は外へ逃げました。', 'じしんのとき、ひとびとはそとへにげました。', 'Zilzila paytida odamlar tashqariga qochdi.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "「人」 ni takrorlab ko'plik: \"odamlar, xalq\". 「々」 — oldingi kanjini takrorlash belgisi; ikkinchi 「ひと」 — 「びと」 bo'ladi. Yozma va rasmiy nutqda; og'zakida — 「人たち」. Xuddi shunday: Minna I 6-darsdagi 「時々」.",
    compounds: [c('時々', 'ときどき', "ba'zan"), c('色々', 'いろいろ', 'turli-tuman')],
    kanjiInfo: [k('人', 'odam', 'hito', 'jin, nin', 2)],
  }),
  noun({
    japaneseWord: '急用', hiragana: 'きゅうよう', meaning: 'shoshilinch ish',
    frequency: 'Top 5000', pitchAccent: '⓪',
    example: ex('急用ができましたから、きょうは早く帰ります。', 'きゅうようができましたから、きょうははやくかえります。', "Shoshilinch ish chiqib qoldi, bugun erta ketaman."),
    more: [
      ex('急用のときは、ここに電話してください。', 'きゅうようのときは、ここにでんわしてください。', "Shoshilinch ish bo'lsa, shu yerga qo'ng'iroq qiling."),
      ex('課長に急用があるんですが……。', 'かちょうにきゅうようがあるんですが……。', "Bo'lim boshlig'iga shoshilinch ishim bor edi..."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Kutilmaganda chiqib qolgan shoshilinch ish: 「急用ができました」. 「急」 — shoshilinch (Minna I 14-darsdagi 「急ぎます」), 「用」 — ish (Minna I 9-darsdagi 「用事」). Ishdan yoki uchrashuvdan ruxsat so'rashda ko'p ishlatiladi.",
    compounds: [c('用事', 'ようじ', 'yumush, ish'), c('急ぎます', 'いそぎます', 'shoshilmoq')],
    kanjiInfo: [k('急', 'shoshilinch', 'iso(gu)', 'kyuu', 9), YOU],
  }),
  verb({
    newCard: true, japaneseWord: '打ちます', hiragana: 'うちます', meaning: "(telegramma) jo'natmoq [電報を～]",
    frequency: 'Top 1000', pitchAccent: '①',
    forms: ['打って', '打った', '打たない', '打ちます'],
    example: ex('父に電報を打ちました。', 'ちちにでんぽうをうちました。', "Otamga telegramma jo'natdim."),
    more: [
      ex('電報を打つとき、できるだけ短く書きます。', 'でんぽうをうつとき、できるだけみじかくかきます。', "Telegramma jo'natganda, iloji boricha qisqa yoziladi."),
      ex('すぐ電報を打て。', 'すぐでんぽうをうて。', "Darhol telegramma jo'nat!"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅰ guruh, ち → って: 打って, 打たない; oddiy shakli 打つ. Buyruq — 「打て」, taqiq — 「打つな」. Bu darsda 「電報を打ちます」 — telegramma jo'natmoq. Asosiy ma'nosi — urmoq: 「ボールを打ちます」; klaviaturada yozish ham: 「キーボードを打ちます」.",
    compounds: [c('打ち合わせ', 'うちあわせ', 'ish yuzasidan kelishuv uchrashuvi'), c('キーボードを打ちます', 'キーボードをうちます', 'klaviaturada yozmoq')],
    kanjiInfo: [k('打', 'urmoq', 'u(tsu)', 'da', 5)],
  }),
  noun({
    japaneseWord: '電報代', hiragana: 'でんぽうだい', meaning: 'telegramma haqi',
    frequency: 'Boshqa', pitchAccent: '',
    example: ex('電報代はいくらですか。', 'でんぽうだいはいくらですか。', 'Telegramma haqi qancha?'),
    more: [
      ex('電報代が高いですから、短く書きます。', 'でんぽうだいがたかいですから、みじかくかきます。', "Telegramma haqi qimmat, shuning uchun qisqa yozaman."),
      ex('電報代は字が多いと、高くなります。', 'でんぽうだいはじがおおいと、たかくなります。', "Harf ko'p bo'lsa, telegramma haqi qimmatlashadi."),
    ],
    synonyms: [], antonyms: [],
    nuance: "「電報」 ＋ 「～代」 (biror narsa uchun to'lov): telegramma uchun to'lanadigan pul. Shu qo'shimcha bilan: 「電気代」 (elektr haqi), 「ガス代」 (1-darsdagi 「ガス」), 「タクシー代」. Telegramma haqi asosan harflar soniga qarab hisoblanadi.",
    compounds: [c('電気代', 'でんきだい', 'elektr haqi'), c('タクシー代', 'タクシーだい', 'taksi haqi')],
    kanjiInfo: [DEN, HOU, k('代', "to'lov, haq; almashtirmoq", 'ka(waru), yo', 'dai, tai', 5)],
  }),
  adv({
    japaneseWord: 'できるだけ', hiragana: 'できるだけ', meaning: 'iloji boricha',
    frequency: 'Top 1000', pitchAccent: '⓪',
    example: ex('できるだけ早く来てください。', 'できるだけはやくきてください。', 'Iloji boricha tezroq keling.'),
    more: [
      ex('毎日できるだけ日本語で話しています。', 'まいにちできるだけにほんごではなしています。', 'Har kuni iloji boricha yaponcha gaplashyapman.'),
      ex('あしたはできるだけ早く起きろ。', 'あしたはできるだけはやくおきろ。', "Ertaga iloji boricha erta tur!"),
    ],
    synonyms: [], antonyms: [],
    nuance: "\"Imkon qadar, iloji boricha\": 「できるだけ早く」. Minna I 18-darsdagi 「できます」 (qila olmoq) ning lug'at shakli 「できる」 ＋ 「だけ」 (faqat; shuncha). Ma'nodoshi — 「なるべく」.",
    compounds: [c('なるべく', 'なるべく', 'imkon qadar'), c('できるだけ早く', 'できるだけはやく', 'iloji boricha tezroq')],
    kanjiInfo: [],
  }),
  adv({
    japaneseWord: '短く', hiragana: 'みじかく', meaning: 'qisqa (qilib)',
    frequency: 'Top 1000', pitchAccent: '',
    example: ex('電報は短く書きます。', 'でんぽうはみじかくかきます。', 'Telegramma qisqa qilib yoziladi.'),
    more: [
      ex('髪を短く切りました。', 'かみをみじかくきりました。', 'Sochimni kalta qilib kestirdim.'),
      ex('もう少し短く書いてください。', 'もうすこしみじかくかいてください。', "Biroz qisqaroq yozing."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Minna I 16-darsdagi 「短い」 ning ravish shakli (い → く): 「短く書きます」 — qisqa qilib yozmoq. 「短くします」 — qisqartirmoq. Ziddi — 「長く」. Telegrammada har harf uchun pul to'langani uchun gap qisqa yoziladi.",
    compounds: [c('短い', 'みじかい', 'qisqa, kalta'), c('短くします', 'みじかくします', 'qisqartirmoq')],
    kanjiInfo: [k('短', 'qisqa', 'mijika(i)', 'tan', 12)],
  }),
  conj({
    newCard: true, japaneseWord: 'また', hiragana: 'また', meaning: "shuningdek, yana (qo'shimcha qilib)",
    frequency: 'Top 100', pitchAccent: '⓪',
    example: ex('電報は結婚のお祝いに使います。また、悲しみを伝えるときも使います。', 'でんぽうはけっこんのおいわいにつかいます。また、かなしみをつたえるときもつかいます。', "Telegramma to'y tabrigi uchun ishlatiladi. Shuningdek, qayg'uni bildirganda ham ishlatiladi."),
    more: [
      ex('この町には海があります。また、山も近いです。', 'このまちにはうみがあります。また、やまもちかいです。', "Bu shaharchada dengiz bor. Shuningdek, tog' ham yaqin."),
      ex('この店の料理はおいしいです。また、値段も安いです。', 'このみせのりょうりはおいしいです。また、ねだんもやすいです。', "Bu restoranning taomlari mazali. Bundan tashqari, narxi ham arzon."),
    ],
    synonyms: ['それに'], antonyms: [],
    nuance: "Gap boshida — \"shuningdek, bundan tashqari\": oldingi gapga yangi ma'lumot qo'shadi; yozma va rasmiy nutqda ko'p. Minna I 14-darsdagi 「また」 — \"yana, qayta\" (takror). 3-darsdagi 「それに」 ga yaqin, u og'zakiroq.",
    compounds: [c('それに', 'それに', 'buning ustiga'), c('または', 'または', 'yoki')],
    kanjiInfo: [],
  }),
  fromLesson(27, '例えば'),
  noun({
    japaneseWord: 'キトク', hiragana: 'キトク', meaning: "og'ir ahvolda (o'lim yoqasida)",
    frequency: 'Boshqa', pitchAccent: '⓪',
    example: ex('「ハハキトク スグカエレ」という電報が来ました。', '「ははきとく すぐかえれ」というでんぽうがきました。', "\"Onang og'ir ahvolda, darhol qayt\" degan telegramma keldi."),
    more: [
      ex('「キトク」は「病気がとても重い」という意味です。', '「きとく」は「びょうきがとてもおもい」といういみです。', "\"Kitoku\" — \"kasallik juda og'ir\" degani."),
      ex('「キトク」は漢字で「危篤」と書きます。', '「きとく」はかんじで「きとく」とかきます。', "\"Kitoku\" kanji bilan 「危篤」 deb yoziladi."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Kanjida 「危篤」: bemor o'lim yoqasida, juda og'ir ahvolda. Ilgari telegrammalar faqat katakana bilan yozilgani uchun shu shaklda: 「ハハキトク スグカエレ」 (Onang og'ir ahvolda, darhol qayt). Oddiy matnda — 「危篤」.",
    compounds: [c('危篤', 'きとく', "og'ir ahvolda (kanjida)"), c('重い病気', 'おもいびょうき', "og'ir kasallik")],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: '重い病気', hiragana: 'おもいびょうき', meaning: "og'ir kasallik",
    frequency: 'Boshqa', pitchAccent: '',
    example: ex('父は重い病気ですから、毎日病院へ行きます。', 'ちちはおもいびょうきですから、まいにちびょういんへいきます。', "Otam og'ir kasal, shuning uchun har kuni kasalxonaga boraman."),
    more: [
      ex('重い病気のとき、人々は電報を打ちました。', 'おもいびょうきのとき、ひとびとはでんぽうをうちました。', "Kimdir og'ir kasal bo'lganda, odamlar telegramma jo'natardi."),
      ex('重い病気でしたが、もう大丈夫です。', 'おもいびょうきでしたが、もうだいじょうぶです。', "Og'ir kasal edim, lekin endi hammasi joyida."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Minna I 12-darsdagi 「重い」 (og'ir) ＋ Minna I 17-darsdagi 「病気」. Kasallik haqida 「重い」 — jiddiy, xavfli. Ziddi — 「軽い病気」 (yengil kasallik). Xuddi shunday: 「重いけが」 (og'ir jarohat).",
    compounds: [c('軽い病気', 'かるいびょうき', 'yengil kasallik'), c('重いけが', 'おもいけが', "og'ir jarohat")],
    kanjiInfo: [k('重', "og'ir", 'omo(i), kasa(neru)', 'juu, chou', 9), k('病', 'kasallik', 'ya(mu)', 'byou', 10), k('気', 'ruh, kayfiyat; havo', '-', 'ki, ke', 6)],
  }),
  noun({
    japaneseWord: '明日', hiragana: 'あした', meaning: 'ertaga',
    frequency: 'Top 500', pitchAccent: '③',
    example: ex('明日、会議があると伝えていただけませんか。', 'あした、かいぎがあるとつたえていただけませんか。', "Ertaga majlis borligini yetkazib qo'ya olmaysizmi?"),
    more: [
      ex('明日までにこのレポートを書かなければなりません。', 'あしたまでにこのれぽーとをかかなければなりません。', 'Ertagacha shu hisobotni yozishim kerak.'),
      ex('「明日」は「あす」とも読みます。', '「あした」は「あす」ともよみます。', "「明日」 \"asu\" deb ham o'qiladi."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Darslik o'qilishi 「あした」 (Minna I 4-darsda kana bilan o'tilgan). Rasmiyroq o'qilishi — 「あす」 (yangiliklar, e'lonlarda), juda rasmiy — 「みょうにち」. Telegramma va xatlarda kanji bilan yoziladi.",
    compounds: [c('明日', 'あす', 'ertaga (rasmiyroq)'), c('明後日', 'あさって', 'indinga')],
    kanjiInfo: [k('明', "yorug'", 'aka(rui), a(kasu)', 'mei, myou', 8), HI],
  }),
  noun({
    japaneseWord: '留守', hiragana: 'るす', meaning: "uyda yo'qlik",
    frequency: 'Top 2000', pitchAccent: '①',
    example: ex('きのう電話しましたが、留守でした。', 'きのうでんわしましたが、るすでした。', "Kecha qo'ng'iroq qildim, lekin uyda yo'q ekan."),
    more: [
      ex('母は今、留守です。', 'はははいま、るすです。', "Onam hozir uyda yo'q."),
      ex('あしたから1週間留守にします。', 'あしたからいっしゅうかんるすにします。', "Ertadan bir hafta uyda bo'lmayman."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Uy egasi yo'qligi: 「留守です」 — uyda yo'q, 「留守にします」 — uyni tashlab ketib turmoq. Avtojavob — 「留守番電話」. 「留」 — qolmoq, 「守」 — qo'riqlamoq (bu darsdagi 「守ります」).",
    compounds: [c('留守番', 'るすばん', 'uyga qarab turish'), c('留守番電話', 'るすばんでんわ', 'avtojavob, ovozli pochta')],
    kanjiInfo: [RU, MAMORU],
  }),
  noun({
    japaneseWord: '留守番', hiragana: 'るすばん', meaning: "uyga qarab turish (egasi yo'qligida)",
    frequency: 'Top 5000', pitchAccent: '⓪',
    example: ex('母が出かけましたから、わたしが留守番をしています。', 'ははがでかけましたから、わたしがるすばんをしています。', "Onam chiqib ketdi, shuning uchun uyga men qarab turibman."),
    more: [
      ex('留守番をしてくれて、ありがとう。', 'るすばんをしてくれて、ありがとう。', "Uyga qarab turganing uchun rahmat."),
      ex('電話しましたが、留守番電話でした。', 'でんわしましたが、るすばんでんわでした。', "Qo'ng'iroq qildim, lekin avtojavob ulandi."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Egasi yo'qligida uyga qarab turish: 「留守番をします」. Uyda qolgan kishi ham shunday ataladi. 「留守」 ＋ 「番」 (navbat; qo'riqlash). 「留守番電話」 — avtojavob, ovozli pochta.",
    compounds: [c('留守番電話', 'るすばんでんわ', 'avtojavob, ovozli pochta'), c('店番', 'みせばん', "do'konga qarab turish")],
    kanjiInfo: [RU, MAMORU, k('番', 'navbat; tartib raqami', '-', 'ban', 12)],
  }),
  noun({
    japaneseWord: '[お]祝い', hiragana: '[お]いわい', meaning: "tabrik, nishonlash; sovg'a (～をします)",
    frequency: 'Top 2000', pitchAccent: '',
    example: ex('友達の結婚のお祝いに時計をあげました。', 'ともだちのけっこんのおいわいにとけいをあげました。', "Do'stimning to'yiga tabrik sifatida soat sovg'a qildim."),
    more: [
      ex('みんなで課長の誕生日のお祝いをしました。', 'みんなでかちょうのたんじょうびのおいわいをしました。', "Hammamiz birga bo'lim boshlig'ining tug'ilgan kunini nishonladik."),
      ex('お祝いの電報を打ちました。', 'おいわいのでんぽうをうちました。', "Tabrik telegrammasini jo'natdim."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Quvonchli voqeani nishonlash yoki shunda beriladigan sovg'a: 「誕生日のお祝い」. 「お祝いをします」 — nishonlamoq. Fe'li — 「祝います」. Tabriklash so'zi — Minna I 22-darsdagi 「おめでとうございます」.",
    compounds: [c('祝います', 'いわいます', 'nishonlamoq, tabriklamoq'), c('結婚祝い', 'けっこんいわい', "to'y sovg'asi")],
    kanjiInfo: [k('祝', 'tabriklamoq, nishonlamoq', 'iwa(u)', 'shuku, shuu', 9)],
  }),
  verb({
    japaneseWord: '亡くなります', hiragana: 'なくなります', meaning: "vafot etmoq, olamdan o'tmoq",
    frequency: 'Top 1000', pitchAccent: '⓪',
    forms: ['亡くなって', '亡くなった', '亡くならない', '亡くなります'],
    example: ex('去年、おじいさんが亡くなりました。', 'きょねん、おじいさんがなくなりました。', "O'tgan yili bobom vafot etdi."),
    more: [
      ex('友達は「父が亡くなりました」と言っていました。', 'ともだちは「ちちがなくなりました」といっていました。', "Do'stim \"Otam vafot etdi\" degan edi."),
      ex('この歌手は去年亡くなりました。', 'このかしゅはきょねんなくなりました。', "Bu xonanda o'tgan yili olamdan o'tdi."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅰ guruh, り → って: 亡くなって, 亡くならない; oddiy shakli 亡くなる. Irodaga bog'liq emas — buyruq/taqiq shakli ishlatilmaydi. 「死にます」 ning muloyim shakli. 「無くなります」 (yo'qolmoq) bilan o'qilishi bir, kanjisi boshqa.",
    compounds: [c('無くなります', 'なくなります', "yo'qolmoq, tugamoq"), c('死にます', 'しにます', "o'lmoq")],
    kanjiInfo: [k('亡', "o'lmoq, yo'qolmoq", 'na(i), horo(biru)', 'bou, mou', 3)],
  }),
  noun({
    japaneseWord: '悲しみ', hiragana: 'かなしみ', meaning: "qayg'u",
    frequency: 'Top 2000', pitchAccent: '⓪',
    example: ex('電報で悲しみを伝えました。', 'でんぽうでかなしみをつたえました。', "Telegramma orqali qayg'umni bildirdim."),
    more: [
      ex('母が亡くなった悲しみは忘れられません。', 'ははがなくなったかなしみはわすれられません。', "Onamning vafotidan qolgan qayg'uni unuta olmayman."),
      ex('友達の悲しみがよくわかります。', 'ともだちのかなしみがよくわかります。', "Do'stimning qayg'usini yaxshi tushunaman."),
    ],
    synonyms: [], antonyms: [],
    nuance: "「悲しい」 (qayg'uli) sifatidan yasalgan ot: い → み. Ko'pincha yozma nutqda, ta'ziya xati va telegrammasida: 「悲しみを伝えます」. Ziddi — 「喜び」 (quvonch). Xuddi shunday: 「楽しい」 → 「楽しみ」.",
    compounds: [c('悲しい', 'かなしい', "qayg'uli, g'amgin"), c('喜び', 'よろこび', 'quvonch')],
    kanjiInfo: [k('悲', "qayg'u", 'kana(shii), kana(shimu)', 'hi', 12)],
  }),
  verb({
    japaneseWord: '利用します', hiragana: 'りようします', meaning: 'foydalanmoq',
    frequency: 'Top 1000', pitchAccent: '⓪',
    forms: ['利用して', '利用した', '利用しない', '利用します'],
    example: ex('この図書館はだれでも無料で利用できます。', 'このとしょかんはだれでもむりょうでりようできます。', "Bu kutubxonadan hamma bepul foydalana oladi."),
    more: [
      ex('旅行するとき、いつも電車を利用します。', 'りょこうするとき、いつもでんしゃをりようします。', 'Sayohat qilganda doim poyezddan foydalanaman.'),
      ex('このパーティールームは、マンションの人しか利用できません。', 'このぱーてぃーるーむは、まんしょんのひとしかりようできません。', "Bu bazm xonasidan faqat shu uy-joy binosi aholisi foydalana oladi."),
    ],
    synonyms: ['使います'], antonyms: [],
    nuance: "Ⅲ guruh: 利用して, 利用しない; buyruq — 「利用しろ」, taqiq — 「利用するな」. Xizmat, joy, transportdan foydalanish: 「図書館を利用します」. Minna I 15-darsdagi 「使います」 — narsani ishlatish (qalam, kompyuter); 「利用します」 rasmiyroq.",
    compounds: [c('利用者', 'りようしゃ', 'foydalanuvchi'), c('利用料金', 'りようりょうきん', 'foydalanish haqi')],
    kanjiInfo: [k('利', 'foyda', 'ki(ku)', 'ri', 7), YOU],
  }),
];
