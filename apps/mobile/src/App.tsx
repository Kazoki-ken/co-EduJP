import { useEffect, useState } from 'react';
import { BookOpen, Search, Volume2, X } from 'lucide-react';
import { playPronunciation, searchWords, type Word } from './api';

export function App() {
  const [query, setQuery] = useState('');
  const [words, setWords] = useState<Word[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioErrorId, setAudioErrorId] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setWords([]);
      setLoading(false);
      setError('');
      return;
    }

    setWords([]);
    setLoading(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setError('');
      searchWords(trimmed, controller.signal)
        .then(({ data }) => setWords(data))
        .catch((cause: unknown) => {
          if (controller.signal.aborted) return;
          setError(cause instanceof Error ? cause.message : 'Qidirishda xatolik yuz berdi');
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const play = async (word: Word) => {
    if (playingId) return;
    setPlayingId(word.id);
    setAudioErrorId(null);
    try {
      await playPronunciation(word);
    } catch {
      setAudioErrorId(word.id);
    } finally {
      setPlayingId(null);
    }
  };

  const hasQuery = query.trim().length > 0;

  return (
    <main className={`dictionary-page ${hasQuery ? 'has-results' : ''}`}>
      <section className="dictionary-hero">
        <div className="eyebrow"><BookOpen size={15} aria-hidden="true" /><span>Lug‘at</span></div>
        <h1>Qaysi so‘zni<br />o‘rganamiz?</h1>
        <form className="search-form" onSubmit={(event) => event.preventDefault()} role="search">
          <Search size={19} className="search-icon" aria-hidden="true" />
          <input
            aria-label="So‘z yoki ma’no qidiring"
            autoComplete="off"
            enterKeyHint="search"
            placeholder="So‘z yoki ma’no qidiring"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && <button className="clear-button" type="button" onClick={() => setQuery('')} aria-label="Qidiruvni tozalash"><X size={18} /></button>}
        </form>
      </section>

      {hasQuery && (
        <section className="results" aria-live="polite">
          {loading && <p className="feedback">Qidirilmoqda...</p>}
          {!loading && error && <p className="feedback error" role="alert">{error}</p>}
          {!loading && !error && words.length === 0 && <p className="feedback">So‘z topilmadi.</p>}
          {!loading && !error && words.map((word) => (
            <article className="word-card" key={word.id}>
              <div className="word-body">
                <div className="word-heading">
                  <strong>{word.japaneseWord}</strong>
                  {word.hiragana && word.hiragana !== word.japaneseWord && <span>({word.hiragana})</span>}
                </div>
                <p>{word.meaning}</p>
              </div>
              <button
                type="button"
                className={`audio-button ${audioErrorId === word.id ? 'audio-error' : ''}`}
                onClick={() => play(word)}
                disabled={playingId !== null}
                aria-label={`${word.japaneseWord} talaffuzini eshitish`}
                title={audioErrorId === word.id ? 'Talaffuzni ijro etib bo‘lmadi' : 'Talaffuzni eshitish'}
              >
                <Volume2 size={19} />
              </button>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
