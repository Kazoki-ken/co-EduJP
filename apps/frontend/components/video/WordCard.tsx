'use client';

/**
 * A tapped word (design «Web 2»): a card in the bottom-left corner of the
 * player while the video waits. A dictionary word can be heard and added to
 * the learner's words (add-only); a piece with only a note (は, a name) shows
 * the note.
 */

import { useState } from 'react';
import Link from 'next/link';
import { Check, Loader2, Plus, Volume2, X } from 'lucide-react';
import { errorMessage } from '@/lib/api';
import { speakWord } from '@/lib/speak';
import { isTappable, kanaToRomaji, type ShortLine, type ShortWordRef } from '@/lib/videoModel';
import { videoApi, type WordState } from '@/lib/videoApi';

export type OpenWord = { word: ShortWordRef | null; note: string | null; surface: string; formNote: string | null; line: ShortLine; lineIndex: number; wordIndex: number };

export function openWordAt(lines: ShortLine[], lineIndex: number, wordIndex: number): OpenWord | null {
  const line = lines[lineIndex];
  const entry = line?.words[wordIndex];
  if (!line || !entry || !isTappable(entry)) return null;
  return { word: entry.word, note: entry.note?.trim() || null, surface: entry.surface, formNote: entry.formNote, line, lineIndex, wordIndex };
}

const PARTICLE_ROMAJI: Record<string, string> = { 'は': 'wa', 'へ': 'e', 'を': 'o' };

export function WordCard({ shortId, open, state, signedIn, onSaved, onClose, onSpeak }: {
  shortId: string; open: OpenWord; state: WordState | undefined; signedIn: boolean;
  onSaved: (wordId: string) => void; onClose: () => void; onSpeak?: (lineIndex: number) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const word = open.word;
  const saved = state?.state === 'SAVED';
  const reading = word ? word.hiragana ?? word.japaneseWord : '';
  const kana = /^[぀-ヿー]+$/.test(open.surface);
  const romaji = word ? kanaToRomaji(reading) : PARTICLE_ROMAJI[open.surface] ?? (kana ? kanaToRomaji(open.surface) : null);

  const save = async () => {
    if (!word || busy || saved) return;
    setBusy(true); setError('');
    try { await videoApi.saveWord(shortId, word.id); onSaved(word.id); }
    catch (e) { setError(errorMessage(e, 'Saqlab bo‘lmadi.')); }
    finally { setBusy(false); }
  };

  return (
    <div role="dialog" aria-label={`So‘z: ${word?.japaneseWord ?? open.surface}`}
      className="w-[360px] max-w-full space-y-3 rounded-[20px] border border-[#3A3532] bg-[#1F1D1C] p-4 text-[#FAF9F6] shadow-[0_10px_30px_rgba(0,0,0,.45)] animate-fade-in">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {romaji && <p className="truncate text-xs font-bold text-[#B3ABA2]" lang="ja">{word ? `${reading} · ` : ''}{romaji}</p>}
          {word
            ? <Link href={`/dictionary/words/${word.id}`} className="block truncate text-3xl font-bold leading-tight hover:underline" lang="ja">{word.japaneseWord}</Link>
            : <p className="truncate text-3xl font-bold leading-tight" lang="ja">{open.surface}</p>}
          {word && <p className="text-base font-extrabold">{word.meaning}</p>}
        </div>
        {word && (
          <button type="button" aria-label="Talaffuzni eshitish" onClick={() => void speakWord(word)} className="grid h-10 w-10 place-items-center rounded-full bg-[#2A2725] text-[#C3D383] hover:bg-[#3A3532]">
            <Volume2 className="h-5 w-5" />
          </button>
        )}
        <button type="button" aria-label="Videoga qaytish" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-[#2A2725] hover:bg-[#3A3532]">
          <X className="h-5 w-5" />
        </button>
      </div>

      {(word?.jlptLevel || word?.partOfSpeech || open.formNote || (word && open.surface !== word.japaneseWord)) && (
        <div className="flex flex-wrap gap-1.5 text-[11px] font-extrabold">
          {word?.jlptLevel && <span className="rounded-lg bg-[#9AAE47] px-2 py-0.5 text-[#202817]">{word.jlptLevel}</span>}
          {word?.partOfSpeech && <span className="rounded-lg bg-[#2A2725] px-2 py-0.5">{word.partOfSpeech}</span>}
          {open.formNote ? <span className="rounded-lg bg-[#2A2725] px-2 py-0.5">Videoda: {open.formNote}</span>
            : word && open.surface !== word.japaneseWord ? <span className="rounded-lg bg-[#2A2725] px-2 py-0.5" lang="ja">Videoda: {open.surface}</span> : null}
        </div>
      )}
      {!word && open.note && <p className="text-sm font-semibold leading-relaxed text-[#D7D2CB]">{open.note}</p>}
      {open.line.grammar && word && <p className="rounded-xl bg-[#2A2725] px-3 py-2 text-xs font-semibold leading-relaxed text-[#D7D2CB]">{open.line.grammar}</p>}
      {error && <p className="text-xs font-semibold text-[#FF6B8D]">{error}</p>}

      <div className="flex flex-wrap gap-2">
        {word && (signedIn ? (
          <button type="button" disabled={busy || saved || !state} onClick={() => void save()}
            className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#9AAE47] px-4 text-sm font-extrabold text-[#202817] disabled:cursor-default disabled:bg-[#2A2725] disabled:text-[#C3D383]">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : saved ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {saved ? 'Lug‘atlarimda bor' : 'Lug‘atlarimga qo‘shish'}
          </button>
        ) : (
          <Link href="/auth/login" className="flex h-11 flex-1 items-center justify-center rounded-full bg-[#9AAE47] px-4 text-sm font-extrabold text-[#202817]">Saqlash uchun kiring</Link>
        ))}
        {onSpeak && open.line.shadowing && (
          <button type="button" onClick={() => onSpeak(open.lineIndex)} className="h-11 flex-1 rounded-full bg-[#2A2725] px-4 text-sm font-extrabold hover:bg-[#3A3532]">Gapni aytish</button>
        )}
      </div>
      {state?.state === 'IN_TOPIC' && <p className="text-center text-[11px] font-bold text-[#8F8983]">Bu so‘z «{state.topic}» mavzuingizda bor.</p>}
    </div>
  );
}
