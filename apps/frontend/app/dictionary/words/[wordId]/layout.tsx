import type { Metadata } from 'next';
import { SITE_URL, fetchPublic, pageMetadata, snippet } from '@/lib/seo';

interface PublicWord {
  id: string;
  japaneseWord: string;
  hiragana: string | null;
  meaning: string;
  exampleSentence: string | null;
  exampleTranslation: string | null;
  jlptLevel: string | null;
  wordTopics?: { topic: { name: string; book: { title: string } | null } }[];
}

// Same request for the metadata and the structured data; Next dedupes it.
const loadWord = (id: string) => fetchPublic<PublicWord>(`/words/${encodeURIComponent(id)}`);

const reading = (word: PublicWord) =>
  word.hiragana && word.hiragana !== word.japaneseWord ? ` (${word.hiragana})` : '';

/**
 * Each official word gets its own search result: "食べる (たべる) — yemoq".
 * The page itself is a client component, so the title and snippet live here.
 */
export async function generateMetadata({ params }: { params: { wordId: string } }): Promise<Metadata> {
  const word = await loadWord(params.wordId);
  // Private or missing words: the page shows its own message; keep it out of the index.
  if (!word) return { title: { absolute: "So'z topilmadi | KitsuGO" }, robots: { index: false, follow: true } };

  const lesson = word.wordTopics?.[0]?.topic;
  const base = [
    `${word.japaneseWord}${reading(word)} — yaponcha so'z. O'zbekcha ma'nosi: ${word.meaning}.`,
    word.jlptLevel ? `JLPT ${word.jlptLevel}.` : '',
    lesson ? `${lesson.book ? `${lesson.book.title}, ` : ''}${lesson.name}.` : '',
  ].filter(Boolean).join(' ');
  // The example goes in only when it fits whole — "Misol…" alone reads as a glitch.
  const example = word.exampleSentence
    ? ` Misol: ${word.exampleSentence}${word.exampleTranslation ? ` — ${word.exampleTranslation}` : ''}`
    : '';
  const description = base.length + example.length <= 155 ? base + example : base;

  return pageMetadata(
    `/dictionary/words/${word.id}`,
    `${word.japaneseWord}${reading(word)} — ${snippet(word.meaning, 60)}`,
    snippet(description),
  );
}

export default async function WordLayout({ children, params }: { children: React.ReactNode; params: { wordId: string } }) {
  const word = await loadWord(params.wordId);
  const jsonLd = word && {
    '@context': 'https://schema.org',
    '@type': 'DefinedTerm',
    name: word.japaneseWord,
    ...(word.hiragana && word.hiragana !== word.japaneseWord ? { alternateName: word.hiragana } : {}),
    description: word.meaning,
    inLanguage: 'ja',
    url: `${SITE_URL}/dictionary/words/${word.id}`,
    inDefinedTermSet: {
      '@type': 'DefinedTermSet',
      name: "KitsuGO yaponcha-o'zbekcha lug'at",
      url: `${SITE_URL}/dictionary`,
    },
  };

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          // `<` escaped so a word can never close the script tag.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\u003c') }}
        />
      )}
      {children}
    </>
  );
}
