'use client';

/**
 * Darslar → video editor. One page for a new video and for editing:
 *  - Ma'lumot: YouTube link (checked: embeddable? title, channel), format, difficulty;
 *  - Subtitrlar: paste the YouTube transcript or import .srt/.vtt, then fix each
 *    line while the video plays ("← hozir" stamps the current time);
 *    furigana inline — 温[あたた]めて — and the pieces of each line with the
 *    moment each is said (pieces.tsx: split, tap timing, cards, notes);
 *  - So'zlar: every piece of the video: linked card, new word under review, note;
 *  - Savollar: up to 20 questions, each optionally tied to a line.
 * Saved as a draft; publishing needs every line translated and no word under review.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Check, CircleAlert, ClipboardPaste, Eye, FileUp, Link2, Loader2, Play, Plus, Save, Trash2, X } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  CATEGORY_LABEL, DIFFICULTY_LABEL, emptyLine, formatMs, kanaFromMarked, lineKey, parseMarked, parseSubtitles, parseTime, parseTranscript, pieceKind, placeWords, toMarked, youtubeIdFrom,
  type Difficulty, type EditorLine, type EditorQuestion, type FuriganaSegment,
} from '@/lib/shortsAdmin';
import { PiecesEditor } from './pieces';
import { ShortPreview, type PreviewHandle } from './preview';

type Format = 'VERTICAL' | 'WIDE';
type Status = 'DRAFT' | 'PUBLISHED' | 'BROKEN';
type Tab = 'info' | 'lines' | 'words' | 'questions';
interface LoadedWord {
  surface: string; charStart: number; charEnd: number; formNote: string | null; pending: boolean;
  startMs: number | null; endMs: number | null; note: string | null;
  word: { id: string; japaneseWord: string; meaning: string } | null;
  candidate: { id: string; japaneseWord: string; meaning: string; status: string } | null;
}
interface Loaded {
  id: string; format: Format; title: string; difficulty: Difficulty; topic: string | null; durationSec: number;
  channelName: string | null; thumbnailUrl: string | null; externalId: string; startSec: number | null; endSec: number | null;
  status: Status; brokenReason: string | null;
  lines: { startMs: number; endMs: number; jp: string; kana: string; romaji: string | null; uz: string; furigana: FuriganaSegment[] | null; grammar: string | null; shadowing: boolean; words: LoadedWord[] }[];
  questions: { prompt: string; choices: string[]; correctIdx: number; lineIdx: number | null }[];
}
type CheckResult = { ok: true; title: string; channelName: string | null; thumbnailUrl: string | null; videoId: string } | { ok: false; message: string; videoId?: string };

const sortLines = (lines: EditorLine[]) => [...lines].sort((a, b) => a.startMs - b.startMs);

function PasteTranscript({ onDone, onClose }: { onDone: (lines: EditorLine[]) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  const parsed = useMemo(() => parseTranscript(text), [text]);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Transkriptni joylash">
      <div className="card-glass w-full max-w-2xl bg-surface p-5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-text-primary">YouTube transkriptini joylash</h2>
          <button type="button" onClick={onClose} aria-label="Yopish" className="rounded-lg p-1.5 text-text-muted hover:bg-border/60"><X className="h-4 w-4" /></button>
        </div>
        <p className="mb-3 text-xs text-text-muted">YouTube’da video ostidagi «…ko‘proq» → «Transkriptni ko‘rsatish». Oynadagi matnni vaqtlari bilan belgilab nusxalang va shu yerga joylang. Har gap keyingisi boshlanguncha davom etadi.</p>
        <textarea className="input-field h-64 font-mono text-sm" lang="ja" value={text} onChange={(e) => setText(e.target.value)} placeholder={'0:04\nこれ、温めてください\n0:08\n袋はいりますか'} />
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs text-text-muted">{parsed.length ? `${parsed.length} ta gap topildi` : 'Vaqtli gap topilmadi'}</span>
          <button type="button" disabled={!parsed.length} onClick={() => onDone(parsed)} className="btn-primary px-4 py-2 text-sm disabled:opacity-50">Gaplarga aylantirish</button>
        </div>
      </div>
    </div>
  );
}

export default function VideoEditorPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const isNew = params.id === 'new';
  const preview = useRef<PreviewHandle>(null);

  const [tab, setTab] = useState<Tab>(isNew ? 'info' : 'lines');
  const [loading, setLoading] = useState(!isNew);
  const [status, setStatus] = useState<Status>('DRAFT');
  const [brokenReason, setBrokenReason] = useState<string | null>(null);
  const [source, setSource] = useState('');
  const [format, setFormat] = useState<Format>('VERTICAL');
  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('EASY');
  const [topic, setTopic] = useState('');
  const [startSec, setStartSec] = useState('');
  const [endSec, setEndSec] = useState('');
  const [duration, setDuration] = useState(0);
  const [channelName, setChannelName] = useState<string | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [lines, setLines] = useState<EditorLine[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [pasting, setPasting] = useState(false);
  const [questions, setQuestions] = useState<EditorQuestion[]>([]);
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [now, setNow] = useState(0);

  // ── Load
  useEffect(() => {
    if (isNew) return;
    let alive = true;
    api.get<Loaded>(`/admin/shorts/${params.id}`).then(({ data }) => {
      if (!alive) return;
      setStatus(data.status); setBrokenReason(data.brokenReason);
      setSource(`https://www.youtube.com/watch?v=${data.externalId}`); setFormat(data.format); setTitle(data.title);
      setDifficulty(data.difficulty); setTopic(data.topic ?? ''); setStartSec(data.startSec?.toString() ?? ''); setEndSec(data.endSec?.toString() ?? '');
      setDuration(data.durationSec); setChannelName(data.channelName); setThumbnailUrl(data.thumbnailUrl);
      setQuestions(data.questions.map((q) => ({ key: lineKey(), ...q })));
      setLines(data.lines.map((l) => ({
        key: lineKey(), startMs: l.startMs, endMs: l.endMs, marked: toMarked(l.jp, l.furigana), kana: l.kana, romaji: l.romaji ?? '', uz: l.uz, grammar: l.grammar ?? '', shadowing: l.shadowing,
        words: l.words.map((w) => ({
          key: lineKey(), wordId: w.word?.id ?? null, candidateId: w.word ? null : w.candidate?.id ?? null, surface: w.surface, charStart: w.charStart, formNote: w.formNote ?? '',
          startMs: w.startMs, endMs: w.endMs, note: w.note ?? '',
          label: w.word ? `${w.word.japaneseWord} — ${w.word.meaning}` : w.candidate ? `${w.candidate.japaneseWord} — ${w.candidate.meaning}` : '', pending: !w.word && Boolean(w.candidate),
        })),
      })));
    }).catch((e) => setMsg({ tone: 'err', text: errorMessage(e, 'Video ochilmadi.') })).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [isNew, params.id]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const videoId = youtubeIdFrom(source);
  const playback = useMemo(() => (videoId ? { videoId, start: startSec ? Number(startSec) : null, end: endSec ? Number(endSec) : null } : null), [videoId, startSec, endSec]);

  const runCheck = async () => {
    setChecking(true); setCheck(null);
    try {
      const { data } = await api.post<CheckResult>('/admin/shorts/youtube-check', { source });
      setCheck(data);
      if (data.ok) { setChannelName(data.channelName); setThumbnailUrl(data.thumbnailUrl); if (!title) setTitle(data.title); if (/\/shorts\//.test(source)) setFormat('VERTICAL'); }
    } catch (e) { setCheck({ ok: false, message: errorMessage(e, 'Tekshirib bo‘lmadi.') }); } finally { setChecking(false); }
  };

  // ── Lines
  const edit = <T,>(setter: (v: T) => void) => (v: T) => { setter(v); setDirty(true); };
  const update = (key: string, patch: Partial<EditorLine>) => { setLines((all) => all.map((l) => (l.key === key ? { ...l, ...patch } : l))); setDirty(true); };
  const remove = (key: string) => { setLines((all) => all.filter((l) => l.key !== key)); setDirty(true); };
  const currentMs = () => Math.round(preview.current?.currentMs() ?? now);
  const addAtNow = () => {
    const t = currentMs();
    setLines((all) => {
      const sorted = sortLines(all);
      const last = sorted[sorted.length - 1];
      if (last && last.endMs > t) sorted[sorted.length - 1] = { ...last, endMs: Math.max(last.startMs + 300, t) };
      const line = emptyLine(t, t + 2500);
      setOpen(line.key);
      return [...sorted, line];
    });
    setDirty(true);
  };
  const replaceLines = (parsed: EditorLine[], what: string) => {
    if (lines.length && !confirm(`${parsed.length} ta gap ${what} va hozirgi ${lines.length} ta gap almashtiriladi. Davom etasizmi?`)) return;
    setLines(parsed); setDirty(true); setTab('lines');
    setMsg({ tone: 'ok', text: `${parsed.length} ta gap qo‘shildi. Endi xatolarni tuzating, kana, furigana va tarjima qo‘shing (yoki Claude paketidan foydalaning).` });
  };
  const importFile = async (file: File) => {
    const parsed = parseSubtitles(await file.text());
    if (!parsed.length) { setMsg({ tone: 'err', text: 'Faylda subtitr topilmadi (.srt yoki .vtt kerak).' }); return; }
    replaceLines(parsed, 'fayldan olinadi');
  };

  // ── Questions
  const updateQ = (key: string, patch: Partial<EditorQuestion>) => { setQuestions((all) => all.map((q) => (q.key === key ? { ...q, ...patch } : q))); setDirty(true); };

  // ── Save / publish
  const sorted = useMemo(() => sortLines(lines), [lines]);
  const payload = () => {
    const problems: string[] = [];
    const out = sorted.map((l, i) => {
      const { jp, furigana } = parseMarked(l.marked);
      const kana = l.kana.trim() || kanaFromMarked(l.marked);
      if (!jp) problems.push(`${i + 1}-gap: yaponcha matn bo‘sh.`);
      if (!kana) problems.push(`${i + 1}-gap: kana (o‘qilishi) yozilmagan.`);
      const { placed, missing } = placeWords(jp, l.words);
      missing.forEach((w) => problems.push(`${i + 1}-gap: «${w.surface}» so‘zi matnda qolmagan.`));
      const words = placed.map((w) => {
        if (w.startMs !== null && w.endMs !== null && (w.startMs < l.startMs || w.endMs > l.endMs)) problems.push(`${i + 1}-gap: «${w.surface}» vaqti gap vaqtidan tashqarida — qayta belgilang.`);
        return {
          wordId: w.wordId, candidateId: w.candidateId, surface: w.surface, charStart: w.charStart, charEnd: w.charEnd, formNote: w.formNote.trim() || null,
          startMs: w.startMs, endMs: w.startMs === null ? null : w.endMs, note: w.note.trim() || null,
        };
      });
      return { startMs: l.startMs, endMs: l.endMs, jp, kana, romaji: l.romaji.trim() || null, uz: l.uz.trim(), furigana, grammar: l.grammar.trim() || null, shadowing: l.shadowing, words };
    });
    const qs = questions.filter((q) => q.prompt.trim()).map((q, i) => {
      const choices = q.choices.map((c) => c.trim()).filter(Boolean);
      if (choices.length < 2) problems.push(`${i + 1}-savol: kamida 2 ta javob kerak.`);
      if (!q.choices[q.correctIdx]?.trim()) problems.push(`${i + 1}-savol: to‘g‘ri javob bo‘sh.`);
      const correct = q.choices.slice(0, q.correctIdx).filter((c) => c.trim()).length;
      return { prompt: q.prompt.trim(), choices, correctIdx: correct, lineIdx: q.lineIdx };
    });
    return {
      problems,
      body: {
        provider: 'YOUTUBE', source: source.trim(), format, title: title.trim(), difficulty, topic: topic.trim() || null,
        startSec: startSec ? Number(startSec) : null, endSec: endSec ? Number(endSec) : null, durationSec: Math.round(duration),
        channelName, thumbnailUrl, lines: out, questions: qs,
      },
    };
  };

  const save = async (andPublish = false) => {
    const { problems, body } = payload();
    if (!body.title) problems.unshift('Sarlavha yozilmagan.');
    if (problems.length) { setMsg({ tone: 'err', text: problems.slice(0, 4).join(' ') }); return; }
    setSaving(true); setMsg(null);
    try {
      const { data } = isNew ? await api.post<{ id: string }>('/admin/shorts', body) : await api.put<{ id: string }>(`/admin/shorts/${params.id}`, body);
      const id = data.id ?? params.id;
      setDirty(false);
      if (andPublish) { await api.post(`/admin/shorts/${id}/publish`); setStatus('PUBLISHED'); }
      setMsg({ tone: 'ok', text: andPublish ? 'Saqlandi va nashr qilindi — ilovada ko‘rinadi.' : 'Qoralama saqlandi.' });
      if (isNew) router.replace(`/admin/shorts/${id}`);
    } catch (e) {
      setMsg({ tone: 'err', text: errorMessage(e, 'Saqlab bo‘lmadi.') });
    } finally { setSaving(false); }
  };

  const activeKey = useMemo(() => {
    let found: string | null = null;
    for (const l of sorted) if (l.startMs <= now) found = l.key;
    return found;
  }, [sorted, now]);
  const onTime = useCallback((ms: number) => setNow(ms), []);

  // ── Readiness (same rules the server applies on publish)
  const allWords = useMemo(() => sorted.flatMap((l, i) => placeWords(parseMarked(l.marked).jp, l.words).placed.map((w) => ({ ...w, line: i + 1 }))), [sorted]);
  const tappable = allWords.filter((w) => pieceKind(w) !== 'plain');
  const untranslated = sorted.filter((l) => !l.uz.trim()).length;
  const noKana = sorted.filter((l) => !(l.kana.trim() || kanaFromMarked(l.marked))).length;
  const pending = allWords.filter((w) => w.pending).length;
  const ready = [
    { ok: Boolean(videoId), text: 'YouTube havolasi' },
    { ok: sorted.length > 0, text: `Subtitr gaplari · ${sorted.length}` },
    { ok: noKana === 0, text: noKana ? `${noKana} ta gapda kana yo‘q` : 'Kana hammasida bor' },
    { ok: untranslated === 0, text: untranslated ? `${untranslated} ta gap tarjimasiz` : 'Hamma gap tarjima qilingan' },
    { ok: pending === 0, text: pending ? `${pending} ta so‘z tasdiq kutmoqda` : `So‘zlar · ${tappable.length}` },
    { ok: questions.some((q) => q.prompt.trim()), text: `Savollar · ${questions.filter((q) => q.prompt.trim()).length}`, soft: true },
  ];
  const canPublish = ready.every((r) => r.ok || r.soft);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  const TABS: { id: Tab; label: string }[] = [
    { id: 'info', label: 'Ma’lumot' }, { id: 'lines', label: `Subtitrlar · ${sorted.length}` },
    { id: 'words', label: `So‘zlar · ${tappable.length}` }, { id: 'questions', label: `Savollar · ${questions.length}` },
  ];

  return (
    <div className="animate-fade-in pb-24">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Link href="/admin/shorts" className="btn-ghost flex items-center gap-1 px-3 py-1.5 text-xs"><ArrowLeft className="h-4 w-4" /> Videolar</Link>
        <h1 className="min-w-0 flex-1 truncate text-2xl font-extrabold text-text-primary">{isNew ? 'Yangi video' : title || 'Video'}</h1>
        <span className={cn('rounded-lg px-2.5 py-1 text-xs font-bold', status === 'PUBLISHED' ? 'bg-success/15 text-success' : status === 'BROKEN' ? 'bg-danger/15 text-danger' : 'bg-border/60 text-text-secondary')}>
          {status === 'PUBLISHED' ? 'Nashr qilingan' : status === 'BROKEN' ? 'Buzilgan' : 'Qoralama'}
        </span>
      </div>
      {brokenReason && status === 'BROKEN' && <div className="mb-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">Video yashirilgan: {brokenReason.replace(/^AUTO:/, '')}. Havolani tekshirib, qayta nashr qiling.</div>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,380px)_1fr]">
        {/* ── Left: player + readiness */}
        <div className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <div className="card-glass space-y-3 p-4">
            <div className="mx-auto overflow-hidden rounded-xl bg-black" style={{ width: format === 'VERTICAL' ? 220 : '100%', aspectRatio: format === 'VERTICAL' ? '9 / 16' : '16 / 9' }}>
              {playback ? <ShortPreview ref={preview} playback={playback} onTime={onTime} onDuration={(s) => setDuration((d) => d || Math.round(s))} />
                : <div className="flex h-full items-center justify-center p-4 text-center text-xs text-text-muted">YouTube havolasi kiritilgach, video shu yerda chiqadi</div>}
            </div>
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span className="font-mono">{formatMs(now)}</span>
              <span>Davomiyligi: {duration ? `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, '0')}` : 'noma’lum'}</span>
            </div>
            {sorted.length > 0 && (
              <div className="relative h-6 overflow-hidden rounded-md bg-border/40" aria-label="Gaplar vaqt chizig‘i">
                {sorted.map((l) => {
                  const total = Math.max(duration * 1000, sorted[sorted.length - 1].endMs, 1);
                  return (
                    <button key={l.key} type="button" title={parseMarked(l.marked).jp} onClick={() => { preview.current?.seek(l.startMs); setOpen(l.key); setTab('lines'); }}
                      className={cn('absolute top-1 h-4 rounded-sm', l.key === activeKey ? 'bg-primary' : !l.uz.trim() ? 'bg-[#F0BC63]' : 'bg-primary/40')}
                      style={{ left: `${(l.startMs / total) * 100}%`, width: `${Math.max(0.4, ((l.endMs - l.startMs) / total) * 100)}%` }} />
                  );
                })}
              </div>
            )}
          </div>

          <div className="card-glass p-4">
            <h2 className="mb-2 text-sm font-extrabold text-text-primary">Nashrga tayyorlik</h2>
            <ul className="space-y-1.5">
              {ready.map((r) => (
                <li key={r.text} className={cn('flex items-center gap-2 text-sm', r.ok ? 'text-text-secondary' : r.soft ? 'text-text-muted' : 'text-[#9A6A12]')}>
                  {r.ok ? <Check className="h-4 w-4 text-success" /> : <CircleAlert className="h-4 w-4" />} {r.text}
                  {!r.ok && r.text.includes('tasdiq') && <Link href="/admin/shorts/words" className="ml-auto text-xs font-bold text-primary hover:underline">Ko‘rish</Link>}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ── Right: tabs */}
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap gap-1 rounded-xl border border-border bg-surface p-1" role="tablist">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                className={cn('flex-1 rounded-lg px-3 py-2 text-sm font-bold', tab === t.id ? 'bg-primary text-white' : 'text-text-secondary hover:bg-border/40')}>{t.label}</button>
            ))}
          </div>

          {tab === 'info' && (
            <div className="card-glass grid gap-3 p-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-text-secondary" htmlFor="yt-source">YouTube havolasi</label>
                <div className="mt-1 flex gap-2">
                  <input id="yt-source" className="input-field flex-1 text-sm" value={source} onChange={(e) => { edit(setSource)(e.target.value); setCheck(null); }} placeholder="https://youtube.com/shorts/…  yoki  https://youtu.be/…" />
                  <button type="button" disabled={!source || checking} onClick={() => void runCheck()} className="btn-ghost flex items-center gap-1 px-3 text-xs">{checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />} Tekshirish</button>
                </div>
                {check && (check.ok
                  ? <p className="mt-1 flex items-center gap-1 text-xs text-success"><Check className="h-3.5 w-3.5" /> Qo‘yish mumkin: «{check.title}» — {check.channelName}</p>
                  : <p className="mt-1 flex items-center gap-1 text-xs text-danger"><X className="h-3.5 w-3.5" /> {check.message}</p>)}
                {channelName && !check && <p className="mt-1 text-xs text-text-muted">Kanal: {channelName}</p>}
              </div>
              <label className="text-xs font-bold text-text-secondary sm:col-span-2">Sarlavha (o‘zbekcha)
                <input className="input-field mt-1 text-sm" value={title} onChange={(e) => edit(setTitle)(e.target.value)} placeholder="Konbinida qahva olish" />
              </label>
              <label className="text-xs font-bold text-text-secondary">Format
                <select className="input-field mt-1 text-sm" value={format} onChange={(e) => edit(setFormat)(e.target.value as Format)}>
                  <option value="VERTICAL">Short (9:16)</option><option value="WIDE">Video / podkast (16:9)</option>
                </select>
              </label>
              <label className="text-xs font-bold text-text-secondary">Qiyinlik
                <select className="input-field mt-1 text-sm" value={difficulty} onChange={(e) => edit(setDifficulty)(e.target.value as Difficulty)}>
                  {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((d) => <option key={d} value={d}>{DIFFICULTY_LABEL[d]}</option>)}
                </select>
              </label>
              <label className="text-xs font-bold text-text-secondary sm:col-span-2">Bo‘lim (ilovadagi tugmalar)
                <select className="input-field mt-1 text-sm" value={CATEGORY_LABEL[topic] ? topic : ''} onChange={(e) => edit(setTopic)(e.target.value)}>
                  <option value="">Bo‘limsiz (faqat «Hammasi»da)</option>
                  {Object.entries(CATEGORY_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="text-xs font-bold text-text-secondary">Boshlanishi (s)
                <input className="input-field mt-1 text-sm" inputMode="numeric" value={startSec} onChange={(e) => edit(setStartSec)(e.target.value.replace(/\D/g, ''))} placeholder="butun video" />
              </label>
              <label className="text-xs font-bold text-text-secondary">Tugashi (s)
                <input className="input-field mt-1 text-sm" inputMode="numeric" value={endSec} onChange={(e) => edit(setEndSec)(e.target.value.replace(/\D/g, ''))} placeholder="oxirigacha" />
              </label>
              <p className="text-[11px] text-text-muted sm:col-span-2">Uzun videoning bir bo‘lagini short qilish uchun. Gaplar vaqti — videoning o‘z vaqti bo‘yicha.</p>
            </div>
          )}

          {tab === 'lines' && (
            <div className="card-glass p-4">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <p className="flex-1 text-xs text-text-muted">Furigana: kanjidan keyin qavsda — <code>温[あたた]めてください</code>. Kana bo‘sh qolsa, furiganadan olinadi.</p>
                <button type="button" onClick={() => setPasting(true)} className="btn-ghost flex items-center gap-1 px-3 py-1.5 text-xs"><ClipboardPaste className="h-3.5 w-3.5" /> Transkriptni joylash</button>
                <label className="btn-ghost flex cursor-pointer items-center gap-1 px-3 py-1.5 text-xs">
                  <FileUp className="h-3.5 w-3.5" /> .srt / .vtt
                  <input type="file" accept=".srt,.vtt,text/vtt" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ''; }} />
                </label>
                <button type="button" disabled={!playback} onClick={addAtNow} className="btn-primary flex items-center gap-1 px-3 py-1.5 text-xs disabled:opacity-50"><Plus className="h-3.5 w-3.5" /> Yangi gap shu yerdan</button>
              </div>

              {sorted.length === 0 && <div className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-text-muted">YouTube transkriptini joylang, .srt faylni yuklang yoki videoni qo‘yib «Yangi gap shu yerdan» tugmasini bosing.</div>}

              <div className="space-y-2">
                {sorted.map((l, i) => {
                  const { jp, furigana } = parseMarked(l.marked);
                  const expanded = open === l.key;
                  return (
                    <div key={l.key} className={cn('rounded-2xl border transition-colors', l.key === activeKey ? 'border-primary bg-primary/5' : 'border-border')}>
                      <div className="flex items-center gap-2 p-2.5">
                        <span className="w-7 text-center text-xs font-black text-text-muted">{i + 1}</span>
                        <button type="button" aria-label="Shu gapdan qo‘yish" onClick={() => preview.current?.seek(l.startMs)} className="rounded-lg bg-primary/10 p-1.5 text-primary"><Play className="h-3.5 w-3.5" /></button>
                        <span className="w-24 shrink-0 font-mono text-[11px] text-text-muted">{formatMs(l.startMs)}–{formatMs(l.endMs)}</span>
                        <button type="button" onClick={() => setOpen(expanded ? null : l.key)} className="min-w-0 flex-1 text-left">
                          <span className="block truncate font-bold text-text-primary" lang="ja">{jp || '—'}</span>
                          <span className={cn('block truncate text-xs', l.uz.trim() ? 'text-text-muted' : 'text-[#9A6A12]')}>{l.uz.trim() || 'tarjima yo‘q'}</span>
                        </button>
                        {l.words.length > 0 && <span className={cn('rounded-md px-1.5 py-0.5 text-[11px] font-bold', l.words.some((w) => w.pending) ? 'bg-[#FBEBCB] text-[#9A6A12]' : 'bg-primary/10 text-primary')}>{l.words.length} so‘z{l.words.some((w) => w.startMs !== null) ? ' · ⏱' : ''}</span>}
                      </div>
                      {expanded && (
                        <div className="border-t border-border p-3">
                          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                            <input className="input-field w-20 py-1 text-xs" aria-label="Boshlanish" defaultValue={formatMs(l.startMs)} key={`s${l.startMs}`} onBlur={(e) => { const v = parseTime(e.target.value); if (v !== null) update(l.key, { startMs: v }); }} />
                            <button type="button" onClick={() => update(l.key, { startMs: currentMs() })} className="text-primary hover:underline">← hozir</button>
                            <span className="text-text-muted">→</span>
                            <input className="input-field w-20 py-1 text-xs" aria-label="Tugash" defaultValue={formatMs(l.endMs)} key={`e${l.endMs}`} onBlur={(e) => { const v = parseTime(e.target.value); if (v !== null) update(l.key, { endMs: v }); }} />
                            <button type="button" onClick={() => update(l.key, { endMs: currentMs() })} className="text-primary hover:underline">← hozir</button>
                            <label className="ml-auto flex items-center gap-1 text-text-muted"><input type="checkbox" checked={l.shadowing} onChange={(e) => update(l.key, { shadowing: e.target.checked })} /> Gapirish mashqi</label>
                            <button type="button" aria-label="Gapni o‘chirish" onClick={() => remove(l.key)} className="rounded-lg p-1.5 text-text-muted hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                          </div>
                          <div className="grid gap-2 sm:grid-cols-2">
                            <input className="input-field text-base font-bold sm:col-span-2" lang="ja" aria-label="Yaponcha" value={l.marked} onChange={(e) => update(l.key, { marked: e.target.value })} placeholder="これ、温[あたた]めてください" />
                            <input className="input-field text-sm" lang="ja" aria-label="Kana" value={l.kana} onChange={(e) => update(l.key, { kana: e.target.value })} placeholder={kanaFromMarked(l.marked) || 'kana: これ、あたためてください'} />
                            <input className="input-field text-sm" aria-label="Romaji" value={l.romaji} onChange={(e) => update(l.key, { romaji: e.target.value })} placeholder="romaji (ixtiyoriy)" />
                            <input className="input-field text-sm sm:col-span-2" aria-label="Tarjima" value={l.uz} onChange={(e) => update(l.key, { uz: e.target.value })} placeholder="Tarjima: Buni isitib bering." />
                            <input className="input-field text-sm sm:col-span-2" aria-label="Grammatika izohi" value={l.grammar} onChange={(e) => update(l.key, { grammar: e.target.value })} placeholder="Grammatika (ixtiyoriy): 〜てください — muloyim iltimos" />
                          </div>
                          {furigana && (
                            <p className="mt-2 text-lg" lang="ja">
                              {furigana.map((s, k) => (s.reading ? <ruby key={k}>{s.text}<rt className="text-[10px] text-primary">{s.reading}</rt></ruby> : <span key={k}>{s.text}</span>))}
                            </p>
                          )}
                          <PiecesEditor jp={jp} line={l} words={l.words} onChange={(words) => update(l.key, { words })} preview={preview} now={now}
                            shortId={isNew ? null : params.id} onNotice={(text, tone = 'ok') => setMsg({ tone, text })} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'words' && (
            <div className="card-glass overflow-x-auto p-0">
              {allWords.length === 0 ? <p className="p-6 text-center text-sm text-text-muted">Hali so‘z yo‘q. Subtitrlar bo‘limida gapni ochib «Avtomatik ajratish»ni bosing.</p> : (
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-border text-left text-xs text-text-muted"><th className="p-3">Gap</th><th className="p-3">Bo‘lak</th><th className="p-3">Vaqt</th><th className="p-3">Karta yoki izoh</th><th className="p-3">Holat</th></tr></thead>
                  <tbody>
                    {allWords.map((w) => {
                      const kind = pieceKind(w);
                      return (
                        <tr key={w.key} className="border-b border-border/60 last:border-0">
                          <td className="p-3 text-text-muted">{w.line}</td>
                          <td className="p-3 font-bold" lang="ja">{w.surface}{w.formNote && <span className="ml-1 text-xs font-normal text-text-muted">{w.formNote}</span>}</td>
                          <td className="p-3 font-mono text-[11px] text-text-muted">{w.startMs !== null && w.endMs !== null ? `${formatMs(w.startMs)}–${formatMs(w.endMs)}` : 'taxminiy'}</td>
                          <td className="p-3">{kind === 'note' ? w.note : kind === 'plain' ? <span className="text-text-muted">—</span> : w.label}</td>
                          <td className="p-3">{kind === 'pending'
                            ? <Link href="/admin/shorts/words" className="rounded-md bg-[#FBEBCB] px-2 py-0.5 text-xs font-bold text-[#9A6A12]">Tasdiq kutmoqda</Link>
                            : kind === 'word' ? <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">Lug‘atda</span>
                            : kind === 'note' ? <span className="rounded-md bg-[#E3ECF7] px-2 py-0.5 text-xs font-bold text-[#3D5E8C]">Izoh</span>
                            : <span className="rounded-md bg-border/50 px-2 py-0.5 text-xs font-bold text-text-muted">Bosilmaydi</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'questions' && (
            <div className="space-y-3">
              {questions.map((q, n) => (
                <div key={q.key} className="card-glass space-y-2 p-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-text-muted">{n + 1}</span>
                    <input className="input-field flex-1 text-sm" value={q.prompt} onChange={(e) => updateQ(q.key, { prompt: e.target.value })} placeholder="«温めてください» nimani anglatadi?" />
                    <button type="button" aria-label="Savolni o‘chirish" onClick={() => { setQuestions((all) => all.filter((x) => x.key !== q.key)); setDirty(true); }} className="rounded-lg p-2 text-text-muted hover:bg-danger/10 hover:text-danger"><Trash2 className="h-4 w-4" /></button>
                  </div>
                  {q.choices.map((c, k) => (
                    <div key={k} className="flex items-center gap-2">
                      <button type="button" onClick={() => updateQ(q.key, { correctIdx: k })} aria-pressed={q.correctIdx === k}
                        className={cn('w-24 shrink-0 rounded-lg border px-2 py-1.5 text-xs font-bold', q.correctIdx === k ? 'border-success bg-success/10 text-success' : 'border-border text-text-muted')}>
                        {q.correctIdx === k ? 'To‘g‘ri javob' : `${k + 1}-javob`}
                      </button>
                      <input className="input-field flex-1 text-sm" value={c} onChange={(e) => updateQ(q.key, { choices: q.choices.map((x, j) => (j === k ? e.target.value : x)) })} placeholder={`${k + 1}-javob`} />
                      {q.choices.length > 2 && <button type="button" aria-label="Javobni olib tashlash" onClick={() => updateQ(q.key, { choices: q.choices.filter((_, j) => j !== k), correctIdx: q.correctIdx === k ? 0 : q.correctIdx > k ? q.correctIdx - 1 : q.correctIdx })} className="p-1 text-text-muted hover:text-danger"><X className="h-3.5 w-3.5" /></button>}
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center gap-3">
                    {q.choices.length < 6 && <button type="button" onClick={() => updateQ(q.key, { choices: [...q.choices, ''] })} className="text-xs font-bold text-primary hover:underline">+ javob</button>}
                    <label className="ml-auto flex items-center gap-2 text-xs text-text-muted">Qaysi gap haqida
                      <select className="input-field w-56 py-1 text-xs" value={q.lineIdx ?? ''} onChange={(e) => updateQ(q.key, { lineIdx: e.target.value === '' ? null : Number(e.target.value) })}>
                        <option value="">— umumiy —</option>
                        {sorted.map((l, i) => <option key={l.key} value={i}>{i + 1}. {parseMarked(l.marked).jp.slice(0, 24)}</option>)}
                      </select>
                    </label>
                  </div>
                </div>
              ))}
              {questions.length < 20 && (
                <button type="button" onClick={() => { setQuestions((all) => [...all, { key: lineKey(), prompt: '', choices: ['', '', ''], correctIdx: 0, lineIdx: null }]); setDirty(true); }}
                  className="btn-ghost flex w-full items-center justify-center gap-1 py-3 text-sm"><Plus className="h-4 w-4" /> Savol qo‘shish</button>
              )}
            </div>
          )}
        </div>
      </div>

      {pasting && <PasteTranscript onClose={() => setPasting(false)} onDone={(parsed) => { setPasting(false); replaceLines(parsed, 'transkriptdan olinadi'); }} />}

      {msg && (
        <div className={cn('fixed bottom-20 left-1/2 z-30 flex max-w-xl -translate-x-1/2 items-start gap-2 rounded-xl px-4 py-3 text-sm shadow-lg', msg.tone === 'ok' ? 'bg-success text-white' : 'bg-danger text-white')} role="status">
          <span className="flex-1">{msg.text}</span>
          <button type="button" aria-label="Yopish" onClick={() => setMsg(null)}><X className="h-4 w-4" /></button>
        </div>
      )}
      <div className="fixed bottom-4 right-4 z-30 flex gap-2">
        <button type="button" disabled={saving} onClick={() => void save(false)} className="btn-ghost flex items-center gap-1.5 bg-surface px-4 py-2.5 text-sm shadow-lg"><Save className="h-4 w-4" /> Qoralama{dirty ? ' •' : ''}</button>
        <button type="button" disabled={saving || !canPublish} title={canPublish ? undefined : 'Nashrga tayyorlik ro‘yxatini to‘ldiring'} onClick={() => void save(true)} className="btn-primary flex items-center gap-1.5 px-4 py-2.5 text-sm shadow-lg disabled:opacity-50">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />} Saqlash va nashr qilish
        </button>
      </div>
    </div>
  );
}
