'use client';

/**
 * The pieces of one subtitle line (Subtitrlar → a line → «So‘zlar va vaqt»):
 * every word the learner can tap, each with the moment it is said.
 *  - «Avtomatik ajratish» splits the line and links dictionary cards; grammar
 *    words (は, を, です) get a ready Uzbek note; the rest waits for the admin.
 *  - «Vaqtni belgilash»: the line plays (slower if wanted) and the admin taps
 *    Probel as each piece is heard; the last tap marks where speech ends.
 *  - A piece is linked to a card (search the dictionary), becomes a new word
 *    (a candidate, finished in «Yangi so‘zlar»), or gets a note (a name).
 */

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import Link from 'next/link';
import { BookOpen, Loader2, Pause, Play, Plus, Search, Sparkles, Timer, Trash2, Unlink, X } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { formatMs, freeSpot, lineKey, parseTime, pieceKind, placeWords, timesFromTaps, type EditorWord } from '@/lib/shortsAdmin';
import type { PreviewHandle } from './preview';

type Piece = { surface: string; charStart: number; charEnd: number; kind: 'word' | 'note' | 'unknown'; wordId?: string; label?: string; formNote?: string; note?: string; guess?: boolean };
type WordHit = { id: string; japaneseWord: string; hiragana: string | null; meaning: string };
type Quick = { kind: 'WORD' | 'CANDIDATE'; id: string; label: string; existed: boolean };

const PARTS = ['ot', "fe'l", 'i-sifat', 'na-sifat', 'ravish', 'olmosh', 'ibora', "qo'shimcha", 'undov', "bog'lovchi", 'zarracha', 'son'];
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
const SPEEDS = [0.5, 0.75, 1];

export const blankPiece = (surface: string, charStart: number): EditorWord => ({
  key: lineKey(), wordId: null, candidateId: null, surface, charStart, formNote: '', startMs: null, endMs: null, note: '', label: '', pending: false,
});

const fromPiece = (p: Piece): EditorWord => ({
  ...blankPiece(p.surface, p.charStart), wordId: p.wordId ?? null, formNote: p.formNote ?? '', note: p.note ?? '', label: p.label ?? '', guess: p.guess,
});

const KIND_STYLE = {
  word: 'bg-primary/10 text-primary border-primary/30',
  pending: 'bg-[#FBEBCB] text-[#9A6A12] border-[#F0BC63]/50',
  note: 'bg-[#E3ECF7] text-[#3D5E8C] border-[#9DB5D6]/60',
  plain: 'bg-border/40 text-text-muted border-border',
} as const;
const KIND_LABEL = { word: 'Lug‘at', pending: 'Yangi so‘z', note: 'Izoh', plain: 'Faqat vaqt' } as const;

function SearchPanel({ initial, onPick, onClose }: { initial: string; onPick: (w: WordHit) => void; onClose: () => void }) {
  const [query, setQuery] = useState(initial);
  const [hits, setHits] = useState<WordHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (q = query) => {
    if (!q.trim()) return;
    setBusy(true);
    try { setHits((await api.get<{ data: WordHit[] }>('/words', { params: { search: q.trim(), limit: 8 } })).data.data); } catch { setHits([]); } finally { setBusy(false); }
  };
  useEffect(() => { void run(initial); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- search once on open
  return (
    <div className="mt-2 rounded-xl border border-border bg-background/60 p-3">
      <div className="flex gap-2">
        <input autoFocus className="input-field flex-1 text-sm" lang="ja" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void run(); }} placeholder="Lug‘at shakli: 行く, 名前" />
        <button type="button" onClick={() => void run()} className="btn-ghost flex items-center gap-1 px-3 text-xs">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />} Qidirish</button>
        <button type="button" onClick={onClose} aria-label="Yopish" className="rounded-lg p-2 text-text-muted hover:bg-border/60"><X className="h-4 w-4" /></button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {hits?.map((w) => (
          <button key={w.id} type="button" onClick={() => onPick(w)} className="rounded-lg border border-border px-2.5 py-1.5 text-left text-xs hover:border-primary">
            <b lang="ja">{w.japaneseWord}</b> {w.hiragana && w.hiragana !== w.japaneseWord ? `(${w.hiragana}) ` : ''}— {w.meaning}
          </button>
        ))}
        {hits && !hits.length && !busy && <span className="text-xs text-text-muted">Topilmadi. Fe’l bo‘lsa lug‘at shaklida qidiring (行って → 行く), yoki «Yangi so‘z» qo‘shing.</span>}
      </div>
    </div>
  );
}

function NewWordPanel({ surface, shortId, onDone, onClose }: { surface: string; shortId: string | null; onDone: (q: Quick) => void; onClose: () => void }) {
  const [japaneseWord, setJapaneseWord] = useState(surface);
  const [hiragana, setHiragana] = useState(/^[぀-ゟ゠-ヿー]+$/.test(surface) ? surface : '');
  const [meaning, setMeaning] = useState('');
  const [partOfSpeech, setPart] = useState('ot');
  const [jlptLevel, setLevel] = useState('N5');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    if (!japaneseWord.trim() || !hiragana.trim() || !meaning.trim()) { setError('So‘z, o‘qilishi va ma’nosini yozing.'); return; }
    setBusy(true); setError(null);
    try { onDone((await api.post<Quick>('/admin/shorts/candidates', { japaneseWord, hiragana, meaning, partOfSpeech, jlptLevel, shortId })).data); }
    catch (e) { setError(errorMessage(e, 'Qo‘shib bo‘lmadi.')); } finally { setBusy(false); }
  };
  return (
    <div className="mt-2 rounded-xl border border-[#F0BC63]/60 bg-[#FBEBCB]/30 p-3">
      <p className="mb-2 text-xs text-text-muted">Lug‘atga yangi so‘z. Lug‘at shaklida yozing (行って emas, 行く). Kartaning qolgan qismi (misol, izoh, kanji) «Yangi so‘zlar»da to‘ldirilib, tasdiqlanadi — shundan keyin video nashr qilinadi.</p>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_2fr]">
        <input className="input-field text-sm" lang="ja" aria-label="So‘z" value={japaneseWord} onChange={(e) => setJapaneseWord(e.target.value)} placeholder="名前" />
        <input className="input-field text-sm" lang="ja" aria-label="O‘qilishi" value={hiragana} onChange={(e) => setHiragana(e.target.value)} placeholder="なまえ" />
        <input className="input-field text-sm" aria-label="Ma’nosi" value={meaning} onChange={(e) => setMeaning(e.target.value)} placeholder="ism, nom" onKeyDown={(e) => { if (e.key === 'Enter') void submit(); }} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <select className="input-field w-36 py-1 text-xs" aria-label="So‘z turkumi" value={partOfSpeech} onChange={(e) => setPart(e.target.value)}>{PARTS.map((p) => <option key={p}>{p}</option>)}</select>
        <select className="input-field w-20 py-1 text-xs" aria-label="JLPT" value={jlptLevel} onChange={(e) => setLevel(e.target.value)}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
        {error && <span className="text-xs text-danger">{error}</span>}
        <button type="button" onClick={onClose} className="btn-ghost ml-auto px-3 py-1.5 text-xs">Bekor</button>
        <button type="button" disabled={busy} onClick={() => void submit()} className="btn-primary flex items-center gap-1 px-3 py-1.5 text-xs">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} Qo‘shish</button>
      </div>
    </div>
  );
}

export function PiecesEditor({ jp, line, words, onChange, preview, now, shortId, onNotice }: {
  jp: string; line: { startMs: number; endMs: number };
  words: EditorWord[]; onChange: (words: EditorWord[]) => void;
  preview: RefObject<PreviewHandle>; now: number; shortId: string | null;
  onNotice: (text: string, tone?: 'ok' | 'err') => void;
}) {
  const { placed, missing } = useMemo(() => placeWords(jp, words), [jp, words]);
  const [panel, setPanel] = useState<{ key: string; mode: 'search' | 'new' } | null>(null);
  const [splitting, setSplitting] = useState(false);
  const [adding, setAdding] = useState('');
  const [speed, setSpeed] = useState(0.75);
  const [taps, setTaps] = useState<number[] | null>(null);
  const tapsRef = useRef<number[] | null>(null);
  tapsRef.current = taps;

  const patch = (key: string, change: Partial<EditorWord>) => onChange(words.map((w) => (w.key === key ? { ...w, ...change } : w)));
  const remove = (key: string) => onChange(words.filter((w) => w.key !== key));

  const autoSplit = async () => {
    if (!jp.trim()) return;
    setSplitting(true);
    try {
      const { data } = await api.post<{ pieces: Piece[] }>('/admin/shorts/segment', { jp });
      // A piece already there (same place, same text) keeps its card, note and time.
      const same = new Map<string, EditorWord>(placed.map((w) => [`${w.charStart}|${w.surface}`, w]));
      const next: EditorWord[] = data.pieces.map((p) => same.get(`${p.charStart}|${p.surface}`) ?? fromPiece(p));
      const kept = new Set(next.map((w) => w.key));
      const lost = words.filter((w) => !kept.has(w.key) && (pieceKind(w) !== 'plain' || w.startMs !== null));
      if (lost.length && !confirm(`${lost.map((w) => w.surface).join(', ')} — bu bo‘laklar yangi bo‘linishda yo‘q va o‘chadi. Davom etasizmi?`)) return;
      onChange(next);
      const unknown = data.pieces.filter((p) => p.kind === 'unknown').length;
      onNotice(unknown ? `${data.pieces.length} ta bo‘lak. ${unknown} tasi lug‘atda topilmadi — bog‘lang, yangi so‘z qiling yoki izoh yozing.` : `${data.pieces.length} ta bo‘lak, hammasi lug‘at yoki izoh bilan.`);
    } catch (e) { onNotice(errorMessage(e, 'Ajratib bo‘lmadi.'), 'err'); } finally { setSplitting(false); }
  };

  // ── Tap timing
  const startTapping = () => {
    if (!placed.length) { onNotice('Avval gapni bo‘laklarga ajrating.', 'err'); return; }
    setTaps([]);
    preview.current?.rate(speed);
    preview.current?.seek(Math.max(0, line.startMs - 700));
  };
  const finishTapping = (all: number[], endTap: number | null) => {
    const times = timesFromTaps(all, placed.length, line, endTap);
    const byKey = new Map(placed.slice(0, times.length).map((w, i) => [w.key, times[i]]));
    onChange(words.map((w) => (byKey.has(w.key) ? { ...w, ...byKey.get(w.key)! } : w)));
    setTaps(null);
    preview.current?.pause();
    preview.current?.rate(1);
    onNotice(`${times.length} ta bo‘lak vaqti belgilandi. ▶ bilan har birini eshitib tekshiring.`);
  };
  const tap = () => {
    const current = tapsRef.current;
    if (!current) return;
    const t = preview.current?.currentMs() ?? now;
    if (current.length < placed.length) setTaps([...current, t]);
    else finishTapping(current, t);
  };
  useEffect(() => {
    if (taps === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') { e.preventDefault(); tap(); }
      if (e.key === 'Escape') { setTaps(null); preview.current?.pause(); preview.current?.rate(1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps -- rebinds with the latest taps

  const addPiece = () => {
    const surface = adding.trim();
    if (!surface) return;
    const at = freeSpot(jp, words, surface);
    if (at === null) { onNotice(`«${surface}» gapda yo‘q yoki allaqachon bo‘lak.`, 'err'); return; }
    onChange([...words, blankPiece(surface, at)]);
    setAdding('');
  };

  const total = Math.max(1, line.endMs - line.startMs);
  const timedCount = placed.filter((w) => w.startMs !== null).length;

  return (
    <div className="mt-3 rounded-2xl border border-border bg-background/40 p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-extrabold text-text-primary">So‘zlar va vaqt</h3>
        <span className="text-xs text-text-muted">{placed.length} bo‘lak · {timedCount} tasi vaqtli</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" disabled={splitting || !jp.trim()} onClick={() => void autoSplit()} className="btn-ghost flex items-center gap-1 px-3 py-1.5 text-xs">
            {splitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} Avtomatik ajratish
          </button>
          <select className="input-field w-20 py-1 text-xs" aria-label="Belgilash tezligi" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            {SPEEDS.map((s) => <option key={s} value={s}>{s}x</option>)}
          </select>
          <button type="button" disabled={!placed.length || taps !== null} onClick={startTapping} className="btn-primary flex items-center gap-1 px-3 py-1.5 text-xs disabled:opacity-50"><Timer className="h-3.5 w-3.5" /> Vaqtni belgilash</button>
        </div>
      </div>

      {/* The line as pieces, with their place on the line's time bar. */}
      <div className="flex flex-wrap gap-1" lang="ja">
        {placed.map((w) => {
          const kind = pieceKind(w);
          const live = w.startMs !== null && w.endMs !== null && now >= w.startMs && now < w.endMs;
          return <span key={w.key} title={KIND_LABEL[kind]} className={cn('rounded-md border px-1.5 py-0.5 text-base font-bold', KIND_STYLE[kind], live && 'ring-2 ring-primary')}>{w.surface}</span>;
        })}
        {!placed.length && <span className="text-xs text-text-muted">Bo‘lak yo‘q. «Avtomatik ajratish»ni bosing yoki pastda qo‘lda qo‘shing.</span>}
      </div>
      {timedCount > 0 && (
        <div className="relative mt-2 h-4 overflow-hidden rounded bg-border/40" aria-label="Bo‘laklar vaqt chizig‘i">
          {placed.filter((w) => w.startMs !== null && w.endMs !== null).map((w) => (
            <span key={w.key} title={`${w.surface} ${formatMs(w.startMs!)}–${formatMs(w.endMs!)}`} className={cn('absolute top-0.5 h-3 rounded-sm', KIND_STYLE[pieceKind(w)].split(' ')[0], 'border border-primary/40')}
              style={{ left: `${((w.startMs! - line.startMs) / total) * 100}%`, width: `${Math.max(0.8, ((w.endMs! - w.startMs!) / total) * 100)}%` }} />
          ))}
          {now >= line.startMs && now <= line.endMs && <span className="absolute top-0 h-4 w-0.5 bg-danger" style={{ left: `${((now - line.startMs) / total) * 100}%` }} />}
        </div>
      )}

      {taps !== null && (
        <div className="mt-3 rounded-xl border-2 border-primary bg-primary/5 p-3 text-center">
          <p className="text-xs text-text-muted">Video {speed}x tezlikda qo‘yildi. Har bir bo‘lak <b>aytila boshlaganda</b> bosing (yoki Probel). Oxirgisidan keyin gap tugaganda yana bir marta bosing.</p>
          <button type="button" onClick={tap} className="btn-primary mx-auto mt-2 block min-w-56 px-6 py-3 text-lg" lang="ja">
            {taps.length < placed.length ? `▶ ${placed[taps.length].surface}` : '■ Gap tugadi'}
          </button>
          <p className="mt-1 text-xs text-text-muted">{taps.length} / {placed.length} · <button type="button" className="text-primary hover:underline" onClick={() => finishTapping(taps, null)}>Shu yerda tugatish</button> · <button type="button" className="hover:underline" onClick={() => { setTaps(null); preview.current?.pause(); preview.current?.rate(1); }}>Bekor (Esc)</button></p>
        </div>
      )}

      <div className="mt-3 space-y-1.5">
        {placed.map((w, i) => {
          const kind = pieceKind(w);
          const open = panel?.key === w.key ? panel.mode : null;
          return (
            <div key={w.key} className="rounded-xl border border-border bg-surface p-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-5 text-center text-[11px] font-black text-text-muted">{i + 1}</span>
                <b className="min-w-12 text-lg" lang="ja">{w.surface}</b>
                <span className="flex items-center gap-1 font-mono text-[11px]">
                  <button type="button" aria-label={`«${w.surface}»ni eshitish`} disabled={w.startMs === null} onClick={() => preview.current?.playSpan(w.startMs!, w.endMs!)} className="rounded-md bg-primary/10 p-1 text-primary disabled:opacity-30"><Play className="h-3 w-3" /></button>
                  <input className="input-field w-16 px-1.5 py-0.5 text-[11px]" aria-label="So‘z boshlanishi" placeholder="—" defaultValue={w.startMs !== null ? formatMs(w.startMs) : ''} key={`s${w.key}${w.startMs}`}
                    onBlur={(e) => { const v = e.target.value.trim() ? parseTime(e.target.value) : null; if (v === null && e.target.value.trim()) return; patch(w.key, v === null ? { startMs: null, endMs: null } : { startMs: v, endMs: Math.max(v + 1, w.endMs ?? v + 400) }); }} />
                  –
                  <input className="input-field w-16 px-1.5 py-0.5 text-[11px]" aria-label="So‘z tugashi" placeholder="—" defaultValue={w.endMs !== null ? formatMs(w.endMs) : ''} key={`e${w.key}${w.endMs}`}
                    onBlur={(e) => { const v = parseTime(e.target.value); if (v !== null && w.startMs !== null) patch(w.key, { endMs: v }); }} />
                  <button type="button" title="Boshini hozirgi vaqtga qo‘yish" onClick={() => { const t = Math.round(preview.current?.currentMs() ?? now); patch(w.key, { startMs: t, endMs: Math.max(t + 1, w.endMs ?? t + 400) }); }} className="px-1 text-primary hover:underline">← hozir</button>
                </span>
                <span className={cn('rounded-md border px-1.5 py-0.5 text-[11px] font-bold', KIND_STYLE[kind])}>{KIND_LABEL[kind]}</span>
                <span className="min-w-0 flex-1 truncate text-xs text-text-secondary">
                  {kind === 'word' && <>{w.label}{w.guess && <b className="ml-1 text-[#9A6A12]">· o‘qilishi bo‘yicha topildi, tekshiring</b>}</>}
                  {kind === 'pending' && <>{w.label} · <Link href="/admin/shorts/words" className="font-bold text-[#9A6A12] hover:underline">kartani to‘ldirish</Link></>}
                </span>
                <span className="flex items-center gap-0.5">
                  <button type="button" title="Lug‘atdan bog‘lash" onClick={() => setPanel(open === 'search' ? null : { key: w.key, mode: 'search' })} className="rounded-lg p-1.5 text-text-muted hover:bg-primary/10 hover:text-primary"><Search className="h-3.5 w-3.5" /></button>
                  <button type="button" title="Yangi so‘z (lug‘atda yo‘q)" onClick={() => setPanel(open === 'new' ? null : { key: w.key, mode: 'new' })} className="rounded-lg p-1.5 text-text-muted hover:bg-[#FBEBCB] hover:text-[#9A6A12]"><BookOpen className="h-3.5 w-3.5" /></button>
                  {(kind === 'word' || kind === 'pending') && <button type="button" title="Kartadan ajratish (izoh yoki faqat vaqt qoladi)" onClick={() => patch(w.key, { wordId: null, candidateId: null, label: '', pending: false, guess: false })} className="rounded-lg p-1.5 text-text-muted hover:bg-border/60"><Unlink className="h-3.5 w-3.5" /></button>}
                  <button type="button" aria-label="Bo‘lakni o‘chirish" onClick={() => remove(w.key)} className="rounded-lg p-1.5 text-text-muted hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                </span>
              </div>
              <div className="mt-1.5 grid gap-1.5 pl-7 sm:grid-cols-2">
                {kind === 'word' || kind === 'pending'
                  ? <input className="input-field py-1 text-xs" aria-label="Shakl izohi" value={w.formNote} onChange={(e) => patch(w.key, { formNote: e.target.value })} placeholder="Shakl izohi (ixtiyoriy): て-shakl" />
                  : <input className="input-field py-1 text-xs sm:col-span-2" aria-label="Izoh" value={w.note} onChange={(e) => patch(w.key, { note: e.target.value })} placeholder="Izoh (bosilganda ko‘rinadi): ism — gapiruvchining ismi; yoki yuklama ma’nosi. Bo‘sh qolsa, bosilmaydi" />}
              </div>
              {open === 'search' && <SearchPanel initial={w.surface} onClose={() => setPanel(null)}
                onPick={(hit) => { patch(w.key, { wordId: hit.id, candidateId: null, pending: false, guess: false, label: `${hit.japaneseWord}${hit.hiragana && hit.hiragana !== hit.japaneseWord ? ` (${hit.hiragana})` : ''} — ${hit.meaning}` }); setPanel(null); }} />}
              {open === 'new' && <NewWordPanel surface={w.surface} shortId={shortId} onClose={() => setPanel(null)}
                onDone={(q) => {
                  patch(w.key, q.kind === 'WORD' ? { wordId: q.id, candidateId: null, pending: false, label: q.label, guess: false } : { wordId: null, candidateId: q.id, pending: true, label: q.label, guess: false });
                  setPanel(null);
                  onNotice(q.kind === 'WORD' ? `«${q.label}» lug‘atda bor ekan — shunga bog‘landi.` : q.existed ? `«${q.label}» allaqachon tasdiq kutyapti — shunga bog‘landi.` : `«${q.label}» yangi so‘z sifatida qo‘shildi. Kartasini «Yangi so‘zlar»da to‘ldirib tasdiqlang.`);
                }} />}
            </div>
          );
        })}
      </div>

      {missing.length > 0 && (
        <p className="mt-2 rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">
          Matn o‘zgargan, bu bo‘laklar endi gapda yo‘q: {missing.map((w) => `«${w.surface}»`).join(', ')}.{' '}
          <button type="button" className="font-bold underline" onClick={() => onChange(words.filter((w) => !missing.includes(w)))}>Olib tashlash</button>
        </p>
      )}

      <div className="mt-2 flex gap-2">
        <input className="input-field flex-1 py-1 text-sm" lang="ja" value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addPiece(); }} placeholder="Qo‘lda bo‘lak qo‘shish: gapdagi yozuvi, masalan 名前" />
        <button type="button" onClick={addPiece} className="btn-ghost flex items-center gap-1 px-3 text-xs"><Plus className="h-3.5 w-3.5" /> Bo‘lak</button>
        <button type="button" onClick={() => preview.current?.pause()} title="Videoni to‘xtatish" className="btn-ghost px-2 text-xs"><Pause className="h-3.5 w-3.5" /></button>
      </div>
    </div>
  );
}
