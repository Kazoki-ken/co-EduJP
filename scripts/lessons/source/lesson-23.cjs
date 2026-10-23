/**
 * Minna no Nihongo I, 23-dars — source for data/minna-no-nihongo/lesson-23.json.
 * Word list and order follow the textbook's "Yangi so'zlar" (the textbook's
 * three invented product/place names are left out). This lesson teaches
 * 「～とき」, 「～と、～」 (natural consequence: 「このボタンを押すと、お釣りが
 * 出ます」) and 「(joy)を＋harakat fe'li」 (「橋を渡ります」), so the examples
 * lean on those patterns, especially for giving directions. Verb nuances give
 * the group and the plain forms; verb pitch accents are the dictionary-form
 * accents (回す⓪, 引く⓪, 動く②, 歩く②, 渡る⓪). 出ます here is the "come out of
 * a machine" sense and gets its own card (13- and 16-dars have other senses).
 * Build with scripts/lessons/build-lesson.cjs.
 */
const { word, k, ex, c, fromLesson } = require('./helpers.cjs');

const verb = (w) => word({ partOfSpeech: "fe'l", ...w });
const noun = (w) => word({ partOfSpeech: 'ot', ...w });

const HIKU = k('引', 'tortmoq', 'hi(ku)', 'in', 4);
const DEN = k('電', 'elektr, chaqmoq', '-', 'den', 13);
const KI = k('気', 'havo, ruh, kayfiyat', '-', 'ki, ke', 6);
const SHIN = k('信', "ishonmoq; xabar", '-', 'shin', 9);
const GOU = k('号', 'nomer, belgi', '-', 'gou', 5);
const KURUMA = k('車', 'arava, mashina', 'kuruma', 'sha', 7);
const BA = k('場', 'joy, maydon', 'ba', 'jou', 12);

module.exports = [
  fromLesson(6, '聞きます'),
  verb({
    japaneseWord: '回します', hiragana: 'まわします', meaning: 'aylantirmoq, buramoq',
    frequency: 'Top 2000', pitchAccent: '⓪',
    forms: ['回して', '回した', '回さない', '回します'],
    example: ex('このつまみを右へ回すと、電気が明るくなります。', 'このつまみをみぎへまわすと、でんきがあかるくなります。', "Bu dastakni o'ngga bursangiz, chiroq yorqinroq bo'ladi."),
    more: [
      ex('かぎを右へ回して、ドアを開けてください。', 'かぎをみぎへまわして、どあをあけてください。', "Kalitni o'ngga burab, eshikni oching."),
      ex('つまみを左へ回すと、音が小さくなります。', 'つまみをひだりへまわすと、おとがちいさくなります。', 'Dastakni chapga bursangiz, ovoz pasayadi.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅰ guruh, し → して: 回して, 回した, 回さない; oddiy shakli 回す. Narsani aylantirmoq, burab qo'ymoq: 「つまみを回します」, 「かぎを回します」. Yo'nalish 「へ」 bilan: 「右へ回します」. Kanjisi 11-darsdagi 「～回」 (marta) bilan bir xil.",
    compounds: [c('回ります', 'まわります', 'aylanmoq'), c('目が回ります', 'めがまわります', "boshi aylanmoq; juda band bo'lmoq")],
    kanjiInfo: [k('回', 'aylanmoq; marta', 'mawa(su), mawa(ru)', 'kai', 6)],
  }),
  verb({
    japaneseWord: '引きます', hiragana: 'ひきます', meaning: 'tortmoq',
    frequency: 'Top 500', pitchAccent: '⓪',
    forms: ['引いて', '引いた', '引かない', '引きます'],
    example: ex('このドアは引いて開けてください。', 'このどあはひいてあけてください。', 'Bu eshikni tortib oching.'),
    more: [
      ex('いすを引いて、座ってください。', 'いすをひいて、すわってください。', "Stulni tortib, o'tiring."),
      ex('風邪を引いたとき、この薬を飲みます。', 'かぜをひいたとき、このくすりをのみます。', 'Shamollaganimda shu dorini ichaman.'),
    ],
    synonyms: [], antonyms: ['押します'],
    nuance: "Ⅰ guruh, き → いて: 引いて, 引いた, 引かない; oddiy shakli 引く. O'ziga qarab tortmoq: 「ドアを引きます」; ziddi — 16-darsdagi 「押します」. 「風邪を引きます」 — shamollamoq (17-darsdagi 「風邪」). 18-darsdagi 「弾きます」 (chalmoq) bilan o'qilishi bir xil.",
    compounds: [c('風邪を引きます', 'かぜをひきます', 'shamollamoq'), c('辞書を引きます', 'じしょをひきます', "lug'atdan so'z qidirmoq")],
    kanjiInfo: [HIKU],
  }),
  verb({
    japaneseWord: '変えます', hiragana: 'かえます', meaning: "o'zgartirmoq",
    frequency: 'Top 500', pitchAccent: '⓪',
    forms: ['変えて', '変えた', '変えない', '変えます'],
    example: ex('来年、仕事を変えたいです。', 'らいねん、しごとをかえたいです。', "Kelasi yil ish joyimni o'zgartirmoqchiman."),
    more: [
      ex('約束の時間を三時に変えてもいいですか。', 'やくそくのじかんをさんじにかえてもいいですか。', "Uchrashuv vaqtini soat uchga o'zgartirsam bo'ladimi?"),
      ex('ミラーさんのスピーチを聞いて、わたしは意見を変えました。', 'みらーさんのすぴーちをきいて、わたしはいけんをかえました。', "Miller janobning nutqini eshitib, fikrimni o'zgartirdim."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅱ guruh: 変えて, 変えた, 変えない; oddiy shakli 変える. Narsaning holatini, reja yoki fikrni boshqacha qilmoq: 「仕事を変えます」, 「時間を三時に変えます」. 18-darsdagi 「換えます」 — biror narsani boshqasiga almashtirmoq; o'qilishi bir xil (かえます).",
    compounds: [c('変わります', 'かわります', "o'zgarmoq"), c('大変[な]', 'たいへん[な]', "og'ir, qiyin")],
    kanjiInfo: [k('変', "o'zgarish; g'alati", 'ka(eru), ka(waru)', 'hen', 9)],
  }),
  verb({
    japaneseWord: '触ります', hiragana: 'さわります', meaning: "tegmoq, ushlab ko'rmoq [ドアに～]",
    frequency: 'Top 1000', pitchAccent: '⓪',
    forms: ['触って', '触った', '触らない', '触ります'],
    example: ex('この機械に触らないでください。', 'このきかいにさわらないでください。', 'Bu apparatga tegmang.'),
    more: [
      ex('この絵に触ってもいいですか。', 'このえにさわってもいいですか。', "Bu rasmga qo'l tekkizsam bo'ladimi?"),
      ex('動物に触ったときは、手を洗ってください。', 'どうぶつにさわったときは、てをあらってください。', "Hayvonga qo'l tekkizganingizda, qo'lingizni yuving."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅰ guruh, り → って: 触って, 触った, 触らない; oddiy shakli 触る. Nimaga tegishi 「に」 bilan: 「ドアに触ります」 (「を」 emas). Ko'pincha taqiqda: 「触らないでください」 — muzey va do'kon yozuvlarida tez-tez uchraydi.",
    compounds: [c('触らないでください', 'さわらないでください', 'Tegmang! (yozuv)'), c('手触り', 'てざわり', "qo'lga sezilishi (yumshoq, dag'al)")],
    kanjiInfo: [k('触', 'tegmoq', 'sawa(ru), fu(reru)', 'shoku', 13)],
  }),
  verb({
    newCard: true, japaneseWord: '出ます', hiragana: 'でます', meaning: "chiqmoq (avtomatdan: qaytim, chipta) [お釣りが～]",
    frequency: 'Top 500', pitchAccent: '①',
    forms: ['出て', '出た', '出ない', '出ます'],
    example: ex('このボタンを押すと、お釣りが出ます。', 'このぼたんをおすと、おつりがでます。', 'Bu tugmani bossangiz, qaytim chiqadi.'),
    more: [
      ex('「切符が出ませんよ。」「この赤いボタンを押してください。」', '「きっぷがでませんよ。」「このあかいぼたんをおしてください。」', '"Chipta chiqmayapti-ku." — "Mana bu qizil tugmani bosing."'),
      ex('ここを押すと、水が出ます。', 'ここをおすと、みずがでます。', 'Shu yerni bossangiz, suv chiqadi.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅱ guruh: 出て, 出た, 出ない; oddiy shakli 出る. Bu darsda narsa o'zi chiqadi, 「が」 bilan: 「お釣りが出ます」, 「切符が出ます」 (14-darsdagi 「お釣り」). 13-darsdagi 「喫茶店を出ます」 da esa odam joydan 「を」 bilan chiqadi.",
    compounds: [c('出口', 'でぐち', 'chiqish joyi'), c('お釣り', 'おつり', 'qaytim (pul)')],
    kanjiInfo: [k('出', 'chiqmoq; chiqarmoq', 'de(ru), da(su)', 'shutsu', 5)],
  }),
  verb({
    japaneseWord: '動きます', hiragana: 'うごきます', meaning: 'ishlamoq, harakatlanmoq (mexanizm) [時計が～]',
    frequency: 'Top 500', pitchAccent: '②',
    forms: ['動いて', '動いた', '動かない', '動きます'],
    example: ex('この時計は動きません。電池を換えてください。', 'このとけいはうごきません。でんちをかえてください。', 'Bu soat yurmayapti. Batareykasini almashtiring.'),
    more: [
      ex('このボタンを押すと、機械が動きます。', 'このぼたんをおすと、きかいがうごきます。', 'Bu tugmani bossangiz, apparat ishlaydi.'),
      ex('電車が動かないとき、バスで行きます。', 'でんしゃがうごかないとき、ばすでいきます。', 'Poyezd yurmaganda avtobusda boraman.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅰ guruh, き → いて: 動いて, 動いた, 動かない; oddiy shakli 動く. Mashina, soat, transport ishlashi yoki joyidan qo'zg'alishi, 「が」 bilan: 「時計が動きません」 — soat yurmayapti. Odamga: 「動かないでください」 — qimirlamang. Kanjisi 18-darsdagi 「動物」 da bor.",
    compounds: [c('動物', 'どうぶつ', 'hayvon'), c('自動車', 'じどうしゃ', 'avtomobil')],
    kanjiInfo: [k('動', 'harakatlanmoq', 'ugo(ku)', 'dou', 11)],
  }),
  verb({
    japaneseWord: '歩きます', hiragana: 'あるきます', meaning: 'piyoda yurmoq [道を～]',
    frequency: 'Top 500', pitchAccent: '②',
    forms: ['歩いて', '歩いた', '歩かない', '歩きます'],
    example: ex('毎朝、公園を歩きます。', 'まいあさ、こうえんをあるきます。', "Har kuni ertalab bog'da piyoda yuraman."),
    more: [
      ex('わたしは毎日一時間ぐらい歩きます。', 'わたしはまいにちいちじかんぐらいあるきます。', 'Men har kuni bir soatcha piyoda yuraman.'),
      ex('道を歩くとき、車に気をつけてください。', 'みちをあるくとき、くるまにきをつけてください。', "Ko'chada yurganda mashinalardan ehtiyot bo'ling."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅰ guruh, き → いて: 歩いて, 歩いた, 歩かない; oddiy shakli 歩く. Bosib o'tiladigan joy 「を」 bilan: 「道を歩きます」, 「公園を歩きます」. 5-darsdagi 「歩いて」 (piyoda) — shu fe'lning て-shakli: 「歩いて帰ります」.",
    compounds: [c('散歩', 'さんぽ', 'sayr'), c('歩道', 'ほどう', "piyodalar yo'lagi")],
    kanjiInfo: [k('歩', 'yurmoq, qadam', 'aru(ku), ayu(mu)', 'ho, bu', 8)],
  }),
  verb({
    japaneseWord: '渡ります', hiragana: 'わたります', meaning: "(ko'prik, yo'ldan) o'tmoq [橋を～]",
    frequency: 'Top 1000', pitchAccent: '⓪',
    forms: ['渡って', '渡った', '渡らない', '渡ります'],
    example: ex('この橋を渡ると、右に郵便局があります。', 'このはしをわたると、みぎにゆうびんきょくがあります。', "Bu ko'prikdan o'tsangiz, o'ng tomonda pochta bor."),
    more: [
      ex('交差点を渡って、まっすぐ行ってください。', 'こうさてんをわたって、まっすぐいってください。', "Chorrahadan o'tib, to'g'riga yuring."),
      ex('車が多いですから、この道を渡らないでください。', 'くるまがおおいですから、このみちをわたらないでください。', "Mashina ko'p, bu yo'ldan o'tmang."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅰ guruh, り → って: 渡って, 渡った, 渡らない; oddiy shakli 渡る. Bir tomondan narigi tomonga o'tish, joy 「を」 bilan: 「橋を渡ります」, 「道を渡ります」, 「交差点を渡ります」. Ko'cha bo'ylab yurish esa — 「歩きます」.",
    compounds: [c('横断歩道', 'おうだんほどう', "piyodalar o'tish joyi"), c('渡します', 'わたします', 'topshirmoq, uzatmoq')],
    kanjiInfo: [k('渡', "o'tmoq; topshirmoq", 'wata(ru), wata(su)', 'to', 12)],
  }),
  verb({
    japaneseWord: '気をつけます', hiragana: 'きをつけます', meaning: "ehtiyot bo'lmoq [車に～]",
    frequency: 'Top 500', pitchAccent: '',
    forms: ['気をつけて', '気をつけた', '気をつけない', '気をつけます'],
    example: ex('車に気をつけてください。', 'くるまにきをつけてください。', "Mashinalardan ehtiyot bo'ling."),
    more: [
      ex('雪の日は道が危ないですから、気をつけてください。', 'ゆきのひはみちがあぶないですから、きをつけてください。', "Qorli kunda yo'l xavfli, ehtiyot bo'ling."),
      ex('「行ってまいります。」「行っていらっしゃい。気をつけてね。」', '「いってまいります。」「いっていらっしゃい。きをつけてね。」', '"Borib kelaman." — "Yaxshi borib keling. Ehtiyot bo\'ling."'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅱ guruh: 気をつけて, 気をつけた, 気をつけない; oddiy shakli 気をつける. Xavf manbai 「に」 bilan: 「車に気をつけます」. Xayrlashganda 「気をつけて」 — \"ehtiyot bo'ling\". 「気」 — 1-darsdagi 「電気」, 8-darsdagi 「元気」 dagi kanji.",
    compounds: [c('気をつけて', 'きをつけて', "ehtiyot bo'ling (xayrlashganda)"), c('注意します', 'ちゅういします', "diqqat qilmoq, ehtiyot bo'lmoq")],
    kanjiInfo: [KI],
  }),
  verb({
    japaneseWord: '引っ越しします', hiragana: 'ひっこしします', meaning: "ko'chib o'tmoq (yangi uyga)",
    frequency: 'Top 2000', pitchAccent: '⓪',
    forms: ['引っ越しして', '引っ越しした', '引っ越ししない', '引っ越しします'],
    example: ex('来月、大阪へ引っ越しします。', 'らいげつ、おおさかへひっこしします。', "Kelasi oy Osakaga ko'chib o'taman."),
    more: [
      ex('駅の近くのアパートに引っ越ししたいです。', 'えきのちかくのあぱーとにひっこししたいです。', "Bekat yaqinidagi kvartiraga ko'chib o'tmoqchiman."),
      ex('引っ越ししたとき、新しい冷蔵庫を買いました。', 'ひっこししたとき、あたらしいれいぞうこをかいました。', "Ko'chib o'tganimda yangi muzlatgich sotib oldim."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ⅲ guruh (する-fe'l): 引っ越しして, 引っ越しした, 引っ越ししない; oddiy shakli 引っ越しする, 「引っ越す」 (Ⅰ guruh) ham deyiladi. Yangi joy 「へ」 yoki 「に」 bilan: 「大阪へ引っ越しします」. Ot sifatida 「引っ越し」 — ko'chish.",
    compounds: [c('引っ越し', 'ひっこし', "ko'chish"), c('引っ越し屋', 'ひっこしや', "ko'chishda yuk tashish xizmati")],
    kanjiInfo: [HIKU, k('越', "oshib o'tmoq; ko'chmoq", 'ko(su), ko(eru)', 'etsu', 12)],
  }),
  noun({
    japaneseWord: '電気屋', hiragana: 'でんきや', meaning: "elektr jihozlari do'koni; uning sotuvchisi",
    frequency: 'Top 5000', pitchAccent: '',
    example: ex('電気屋でテレビを買いました。', 'でんきやでてれびをかいました。', "Elektr jihozlari do'konidan televizor sotib oldim."),
    more: [
      ex('電気屋さんがエアコンを修理しました。', 'でんきやさんがえあこんをしゅうりしました。', "Elektr ustasi konditsionerni ta'mirladi."),
      ex('駅の前に大きい電気屋があります。', 'えきのまえにおおきいでんきやがあります。', "Bekat oldida katta elektr jihozlari do'koni bor."),
    ],
    synonyms: [], antonyms: [],
    nuance: "1-darsdagi 「電気」 + 10-darsdagi 「～屋」: televizor, muzlatgich, konditsioner kabi maishiy texnika sotadigan do'kon. Sotuvchi yoki ustaga murojaatda — 「電気屋さん」. Katta zanjir do'konlar — 「家電量販店」.",
    compounds: [c('家電', 'かでん', 'maishiy texnika'), c('電気製品', 'でんきせいひん', 'elektr jihozlari')],
    kanjiInfo: [DEN, KI, k('屋', "do'kon, bino", 'ya', 'oku', 9)],
  }),
  fromLesson(10, '～屋'),
  noun({
    japaneseWord: 'サイズ', hiragana: 'サイズ', meaning: "o'lcham, razmer",
    frequency: 'Top 1000', pitchAccent: '①',
    example: ex('靴を買うとき、サイズをよく見てください。', 'くつをかうとき、さいずをよくみてください。', "Poyabzal sotib olayotganda o'lchamiga yaxshilab qarang."),
    more: [
      ex('サイズが小さいですから、この服は着ることができません。', 'さいずがちいさいですから、このふくはきることができません。', "O'lchami kichik, shuning uchun bu kiyimni kiya olmayman."),
      ex('もう少し大きいサイズはありますか。', 'もうすこしおおきいさいずはありますか。', "Biroz kattaroq o'lchami bormi?"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Inglizcha \"size\" dan: kiyim, poyabzal, qog'oz va boshqalarning o'lchami. Do'konda: 「もう少し大きいサイズはありますか」. Kiyim o'lchami S, M, L harflari bilan, poyabzal o'lchami santimetrda (masalan, 24.5) belgilanadi.",
    compounds: [c('Mサイズ', 'エムサイズ', "o'rta o'lcham"), c('フリーサイズ', 'フリーサイズ', "hammaga mos o'lcham")],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: '音', hiragana: 'おと', meaning: 'tovush, ovoz (narsa chiqaradigan)',
    frequency: 'Top 500', pitchAccent: '②',
    example: ex('この機械は音が大きいですから、夜は使わないでください。', 'このきかいはおとがおおきいですから、よるはつかわないでください。', 'Bu apparatning ovozi baland, kechasi ishlatmang.'),
    more: [
      ex('つまみを回しましたが、音が出ません。', 'つまみをまわしましたが、おとがでません。', 'Dastakni burdim, lekin ovoz chiqmayapti.'),
      ex('このピアノは音がとてもきれいです。', 'このぴあのはおとがとてもきれいです。', 'Bu pianinoning ovozi juda chiroyli.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Narsa, mashina, tabiat chiqaradigan tovush: 「車の音」, 「雨の音」, 「ピアノの音」. Odam va hayvon ovozi — 「声（こえ）」, u hali o'rganilmagan. 9-darsdagi 「音楽」 dagi 「音」 shu. Tovush chiqmoq — 「音が出ます」.",
    compounds: [c('音楽', 'おんがく', 'musiqa'), c('足音', 'あしおと', 'qadam tovushi')],
    kanjiInfo: [k('音', 'tovush, ovoz', 'oto, ne', 'on, in', 9)],
  }),
  noun({
    japaneseWord: '機械', hiragana: 'きかい', meaning: 'mashina, mexanizm, apparat',
    frequency: 'Top 1000', pitchAccent: '②',
    example: ex('この機械にお金を入れると、切符が出ます。', 'このきかいにおかねをいれると、きっぷがでます。', 'Bu apparatga pul solsangiz, chipta chiqadi.'),
    more: [
      ex('この機械はどうやって使いますか。', 'このきかいはどうやってつかいますか。', 'Bu apparat qanday ishlatiladi?'),
      ex('兄は機械を作る会社で働いています。', 'あにはきかいをつくるかいしゃではたらいています。', 'Akam stanok va uskunalar ishlab chiqaradigan firmada ishlaydi.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ish bajaradigan har qanday mexanizm, apparat: zavod stanogi, chipta avtomati, kir yuvish mashinasi. Avtomobil esa — 8-darsdagi 「車」. Ishlamoq — 「機械が動きます」, buzilmoq — 「故障します」. 「機」 — 5-darsdagi 「飛行機」 dagi kanji.",
    compounds: [c('自動販売機', 'じどうはんばいき', 'savdo avtomati'), c('券売機', 'けんばいき', 'chipta avtomati')],
    kanjiInfo: [k('機', 'mashina, mexanizm', 'hata', 'ki', 16), k('械', 'mexanizm, asbob', '-', 'kai', 11)],
  }),
  noun({
    newCard: true, japaneseWord: 'つまみ', hiragana: 'つまみ', meaning: '(burab sozlanadigan) dastak, ruchka',
    frequency: 'Top 5000', pitchAccent: '⓪',
    example: ex('左のつまみを回すと、音が大きくなります。', 'ひだりのつまみをまわすと、おとがおおきくなります。', "Chapdagi dastakni bursangiz, ovoz balandlashadi."),
    more: [
      ex('エアコンのつまみはどれですか。', 'えあこんのつまみはどれですか。', 'Konditsionerning dastagi qaysi?'),
      ex('このラジオにはつまみが二つあります。', 'このらじおにはつまみがふたつあります。', 'Bu radioda ikkita dastak bor.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Radio, konditsioner, plita kabi asboblardagi burab sozlanadigan kichik dastak: 「つまみを回します」. Barmoq bilan chimdib olmoq — 「つまみます」 fe'lidan. 「おつまみ」 esa — ichimlik bilan yeyiladigan yengil gazak, boshqa ma'no.",
    compounds: [c('ボタン', 'ボタン', 'tugma'), c('スイッチ', 'スイッチ', "o'chirib-yoqgich")],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: '故障', hiragana: 'こしょう', meaning: "buzilish, nosozlik (～します — buzilmoq)",
    frequency: 'Top 2000', pitchAccent: '⓪',
    example: ex('冷蔵庫が故障しました。電気屋さんを呼んでください。', 'れいぞうこがこしょうしました。でんきやさんをよんでください。', "Muzlatgich buzilib qoldi. Elektr ustasini chaqiring."),
    more: [
      ex('機械が故障したとき、この番号に電話してください。', 'きかいがこしょうしたとき、このばんごうにでんわしてください。', "Apparat buzilganda shu raqamga qo'ng'iroq qiling."),
      ex('「この電話、故障ですか。」「ええ、使うことができません。」', '「このでんわ、こしょうですか。」「ええ、つかうことができません。」', '"Bu telefon buzuqmi?" — "Ha, ishlatib bo\'lmaydi."'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Mashina, asbob buzilishi: 「故障します」 (Ⅲ guruh) — buzilmoq, 「故障です」 — buzuq. Odam haqida emas, faqat mexanizm haqida. Tuzatmoq — 20-darsdagi 「修理します」 yoki 「直します」. 「故障中」 — \"ishlamaydi\" degan yozuv.",
    compounds: [c('故障中', 'こしょうちゅう', 'buzuq, ishlamaydi (yozuv)'), c('修理', 'しゅうり', "ta'mir")],
    kanjiInfo: [k('故', 'sabab; eski, marhum', 'yue', 'ko', 9), k('障', "to'siq, zarar", 'sawa(ru)', 'shou', 14)],
  }),
  noun({
    japaneseWord: '道', hiragana: 'みち', meaning: "yo'l, ko'cha",
    frequency: 'Top 500', pitchAccent: '⓪',
    example: ex('この道をまっすぐ行くと、右に駅があります。', 'このみちをまっすぐいくと、みぎにえきがあります。', "Bu yo'ldan to'g'ri borsangiz, o'ng tomonda bekat bor."),
    more: [
      ex('すみません、駅へ行く道を教えてください。', 'すみません、えきへいくみちをおしえてください。', "Kechirasiz, bekatga boradigan yo'lni ko'rsatib yuboring."),
      ex('この道は夜暗いですから、気をつけてください。', 'このみちはよるくらいですから、きをつけてください。', "Bu yo'l kechasi qorong'i, ehtiyot bo'ling."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Odam va mashina yuradigan yo'l, ko'cha. Yo'l bo'ylab harakat 「を」 bilan: 「道を歩きます」, 「道を渡ります」. Yo'l so'rash: 「駅へ行く道を教えてください」. 「柔道」, 「茶道」 dagi 「道（どう）」 — san'at yo'li ma'nosida.",
    compounds: [c('道路', 'どうろ', "avtomobil yo'li"), c('歩道', 'ほどう', "piyodalar yo'lagi")],
    kanjiInfo: [k('道', "yo'l", 'michi', 'dou, tou', 12)],
  }),
  noun({
    japaneseWord: '交差点', hiragana: 'こうさてん', meaning: 'chorraha',
    frequency: 'Top 2000', pitchAccent: '⓪',
    example: ex('次の交差点を右へ曲がってください。', 'つぎのこうさてんをみぎへまがってください。', "Keyingi chorrahada o'ngga buriling."),
    more: [
      ex('交差点を左へ曲がると、銀行があります。', 'こうさてんをひだりへまがると、ぎんこうがあります。', 'Chorrahada chapga burilsangiz, bank bor.'),
      ex('交差点を渡るとき、車に気をつけてください。', 'こうさてんをわたるとき、くるまにきをつけてください。', "Chorrahadan o'tayotganda mashinalardan ehtiyot bo'ling."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ikki yoki undan ko'p yo'l kesishgan joy. Burilish joyi 「を」 bilan: 「交差点を右へ曲がります」 (14-darsdagi 「曲がります」). Yo'l ko'rsatishda: 「二つ目の交差点」 — ikkinchi chorraha. Odatda svetofori bor — 「信号」.",
    compounds: [c('交通', 'こうつう', 'transport, qatnov'), c('横断歩道', 'おうだんほどう', "piyodalar o'tish joyi")],
    kanjiInfo: [k('交', 'kesishmoq, almashmoq', 'maji(waru)', 'kou', 6), k('差', 'farq; uzatmoq', 'sa(su)', 'sa', 10), k('点', 'nuqta; ball', '-', 'ten', 9)],
  }),
  noun({
    japaneseWord: '信号', hiragana: 'しんごう', meaning: 'svetofor',
    frequency: 'Top 1000', pitchAccent: '⓪',
    example: ex('二つ目の信号を左へ曲がってください。', 'ふたつめのしんごうをひだりへまがってください。', 'Ikkinchi svetofordan chapga buriling.'),
    more: [
      ex('信号を渡ると、左に病院があります。', 'しんごうをわたると、ひだりにびょういんがあります。', "Svetofordan o'tsangiz, chap tomonda shifoxona bor."),
      ex('この交差点は信号がありませんから、気をつけてください。', 'このこうさてんはしんごうがありませんから、きをつけてください。', "Bu chorrahada svetofor yo'q, ehtiyot bo'ling."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Yo'ldagi svetofor; so'zma-so'z \"signal\". 14-darsda 「信号を右へ曲がってください」 iborasi o'rganilgan. Yashil chiroqni yaponlar 「青」 (ko'k) deydi: 「信号が青です」. Svetofordan o'tish — 「信号を渡ります」.",
    compounds: [c('赤信号', 'あかしんごう', 'qizil chiroq'), c('青信号', 'あおしんごう', 'yashil chiroq')],
    kanjiInfo: [SHIN, GOU],
  }),
  noun({
    japaneseWord: '角', hiragana: 'かど', meaning: "burchak, muyulish",
    frequency: 'Top 1000', pitchAccent: '①',
    example: ex('あの角を右へ曲がると、本屋があります。', 'あのかどをみぎへまがると、ほんやがあります。', "Anavi muyulishda o'ngga burilsangiz, kitob do'koni bor."),
    more: [
      ex('角の店でパンを買いました。', 'かどのみせでぱんをかいました。', "Muyulishdagi do'kondan non sotib oldim."),
      ex('花屋は次の角にあります。', 'はなやはつぎのかどにあります。', "Gul do'koni keyingi muyulishda."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ko'chaning burilish joyi yoki narsaning tashqi qirrasi: 「あの角を右へ曲がります」, 「角の店」. Xonaning ichki burchagi — 「隅（すみ）」. Kanjining boshqa o'qilishlari: 「かく」 — burchak (geometriyada), 「つの」 — shox.",
    compounds: [c('曲がり角', 'まがりかど', 'muyulish, burilish joyi'), c('四角', 'しかく', "to'rtburchak")],
    kanjiInfo: [k('角', 'burchak; shox', 'kado, tsuno', 'kaku', 7)],
  }),
  noun({
    japaneseWord: '橋', hiragana: 'はし', meaning: "ko'prik",
    frequency: 'Top 1000', pitchAccent: '②',
    example: ex('この川には古い橋があります。', 'このかわにはふるいはしがあります。', "Bu daryoda eski ko'prik bor."),
    more: [
      ex('橋を渡って、まっすぐ行ってください。', 'はしをわたって、まっすぐいってください。', "Ko'prikdan o'tib, to'g'riga yuring."),
      ex('あの橋の近くに駐車場があります。', 'あのはしのちかくにちゅうしゃじょうがあります。', "Anavi ko'prik yaqinida avtoturargoh bor."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Daryo yoki yo'l ustidagi ko'prik; o'tish — 「橋を渡ります」. 7-darsdagi 「はし」 (ovqat cho'pi, 箸) bilan kanada bir xil, ohang farq qiladi: 橋 — はし②, 箸 — はし①. Joy nomlarida ham bor: 15-darsdagi 「日本橋」 (にっぽんばし).",
    compounds: [c('歩道橋', 'ほどうきょう', "piyodalar ko'prigi (yo'l ustidan)"), c('日本橋', 'にっぽんばし', 'Nipponbashi (Osakadagi savdo mahallasi)')],
    kanjiInfo: [k('橋', "ko'prik", 'hashi', 'kyou', 16)],
  }),
  noun({
    japaneseWord: '駐車場', hiragana: 'ちゅうしゃじょう', meaning: 'avtoturargoh',
    frequency: 'Top 1000', pitchAccent: '⓪',
    example: ex('スーパーの後ろに駐車場があります。', 'すーぱーのうしろにちゅうしゃじょうがあります。', 'Supermarket orqasida avtoturargoh bor.'),
    more: [
      ex('この建物には駐車場がありません。', 'このたてものにはちゅうしゃじょうがありません。', "Bu binoning avtoturargohi yo'q."),
      ex('駐車場に車を止めて、歩いて行きました。', 'ちゅうしゃじょうにくるまをとめて、あるいていきました。', "Mashinani turargohga qo'yib, piyoda bordim."),
    ],
    synonyms: [], antonyms: [],
    nuance: "「駐車」 — mashinani to'xtatib qo'yish + 「場」 — joy. Mashina qo'yish — 14-darsdagi 「止めます」: 「駐車場に車を止めます」. Yaponiyada ko'p turargohlar pullik. Velosiped turargohi — 「駐輪場」.",
    compounds: [c('駐車', 'ちゅうしゃ', "mashinani qo'yib qo'yish"), c('駐輪場', 'ちゅうりんじょう', 'velosiped turargohi')],
    kanjiInfo: [k('駐', "to'xtab turmoq", '-', 'chuu', 15), KURUMA, BA],
  }),
  word({
    japaneseWord: '～目', hiragana: '～め', meaning: '~inchi (tartib: 二つ目, 二番目)',
    partOfSpeech: "qo'shimcha", frequency: 'Top 1000', pitchAccent: '',
    example: ex('二つ目の角を左へ曲がると、駐車場があります。', 'ふたつめのかどをひだりへまがると、ちゅうしゃじょうがあります。', 'Ikkinchi muyulishda chapga burilsangiz, avtoturargoh bor.'),
    more: [
      ex('右から三番目の人が山田さんです。', 'みぎからさんばんめのひとがやまださんです。', "O'ngdan uchinchi kishi — Yamada."),
      ex('日本に来て、三年目です。', 'にほんにきて、さんねんめです。', 'Yaponiyaga kelganimga uchinchi yil.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Son yoki hisob so'zidan keyin tartibni bildiradi: 「一つ目」 — birinchi, 「二番目」 — ikkinchi, 「三年目」 — uchinchi yil. 10-darsdagi 「～段目」 ham shu qo'shimcha bilan. Yo'l ko'rsatishda: 「二つ目の交差点を右へ」.",
    compounds: [c('二つ目', 'ふたつめ', 'ikkinchi'), c('一番目', 'いちばんめ', 'birinchi (tartibda)')],
    kanjiInfo: [k('目', "ko'z; tartib belgisi", 'me', 'moku', 5)],
  }),
  noun({
    japaneseWord: '[お]正月', hiragana: '[お]しょうがつ', meaning: 'Yangi yil (bayrami)',
    frequency: 'Top 1000', pitchAccent: '',
    example: ex('お正月に国へ帰ります。', 'おしょうがつにくにへかえります。', 'Yangi yilda vatanimga qaytaman.'),
    more: [
      ex('日本人はお正月にお寺や神社へ行きます。', 'にほんじんはおしょうがつにおてらやじんじゃへいきます。', 'Yaponlar Yangi yilda ibodatxonalarga boradi.'),
      ex('「お正月に何をしましたか。」「家族と京都へ行きました。」', '「おしょうがつになにをしましたか。」「かぞくときょうとへいきました。」', '"Yangi yilda nima qildingiz?" — "Oilam bilan Kiotoga bordim."'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Yaponiyada Yangi yil 1-yanvarda nishonlanadi, asosiy bayram kunlari — 1–3-yanvar. Oila yig'iladi, ibodatxonaga boriladi, maxsus taom yeyiladi. Tabrik: 「明けましておめでとうございます」 (22-darsdagi 「おめでとうございます」). 「お」 muloyimlik uchun.",
    compounds: [c('正月休み', 'しょうがつやすみ', "Yangi yil ta'tili"), c('お年玉', 'おとしだま', 'Yangi yilda bolalarga beriladigan pul')],
    kanjiInfo: [k('正', "to'g'ri; asosiy", 'tada(shii)', 'sei, shou', 5), k('月', 'oy', 'tsuki', 'getsu, gatsu', 4)],
  }),
  word({
    japaneseWord: 'ごちそうさま[でした]', hiragana: 'ごちそうさま[でした]', meaning: 'Rahmat, mazali ekan (ovqatdan keyin)',
    partOfSpeech: 'ibora', frequency: 'Top 1000', pitchAccent: '',
    example: ex('ごちそうさまでした。とてもおいしかったです。', 'ごちそうさまでした。とてもおいしかったです。', 'Rahmat, juda mazali bo\'ldi.'),
    more: [
      ex('きのうはごちそうさまでした。', 'きのうはごちそうさまでした。', 'Kechagi mehmondorchilik uchun rahmat.'),
      ex('ごちそうさま。おいしかった。', 'ごちそうさま。おいしかった。', "Rahmat, mazali bo'ldi. (og'zaki)"),
    ],
    synonyms: [], antonyms: [],
    nuance: "Ovqatdan keyin aytiladi — 7-darsdagi 「いただきます」 ning jufti. Ovqat tayyorlagan yoki mehmon qilgan kishiga minnatdorchilik. Kimdir siylagan bo'lsa, keyingi kuni ham: 「きのうはごちそうさまでした」. Oila va do'stlarga — 「ごちそうさま」.",
    compounds: [c('いただきます', 'いただきます', 'ovqatdan oldin aytiladigan ibora'), c('ごちそう', 'ごちそう', 'mazali taom, ziyofat')],
    kanjiInfo: [],
  }),
  noun({
    japaneseWord: '建物', hiragana: 'たてもの', meaning: 'bino',
    frequency: 'Top 1000', pitchAccent: '②',
    example: ex('あの白い建物は病院です。', 'あのしろいたてものはびょういんです。', 'Anavi oq bino — shifoxona.'),
    more: [
      ex('この建物の三階に図書館があります。', 'このたてもののさんがいにとしょかんがあります。', "Bu binoning uchinchi qavatida kutubxona bor."),
      ex('駅の前には高い建物がたくさんあります。', 'えきのまえにはたかいたてものがたくさんあります。', "Bekat oldida baland binolar ko'p."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Har qanday bino: uy, maktab, ibodatxona. 10-darsdagi 「ビル」 — asosan zamonaviy ko'p qavatli bino; 「建物」 umumiyroq, eski yog'och binoga ham aytiladi. 「建てます」 (qurmoq) + 10-darsdagi 「物」 (narsa) dan yasalgan.",
    compounds: [c('建てます', 'たてます', 'qurmoq'), c('建築', 'けんちく', "me'morchilik, qurilish")],
    kanjiInfo: [k('建', 'qurmoq', 'ta(teru)', 'ken, kon', 9), k('物', 'narsa, buyum', 'mono', 'butsu, motsu', 8)],
  }),
  noun({
    japaneseWord: '外国人登録証', hiragana: 'がいこくじんとうろくしょう', meaning: "chet ellikning ro'yxatdan o'tganlik guvohnomasi",
    frequency: 'Boshqa', pitchAccent: '',
    example: ex('外国人登録証を見せてください。', 'がいこくじんとうろくしょうをみせてください。', "Chet ellik guvohnomangizni ko'rsating."),
    more: [
      ex('引っ越ししたとき、市役所で外国人登録証の住所を変えました。', 'ひっこししたとき、しやくしょでがいこくじんとうろくしょうのじゅうしょをかえました。', "Ko'chib o'tganimda shahar hokimiyatida guvohnomadagi manzilni o'zgartirdim."),
      ex('外国人登録証をなくしましたから、市役所へ行きます。', 'がいこくじんとうろくしょうをなくしましたから、しやくしょへいきます。', "Chet ellik guvohnomamni yo'qotib qo'ydim, shuning uchun shahar hokimiyatiga boraman."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Yaponiyada uzoq yashovchi chet elliklarning shaxs guvohnomasi edi. 2012-yilda bu tizim bekor qilinib, o'rniga 「在留カード」 (yashash kartasi) joriy etilgan — bugun shu so'zni eshitasiz. 13-darsdagi 「登録」 — ro'yxatga olish.",
    compounds: [c('在留カード', 'ざいりゅうカード', 'yashash kartasi (2012-yildan)'), c('外国人', 'がいこくじん', 'chet ellik')],
    kanjiInfo: [
      k('外', 'tashqari', 'soto, hoka', 'gai, ge', 5),
      k('国', 'davlat, mamlakat', 'kuni', 'koku', 8),
      k('人', 'odam, kishi', 'hito', 'jin, nin', 2),
      k('登', "chiqmoq, ko'tarilmoq", 'nobo(ru)', 'tou, to', 12),
      k('録', 'yozib olmoq, qayd etmoq', '-', 'roku', 16),
      k('証', 'dalil, guvohnoma', '-', 'shou', 12),
    ],
  }),
  noun({
    japaneseWord: '聖徳太子', hiragana: 'しょうとくたいし', meaning: 'Shahzoda Shotoku (574–622)',
    frequency: 'Boshqa', pitchAccent: '',
    example: ex('法隆寺は聖徳太子が造ったお寺です。', 'ほうりゅうじはしょうとくたいしがつくったおてらです。', 'Horyuji — Shahzoda Shotoku qurdirgan ibodatxona.'),
    more: [
      ex('聖徳太子の絵を見たことがありますか。', 'しょうとくたいしのえをみたことがありますか。', "Shahzoda Shotokuning suratini ko'rganmisiz?"),
      ex('聖徳太子について調べました。', 'しょうとくたいしについてしらべました。', "Shahzoda Shotoku haqida o'rgandim."),
    ],
    synonyms: [], antonyms: [],
    nuance: "Asuka davri arbobi (574–622): imperatritsa Suiko davrida davlatni boshqarishda qatnashgan, buddaviylikni qo'llab-quvvatlagan. 「太子」 — valiahd shahzoda. Surati eski banknotlarda (masalan, 10 000 iyenalikda) bo'lgan.",
    compounds: [c('太子', 'たいし', 'valiahd shahzoda'), c('法隆寺', 'ほうりゅうじ', 'Horyuji ibodatxonasi')],
    kanjiInfo: [
      k('聖', 'muqaddas, avliyo', 'hijiri', 'sei, shou', 13),
      k('徳', 'fazilat, ezgulik', '-', 'toku', 14),
      k('太', "yo'g'on; buyuk", 'futo(i)', 'tai, ta', 4),
      k('子', 'bola', 'ko', 'shi, su', 3),
    ],
  }),
  noun({
    japaneseWord: '法隆寺', hiragana: 'ほうりゅうじ', meaning: 'Horyuji ibodatxonasi (Nara)',
    frequency: 'Boshqa', pitchAccent: '',
    example: ex('奈良へ行ったとき、法隆寺を見学しました。', 'ならへいったとき、ほうりゅうじをけんがくしました。', "Naraga borganimda Horyuji ibodatxonasini ko'zdan kechirdim."),
    more: [
      ex('法隆寺はとても古いお寺です。', 'ほうりゅうじはとてもふるいおてらです。', 'Horyuji — juda qadimiy ibodatxona.'),
      ex('法隆寺は奈良にある有名なお寺です。', 'ほうりゅうじはならにあるゆうめいなおてらです。', 'Horyuji — Naradagi mashhur ibodatxona.'),
    ],
    synonyms: [], antonyms: [],
    nuance: "Nara prefekturasidagi buddaviylik ibodatxonasi; 7-asr boshida 「聖徳太子」 bilan bog'liq holda asos solingan. Ayrim binolari dunyodagi eng qadimiy yog'och binolardan; 1993-yilda YUNESKO Jahon merosi ro'yxatiga kiritilgan.",
    compounds: [c('[お]寺', '[お]てら', 'buddaviylik ibodatxonasi'), c('奈良', 'なら', 'Nara (shahar)')],
    kanjiInfo: [
      k('法', 'qonun; usul', '-', 'hou', 8),
      k('隆', "yuksalmoq, gullab-yashnamoq", '-', 'ryuu', 11),
      k('寺', 'ibodatxona (buddaviylik)', 'tera', 'ji', 6),
    ],
  }),
];
