'use client';

/**
 * Video Shorts — studio. One page for a new video and for editing:
 *  1. YouTube link (checked: embeddable? title, channel) or our R2 folder;
 *  2. lines: import .srt/.vtt or add them while the video plays
 *     ("Yangi gap shu yerdan" stamps the current time);
 *  3. furigana inline — 温[あたた]めて — and dictionary words per line;
 *  4. one practice question; save as a draft, then publish.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Check, Clock, Eye, FileUp, Link2, Loader2, Play, Plus, Save, Search, Trash2, X } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { formatMs, kanaFromMarked, lineKey, locate, parseMarked, parseSubtitles, parseTime, toMarked, type EditorLine, type FuriganaSegment } from '@/lib/shortsAdmin';
import { ShortPreview, type PreviewHandle } from './preview';

type Provider = 'YOUTUBE' | 'R2';
type Format = 'VERTICAL' | 'WIDE';
type Playback = { kind: 'youtube'; videoId: string; start: number | null; end: number | null } | { kind: 'hls'; url: string } | null;
interface Loaded {
  id: string; provider: Provider; format: Format; title: string; jlptLevel: string | null; topic: string | null; durationSec: number;
  channelName: string | null; thumbnailUrl: string | null; externalId: string; startSec: number | null; endSec: number | null;
  status: 'DRAFT' | 'PUBLISHED' | 'BROKEN'; brokenReason: string | null; playback: Playback;
  lines: { startMs: number; endMs: number; jp: string; kana: string; romaji: string | null; uz: string; furigana: FuriganaSegment[] | null; shadowing: boolean;
    words: { surface: string; charStart: number; charEnd: number; word: { id: string; japaneseWord: string; meaning: string } }[] }[];
  question: { prompt: string; choices: string[]; correctIdx: number } | null;
}
type Check = { ok: true; title: string; channelName: string | null; thumbnailUrl: string | null; videoId: string } | { ok: false; message: string; videoId?: string };
type WordHit = { id: string; japaneseWord: string; hiragana: string | null; meaning: string };

const LEVELS = ['', 'N5', 'N4', 'N3', 'N2', 'N1'];

function youtubeIdFrom(source: string): string | null {
  const s = source.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = /(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live|v)\/)([\w-]{11})/.exec(s);
  return m ? m[1] : null;
}

function WordLinker({ line, onAdd }: { line: EditorLine; onAdd: (w: { wordId: string; surface: string; label: string }) => void }) {
  const [surface, setSurface] = useState('');
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<WordHit[]>([]);
  const [busy, setBusy] = useState(false);
  const search = async () => {
    const q = (query || surface).trim();
    if (!q) return;
    setBusy(true);
    try {
      const { data } = await api.get<{ data: WordHit[] }>('/words', { params: { search: q, limit: 6 } });
      setHits(data.data);
    } catch { setHits([]); } finally { setBusy(false); }
  };
  const jp = parseMarked(line.marked).jp;
  const found = surface ? locate(jp, surface) : null;
  return (
    <div className="mt-2 rounded-xl border border-border bg-background/60 p-3">
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input className="input-field text-sm" placeholder="Gapdagi shakl: 温めて" value={surface} onChange={(e) => setSurface(e.target.value)} />
        <input className="input-field text-sm" placeholder="Lugʻatdan qidirish: 温める" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void search(); }} />
        <button type="button" onClick={() => void search()} className="btn-ghost flex items-center justify-center gap-1 px-3 text-xs">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />} Qidirish</button>
      </div>
      {surface && !found && <p className="mt-1 text-xs text-danger">«{surface}» bu gapda topilmadi.</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {hits.map((w) => (
          <button key={w.id} type="button" disabled={!found} onClick={() => { onAdd({ wordId: w.id, surface, label: `${w.japaneseWord} — ${w.meaning}` }); setSurface(''); setQuery(''); setHits([]); }}
            className="rounded-lg border border-border px-2.5 py-1.5 text-left text-xs hover:border-primary disabled:opacity-40">
            <b>{w.japaneseWord}</b> {w.hiragana && w.hiragana !== w.japaneseWord ? `(${w.hiragana}) ` : ''}— {w.meaning}
          </button>
        ))}
        {!busy && hits.length === 0 && (query || surface) ? <span className="text-xs text-text-muted">Natija yoʻq boʻlsa, avval soʻzni «Soʻzlar bazasi»ga qoʻshing.</span> : null}
      </div>
    </div>
  );
}

export default function ShortStudioPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const isNew = params.id === 'new';
  const preview = useRef<PreviewHandle>(null);

  const [loading, setLoading] = useState(!isNew);
  const [status, setStatus] = useState<Loaded['status']>('DRAFT');
  const [brokenReason, setBrokenReason] = useState<string | null>(null);
  const [savedPlayback, setSavedPlayback] = useState<Playback>(null);
  const [provider, setProvider] = useState<Provider>('YOUTUBE');
  const [source, setSource] = useState('');
  const [format, setFormat] = useState<Format>('VERTICAL');
  const [title, setTitle] = useState('');
  const [level, setLevel] = useState('N5');
  const [topic, setTopic] = useState('');
  const [startSec, setStartSec] = useState('');
  const [endSec, setEndSec] = useState('');
  const [duration, setDuration] = useState(0);
  const [channelName, setChannelName] = useState<string | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [lines, setLines] = useState<EditorLine[]>([]);
  const [linking, setLinking] = useState<string | null>(null);
  const [question, setQuestion] = useState<{ prompt: string; choices: string[]; correctIdx: number } | null>(null);
  const [check, setCheck] = useState<Check | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [now, setNow] = useState(0);

  // ── Load
  useEffect(() => {
    if (isNew) return;
    let alive = true;
    api.get<Loaded>(`/admin/shorts/${params.id}`).then(({ data }) => {
      if (!alive) return;
      setStatus(data.status); setBrokenReason(data.brokenReason); setSavedPlayback(data.playback);
      setProvider(data.provider); setSource(data.externalId); setFormat(data.format); setTitle(data.title);
      setLevel(data.jlptLevel ?? ''); setTopic(data.topic ?? ''); setStartSec(data.startSec?.toString() ?? ''); setEndSec(data.endSec?.toString() ?? '');
      setDuration(data.durationSec); setChannelName(data.channelName); setThumbnailUrl(data.thumbnailUrl); setQuestion(data.question);
      setLines(data.lines.map((l) => ({
        key: lineKey(), startMs: l.startMs, endMs: l.endMs, marked: toMarked(l.jp, l.furigana), kana: l.kana, romaji: l.romaji ?? '', uz: l.uz, shadowing: l.shadowing,
        words: l.words.map((w) => ({ wordId: w.word.id, surface: w.surface, charStart: w.charStart, charEnd: w.charEnd, label: `${w.word.japaneseWord} — ${w.word.meaning}` })),
      })));
    }).catch((e) => setMsg({ tone: 'err', text: errorMessage(e, 'Video ochilmadi.') })).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [isNew, params.id]);

  // ── Preview source: YouTube works before saving; R2 only after (needs the server base).
  const playback: Playback = useMemo(() => {
    if (provider === 'YOUTUBE') {
      const id = youtubeIdFrom(source);
      return id ? { kind: 'youtube', videoId: id, start: startSec ? Number(startSec) : null, end: endSec ? Number(endSec) : null } : null;
    }
    return savedPlayback?.kind === 'hls' ? savedPlayback : null;
  }, [provider, source, startSec, endSec, savedPlayback]);

  const runCheck = async () => {
    setChecking(true); setCheck(null);
    try {
      const { data } = await api.post<Check & { reason?: string }>('/admin/shorts/youtube-check', { source });
      setCheck(data);
      if (data.ok) { setChannelName(data.channelName); setThumbnailUrl(data.thumbnailUrl); if (!title) setTitle(data.title); }
    } catch (e) { setCheck({ ok: false, message: errorMessage(e, 'Tekshirib boʻlmadi.') }); } finally { setChecking(false); }
  };

  // ── Lines
  const update = (key: string, patch: Partial<EditorLine>) => setLines((all) => all.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const remove = (key: string) => setLines((all) => all.filter((l) => l.key !== key));
  const addAtNow = () => {
    const t = Math.round(preview.current?.currentMs() ?? now);
    setLines((all) => {
      const sorted = [...all].sort((a, b) => a.startMs - b.startMs);
      const last = sorted[sorted.length - 1];
      if (last && last.endMs > t) sorted[sorted.length - 1] = { ...last, endMs: Math.max(last.startMs + 300, t) };
      return [...sorted,{ key: lineKey(), startMs: t, endMs: t + 2500, marked: '', kana: '', romaji: '', uz: '', shadowing: true, words: [] }];
    });
  };
  const importFile = async (file: File) => {
    const parsed = parseSubtitles(await file.text());
    if (!parsed.length) { setMsg({ tone: 'err', text: 'Faylda subtitr topilmadi (.srt yoki .vtt kerak).' }); return; }
    if (lines.length && !confirm(`${parsed.length} ta gap import qilinadi va hozirgi ${lines.length} ta gap almashtiriladi. Davom etasizmi?`)) return;
    setLines(parsed);
    setMsg({ tone: 'ok', text: `${parsed.length} ta gap import qilindi. Endi har biriga kana, tarjima va furigana qoʻshing.` });
  };

  // ── Save / publish
  const payload = () => {
    const problems: string[] = [];
    const out = [...lines].sort((a, b) => a.startMs - b.startMs).map((l, i) => {
      const { jp, furigana } = parseMarked(l.marked);
      const kana = l.kana.trim() || kanaFromMarked(l.marked);
      if (!jp) problems.push(`${i + 1}-gap: yaponcha matn boʻsh.`);
      if (!kana) problems.push(`${i + 1}-gap: kana (oʻqilishi) yozilmagan.`);
      if (!l.uz.trim()) problems.push(`${i + 1}-gap: tarjima yozilmagan.`);
      const words = l.words.flatMap((w) => {
        const at = locate(jp, w.surface);
        if (!at) { problems.push(`${i + 1}-gap: «${w.surface}» soʻzi matnda qolmagan.`); return []; }
        return [{ wordId: w.wordId, surface: w.surface, ...at }];
      });
      return { startMs: l.startMs, endMs: l.endMs, jp, kana, romaji: l.romaji.trim() || null, uz: l.uz.trim(), furigana, shadowing: l.shadowing, words };
    });
    return {
      problems,
      body: {
        provider, source: source.trim(), format, title: title.trim(), jlptLevel: level || null, topic: topic.trim() || null,
        startSec: startSec ? Number(startSec) : null, endSec: endSec ? Number(endSec) : null, durationSec: Math.round(duration),
        channelName, thumbnailUrl, lines: out, question: question && question.prompt.trim() ? question : null,
      },
    };
  };

  const save = async (andPublish = false) => {
    const { problems, body } = payload();
    if (problems.length) { setMsg({ tone: 'err', text: problems.slice(0, 4).join(' ') }); return; }
    setSaving(true); setMsg(null);
    try {
      const { data } = isNew ? await api.post<{ id: string }>('/admin/shorts', body) : await api.put<{ id: string }>(`/admin/shorts/${params.id}`, body);
      const id = data.id ?? params.id;
      if (andPublish) { await api.post(`/admin/shorts/${id}/publish`); setStatus('PUBLISHED'); }
      setMsg({ tone: 'ok', text: andPublish ? 'Saqlandi va chop etildi — ilovada koʻrinadi.' : 'Qoralama saqlandi.' });
      if (isNew) router.replace(`/admin/shorts/${id}`);
    } catch (e) {
      setMsg({ tone: 'err', text: errorMessage(e, 'Saqlab boʻlmadi.') });
    } finally { setSaving(false); }
  };

  const activeIndex = useMemo(() => {
    const sorted = [...lines].sort((a, b) => a.startMs - b.startMs);
    let found = -1;
    sorted.forEach((l, i) => { if (l.startMs <= now) found = i; });
    return found >= 0 ? sorted[found].key : null;
  }, [lines, now]);
  const onTime = useCallback((ms: number) => setNow(ms), []);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  return (
    <div className="animate-fade-in pb-24">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Link href="/admin/shorts" className="btn-ghost flex items-center gap-1 px-3 py-1.5 text-xs"><ArrowLeft className="h-4 w-4" /> Roʻyxat</Link>
        <h1 className="flex-1 text-2xl font-extrabold text-text-primary">{isNew ? 'Yangi video' : title || 'Video'}</h1>
        <span className={cn('rounded-lg px-2.5 py-1 text-xs font-bold', status === 'PUBLISHED' ? 'bg-success/15 text-success' : status === 'BROKEN' ? 'bg-danger/15 text-danger' : 'bg-border/60 text-text-secondary')}>
          {status === 'PUBLISHED' ? 'Chop etilgan' : status === 'BROKEN' ? 'Buzilgan' : 'Qoralama'}
        </span>
      </div>
      {brokenReason && status === 'BROKEN' && <div className="mb-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">Video yashirilgan: {brokenReason.replace(/^AUTO:/, '')}. Havolani tekshirib, qayta chop eting.</div>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
        {/* ── Left: source + preview */}
        <div className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <div className="card-glass space-y-3 p-4">
            <div className="flex gap-2">
              {(['YOUTUBE', 'R2'] as const).map((p) => (
                <button key={p} type="button" onClick={() => { setProvider(p); setCheck(null); }} className={cn('flex-1 rounded-xl border px-3 py-2 text-sm font-bold', provider === p ? 'border-primary bg-primary/10 text-primary' : 'border-border text-text-secondary')}>
                  {p === 'YOUTUBE' ? 'YouTube havola' : 'Oʻz videomiz (R2)'}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input className="input-field flex-1 text-sm" value={source} onChange={(e) => { setSource(e.target.value); setCheck(null); }}
                placeholder={provider === 'YOUTUBE' ? 'https://youtube.com/shorts/…' : 'shorts/konbini-01'} />
              {provider === 'YOUTUBE' && <button type="button" disabled={!source || checking} onClick={() => void runCheck()} className="btn-ghost flex items-center gap-1 px-3 text-xs">{checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />} Tekshirish</button>}
            </div>
            {check && (check.ok
              ? <p className="flex items-center gap-1 text-xs text-success"><Check className="h-3.5 w-3.5" /> Qoʻyish mumkin: «{check.title}» — {check.channelName}</p>
              : <p className="flex items-center gap-1 text-xs text-danger"><X className="h-3.5 w-3.5" /> {check.message}</p>)}
            {provider === 'R2' && <p className="text-xs text-text-muted">R2 papkasida <code>index.m3u8</code> boʻlishi kerak (ffmpeg bilan HLS). Koʻrish saqlangandan keyin ochiladi.</p>}

            <div className="mx-auto overflow-hidden rounded-xl bg-black" style={{ width: format === 'VERTICAL' ? 230 : '100%', aspectRatio: format === 'VERTICAL' ? '9 / 16' : '16 / 9' }}>
              {playback ? <ShortPreview ref={preview} playback={playback} onTime={onTime} onDuration={(s) => setDuration((d) => d || Math.round(s))} />
                : <div className="flex h-full items-center justify-center p-4 text-center text-xs text-text-muted">Havola kiritilgach, video shu yerda chiqadi</div>}
            </div>
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {formatMs(now)}</span>
              <span>Davomiyligi: {duration ? `${duration} s` : 'nomaʼlum'}</span>
            </div>
          </div>

          <div className="card-glass grid grid-cols-2 gap-3 p-4">
            <label className="col-span-2 text-xs font-bold text-text-secondary">Sarlavha (oʻzbekcha)
              <input className="input-field mt-1 text-sm" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Konbini qayerda?" />
            </label>
            <label className="text-xs font-bold text-text-secondary">Format
              <select className="input-field mt-1 text-sm" value={format} onChange={(e) => setFormat(e.target.value as Format)}>
                <option value="VERTICAL">Short (9:16)</option><option value="WIDE">Uzun (16:9)</option>
              </select>
            </label>
            <label className="text-xs font-bold text-text-secondary">Daraja
              <select className="input-field mt-1 text-sm" value={level} onChange={(e) => setLevel(e.target.value)}>
                {LEVELS.map((l) => <option key={l} value={l}>{l || '—'}</option>)}
              </select>
            </label>
            <label className="col-span-2 text-xs font-bold text-text-secondary">Mavzu
              <input className="input-field mt-1 text-sm" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Konbini, Sayohat…" />
            </label>
            {provider === 'YOUTUBE' && <>
              <label className="text-xs font-bold text-text-secondary">Boshlanishi (s)
                <input className="input-field mt-1 text-sm" inputMode="numeric" value={startSec} onChange={(e) => setStartSec(e.target.value.replace(/\D/g, ''))} placeholder="butun video" />
              </label>
              <label className="text-xs font-bold text-text-secondary">Tugashi (s)
                <input className="input-field mt-1 text-sm" inputMode="numeric" value={endSec} onChange={(e) => setEndSec(e.target.value.replace(/\D/g, ''))} placeholder="oxirigacha" />
              </label>
              <p className="col-span-2 text-[11px] text-text-muted">Uzun videoning bir boʻlagini short qilish uchun. Gaplar vaqti — videoning oʻz vaqti boʻyicha.</p>
            </>}
          </div>
        </div>

        {/* ── Right: lines */}
        <div className="space-y-4">
          <div className="card-glass p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="flex-1 text-lg font-extrabold text-text-primary">Gaplar ({lines.length})</h2>
              <label className="btn-ghost flex cursor-pointer items-center gap-1 px-3 py-1.5 text-xs">
                <FileUp className="h-3.5 w-3.5" /> .srt / .vtt import
                <input type="file" accept=".srt,.vtt,text/vtt" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ''; }} />
              </label>
              <button type="button" disabled={!playback} onClick={addAtNow} className="btn-primary flex items-center gap-1 px-3 py-1.5 text-xs disabled:opacity-50"><Plus className="h-3.5 w-3.5" /> Yangi gap shu yerdan</button>
            </div>
            <p className="mb-3 text-xs text-text-muted">
              Furigana: kanjidan keyin qavsda oʻqilishi — <code>温[あたた]めてください</code>. Kana boʻsh qolsa, furiganadan avtomatik olinadi.
            </p>

            {lines.length === 0 && <div className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-text-muted">Subtitr faylini import qiling yoki videoni qoʻyib, «Yangi gap shu yerdan» tugmasini bosing.</div>}

            <div className="space-y-3">
              {[...lines].sort((a, b) => a.startMs - b.startMs).map((l, i) => {
                const { jp, furigana } = parseMarked(l.marked);
                return (
                  <div key={l.key} className={cn('rounded-2xl border p-3 transition-colors', activeIndex === l.key ? 'border-primary bg-primary/5' : 'border-border')}>
                    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="w-6 font-black text-text-muted">{i + 1}</span>
                      <button type="button" aria-label="Shu gapdan qoʻyish" onClick={() => preview.current?.seek(l.startMs)} className="rounded-lg bg-primary/10 p-1.5 text-primary"><Play className="h-3.5 w-3.5" /></button>
                      <input className="input-field w-20 py-1 text-xs" defaultValue={formatMs(l.startMs)} key={`s${l.startMs}`} onBlur={(e) => { const v = parseTime(e.target.value); if (v !== null) update(l.key, { startMs: v }); }} />
                      <button type="button" onClick={() => update(l.key, { startMs: Math.round(preview.current?.currentMs() ?? now) })} className="text-primary hover:underline">← hozir</button>
                      <span className="text-text-muted">→</span>
                      <input className="input-field w-20 py-1 text-xs" defaultValue={formatMs(l.endMs)} key={`e${l.endMs}`} onBlur={(e) => { const v = parseTime(e.target.value); if (v !== null) update(l.key, { endMs: v }); }} />
                      <button type="button" onClick={() => update(l.key, { endMs: Math.round(preview.current?.currentMs() ?? now) })} className="text-primary hover:underline">← hozir</button>
                      <label className="ml-auto flex items-center gap-1 text-text-muted"><input type="checkbox" checked={l.shadowing} onChange={(e) => update(l.key, { shadowing: e.target.checked })} /> Gapirish mashqi</label>
                      <button type="button" aria-label="Gapni oʻchirish" onClick={() => remove(l.key)} className="rounded-lg p-1.5 text-text-muted hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input className="input-field text-base font-bold" lang="ja" value={l.marked} onChange={(e) => update(l.key, { marked: e.target.value })} placeholder="これ、温[あたた]めてください" />
                      <input className="input-field text-sm" lang="ja" value={l.kana} onChange={(e) => update(l.key, { kana: e.target.value })} placeholder={kanaFromMarked(l.marked) || 'kana: これ、あたためてください'} />
                      <input className="input-field text-sm" value={l.romaji} onChange={(e) => update(l.key, { romaji: e.target.value })} placeholder="romaji (ixtiyoriy)" />
                      <input className="input-field text-sm" value={l.uz} onChange={(e) => update(l.key, { uz: e.target.value })} placeholder="Tarjima: Buni isitib bering." />
                    </div>
                    {furigana && (
                      <p className="mt-2 text-lg" lang="ja">
                        {furigana.map((s, k) => (s.reading ? <ruby key={k}>{s.text}<rt className="text-[10px] text-primary">{s.reading}</rt></ruby> : <span key={k}>{s.text}</span>))}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {l.words.map((w, k) => (
                        <span key={k} className={cn('flex items-center gap-1 rounded-lg px-2 py-1 text-xs', locate(jp, w.surface) ? 'bg-primary/10 text-primary' : 'bg-danger/10 text-danger')}>
                          {w.surface} · {w.label}
                          <button type="button" aria-label="Soʻzni olib tashlash" onClick={() => update(l.key, { words: l.words.filter((_, j) => j !== k) })}><X className="h-3 w-3" /></button>
                        </span>
                      ))}
                      <button type="button" onClick={() => setLinking(linking === l.key ? null : l.key)} className="text-xs font-bold text-primary hover:underline">+ lugʻat soʻzi</button>
                    </div>
                    {linking === l.key && <WordLinker line={l} onAdd={(w) => update(l.key, { words: [...l.words, { ...w, charStart: 0, charEnd: 0 }] })} />}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card-glass p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-text-primary">Savol (ixtiyoriy)</h2>
              {question ? <button type="button" onClick={() => setQuestion(null)} className="text-xs text-text-muted hover:text-danger">Olib tashlash</button>
                : <button type="button" onClick={() => setQuestion({ prompt: '', choices: ['', '', ''], correctIdx: 0 })} className="btn-ghost px-3 py-1.5 text-xs">+ Savol qoʻshish</button>}
            </div>
            {question && (
              <div className="space-y-2">
                <input className="input-field text-sm" value={question.prompt} onChange={(e) => setQuestion({ ...question, prompt: e.target.value })} placeholder="«右» qaysi tomon?" />
                {question.choices.map((c, k) => (
                  <div key={k} className="flex items-center gap-2">
                    <input type="radio" name="correct" checked={question.correctIdx === k} onChange={() => setQuestion({ ...question, correctIdx: k })} aria-label={`${k + 1}-javob toʻgʻri`} />
                    <input className="input-field flex-1 text-sm" value={c} onChange={(e) => setQuestion({ ...question, choices: question.choices.map((x, j) => (j === k ? e.target.value : x)) })} placeholder={`${k + 1}-javob`} />
                  </div>
                ))}
                <p className="text-[11px] text-text-muted">Toʻgʻri javobni doira bilan belgilang.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {msg && <div className={cn('fixed bottom-20 left-1/2 z-30 max-w-xl -translate-x-1/2 rounded-xl px-4 py-3 text-sm shadow-lg', msg.tone === 'ok' ? 'bg-success text-white' : 'bg-danger text-white')}>{msg.text}</div>}
      <div className="fixed bottom-4 right-4 z-30 flex gap-2">
        <button type="button" disabled={saving} onClick={() => void save(false)} className="btn-ghost flex items-center gap-1.5 bg-surface px-4 py-2.5 text-sm shadow-lg"><Save className="h-4 w-4" /> Qoralama</button>
        <button type="button" disabled={saving || lines.length === 0} onClick={() => void save(true)} className="btn-primary flex items-center gap-1.5 px-4 py-2.5 text-sm shadow-lg disabled:opacity-50">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />} Saqlash va chop etish
        </button>
      </div>
    </div>
  );
}
