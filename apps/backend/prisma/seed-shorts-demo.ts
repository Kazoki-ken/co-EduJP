/**
 * Local demo content for Video Shorts: 3 vertical shorts and 1 long video.
 *
 * The videos are real, embeddable YouTube uploads (checked with oEmbed), but
 * the subtitle lines and timings below are SAMPLE text written for testing
 * the screens — they are not transcripts of those videos. Real shorts are
 * timed in the admin studio. This script refuses to run outside localhost.
 *
 *   pnpm --filter backend exec tsx prisma/seed-shorts-demo.ts
 */
import { PrismaClient } from '@prisma/client';
import { lineProblems, shortInputSchema } from '../src/shorts/policy';

const prisma = new PrismaClient();

type DemoWord = { surface: string; charStart: number; charEnd: number; dict: { japaneseWord: string; hiragana: string; meaning: string; jlptLevel: string; partOfSpeech: string } };
type DemoLine = { startMs: number; endMs: number; jp: string; kana: string; romaji: string; uz: string; furigana?: { text: string; reading?: string }[]; words?: DemoWord[] };
type Demo = { externalId: string; format: 'VERTICAL' | 'WIDE'; title: string; difficulty: 'EASY' | 'MEDIUM' | 'HARD'; topic: string; channelName: string; lines: DemoLine[]; questions?: { prompt: string; choices: string[]; correctIdx: number }[] };

const w = (surface: string, charStart: number, japaneseWord: string, hiragana: string, meaning: string, jlptLevel = 'N5', partOfSpeech = 'fe’l'): DemoWord =>
  ({ surface, charStart, charEnd: charStart + [...surface].length, dict: { japaneseWord, hiragana, meaning, jlptLevel, partOfSpeech } });

const demos: Demo[] = [
  {
    externalId: 'pHPOEzBD1AQ', format: 'VERTICAL', title: 'Do‘konga kirganingizda nima deyishadi?', difficulty: 'EASY', topic: 'DAILY', channelName: 'JapanesePika with Himawari',
    lines: [
      { startMs: 0, endMs: 2600, jp: 'いらっしゃいませ', kana: 'いらっしゃいませ', romaji: 'irasshaimase', uz: 'Xush kelibsiz!', words: [w('いらっしゃいませ', 0, 'いらっしゃいませ', 'いらっしゃいませ', 'xush kelibsiz (do‘konda)', 'N5', 'ibora')] },
      { startMs: 2600, endMs: 5600, jp: '何名様ですか', kana: 'なんめいさまですか', romaji: 'nanmei-sama desu ka', uz: 'Necha kishisiz?', furigana: [{ text: '何', reading: 'なん' }, { text: '名', reading: 'めい' }, { text: '様', reading: 'さま' }, { text: 'ですか' }] },
      { startMs: 5600, endMs: 9000, jp: '少々お待ちください', kana: 'しょうしょうおまちください', romaji: 'shōshō omachi kudasai', uz: 'Biroz kutib turing.', furigana: [{ text: '少々', reading: 'しょうしょう' }, { text: 'お' }, { text: '待', reading: 'ま' }, { text: 'ちください' }], words: [w('待ち', 3, '待つ', 'まつ', 'kutmoq')] },
    ],
    questions: [{ prompt: '«少々お待ちください» nimani anglatadi?', choices: ['Biroz kutib turing', 'Xush kelibsiz', 'Rahmat'], correctIdx: 0 }],
  },
  {
    externalId: 'QYxgrS9L3R4', format: 'VERTICAL', title: 'Konbini qayerda?', difficulty: 'EASY', topic: 'TRAVEL', channelName: 'Easy Catchy Japanese',
    lines: [
      { startMs: 0, endMs: 2800, jp: 'すみません', kana: 'すみません', romaji: 'sumimasen', uz: 'Kechirasiz.', words: [w('すみません', 0, 'すみません', 'すみません', 'kechirasiz', 'N5', 'ibora')] },
      { startMs: 2800, endMs: 6200, jp: 'コンビニはどこですか', kana: 'こんびにはどこですか', romaji: 'konbini wa doko desu ka', uz: 'Konbini (kichik do‘kon) qayerda?', words: [w('コンビニ', 0, 'コンビニ', 'こんびに', 'konbini, kecha-kunduz do‘kon', 'N5', 'ot'), w('どこ', 5, 'どこ', 'どこ', 'qayer', 'N5', 'olmosh')] },
      { startMs: 6200, endMs: 9800, jp: 'まっすぐ行って右です', kana: 'まっすぐいってみぎです', romaji: 'massugu itte migi desu', uz: 'To‘g‘ri borib, o‘ng tomonda.', furigana: [{ text: 'まっすぐ' }, { text: '行', reading: 'い' }, { text: 'って' }, { text: '右', reading: 'みぎ' }, { text: 'です' }], words: [w('行って', 4, '行く', 'いく', 'bormoq'), w('右', 7, '右', 'みぎ', 'o‘ng', 'N5', 'ot')] },
    ],
    questions: [{ prompt: '«右» qaysi tomon?', choices: ['Chap', 'O‘ng', 'To‘g‘ri'], correctIdx: 1 }],
  },
  {
    externalId: 'pt8q4ybD1pQ', format: 'VERTICAL', title: 'Konbinida qahva olish', difficulty: 'MEDIUM', topic: 'FOOD', channelName: 'JapanesePika with Himawari',
    lines: [
      { startMs: 0, endMs: 3200, jp: 'コーヒーをください', kana: 'こーひーをください', romaji: 'kōhī o kudasai', uz: 'Qahva bering, iltimos.', words: [w('コーヒー', 0, 'コーヒー', 'こーひー', 'qahva', 'N5', 'ot')] },
      { startMs: 3200, endMs: 6800, jp: 'カップをマシンに置きます', kana: 'かっぷをましんにおきます', romaji: 'kappu o mashin ni okimasu', uz: 'Stakanni mashinaga qo‘yaman.', furigana: [{ text: 'カップをマシンに' }, { text: '置', reading: 'お' }, { text: 'きます' }], words: [w('置きます', 8, '置く', 'おく', 'qo‘ymoq', 'N4')] },
      { startMs: 6800, endMs: 10400, jp: 'ボタンを押してください', kana: 'ぼたんをおしてください', romaji: 'botan o oshite kudasai', uz: 'Tugmani bosing.', furigana: [{ text: 'ボタンを' }, { text: '押', reading: 'お' }, { text: 'してください' }], words: [w('押して', 4, '押す', 'おす', 'bosmoq')] },
    ],
    questions: [{ prompt: '«押す» fe’li nimani bildiradi?', choices: ['Ichmoq', 'Olmoq', 'Bosmoq'], correctIdx: 2 }],
  },
  {
    externalId: 'Uuyq23E_52s', format: 'WIDE', title: 'Konbinida 10 ta kerakli ibora (hikoya)', difficulty: 'EASY', topic: 'DAILY', channelName: 'NIHONGO-DEKIRU',
    lines: [
      { startMs: 0, endMs: 4000, jp: 'いらっしゃいませ', kana: 'いらっしゃいませ', romaji: 'irasshaimase', uz: 'Xush kelibsiz!', words: [w('いらっしゃいませ', 0, 'いらっしゃいませ', 'いらっしゃいませ', 'xush kelibsiz (do‘konda)', 'N5', 'ibora')] },
      { startMs: 4000, endMs: 8000, jp: 'これ、温めてください', kana: 'これ、あたためてください', romaji: 'kore, atatamete kudasai', uz: 'Buni isitib bering.', furigana: [{ text: 'これ、' }, { text: '温', reading: 'あたた' }, { text: 'めてください' }], words: [w('温めて', 3, '温める', 'あたためる', 'isitmoq', 'N4')] },
      { startMs: 8000, endMs: 12000, jp: '袋はいりますか', kana: 'ふくろはいりますか', romaji: 'fukuro wa irimasu ka', uz: 'Paket kerakmi?', furigana: [{ text: '袋', reading: 'ふくろ' }, { text: 'はいりますか' }], words: [w('袋', 0, '袋', 'ふくろ', 'paket, xalta', 'N4', 'ot')] },
      { startMs: 12000, endMs: 16000, jp: 'カードで払えますか', kana: 'かーどではらえますか', romaji: 'kādo de haraemasu ka', uz: 'Karta bilan to‘lasa bo‘ladimi?', furigana: [{ text: 'カードで' }, { text: '払', reading: 'はら' }, { text: 'えますか' }], words: [w('払えます', 4, '払う', 'はらう', 'to‘lamoq', 'N4')] },
      { startMs: 16000, endMs: 20000, jp: 'ありがとうございました', kana: 'ありがとうございました', romaji: 'arigatō gozaimashita', uz: 'Rahmat (xarid uchun)!', words: [w('ありがとうございました', 0, 'ありがとう', 'ありがとう', 'rahmat', 'N5', 'ibora')] },
    ],
  },
];

/**
 * Video words are the dictionary's own words: the card is looked up (same
 * spelling and reading first, then the spelling alone), never made here. A
 * word the dictionary does not have stays plain text in the video.
 */
async function wordId(dict: DemoWord['dict']): Promise<string | null> {
  const official = { isUserCreated: false };
  const found = await prisma.word.findFirst({ where: { ...official, japaneseWord: dict.japaneseWord, hiragana: dict.hiragana }, select: { id: true }, orderBy: { createdAt: 'asc' } })
    ?? await prisma.word.findFirst({ where: { ...official, japaneseWord: dict.japaneseWord }, select: { id: true }, orderBy: { createdAt: 'asc' } });
  if (!found) console.log(`  · «${dict.japaneseWord}» lug‘atda yo‘q — videoda oddiy matn bo‘lib qoladi`);
  return found?.id ?? null;
}

async function main() {
  const url = process.env.DATABASE_URL ?? '';
  if (process.env.NODE_ENV === 'production' || !/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) {
    throw new Error('Demo shorts seed runs only against a localhost database.');
  }
  for (const demo of demos) {
    const input = shortInputSchema.parse({ provider: 'YOUTUBE', source: demo.externalId, format: demo.format, title: demo.title, difficulty: demo.difficulty, topic: demo.topic, channelName: demo.channelName,
      lines: demo.lines.map(l => ({ ...l, words: (l.words ?? []).map(x => ({ wordId: 'pending', surface: x.surface, charStart: x.charStart, charEnd: x.charEnd })) })), questions: demo.questions ?? [] });
    const problems = lineProblems(input.lines, input.durationSec);
    if (problems.length) throw new Error(`${demo.title}: ${problems.join('; ')}`);
    await prisma.shortVideo.deleteMany({ where: { provider: 'YOUTUBE', externalId: demo.externalId } });
    const lines = [];
    for (const [idx, line] of demo.lines.entries()) {
      const words = [];
      for (const x of line.words ?? []) {
        const id = await wordId(x.dict);
        if (id) words.push({ wordId: id, surface: x.surface, charStart: x.charStart, charEnd: x.charEnd });
      }
      lines.push({ idx, startMs: line.startMs, endMs: line.endMs, jp: line.jp, kana: line.kana, romaji: line.romaji, uz: line.uz, furigana: line.furigana ?? undefined, shadowing: true, words: { create: words } });
    }
    await prisma.shortVideo.create({
      data: {
        provider: 'YOUTUBE', externalId: demo.externalId, format: demo.format, title: demo.title, difficulty: demo.difficulty, topic: demo.topic,
        channelName: demo.channelName, thumbnailUrl: `https://i.ytimg.com/vi/${demo.externalId}/hqdefault.jpg`,
        status: 'PUBLISHED', publishedAt: new Date(), checkedAt: new Date(),
        lines: { create: lines }, questions: { create: (demo.questions ?? []).map((q, idx) => ({ idx, ...q })) },
      },
    });
    console.log(`✓ ${demo.format === 'WIDE' ? 'uzun' : 'short'}: ${demo.title}`);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
