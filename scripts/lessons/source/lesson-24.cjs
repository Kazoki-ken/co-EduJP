/**
 * Minna no Nihongo I, 24-dars — source for data/minna-no-nihongo/lesson-24.json.
 * Word list and order follow the textbook's "Yangi so'zlar". This lesson
 * teaches giving and receiving: 「くれます」 (someone gives TO ME or my
 * family), 「～てあげます」, 「～てもらいます」 and 「～てくれます」, so the
 * examples lean on those patterns. 送ります is reused from lesson 7 (its
 * meaning already covers "kuzatib qo'ymoq"). 入れます here is the "make
 * (coffee, tea)" sense, a separate card from lesson 16's "solmoq". Verb
 * nuances give the group and the plain forms; verb pitch accents are the
 * dictionary-form accents (くれる⓪, 入れる⓪), する-verbs take the noun's
 * accent (紹介⓪, 案内③, 説明⓪). Build with scripts/lessons/build-lesson.cjs.
 */
const { word, k, ex, c, fromLesson } = require('./helpers.cjs');

const verb = (w) => word({ partOfSpeech: "fe'l", ...w });
const noun = (w) => word({ partOfSpeech: 'ot', ...w });
const adv = (w) => word({ partOfSpeech: 'ravish', ...w });

const REN = k('連', 'birga; ergashtirmoq', 'tsu(reru), tsura(naru)', 'ren', 10);
const SHI = k('子', "bola (bu yerda — qo'shimcha)", 'ko', 'shi, su', 3);

module.exports = [
  verb({
    japaneseWord: 'くれます', hiragana: 'くれます', meaning: '(menga / bizga) bermoq',
    frequency: 'Top 500', pitchAccent: '⓪',
    forms: ['くれて', 'くれた', 'くれない', 'くれます'],
    example: ex('佐藤さんはわたしにクリスマスカードをくれました。', 'さとうさんはわたしにくりすますかーどをくれました。', 'Sato menga Rojdestvo tabriknomasini berdi.'),
    more: [
      ex('「すてきな時計ですね。」「ええ、父がくれました。」', '「すてきなとけいですね。」「ええ、ちちがくれました。」', '"Soatingiz chiroyli ekan." — "Ha, buni menga otam bergan."'),
      ex('母は誕生日にセーターをくれました。', 'はははたんじょうびにせーたーをくれました。', "Onam tug'ilgan kunimda menga sviter sovg'a qildi."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅱ guruh: くれて, くれた, くれない; oddiy shakli くれる. Boshqa kishi MENGA yoki oilamga beradi: 「父がくれました」 (「わたしに」 ko'pincha tushib qoladi). Men boshqaga — 7-darsdagi 「あげます」, men olaman — 「もらいます」. 「～てくれます」 — men uchun nimadir qilmoq.",
    compounds: [c('～てくれます', '～てくれます', 'men uchun ... qilib bermoq'), c('くださいます', 'くださいます', 'menga bermoq (hurmat shakli)')],
    kanjiInfo: [],
  }),
  verb({
    japaneseWord: '連れて行きます', hiragana: 'つれていきます', meaning: '(odam, hayvonni) olib bormoq',
    frequency: 'Top 2000', pitchAccent: '',
    forms: ['連れて行って', '連れて行った', '連れて行かない', '連れて行きます'],
    example: ex('日曜日、子どもを公園へ連れて行きます。', 'にちようび、こどもをこうえんへつれていきます。', "Yakshanba kuni bolamni bog'ga olib boraman."),
    more: [
      ex('山田さんはわたしを大阪城へ連れて行ってくれました。', 'やまださんはわたしをおおさかじょうへつれていってくれました。', "Yamada meni Osaka qal'asiga olib bordi."),
      ex('毎朝、犬を散歩に連れて行きます。', 'まいあさ、いぬをさんぽにつれていきます。', 'Har tongda itni sayrga olib chiqaman.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅰ guruh, 「行きます」 kabi: 連れて行って (行いて emas), 連れて行かない; oddiy shakli 連れて行く. Odam yoki hayvonni olib bormoq: 「子どもを公園へ連れて行きます」. Narsa uchun — 17-darsdagi 「持って行きます」. Bu yerga olib kelish — 「連れて来ます」.",
    compounds: [c('連れて帰ります', 'つれてかえります', 'uyga olib ketmoq (odamni)'), c('持って行きます', 'もっていきます', 'olib bormoq (narsani)')],
    kanjiInfo: [REN, k('行', 'bormoq', 'i(ku), yu(ku)', 'kou, gyou', 6)],
  }),
  verb({
    japaneseWord: '連れて来ます', hiragana: 'つれてきます', meaning: '(odam, hayvonni) olib kelmoq',
    frequency: 'Top 2000', pitchAccent: '',
    forms: ['連れて来て', '連れて来た', '連れて来ない', '連れて来ます'],
    example: ex('あしたのパーティーに友達を連れて来てもいいですか。', 'あしたのぱーてぃーにともだちをつれてきてもいいですか。', "Ertangi ziyofatga do'stimni olib kelsam bo'ladimi?"),
    more: [
      ex('ミラーさんはパーティーに奥さんを連れて来ました。', 'みらーさんはぱーてぃーにおくさんをつれてきました。', 'Miller ziyofatga rafiqasini olib keldi.'),
      ex('教室に犬を連れて来ないでください。', 'きょうしつにいぬをつれてこないでください。', 'Sinfxonaga itni olib kelmang.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅲ guruh, 5-darsdagi 「来ます」 kabi: 連れて来て (つれてきて), 連れて来ない (つれてこない); oddiy shakli 連れて来る (つれてくる). Odam yoki hayvonni gapiruvchi turgan joyga olib kelmoq. Narsa uchun — 17-darsdagi 「持って来ます」.",
    compounds: [c('連れて行きます', 'つれていきます', 'olib bormoq (odamni)'), c('持って来ます', 'もってきます', 'olib kelmoq (narsani)')],
    kanjiInfo: [REN, k('来', 'kelmoq', 'ku(ru)', 'rai', 7)],
  }),
  fromLesson(7, '送ります'),
  verb({
    japaneseWord: '紹介します', hiragana: 'しょうかいします', meaning: 'tanishtirmoq',
    frequency: 'Top 1000', pitchAccent: '⓪',
    forms: ['紹介して', '紹介した', '紹介しない', '紹介します'],
    example: ex('友達に両親を紹介しました。', 'ともだちにりょうしんをしょうかいしました。', "Ota-onamni do'stim bilan tanishtirdim."),
    more: [
      ex('わたしの友達を紹介します。こちらはマリアさんです。', 'わたしのともだちをしょうかいします。こちらはまりあさんです。', "Do'stimni tanishtiray. Bu — Mariya."),
      ex('ミラーさんにいい歯医者を紹介してもらいました。', 'みらーさんにいいはいしゃをしょうかいしてもらいました。', "Miller menga yaxshi tish shifokorini tavsiya qilib berdi."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅲ guruh: 紹介して, 紹介した, 紹介しない; oddiy shakli 紹介する. 「AにBを紹介します」 — B ni A bilan tanishtirmoq. Yaxshi shifokor, joy kabilarni tavsiya qilishda ham: 「いい歯医者を紹介してください」. O'zini tanishtirish — 「自己紹介」.",
    compounds: [c('自己紹介', 'じこしょうかい', "o'zini tanishtirish"), c('紹介状', 'しょうかいじょう', 'tavsiyanoma')],
    kanjiInfo: [k('紹', "tanishtirmoq, bog'lamoq", '-', 'shou', 11), k('介', "o'rtada turmoq, vositachi", '-', 'kai', 4)],
  }),
  verb({
    japaneseWord: '案内します', hiragana: 'あんないします', meaning: "yo'l ko'rsatmoq; (joyni) ko'rsatib aylantirmoq",
    frequency: 'Top 1000', pitchAccent: '③',
    forms: ['案内して', '案内した', '案内しない', '案内します'],
    example: ex('佐藤さんが大阪を案内してくれました。', 'さとうさんがおおさかをあんないしてくれました。', "Sato menga Osakani aylantirib ko'rsatdi."),
    more: [
      ex('わたしは友達に京都を案内してあげました。', 'わたしはともだちにきょうとをあんないしてあげました。', "Do'stimga Kiotoni aylantirib ko'rsatdim."),
      ex('「すみません、図書館はどこですか。」「案内しますよ。こちらです。」', '「すみません、としょかんはどこですか。」「あんないしますよ。こちらです。」', '"Kechirasiz, kutubxona qayerda?" — "Boshlab boraman. Bu tomonda."'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅲ guruh: 案内して, 案内した, 案内しない; oddiy shakli 案内する. Ikki ma'no: joyni aylantirib ko'rsatmoq (「京都を案内します」) va yo'l boshlab olib bormoq. Faqat og'zaki tushuntirish — 「説明します」. Shahar, muzey, bino haqida ko'p ishlatiladi.",
    compounds: [c('案内所', 'あんないじょ', "ma'lumot byurosi"), c('道案内', 'みちあんない', "yo'l ko'rsatish")],
    kanjiInfo: [k('案', 'reja, taklif', '-', 'an', 10), k('内', 'ichkari, ich', 'uchi', 'nai', 4)],
  }),
  verb({
    japaneseWord: '説明します', hiragana: 'せつめいします', meaning: 'tushuntirmoq',
    frequency: 'Top 500', pitchAccent: '⓪',
    forms: ['説明して', '説明した', '説明しない', '説明します'],
    example: ex('山田さんがことばの意味を説明してくれました。', 'やまださんがことばのいみをせつめいしてくれました。', "Yamada menga so'zning ma'nosini tushuntirib berdi."),
    more: [
      ex('このカメラの使い方を説明してください。', 'このかめらのつかいかたをせつめいしてください。', 'Bu kameradan qanday foydalanishni tushuntirib bering.'),
      ex('友達に日本のお祭りについて説明しました。', 'ともだちににほんのおまつりについてせつめいしました。', "Do'stimga Yaponiya bayramlari haqida tushuntirdim."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅲ guruh: 説明して, 説明した, 説明しない; oddiy shakli 説明する. 「（kimga）に（nimani）を説明します」. 14-darsdagi 「教えます」 dan farqi: 説明 — tartib bilan, tafsilotlab tushuntirish (ma'no, qoida, foydalanish usuli). 21-darsdagi 「～について」 bilan ko'p keladi.",
    compounds: [c('説明書', 'せつめいしょ', "qo'llanma, yo'riqnoma"), c('説明会', 'せつめいかい', "tanishtirish yig'ilishi")],
    kanjiInfo: [k('説', 'tushuntirmoq; nazariya', 'to(ku)', 'setsu, zei', 14), k('明', "yorug'; aniq", 'aka(rui)', 'mei, myou', 8)],
  }),
  verb({
    newCard: true, japaneseWord: '入れます', hiragana: 'いれます', meaning: 'damlamoq (qahva, choy) [コーヒーを～]',
    frequency: 'Top 1000', pitchAccent: '⓪',
    forms: ['入れて', '入れた', '入れない', '入れます'],
    example: ex('コーヒーを入れましょうか。', 'こーひーをいれましょうか。', 'Qahva damlab beraymi?'),
    more: [
      ex('母がおいしいお茶を入れてくれました。', 'ははがおいしいおちゃをいれてくれました。', 'Onam mazali choy damlab berdi.'),
      ex('毎朝、家族にコーヒーを入れてあげます。', 'まいあさ、かぞくにこーひーをいれてあげます。', 'Har tongda oilamga qahva damlab beraman.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅱ guruh: 入れて, 入れた, 入れない; oddiy shakli 入れる. 16-darsdagi 「入れます」 (solmoq) bilan bir fe'l, bu yerda — qahva yoki choy damlash: 「コーヒーを入れます」. Mehmonga: 「お茶を入れましょうか」. 「淹れます」 deb ham yoziladi; darslikda — 「入れます」.",
    compounds: [c('お茶を入れます', 'おちゃをいれます', 'choy damlamoq'), c('淹れます', 'いれます', 'damlamoq (maxsus kanji bilan)')],
    kanjiInfo: [k('入', 'kirmoq; solmoq', 'hai(ru), i(reru)', 'nyuu', 2)],
  }),
  noun({
    japaneseWord: 'おじいさん', hiragana: 'おじいさん', meaning: 'bobo, buva; (boshqaning) bobosi; keksa erkak, otaxon',
    frequency: 'Top 1000', pitchAccent: '②',
    example: ex('山田さんのおじいさんは八十歳です。', 'やまださんのおじいさんははちじゅっさいです。', 'Yamadaning bobosi sakson yoshda.'),
    more: [
      ex('「おじいさんはお元気ですか。」「はい、元気です。」', '「おじいさんはおげんきですか。」「はい、げんきです。」', '"Bobongiz sog\'-salomatmi?" — "Ha, sog\'-salomat."'),
      ex('あのおじいさんは毎朝公園を散歩しています。', 'あのおじいさんはまいあさこうえんをさんぽしています。', "Anavi otaxon har tongda bog'da sayr qiladi."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Boshqaning bobosi yoki umuman keksa erkak (\"bobo, otaxon\"). O'z bobosi haqida begonalarga — 「祖父（そふ）」: 7-darsdagi 「父」 va 「お父さん」 kabi juftlik. Uyda murojaat — 「おじいさん」 yoki 「おじいちゃん」. Qisqa い bilan 「おじさん」 — amaki, tog'a.",
    compounds: [c('祖父', 'そふ', "bobom (o'z bobosi haqida)"), c('おじさん', 'おじさん', "amaki, tog'a; o'rta yoshli erkak")],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: 'おじいちゃん', hiragana: 'おじいちゃん', meaning: 'bobojon (erkalab)',
    frequency: 'Top 2000', pitchAccent: '',
    example: ex('おじいちゃん、お誕生日おめでとう。', 'おじいちゃん、おたんじょうびおめでとう。', "Bobojon, tug'ilgan kuningiz bilan!"),
    more: [
      ex('おじいちゃんがお菓子をくれました。', 'おじいちゃんがおかしをくれました。', 'Bobojonim menga shirinlik berdi.'),
      ex('おじいちゃんは毎日犬を散歩に連れて行きます。', 'おじいちゃんはまいにちいぬをさんぽにつれていきます。', 'Bobojonim har kuni itni sayrga olib chiqadi.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "「おじいさん」 ning erkalovchi, samimiy shakli — 1-darsdagi 「～ちゃん」 qo'shimchasi bilan. Bolalar va oila a'zolari o'z bobosiga shunday murojaat qiladi; begonalar oldida rasmiy gapda — 「祖父（そふ）」.",
    compounds: [c('おじいさん', 'おじいさん', 'bobo'), c('おばあちゃん', 'おばあちゃん', 'buvijon')],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: 'おばあさん', hiragana: 'おばあさん', meaning: 'buvi; (boshqaning) buvisi; keksa ayol',
    frequency: 'Top 1000', pitchAccent: '②',
    example: ex('佐藤さんのおばあさんは京都に住んでいます。', 'さとうさんのおばあさんはきょうとにすんでいます。', 'Satoning buvisi Kiotoda yashaydi.'),
    more: [
      ex('「おばあさんはおいくつですか。」「八十五歳です。」', '「おばあさんはおいくつですか。」「はちじゅうごさいです。」', '"Buvingiz necha yoshdalar?" — "Sakson beshda."'),
      ex('駅でおばあさんの荷物を持ってあげました。', 'えきでおばあさんのにもつをもってあげました。', "Bekatda bir momoning yukini ko'tarishib yubordim."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Boshqaning buvisi yoki umuman keksa ayol (\"buvi, momo\"). O'z buvisi haqida begonalarga — 「祖母（そぼ）」. Uyda murojaat — 「おばあさん」 yoki 「おばあちゃん」. Talaffuzga e'tibor: cho'ziq あ — おばあさん (buvi), qisqa — 「おばさん」 (xola, amma).",
    compounds: [c('祖母', 'そぼ', "buvim (o'z buvisi haqida)"), c('おばさん', 'おばさん', "xola, amma; o'rta yoshli ayol")],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: 'おばあちゃん', hiragana: 'おばあちゃん', meaning: 'buvijon (erkalab)',
    frequency: 'Top 2000', pitchAccent: '',
    example: ex('おばあちゃんが手紙をくれました。', 'おばあちゃんがてがみをくれました。', 'Buvijonim menga xat yubordi.'),
    more: [
      ex('おばあちゃんが作ってくれるお弁当はおいしいです。', 'おばあちゃんがつくってくれるおべんとうはおいしいです。', 'Buvijonim tayyorlab beradigan bento mazali.'),
      ex('夏休みにおばあちゃんのうちへ行きます。', 'なつやすみにおばあちゃんのうちへいきます。', "Yozgi ta'tilda buvijonimnikiga boraman."),
    ],
    synonyms: [], antonyms: [],
    nuance: "「おばあさん」 ning erkalovchi, samimiy shakli — 1-darsdagi 「～ちゃん」 qo'shimchasi bilan. Bolalar va oila a'zolari o'z buvisiga shunday murojaat qiladi; begonalar oldida rasmiy gapda — 「祖母（そぼ）」.",
    compounds: [c('おばあさん', 'おばあさん', 'buvi'), c('おじいちゃん', 'おじいちゃん', 'bobojon')],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: '準備', hiragana: 'じゅんび', meaning: "tayyorgarlik (～をします — tayyorlanmoq)",
    frequency: 'Top 1000', pitchAccent: '①',
    example: ex('あしたのパーティーの準備をしています。', 'あしたのぱーてぃーのじゅんびをしています。', "Ertangi ziyofatga tayyorgarlik ko'ryapman."),
    more: [
      ex('友達に準備を手伝ってもらいました。', 'ともだちにじゅんびをてつだってもらいました。', "Do'stim menga tayyorgarlikda yordam berdi."),
      ex('会議の資料を準備してください。', 'かいぎのしりょうをじゅんびしてください。', "Majlis hujjatlarini tayyorlab qo'ying."),
    ],
    synonyms: [], antonyms: [],
    nuance: "「Nの準備をします」 — nimagadir tayyorgarlik ko'rmoq; 「準備します」 Ⅲ guruh fe'l sifatida ham: 「資料を準備します」 (15-darsdagi 「資料」). Ovqat tayyorlash — 「食事の準備」. \"Tayyormisiz?\" — 「準備はいいですか」.",
    compounds: [c('準備運動', 'じゅんびうんどう', 'badan qizdirish mashqi'), c('用意', 'ようい', "tayyorlab qo'yish")],
    kanjiInfo: [k('準', "me'yor, andaza; yarim-", '-', 'jun', 13), k('備', 'tayyorlamoq, jihozlamoq', 'sona(eru)', 'bi', 12)],
  }),
  noun({
    japaneseWord: '意味', hiragana: 'いみ', meaning: "ma'no",
    frequency: 'Top 500', pitchAccent: '①',
    example: ex('この漢字の意味がわかりません。', 'このかんじのいみがわかりません。', "Bu kanjining ma'nosini bilmayman."),
    more: [
      ex('わからないことばの意味は辞書で調べます。', 'わからないことばのいみはじしょでしらべます。', "Bilmagan so'zlarimning ma'nosini lug'atdan qarayman."),
      ex('日本人の友達にことばの意味を教えてもらいました。', 'にほんじんのともだちにことばのいみをおしえてもらいました。', "Yapon do'stim menga so'zning ma'nosini aytib berdi."),
    ],
    synonyms: [], antonyms: [],
    nuance: "So'z, ibora yoki ishning ma'nosi. Savol — 「～はどんな意味ですか」. Tushunmaslik — 「意味がわかりません」 (9-darsdagi 「わかります」 「が」 bilan). Lug'atdan qarash — 20-darsdagi 「調べます」. Tushuntirish — 「意味を説明します」.",
    compounds: [c('意見', 'いけん', 'fikr'), c('意味がない', 'いみがない', "ma'nosiz, foydasiz")],
    kanjiInfo: [k('意', 'fikr, niyat', '-', 'i', 13), k('味', "ta'm; ma'no", 'aji', 'mi', 8)],
  }),
  noun({
    japaneseWord: '[お]菓子', hiragana: '[お]かし', meaning: 'shirinlik, pishiriq',
    frequency: 'Top 1000', pitchAccent: '②',
    example: ex('子どもにお菓子をあげました。', 'こどもにおかしをあげました。', 'Bolaga shirinlik berdim.'),
    more: [
      ex('佐藤さんが京都のお菓子をくれました。', 'さとうさんがきょうとのおかしをくれました。', "Sato menga Kioto shirinligini sovg'a qildi."),
      ex('お茶を入れました。お菓子もどうぞ。', 'おちゃをいれました。おかしもどうぞ。', 'Choy damladim. Shirinlikdan ham oling.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Pechene, konfet, pirojniy kabi shirinlik va yengil gazaklarning umumiy nomi; odatda 「お」 bilan aytiladi. Yapon an'anaviy shirinligi — 「和菓子」, g'arbcha — 「洋菓子」. 19-darsdagi 「ケーキ」 ham bir turi. Mehmonga choy bilan tortiladi.",
    compounds: [c('和菓子', 'わがし', "yapon an'anaviy shirinligi"), c('洋菓子', 'ようがし', "g'arbcha shirinlik")],
    kanjiInfo: [k('菓', 'shirinlik, meva', '-', 'ka', 11), SHI],
  }),
  noun({
    japaneseWord: '全部', hiragana: 'ぜんぶ', meaning: 'hammasi, barchasi',
    frequency: 'Top 500', pitchAccent: '①',
    example: ex('ケーキを全部食べました。', 'けーきをぜんぶたべました。', "Tortning hammasini yeb qo'ydim."),
    more: [
      ex('この料理は全部母が作ってくれました。', 'このりょうりはぜんぶははがつくってくれました。', "Bu taomlarning hammasini onam tayyorlab berdi."),
      ex('宿題は全部終わりました。', 'しゅくだいはぜんぶおわりました。', 'Uy vazifasining hammasi tugadi.'),
    ],
    synonyms: ['みんな'], antonyms: [],
    nuance: "Narsalarning hammasi. Fe'l oldida yuklamasiz keladi: 「全部食べました」; ot oldida 「の」: 「全部の問題」. 11-darsdagi 「全部で」 esa sanoq yoki narx yig'indisi — \"jami\": 「全部でいくらですか」. Odamlar haqida ko'pincha 11-darsdagi 「みんな」.",
    compounds: [c('全部で', 'ぜんぶで', "hammasi bo'lib, jami"), c('全部の', 'ぜんぶの', 'barcha, hamma')],
    kanjiInfo: [k('全', 'butun, hamma', 'matta(ku)', 'zen', 6), k('部', "qism, bo'lim", '-', 'bu', 11)],
  }),
  adv({
    japaneseWord: '自分で', hiragana: 'じぶんで', meaning: "o'zim, o'zi (birovning yordamisiz)",
    frequency: 'Top 1000', pitchAccent: '⓪',
    example: ex('この料理は自分で作りました。', 'このりょうりはじぶんでつくりました。', "Bu taomni o'zim tayyorladim."),
    more: [
      ex('子どもは自分で服を着ることができます。', 'こどもはじぶんでふくをきることができます。', "Bola kiyimini o'zi kiya oladi."),
      ex('「手伝いましょうか。」「いいえ、自分でできます。」', '「てつだいましょうか。」「いいえ、じぶんでできます。」', '"Yordamlashaymi?" — "Yo\'q, o\'zim uddalayman."'),
    ],
    synonyms: [], antonyms: [],
    nuance: "「自分」 — o'zi, 「で」 — vosita: birovning yordamisiz, mustaqil. 「～てもらいます」 ga qarama-qarshi: 「自分で直しました」 ⇔ 「友達に直してもらいました」 (20-darsdagi 「直します」). 5-darsdagi 「一人で」 — yolg'iz, hamrohsiz.",
    compounds: [c('自分', 'じぶん', "o'zi"), c('自分の', 'じぶんの', "o'zining")],
    kanjiInfo: [k('自', "o'zi", 'mizuka(ra)', 'ji, shi', 6), k('分', "bo'lmoq; qism", 'wa(keru)', 'bun, fun', 4)],
  }),
  adv({
    japaneseWord: 'ほかに', hiragana: 'ほかに', meaning: 'bundan tashqari, yana',
    frequency: 'Top 1000', pitchAccent: '⓪',
    example: ex('「ほかに何か手伝うことがありますか。」「いいえ、大丈夫です。」', '「ほかになにかてつだうことがありますか。」「いいえ、だいじょうぶです。」', '"Yana yordam beradigan biror ish bormi?" — "Yo\'q, kerak emas."'),
    more: [
      ex('「ほかに何かいりますか。」「いいえ、それだけです。」', '「ほかになにかいりますか。」「いいえ、それだけです。」', '"Yana biror narsa kerakmi?" — "Yo\'q, shu xolos."'),
      ex('「ほかにだれが来ますか。」「山田さんと佐藤さんです。」', '「ほかにだれがきますか。」「やまださんとさとうさんです。」', '"Yana kim keladi?" — "Yamada va Sato."'),
    ],
    synonyms: [], antonyms: [],
    nuance: "\"Bundan tashqari, yana\" — aytilganidan boshqa narsa bormi, deb so'raganda: 「ほかに何かありますか」 (13-darsdagi 「何か」 bilan). Ot bilan — 「Nのほかに」: 「英語のほかに日本語もできます」. Ot oldida — 「ほかの」: 「ほかの人」. Kanjida 「他に」.",
    compounds: [c('ほかの', 'ほかの', 'boshqa (ot oldida)'), c('他に', 'ほかに', 'bundan tashqari (kanjida)')],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: 'ワゴン車', hiragana: 'ワゴンしゃ', meaning: 'universal (vagon) avtomobil',
    frequency: 'Boshqa', pitchAccent: '',
    example: ex('ワゴン車で家族と旅行に行きました。', 'わごんしゃでかぞくとりょこうにいきました。', 'Universal avtomobilda oilam bilan sayohatga bordik.'),
    more: [
      ex('荷物が多いですから、ワゴン車を借りました。', 'にもつがおおいですから、わごんしゃをかりました。', "Yuk ko'p, shuning uchun universal avtomobil ijaraga oldim."),
      ex('山田さんにワゴン車で駅まで送ってもらいました。', 'やまださんにわごんしゃでえきまでおくってもらいました。', "Yamada meni universal avtomobilda bekatgacha olib borib qo'ydi."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Salon bilan yukxonasi bir bo'lgan, ko'p yuk yoki odam sig'adigan avtomobil (inglizcha \"wagon\" + 「車」). Ko'chish, oilaviy sayohatda qulay. 「車」 bu yerda しゃ deb o'qiladi, 5-darsdagi 「電車」 kabi; alohida — 8-darsdagi 「車（くるま）」.",
    compounds: [c('電車', 'でんしゃ', 'poyezd'), c('自動車', 'じどうしゃ', 'avtomobil')],
    kanjiInfo: [k('車', 'arava, mashina', 'kuruma', 'sha', 7)],
  }),
  noun({
    japaneseWord: '[お]弁当', hiragana: '[お]べんとう', meaning: 'bento — idishda olib yuriladigan tayyor ovqat',
    frequency: 'Top 2000', pitchAccent: '⓪',
    example: ex('毎朝、母がお弁当を作ってくれます。', 'まいあさ、ははがおべんとうをつくってくれます。', 'Har tongda onam menga bento tayyorlab beradi.'),
    more: [
      ex('駅で弁当を買って、新幹線の中で食べました。', 'えきでべんとうをかって、しんかんせんのなかでたべました。', "Bekatda bento sotib olib, sinkansenda yedim."),
      ex('あしたはお花見ですから、お弁当を持って行きましょう。', 'あしたはおはなみですから、おべんとうをもっていきましょう。', "Ertaga sakura sayli, bento olib boraylik."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Qutichaga (「弁当箱」) solib olib yuriladigan tayyor ovqat: guruch, baliq, go'sht, sabzavot. Uyda tayyorlanadi yoki do'kon va bekatlarda sotiladi; bekatdagi mahalliy bento — 「駅弁」. Odatda 「お」 bilan aytiladi.",
    compounds: [c('弁当箱', 'べんとうばこ', 'bento qutisi'), c('駅弁', 'えきべん', 'bekatda sotiladigan bento')],
    kanjiInfo: [k('弁', 'nutq; farqlamoq', '-', 'ben', 5), k('当', "to'g'ri kelmoq, tegmoq", 'a(taru)', 'tou', 6)],
  }),
  noun({
    japaneseWord: '母の日', hiragana: 'ははのひ', meaning: 'Onalar kuni',
    frequency: 'Top 5000', pitchAccent: '',
    example: ex('母の日に母に花をあげました。', 'ははのひにははにはなをあげました。', "Onalar kunida onamga gul sovg'a qildim."),
    more: [
      ex('日本では五月に母の日があります。', 'にほんではごがつにははのひがあります。', 'Yaponiyada Onalar kuni may oyida.'),
      ex('母の日に子どもたちが料理を作ってくれました。', 'ははのひにこどもたちがりょうりをつくってくれました。', 'Onalar kunida bolalarim menga ovqat tayyorlab berishdi.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Yaponiyada may oyining ikkinchi yakshanbasi. Onaga minnatdorchilik bildirib, 「カーネーション」 (chinnigul) yoki sovg'a beriladi: 「母の日に花をあげます」. Otalar kuni — 「父の日」 (iyunning uchinchi yakshanbasi). 7-darsdagi 「母」 + 「の日」 (kuni).",
    compounds: [c('父の日', 'ちちのひ', 'Otalar kuni'), c('カーネーション', 'カーネーション', 'chinnigul')],
    kanjiInfo: [k('母', 'ona', 'haha', 'bo', 5), k('日', 'kun; quyosh', 'hi, ka', 'nichi, jitsu', 4)],
  }),
];
