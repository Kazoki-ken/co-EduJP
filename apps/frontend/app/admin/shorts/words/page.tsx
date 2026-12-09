'use client';

/**
 * Darslar → Yangi so'zlar: words a video brought in that the dictionary did
 * not have. Each waits as a candidate with its full card; approving puts the
 * card into the dictionary and makes the word tappable in every video using it.
 * Linking points those videos at an existing card instead; rejecting leaves the
 * word as plain subtitle text.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Download, FileUp, Link2, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';

const PARTS = ['ot', "fe'l", 'i-sifat', 'na-sifat', 'ravish', 'olmosh', 'ibora', "qo'shimcha", 'undov', "bog'lovchi", 'zarracha', 'son'];
const FREQ = ['Top 100', 'Top 500', 'Top 1000', 'Top 2000', 'Top 5000', 'Boshqa'];
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
const PITCH = ['', '⓪', '①', '②', '③', '④', '⑤', '⑥', '⑦'];

type Example = { sentence: string; translation: string };
type Compound = { word: string; hiragana: string; meaning: string };
type KanjiInfo = { kanji: string; meaning: string; kunReading: string; onReading: string; strokes: number };
interface Card {
  japaneseWord: string; hiragana: string; meaning: string; partOfSpeech: string; jlptLevel: string; frequency: string; pitchAccent: string;
  teForm: string; taForm: string; naiForm: string; masuForm: string;
  exampleSentence: string; exampleTranslation: string; additionalExamples: Example[];
  synonyms: string[]; antonyms: string[]; nuance: string; compounds: Compound[]; kanjiInfo: KanjiInfo[]; imageUrl: string;
}
type Status = 'PENDING' | 'APPROVED' | 'REJECTED';
interface ListItem { id: string; japaneseWord: string; hiragana: string; meaning: string; status: Status; uses: number; createdAt: string; short: { id: string; title: string } | null }
interface Detail extends Omit<ListItem, 'uses'> {
  data: Partial<Card>; problems: string[];
  similar: { id: string; japaneseWord: string; hiragana: string | null; meaning: string }[];
  links: { line: { idx: number; jp: string; short: { id: string; title: string } } }[];
}

const blankCard: Card = {
  japaneseWord: '', hiragana: '', meaning: '', partOfSpeech: 'ot', jlptLevel: 'N5', frequency: 'Boshqa', pitchAccent: '',
  teForm: '', taForm: '', naiForm: '', masuForm: '', exampleSentence: '', exampleTranslation: '', additionalExamples: [],
  synonyms: [], antonyms: [], nuance: '', compounds: [], kanjiInfo: [], imageUrl: '',
};
const toCard = (d: Partial<Card>): Card => {
  const c = { ...blankCard } as Record<string, unknown>;
  for (const [k, v] of Object.entries(d)) if (v !== null && v !== undefined) c[k] = v;
  return c as unknown as Card;
};
const fromCard = (c: Card) => ({
  ...c,
  teForm: c.teForm.trim() || null, taForm: c.taForm.trim() || null, naiForm: c.naiForm.trim() || null, masuForm: c.masuForm.trim() || null,
  imageUrl: c.imageUrl.trim() || null,
  synonyms: c.synonyms.map((s) => s.trim()).filter(Boolean), antonyms: c.antonyms.map((s) => s.trim()).filter(Boolean),
  additionalExamples: c.additionalExamples.filter((e) => e.sentence.trim()), compounds: c.compounds.filter((x) => x.word.trim()), kanjiInfo: c.kanjiInfo.filter((k) => k.kanji.trim()),
});

type ImportReport = {
  updated: number; approved: number;
  rows: { row: number; word: string; status: 'APPROVED' | 'SAVED' | 'ERROR'; messages: string[] }[];
};

/**
 * Filling many cards at once: download the waiting words as a table, fill it
 * outside (Claude Code, the soz-kartalari skill), upload it back. Complete
 * cards can go straight into the dictionary.
 */
function TablePanel({ waiting, onDone, onError }: { waiting: number; onDone: () => void; onError: (text: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [approve, setApprove] = useState(true);
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);

  const exportCsv = async () => {
    setBusy('export');
    try {
      const { data } = await api.get<Blob>('/admin/shorts/candidates/export', { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url; a.download = `yangi-sozlar-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) { onError(errorMessage(e, 'Jadvalni yuklab bo‘lmadi.')); } finally { setBusy(null); }
  };
  const importFile = async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    form.append('approve', String(approve));
    setBusy('import'); setReport(null);
    try {
      const { data } = await api.post<ImportReport>('/admin/shorts/candidates/import', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      setReport(data);
      onDone();
    } catch (e) { onError(errorMessage(e, 'Faylni yuklab bo‘lmadi.')); } finally { setBusy(null); }
  };
  const errors = report?.rows.filter((r) => r.status === 'ERROR') ?? [];
  const incomplete = report?.rows.filter((r) => r.status === 'SAVED' && r.messages.length) ?? [];

  return (
    <div className="card-glass mb-5 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-extrabold text-text-primary">Jadval orqali to‘ldirish</h2>
          <p className="mt-0.5 text-xs text-text-muted">
            1) Kutayotgan so‘zlarni CSV qilib oling · 2) Claude Code’da <code>/soz-kartalari</code> bilan to‘ldiring · 3) To‘ldirilgan faylni shu yerga yuklang.
            Ustunlar «Ommaviy yuklash» shabloni bilan bir xil.
          </p>
        </div>
        <button type="button" disabled={!waiting || busy !== null} onClick={() => void exportCsv()} className="btn-ghost flex items-center gap-1.5 px-3 py-2 text-xs disabled:opacity-50">
          {busy === 'export' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} CSV yuklab olish · {waiting}
        </button>
        <label className="flex items-center gap-1.5 text-xs text-text-secondary">
          <input type="checkbox" checked={approve} onChange={(e) => setApprove(e.target.checked)} /> To‘liq kartalarni darrov tasdiqlash
        </label>
        <button type="button" disabled={busy !== null} onClick={() => input.current?.click()} className="btn-primary flex items-center gap-1.5 px-3 py-2 text-xs">
          {busy === 'import' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />} To‘ldirilgan faylni yuklash
        </button>
        <input ref={input} type="file" accept=".csv,.xlsx,.xls,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ''; }} />
      </div>

      {report && (
        <div className="mt-3 rounded-xl border border-border bg-background/60 p-3 text-sm">
          <p className="font-bold text-text-primary">
            {report.updated} ta karta yangilandi · {report.approved} tasi lug‘atga qo‘shildi
            {incomplete.length ? ` · ${incomplete.length} tasi hali to‘liq emas` : ''}{errors.length ? ` · ${errors.length} ta qator xato` : ''}
          </p>
          {[...errors, ...incomplete].length > 0 && (
            <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto text-xs">
              {[...errors, ...incomplete].map((r) => (
                <li key={r.row} className={r.status === 'ERROR' ? 'text-danger' : 'text-[#9A6A12]'}>
                  <b>{r.row}-qator «<span lang="ja">{r.word}</span>»</b>{r.status === 'ERROR' ? ' (o‘zgarmadi)' : ' (saqlandi, kutmoqda)'}: {r.messages.join(' · ')}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <label className={cn('text-xs font-bold text-text-secondary', wide && 'sm:col-span-2')}>{label}<div className="mt-1">{children}</div></label>;
}

export default function NewWordsPage() {
  const [status, setStatus] = useState<Status>('PENDING');
  const [items, setItems] = useState<ListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [card, setCard] = useState<Card>(blankCard);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [waiting, setWaiting] = useState(0);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data }, pending] = await Promise.all([
        api.get<{ items: ListItem[]; total: number }>('/admin/shorts/candidates', { params: { status, limit: 100 } }),
        api.get<{ total: number }>('/admin/shorts/candidates', { params: { status: 'PENDING', limit: 1 } }),
      ]);
      setItems(data.items); setTotal(data.total); setWaiting(pending.data.total);
      setSelected((s) => (s && data.items.some((i) => i.id === s) ? s : data.items[0]?.id ?? null));
    } catch (e) {
      setMsg({ tone: 'err', text: errorMessage(e, 'Ro‘yxatni yuklab bo‘lmadi.') });
    } finally { setLoading(false); }
  }, [status]);
  useEffect(() => { void loadList(); }, [loadList]);

  const show = (d: Detail) => { setDetail(d); setCard(toCard(d.data)); setDirty(false); };
  useEffect(() => {
    if (!selected) { setDetail(null); return; }
    let alive = true;
    api.get<Detail>(`/admin/shorts/candidates/${selected}`).then(({ data }) => { if (alive) show(data); })
      .catch((e) => setMsg({ tone: 'err', text: errorMessage(e, 'So‘zni ochib bo‘lmadi.') }));
    return () => { alive = false; };
  }, [selected]);

  const set = <K extends keyof Card>(key: K, value: Card[K]) => { setCard((c) => ({ ...c, [key]: value })); setDirty(true); };
  const editable = detail?.status === 'PENDING';

  const save = async () => {
    if (!detail) return null;
    setBusy(true);
    try {
      const { data } = await api.put<Detail>(`/admin/shorts/candidates/${detail.id}`, fromCard(card));
      show(data);
      setMsg({ tone: 'ok', text: data.problems.length ? 'Saqlandi, lekin kartada hali kamchilik bor.' : 'Karta saqlandi.' });
      return data;
    } catch (e) {
      setMsg({ tone: 'err', text: errorMessage(e, 'Saqlab bo‘lmadi.') });
      return null;
    } finally { setBusy(false); }
  };
  const decide = async (action: 'approve' | 'reject', linkWordId?: string) => {
    if (!detail) return;
    if (action === 'approve' && !linkWordId && dirty && !(await save())) return;
    if (action === 'reject' && !confirm(`«${detail.japaneseWord}» rad etiladi: videolarda oddiy matn bo‘lib qoladi, bosib bo‘lmaydi.`)) return;
    setBusy(true);
    try {
      await api.post(`/admin/shorts/candidates/${detail.id}/${action}`, linkWordId ? { linkWordId } : {});
      setMsg({ tone: 'ok', text: action === 'reject' ? 'Rad etildi.' : linkWordId ? 'Mavjud so‘zga bog‘landi.' : 'Lug‘atga qo‘shildi — videolarda endi saqlash mumkin.' });
      await loadList();
    } catch (e) {
      setMsg({ tone: 'err', text: errorMessage(e, 'Amal bajarilmadi.') });
    } finally { setBusy(false); }
  };

  const verb = card.partOfSpeech === "fe'l";
  const listEdit = <T,>(key: 'additionalExamples' | 'compounds' | 'kanjiInfo', list: T[], i: number, patch: Partial<T>) =>
    set(key, list.map((x, j) => (j === i ? { ...x, ...patch } : x)) as never);

  return (
    <div className="animate-fade-in pb-10">
      <div className="mb-5">
        <h1 className="text-2xl font-extrabold text-text-primary">Yangi so‘zlar</h1>
        <p className="mt-1 text-sm text-text-muted">Videolardan kelgan, lug‘atda yo‘q so‘zlar. Tasdiqlangach lug‘atga kiradi va o‘quvchilar ularni saqlay oladi. Mavjud lug‘at kartalari o‘zgarmaydi.</p>
      </div>
      <TablePanel waiting={waiting} onDone={() => void loadList()} onError={(text) => setMsg({ tone: 'err', text })} />
      <div className="mb-4 flex gap-2">
        {(['PENDING', 'APPROVED', 'REJECTED'] as Status[]).map((s) => (
          <button key={s} type="button" onClick={() => setStatus(s)} className={cn('rounded-xl border px-4 py-2 text-sm font-bold', s === status ? 'border-primary bg-primary/10 text-primary' : 'border-border text-text-secondary')}>
            {s === 'PENDING' ? 'Kutmoqda' : s === 'APPROVED' ? 'Tasdiqlangan' : 'Rad etilgan'}{s === status ? ` · ${total}` : ''}
          </button>
        ))}
      </div>

      {msg && <div className={cn('mb-4 flex items-start gap-2 rounded-xl px-4 py-3 text-sm', msg.tone === 'ok' ? 'bg-success/15 text-success' : 'bg-danger/10 text-danger')} role="status"><span className="flex-1">{msg.text}</span><button type="button" aria-label="Yopish" onClick={() => setMsg(null)}><X className="h-4 w-4" /></button></div>}

      <div className="grid gap-5 lg:grid-cols-[280px_1fr_300px]">
        {/* List */}
        <div className="card-glass max-h-[75vh] overflow-y-auto p-2">
          {loading ? <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
            : items.length === 0 ? <p className="p-4 text-center text-sm text-text-muted">Bo‘sh. Yangi so‘zlar Claude paketi orqali keladi.</p>
            : items.map((w) => (
              <button key={w.id} type="button" onClick={() => setSelected(w.id)} className={cn('mb-1 w-full rounded-xl px-3 py-2 text-left', w.id === selected ? 'bg-primary/10' : 'hover:bg-border/40')}>
                <span className="font-bold text-text-primary" lang="ja">{w.japaneseWord}</span> <span className="text-xs text-text-muted" lang="ja">{w.hiragana}</span>
                <span className="block truncate text-xs text-text-secondary">{w.meaning}</span>
                <span className="block truncate text-[11px] text-text-muted">{w.uses} ta gapda{w.short ? ` · ${w.short.title}` : ''}</span>
              </button>
            ))}
        </div>

        {/* Card form */}
        {detail ? (
          <div className="card-glass p-4">
            <fieldset disabled={!editable || busy} className="grid gap-3 sm:grid-cols-2">
              <Field label="So‘z"><input className="input-field text-lg font-bold" lang="ja" value={card.japaneseWord} onChange={(e) => set('japaneseWord', e.target.value)} /></Field>
              <Field label="O‘qilishi (hiragana)"><input className="input-field text-lg" lang="ja" value={card.hiragana} onChange={(e) => set('hiragana', e.target.value)} /></Field>
              <Field label="Ma’nosi" wide><input className="input-field text-sm" value={card.meaning} onChange={(e) => set('meaning', e.target.value)} /></Field>
              <div className="grid grid-cols-4 gap-2 sm:col-span-2">
                <Field label="So‘z turkumi"><select className="input-field text-sm" value={card.partOfSpeech} onChange={(e) => set('partOfSpeech', e.target.value)}>{PARTS.map((p) => <option key={p}>{p}</option>)}</select></Field>
                <Field label="JLPT"><select className="input-field text-sm" value={card.jlptLevel} onChange={(e) => set('jlptLevel', e.target.value)}>{LEVELS.map((p) => <option key={p}>{p}</option>)}</select></Field>
                <Field label="Chastota"><select className="input-field text-sm" value={card.frequency} onChange={(e) => set('frequency', e.target.value)}>{FREQ.map((p) => <option key={p}>{p}</option>)}</select></Field>
                <Field label="Urg‘u"><select className="input-field text-sm" value={card.pitchAccent} onChange={(e) => set('pitchAccent', e.target.value)}>{PITCH.map((p) => <option key={p} value={p}>{p || '—'}</option>)}</select></Field>
              </div>
              {verb && (
                <div className="grid grid-cols-4 gap-2 sm:col-span-2">
                  {(['teForm', 'taForm', 'naiForm', 'masuForm'] as const).map((k, i) => (
                    <Field key={k} label={['て-shakl', 'た-shakl', 'ない-shakl', 'ます-shakl'][i]}><input className="input-field text-sm" lang="ja" value={card[k]} onChange={(e) => set(k, e.target.value)} /></Field>
                  ))}
                </div>
              )}
              <Field label="Misol (oxirida qavsda o‘qilishi)" wide><input className="input-field text-sm" lang="ja" value={card.exampleSentence} onChange={(e) => set('exampleSentence', e.target.value)} placeholder="お弁当を温めてください。(おべんとうをあたためてください。)" /></Field>
              <Field label="Misol tarjimasi" wide><input className="input-field text-sm" value={card.exampleTranslation} onChange={(e) => set('exampleTranslation', e.target.value)} /></Field>
              <div className="sm:col-span-2">
                <p className="mb-1 text-xs font-bold text-text-secondary">Qo‘shimcha misollar</p>
                {card.additionalExamples.map((ex, i) => (
                  <div key={i} className="mb-1 grid grid-cols-[1fr_1fr_auto] gap-2">
                    <input className="input-field text-sm" lang="ja" value={ex.sentence} onChange={(e) => listEdit('additionalExamples', card.additionalExamples, i, { sentence: e.target.value })} placeholder="Gap (o‘qilishi)" />
                    <input className="input-field text-sm" value={ex.translation} onChange={(e) => listEdit('additionalExamples', card.additionalExamples, i, { translation: e.target.value })} placeholder="Tarjima" />
                    <button type="button" aria-label="Olib tashlash" onClick={() => set('additionalExamples', card.additionalExamples.filter((_, j) => j !== i))} className="p-1 text-text-muted hover:text-danger"><X className="h-4 w-4" /></button>
                  </div>
                ))}
                {card.additionalExamples.length < 6 && <button type="button" onClick={() => set('additionalExamples', [...card.additionalExamples, { sentence: '', translation: '' }])} className="text-xs font-bold text-primary hover:underline">+ misol</button>}
              </div>
              <Field label="Sinonimlar (vergul bilan)"><input className="input-field text-sm" lang="ja" value={card.synonyms.join(', ')} onChange={(e) => set('synonyms', e.target.value.split(/[,、]/))} /></Field>
              <Field label="Antonimlar (vergul bilan)"><input className="input-field text-sm" lang="ja" value={card.antonyms.join(', ')} onChange={(e) => set('antonyms', e.target.value.split(/[,、]/))} /></Field>
              <Field label="Nozik farq (nuance)" wide><textarea className="input-field h-24 text-sm" value={card.nuance} onChange={(e) => set('nuance', e.target.value)} /></Field>
              <div className="sm:col-span-2">
                <p className="mb-1 text-xs font-bold text-text-secondary">Birikmalar</p>
                {card.compounds.map((c, i) => (
                  <div key={i} className="mb-1 grid grid-cols-[1fr_1fr_1.5fr_auto] gap-2">
                    <input className="input-field text-sm" lang="ja" value={c.word} onChange={(e) => listEdit('compounds', card.compounds, i, { word: e.target.value })} placeholder="So‘z" />
                    <input className="input-field text-sm" lang="ja" value={c.hiragana} onChange={(e) => listEdit('compounds', card.compounds, i, { hiragana: e.target.value })} placeholder="O‘qilishi" />
                    <input className="input-field text-sm" value={c.meaning} onChange={(e) => listEdit('compounds', card.compounds, i, { meaning: e.target.value })} placeholder="Ma’nosi" />
                    <button type="button" aria-label="Olib tashlash" onClick={() => set('compounds', card.compounds.filter((_, j) => j !== i))} className="p-1 text-text-muted hover:text-danger"><X className="h-4 w-4" /></button>
                  </div>
                ))}
                {card.compounds.length < 10 && <button type="button" onClick={() => set('compounds', [...card.compounds, { word: '', hiragana: '', meaning: '' }])} className="text-xs font-bold text-primary hover:underline">+ birikma</button>}
              </div>
              <div className="sm:col-span-2">
                <p className="mb-1 text-xs font-bold text-text-secondary">Kanji tahlili</p>
                {card.kanjiInfo.map((k, i) => (
                  <div key={i} className="mb-1 grid grid-cols-[60px_1.4fr_1fr_1fr_70px_auto] gap-2">
                    <input className="input-field text-center text-lg" lang="ja" value={k.kanji} onChange={(e) => listEdit('kanjiInfo', card.kanjiInfo, i, { kanji: e.target.value })} aria-label="Kanji" />
                    <input className="input-field text-sm" value={k.meaning} onChange={(e) => listEdit('kanjiInfo', card.kanjiInfo, i, { meaning: e.target.value })} placeholder="Ma’nosi" />
                    <input className="input-field text-sm" lang="ja" value={k.kunReading} onChange={(e) => listEdit('kanjiInfo', card.kanjiInfo, i, { kunReading: e.target.value })} placeholder="kun" />
                    <input className="input-field text-sm" lang="ja" value={k.onReading} onChange={(e) => listEdit('kanjiInfo', card.kanjiInfo, i, { onReading: e.target.value })} placeholder="on" />
                    <input type="number" min={1} max={40} className="input-field text-sm" value={k.strokes} onChange={(e) => listEdit('kanjiInfo', card.kanjiInfo, i, { strokes: Number(e.target.value) || 1 })} aria-label="Chiziqlar" />
                    <button type="button" aria-label="Olib tashlash" onClick={() => set('kanjiInfo', card.kanjiInfo.filter((_, j) => j !== i))} className="p-1 text-text-muted hover:text-danger"><X className="h-4 w-4" /></button>
                  </div>
                ))}
                {card.kanjiInfo.length < 12 && <button type="button" onClick={() => set('kanjiInfo', [...card.kanjiInfo, { kanji: '', meaning: '', kunReading: '-', onReading: '', strokes: 1 }])} className="flex items-center gap-1 text-xs font-bold text-primary hover:underline"><Plus className="h-3 w-3" /> kanji</button>}
              </div>
            </fieldset>

            {editable && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                <button type="button" disabled={busy || !dirty} onClick={() => void save()} className="btn-ghost flex items-center gap-1.5 px-4 py-2 text-sm disabled:opacity-50"><Save className="h-4 w-4" /> Saqlash</button>
                <button type="button" disabled={busy} onClick={() => void decide('reject')} className="btn-ghost flex items-center gap-1.5 px-4 py-2 text-sm text-danger"><Trash2 className="h-4 w-4" /> Rad etish</button>
                <button type="button" disabled={busy || (!dirty && detail.problems.length > 0)} onClick={() => void decide('approve')} className="btn-primary ml-auto flex items-center gap-1.5 px-4 py-2 text-sm disabled:opacity-50">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Tasdiqlash — lug‘atga qo‘shish
                </button>
              </div>
            )}
          </div>
        ) : <div className="card-glass flex items-center justify-center p-10 text-sm text-text-muted">{loading ? '' : 'So‘z tanlang'}</div>}

        {/* Side panel */}
        {detail && (
          <div className="space-y-4">
            <div className="card-glass p-4">
              <h2 className="mb-2 text-sm font-extrabold text-text-primary">Tekshiruv</h2>
              {detail.problems.length === 0 ? <p className="flex items-center gap-1 text-sm text-success"><Check className="h-4 w-4" /> Karta to‘liq</p>
                : <ul className="list-disc space-y-1 pl-4 text-sm text-[#9A6A12]">{detail.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
              {dirty && <p className="mt-2 text-xs text-text-muted">O‘zgarishlar saqlangach qayta tekshiriladi.</p>}
            </div>

            {detail.similar.length > 0 && editable && (
              <div className="card-glass p-4">
                <h2 className="mb-1 text-sm font-extrabold text-text-primary">Lug‘atda o‘xshashi bor</h2>
                <p className="mb-2 text-xs text-text-muted">Agar aynan shu so‘z bo‘lsa, yangisini yaratmasdan mavjudiga bog‘lang.</p>
                {detail.similar.map((w) => (
                  <div key={w.id} className="mb-2 rounded-xl border border-border p-2">
                    <p className="text-sm"><b lang="ja">{w.japaneseWord}</b> <span className="text-text-muted" lang="ja">{w.hiragana}</span></p>
                    <p className="text-xs text-text-secondary">{w.meaning}</p>
                    <button type="button" disabled={busy} onClick={() => void decide('approve', w.id)} className="mt-1 flex items-center gap-1 text-xs font-bold text-primary hover:underline"><Link2 className="h-3 w-3" /> Shunga bog‘lash</button>
                  </div>
                ))}
              </div>
            )}

            <div className="card-glass p-4">
              <h2 className="mb-2 text-sm font-extrabold text-text-primary">Qayerda uchraydi · {detail.links.length}</h2>
              {detail.links.slice(0, 12).map((l, i) => (
                <Link key={i} href={`/admin/shorts/${l.line.short.id}`} className="mb-1.5 block rounded-lg px-2 py-1 hover:bg-border/40">
                  <span className="block truncate text-sm" lang="ja">{l.line.jp}</span>
                  <span className="block truncate text-[11px] text-text-muted">{l.line.short.title} · {l.line.idx + 1}-gap</span>
                </Link>
              ))}
            </div>

            <div className="rounded-3xl bg-[#161514] p-4 text-[#F4F1EA]">
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[#9AAE47]">Ilovada shunday ko‘rinadi</p>
              <p className="text-2xl font-black" lang="ja">{card.japaneseWord || '—'}</p>
              <p className="text-sm text-[#C3D383]" lang="ja">{card.hiragana}</p>
              <p className="mt-1 font-bold">{card.meaning}</p>
              <p className="mt-1 text-[11px] text-[#A8A396]">{card.partOfSpeech} · {card.jlptLevel} · {card.frequency}</p>
              {card.exampleSentence && <p className="mt-2 text-sm" lang="ja">{card.exampleSentence.replace(/[（(][^）)]*[）)]\s*$/, '')}</p>}
              {card.exampleTranslation && <p className="text-xs text-[#A8A396]">{card.exampleTranslation}</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
