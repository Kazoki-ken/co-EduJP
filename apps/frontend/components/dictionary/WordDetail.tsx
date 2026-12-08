'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Save, Check, ChevronRight } from 'lucide-react';
import api from '@/lib/api';
import type { Word } from '@/lib/types';
import { cn } from '@/lib/utils';
import { kanjiHref, type KanjiBrief } from '@/lib/kanjiApi';
import { KanjiLinkedText, SrsBars, STATE_LABEL } from '@/components/kanji/KanjiBits';

interface WordDetailProps {
  word: Word;
  isAuthenticated: boolean;
  /** Catalog kanji of this word (GET /kanji/lookup): rows and sentence kanji link to their cards. */
  kanji?: Map<string, KanjiBrief>;
}

interface KanjiRow {
  kanji: string;
  meaning: string;
  kunReading: string;
  onReading: string;
  strokes: number | null;
  card: KanjiBrief | undefined;
}

const KANJI_GRID = 'grid grid-cols-[64px_minmax(120px,1.3fr)_minmax(90px,1fr)_minmax(90px,1fr)_70px_minmax(130px,1.2fr)_130px] gap-2.5 items-center';

/**
 * Everything a word knows: grammar tags, conjugations, kanji breakdown,
 * examples, synonym/antonym links, compounds, homonyms and the learner's own
 * mnemonic. Lives on the per-word page only — the listings stay a single line
 * per word (see WordCard) so a lesson can be scanned at a glance.
 */
export function WordDetail({ word, isAuthenticated, kanji }: WordDetailProps) {
  const known = new Set(kanji?.keys() ?? []);
  // The word's own kanji table when it has one; otherwise the catalog kanji found in it.
  const kanjiRows: KanjiRow[] = word.kanjiInfo && word.kanjiInfo.length > 0
    ? word.kanjiInfo.map((k) => ({ ...k, strokes: k.strokes || null, card: kanji?.get(k.kanji) }))
    : Array.from(new Set(Array.from(word.japaneseWord))).filter((ch) => kanji?.has(ch)).map((ch) => {
        const card = kanji!.get(ch)!;
        return { kanji: ch, meaning: card.meaning, kunReading: '', onReading: card.romaji, strokes: null, card };
      });
  const anyCard = kanjiRows.some((r) => r.card);
  const [note, setNote] = useState(word.userNote || '');
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);

  useEffect(() => {
    setNote(word.userNote || '');
  }, [word.userNote]);

  const handleSaveNote = async () => {
    if (!isAuthenticated) return;
    setIsSavingNote(true);
    try {
      await api.post(`/words/${word.id}/note`, { note });
      setNoteSaved(true);
      setTimeout(() => setNoteSaved(false), 2000);
    } catch {
      // ignore
    } finally {
      setIsSavingNote(false);
    }
  };

  return (
    <div className="space-y-5 text-sm">

      {word.imageUrl && (
        <div className="flex justify-center">
          <img
            src={word.imageUrl}
            alt={`${word.japaneseWord} rasmi`}
            loading="lazy"
            className="h-40 w-40 rounded-2xl border border-border/50 bg-white object-contain sm:h-48 sm:w-48"
          />
        </div>
      )}

      {/* Grid fields: POS, JLPT, Frequency, Pitch Accent */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-surface-2/30 rounded-xl p-3.5 border border-border/50">
        <div>
          <p className="text-[10px] uppercase font-bold text-text-muted">So&apos;z turi</p>
          <p className="text-text-secondary capitalize font-medium mt-0.5">{word.partOfSpeech || '—'}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase font-bold text-text-muted">JLPT Darajasi</p>
          {word.jlptLevel ? (
            <span className="inline-block mt-1 badge-chip bg-primary/20 text-primary border border-primary/30 text-xs px-2 py-0.5">
              {word.jlptLevel}
            </span>
          ) : <p className="text-text-secondary mt-0.5">—</p>}
        </div>
        <div>
          <p className="text-[10px] uppercase font-bold text-text-muted">Chastota</p>
          <p className="text-text-secondary font-medium mt-0.5">{word.frequency || '—'}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase font-bold text-text-muted">Pitch Accent</p>
          <p className="text-text-secondary font-medium mt-0.5">{word.pitchAccent || '—'}</p>
        </div>
      </div>

      {/* Conjugations (te, ta, nai, masu-form) */}
      {(word.teForm || word.taForm || word.naiForm || word.masuForm) && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-text-muted uppercase tracking-wider">Tuslanish shakllari</h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-surface-2/40 border border-border/40 rounded-lg p-2 text-center">
              <p className="text-[9px] text-text-muted uppercase">te-form</p>
              <p className="font-bold text-text-primary text-xs mt-0.5">{word.teForm || '—'}</p>
            </div>
            <div className="bg-surface-2/40 border border-border/40 rounded-lg p-2 text-center">
              <p className="text-[9px] text-text-muted uppercase">ta-form</p>
              <p className="font-bold text-text-primary text-xs mt-0.5">{word.taForm || '—'}</p>
            </div>
            <div className="bg-surface-2/40 border border-border/40 rounded-lg p-2 text-center">
              <p className="text-[9px] text-text-muted uppercase">nai-form</p>
              <p className="font-bold text-text-primary text-xs mt-0.5">{word.naiForm || '—'}</p>
            </div>
            <div className="bg-surface-2/40 border border-border/40 rounded-lg p-2 text-center">
              <p className="text-[9px] text-text-muted uppercase">masu-form</p>
              <p className="font-bold text-text-primary text-xs mt-0.5">{word.masuForm || '—'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Kanji table — rows of kanji in the catalog open the kanji card */}
      {kanjiRows.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-xs font-bold text-text-muted uppercase tracking-wider">Kanji tarkibi</h4>
            {anyCard && <span className="text-xs font-semibold text-primary">Qator bosilsa kanji kartasi ochiladi</span>}
          </div>
          <div className="overflow-x-auto border border-border/50 rounded-xl">
            <div className="min-w-[760px]">
              <div className={cn(KANJI_GRID, 'px-4 py-2.5 bg-surface-2/40 text-xs font-bold text-text-muted')}>
                <span>Kanji</span>
                <span>Ma&apos;nosi</span>
                <span>Kun o&apos;qilishi</span>
                <span>On o&apos;qilishi</span>
                <span>Chiziqlar</span>
                <span>{isAuthenticated ? 'Mening holatim' : ''}</span>
                <span />
              </div>
              {kanjiRows.map((k, i) => {
                const cells = (
                  <>
                    <span className={cn(
                      'grid h-12 w-12 place-items-center rounded-xl border font-kanji text-[28px] font-semibold leading-none text-text-primary',
                      k.card ? 'border-primary/40 bg-surface' : 'border-border/60',
                    )}>
                      {k.kanji}
                    </span>
                    <span className="text-sm font-semibold text-text-primary">{k.meaning || '—'}</span>
                    <span className="text-sm text-text-secondary">{k.kunReading || '—'}</span>
                    <span className="text-sm text-text-secondary">{k.onReading || '—'}</span>
                    <span className="text-sm text-text-secondary">{k.strokes ?? '—'}</span>
                    <span>{isAuthenticated && k.card ? <KanjiStatus card={k.card} /> : null}</span>
                    <span className="justify-self-end">
                      {k.card && (
                        <span className="inline-flex items-center gap-0.5 rounded-lg bg-primary px-3 py-2 text-[13px] font-bold text-on-primary group-hover:bg-primary-hover">
                          Kanji kartasi <ChevronRight size={14} />
                        </span>
                      )}
                    </span>
                  </>
                );
                return k.card ? (
                  <Link
                    key={i}
                    href={kanjiHref(k.kanji)}
                    className={cn(KANJI_GRID, 'group px-4 py-3 border-t border-border/50 bg-primary/[0.04] hover:bg-primary/[0.09] transition-colors')}
                  >
                    {cells}
                  </Link>
                ) : (
                  <div key={i} className={cn(KANJI_GRID, 'px-4 py-3 border-t border-border/50')}>{cells}</div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Examples */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold text-text-muted uppercase tracking-wider">Namunaviy gaplar</h4>
        <div className="space-y-3 bg-surface-2/20 border border-border/50 rounded-xl p-3.5">
          {word.exampleSentence && (
            <div className="space-y-0.5">
              <KanjiLinkedText text={word.exampleSentence} known={known} className="block text-text-primary font-medium" />
              {word.exampleTranslation && <p className="text-text-muted italic text-xs">{word.exampleTranslation}</p>}
            </div>
          )}
          {word.additionalExamples && word.additionalExamples.map((ex, i) => (
            <div key={i} className="space-y-0.5 border-t border-border/30 pt-2">
              <KanjiLinkedText text={ex.sentence} known={known} className="block text-text-primary font-medium" />
              <p className="text-text-muted italic text-xs">{ex.translation}</p>
            </div>
          ))}
          {!word.exampleSentence && (!word.additionalExamples || word.additionalExamples.length === 0) && (
            <p className="text-text-muted text-xs">Misollar mavjud emas.</p>
          )}
        </div>
      </div>

      {/* Synonyms & Antonyms (clickable) */}
      {((word.synonyms && word.synonyms.length > 0) || (word.antonyms && word.antonyms.length > 0)) && (
        <div className="space-y-3 bg-surface-2/20 border border-border/50 rounded-xl p-3.5">
          {word.synonyms && word.synonyms.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-text-muted uppercase mr-1">Sinonimlar:</span>
              {word.synonyms.map((syn, i) => (
                <a
                  key={i}
                  href={`/dictionary/words?search=${encodeURIComponent(syn)}`}
                  className="badge-chip bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 text-xs font-medium cursor-pointer"
                >
                  {syn}
                </a>
              ))}
            </div>
          )}
          {word.antonyms && word.antonyms.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-text-muted uppercase mr-1">Antonimlar:</span>
              {word.antonyms.map((ant, i) => (
                <a
                  key={i}
                  href={`/dictionary/words?search=${encodeURIComponent(ant)}`}
                  className="badge-chip bg-danger/10 hover:bg-danger/20 text-danger border border-danger/20 text-xs font-medium cursor-pointer"
                >
                  {ant}
                </a>
              ))}
            </div>
          )}
          {word.nuance && (
            <div className="text-xs text-text-secondary border-t border-border/30 pt-2">
              <span className="font-bold text-text-muted">Farqi (Nuans):</span> {word.nuance}
            </div>
          )}
        </div>
      )}

      {/* Compound words */}
      {word.compounds && word.compounds.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-text-muted uppercase tracking-wider">Birikma so&apos;zlar</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {word.compounds.map((c, i) => (
              <div key={i} className="flex items-center justify-between p-2 rounded-lg border border-border bg-surface-2/20 text-xs">
                <div>
                  <p className="font-bold text-text-primary">{c.word}</p>
                  {c.hiragana && <p className="text-[10px] text-primary">({c.hiragana})</p>}
                </div>
                <span className="text-text-muted italic">{c.meaning}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Homonyms */}
      {word.homonyms && word.homonyms.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-text-muted uppercase tracking-wider">
            Talaffuzi bir xil bo&apos;lgan boshqa so&apos;zlar (Homonimlar)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {word.homonyms.map((h, i) => (
              <a
                key={i}
                href={`/dictionary/words?search=${encodeURIComponent(h.word)}`}
                className="flex items-center justify-between p-2 rounded-lg border border-danger/25 bg-danger/5 hover:bg-danger/10 text-xs transition-all cursor-pointer"
              >
                <div>
                  <p className="font-bold text-text-primary">{h.word}</p>
                  {h.hiragana && <p className="text-[10px] text-danger">({h.hiragana})</p>}
                </div>
                <span className="text-text-muted italic">{h.meaning}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Personal mnemonic */}
      {isAuthenticated && (
        <div className="space-y-2 border-t border-border/40 pt-4">
          <h4 className="text-xs font-bold text-text-muted uppercase tracking-wider">Mening eslatmam (Mnemonika)</h4>
          <div className="flex gap-2">
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Bu so'zni yodda saqlash uchun o'zingizga eslatma yozing (masalan, assotsiatsiya)..."
              className="input-field text-xs h-16 py-2 flex-1 resize-none"
            />
            <button
              type="button"
              onClick={handleSaveNote}
              disabled={isSavingNote}
              className="btn-primary self-end px-3 py-2 text-xs flex items-center justify-center shrink-0 h-10 w-12"
              title="Saqlash"
            >
              {isSavingNote ? (
                <Loader2 size={13} className="animate-spin" />
              ) : noteSaved ? (
                <Check size={13} className="text-success" />
              ) : (
                <Save size={13} />
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** "SRS 2-daraja · saqlangan" with the level bars, or the learning state. */
function KanjiStatus({ card }: { card: KanjiBrief }) {
  const label = card.state === 'learned' && card.srsLevel
    ? `SRS ${card.srsLevel}-daraja`
    : STATE_LABEL[card.state];
  return (
    <span className="flex flex-col gap-1">
      <span className={cn('text-xs font-bold', card.state === 'new' && !card.saved ? 'text-text-muted' : 'text-primary')}>
        {label}{card.saved ? ' · saqlangan' : ''}
      </span>
      {card.state === 'learned' && <SrsBars level={card.srsLevel} className="w-[82px]" />}
    </span>
  );
}
