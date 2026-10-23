import type Ionicons from '@expo/vector-icons/Ionicons';

export interface VideoLesson {
  id: string; title: string; subtitle: string; japanese: string;
  icon: keyof typeof Ionicons.glyphMap; minutes: number; topics: string[];
}
export interface CourseChapter {
  title: string; subtitle: string; japanese: string; color: string; shade: string;
  landscape: 'sakura' | 'town' | 'mountain' | 'finish'; lessons: VideoLesson[];
}
export const n5Chapters: CourseChapter[] = [
  { title: 'Birinchi qadam', subtitle: 'Yapon tili bilan tanishamiz', japanese: 'はじめまして', color: '#8BA941', shade: '#5F7A29', landscape: 'sakura', lessons: [
    { id: 'hello', title: 'Yapon tiliga xush kelibsiz', subtitle: 'Sayohat shu yerdan boshlanadi', japanese: 'こんにちは', icon: 'sunny', minutes: 8, topics: ['Yapon tili qanday til?', 'N5 yo‘nalishi bilan tanishish', 'O‘rganish odatini yaratish'] },
    { id: 'hiragana', title: 'Hiragana olami', subtitle: 'Birinchi belgilarni tanib olamiz', japanese: 'あいうえお', icon: 'language', minutes: 12, topics: ['Beshta unli tovush', 'Belgilarni tanish', 'Talaffuz asoslari'] },
    { id: 'greetings', title: 'Salom, Yaponiya!', subtitle: 'Salomlashish va tanishuv', japanese: 'はじめまして', icon: 'chatbubbles', minutes: 10, topics: ['Kundalik salomlashish', 'O‘zingizni tanishtirish', 'Odobli iboralar'] },
    { id: 'katakana', title: 'Katakana bilan tanishing', subtitle: 'Yangi belgilar, yangi so‘zlar', japanese: 'カタカナ', icon: 'pencil', minutes: 14, topics: ['Katakana vazifasi', 'Ismlar va chet so‘zlar', 'Hiragana bilan farqi'] },
    { id: 'first-check', title: 'Birinchi bekat', subtitle: 'O‘rganganlarimizni takrorlaymiz', japanese: 'よくできました', icon: 'star', minutes: 8, topics: ['Belgilarni takrorlash', 'Salomlashish mashqi', 'Qisqa yakuniy mashq'] },
  ] },
  { title: 'Kundalik hayot', subtitle: 'So‘zlardan gaplarga', japanese: 'まいにち', color: '#DB9360', shade: '#AE6536', landscape: 'town', lessons: [
    { id: 'introduce', title: 'Men kimman?', subtitle: 'Ism, kasb va mamlakat', japanese: 'わたしは…', icon: 'person', minutes: 12, topics: ['は va です', 'Kasblar', 'Sodda tanishuv suhbati'] },
    { id: 'numbers', title: 'Sonlar va vaqt', subtitle: 'Kunimizni rejalashtiramiz', japanese: 'いち・に・さん', icon: 'time', minutes: 11, topics: ['Sonlar', 'Soatni aytish', 'Hafta kunlari'] },
    { id: 'places', title: 'Shahar bo‘ylab', subtitle: 'Bu qayerda?', japanese: 'ここ・そこ・あそこ', icon: 'navigate', minutes: 13, topics: ['Joy nomlari', 'Ko‘rsatish so‘zlari', 'Qayerda ekanini so‘rash'] },
    { id: 'family', title: 'Oila va do‘stlar', subtitle: 'Yaqinlarimiz haqida', japanese: 'かぞく', icon: 'people', minutes: 10, topics: ['Oila a’zolari', 'Egalik uchun の', 'Odamlarni tanishtirish'] },
    { id: 'daily-check', title: 'Shahar bekati', subtitle: 'Kichik suhbat quramiz', japanese: 'いきましょう', icon: 'star', minutes: 9, topics: ['Tanishuv', 'Vaqt va joy', 'Qisqa suhbat'] },
  ] },
  { title: 'Gapirishni boshlaymiz', subtitle: 'Fikrlaringizga ovoz bering', japanese: 'はなしてみよう', color: '#689CC4', shade: '#3D7198', landscape: 'mountain', lessons: [
    { id: 'verbs', title: 'Harakat va odatlar', subtitle: 'Nima qilamiz?', japanese: 'たべます・いきます', icon: 'walk', minutes: 15, topics: ['ます shakli', 'Kundalik fe’llar', 'Inkor shakli'] },
    { id: 'adjectives', title: 'Dunyo qanday?', subtitle: 'Rang, ta’m va sifatlar', japanese: 'おいしい', icon: 'flower', minutes: 12, topics: ['い va な sifatlari', 'Narsalarni tasvirlash', 'Yoqtirish haqida'] },
    { id: 'shopping', title: 'Xarid qilamiz', subtitle: 'Do‘konda suhbat', japanese: 'いくらですか', icon: 'bag-handle', minutes: 11, topics: ['Narxni so‘rash', 'Narsa tanlash', 'Iltimos qilish'] },
    { id: 'past', title: 'Kecha nima bo‘ldi?', subtitle: 'O‘tgan kun haqida', japanese: 'きのう', icon: 'calendar', minutes: 14, topics: ['O‘tgan zamon', 'Vaqt iboralari', 'O‘tgan kunni tasvirlash'] },
    { id: 'talk-check', title: 'Tog‘ bekati', subtitle: 'O‘z hikoyangizni ayting', japanese: 'できるよ', icon: 'star', minutes: 10, topics: ['Fe’l va sifatlar', 'Suhbatni davom ettirish', 'Takrorlash'] },
  ] },
  { title: 'N5 sari olg‘a!', subtitle: 'Bilimlarni birlashtiramiz', japanese: 'ゴールまであと少し', color: '#B291CF', shade: '#8564A2', landscape: 'finish', lessons: [
    { id: 'kanji', title: 'Ilk kanjilar', subtitle: 'Belgilar ortidagi ma’no', japanese: '日・月・山', icon: 'brush', minutes: 15, topics: ['Sodda kanjilar', 'O‘qilish va ma’no', 'So‘zlarda qo‘llash'] },
    { id: 'listening', title: 'Eshitib tushunamiz', subtitle: 'Yapon tiliga quloq tuting', japanese: 'ききましょう', icon: 'headset', minutes: 12, topics: ['Asosiy so‘zlarni eshitish', 'Qisqa suhbat', 'Tinglash usullari'] },
    { id: 'reading', title: 'O‘qib tushunamiz', subtitle: 'Birinchi kichik matn', japanese: 'よみましょう', icon: 'book', minutes: 13, topics: ['Gapni tahlil qilish', 'Kichik matn', 'Savollarga javob'] },
    { id: 'review', title: 'Katta takrorlash', subtitle: 'Barcha bekatlar bir joyda', japanese: 'もういちど', icon: 'sparkles', minutes: 18, topics: ['So‘z va grammatika', 'O‘qish va tinglash', 'Qiyin joylarni takrorlash'] },
    { id: 'n5-finish', title: 'N5 cho‘qqisi', subtitle: 'Yangi sayohatga tayyormisiz?', japanese: 'おめでとう', icon: 'trophy', minutes: 15, topics: ['Yakuniy takrorlash', 'Keyingi qadamlar', 'N4 sari yo‘l'] },
  ] },
];
export const n5Lessons = n5Chapters.flatMap(chapter => chapter.lessons);
export const findVideoLesson = (id?: string) => n5Lessons.find(lesson => lesson.id === id);
