'use client';

/**
 * Darslar → Claude paketi: one video file in, one draft video out.
 * Claude Code (.claude/skills/video-paket) writes the file from a YouTube link
 * and its transcript. Dropped here, it is checked first (nothing is written):
 * mistakes with their place, which words link to the dictionary and which go
 * to «Yangi so‘zlar». «Yuklash» writes the video as a DRAFT — the same video
 * uploaded again replaces its draft — and the admin publishes it by hand.
 */

import { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Check, FileJson, Loader2, RefreshCw, Upload, X } from 'lucide-react';
import api, { errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { CATEGORY_LABEL, DIFFICULTY_LABEL, type Difficulty } from '@/lib/shortsAdmin';

type WordRow = { word: string; reading: string; meaning: string | null; lines: number[]; kind: 'WORD' | 'WAITING' | 'NEW'; label: string; how?: 'exact' | 'spelling' | 'reading' };
interface Plan {
  ready: boolean; errors: string[]; warnings: string[];
  video: { youtubeId: string | null; title: string; format: 'VERTICAL' | 'WIDE'; difficulty: Difficulty; category: string | null; startSec: number | null; endSec: number | null } | null;
  existing: { id: string; title: string; status: 'DRAFT' | 'PUBLISHED' | 'BROKEN' } | null;
  summary: { lines: number; pieces: number; dictionaryWords: number; linked: number; waiting: number; newWords: number; grammar: number; notes: number; timed: number; questions: number } | null;
  words: WordRow[];
}
interface Applied { shortId: string; action: 'CREATED' | 'UPDATED'; status: string; created: { lines: number; pieces: number; linked: number; newWords: number; waiting: number } }

const KIND = {
  WORD: { text: 'Lug‘atga ulanadi', style: 'bg-primary/10 text-primary' },
  WAITING: { text: 'Yangi so‘zlarda kutmoqda', style: 'bg-[#FBEBCB] text-[#9A6A12]' },
  NEW: { text: 'Yangi so‘z', style: 'bg-[#FBEBCB] text-[#9A6A12]' },
} as const;

const STEPS = [
  ['Claude Code', '«/video-paket», YouTube havolasi va transkript. Claude bitta .json fayl yozadi.'],
  ['Faylni tashlang', 'Shu yerga. Avval tekshiriladi — bazaga hech narsa yozilmaydi.'],
  ['Yuklash', 'Video qoralama bo‘ladi. Bazadagi so‘zlar ulanadi, yo‘qlari «Yangi so‘zlar»ga tushadi.'],
  ['Nashr', 'Muharrirda ko‘rib, yangi so‘zlarni tasdiqlab, o‘zingiz nashr qilasiz.'],
];

export default function VideoFilePage() {
  const [fileName, setFileName] = useState('');
  const [raw, setRaw] = useState<unknown>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState<'plan' | 'apply' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<Applied | null>(null);
  const [replace, setReplace] = useState(false);
  const [dragging, setDragging] = useState(false);

  const check = async (json: unknown) => {
    setBusy('plan'); setErr(null);
    try { setPlan((await api.post<Plan>('/admin/shorts/import/plan', json)).data); }
    catch (e) { setErr(errorMessage(e, 'Faylni tekshirib bo‘lmadi.')); }
    finally { setBusy(null); }
  };

  const load = async (file: File) => {
    setErr(null); setPlan(null); setDone(null); setReplace(false); setFileName(file.name);
    let json: unknown;
    try { json = JSON.parse(await file.text()); } catch { setRaw(null); setErr('Fayl JSON emas (yoki buzilgan). Claude yozgan .json faylni tanlang.'); return; }
    setRaw(json);
    await check(json);
  };

  const apply = async () => {
    setBusy('apply'); setErr(null);
    try {
      setDone((await api.post<Applied>('/admin/shorts/import/apply', { file: raw, replacePublished: replace })).data);
      setPlan(null); setRaw(null);
    } catch (e) { setErr(errorMessage(e, 'Yuklab bo‘lmadi.')); }
    finally { setBusy(null); }
  };

  const s = plan?.summary;
  const v = plan?.video;
  const published = plan?.existing?.status === 'PUBLISHED';
  const fresh = plan?.words.filter((w) => w.kind !== 'WORD') ?? [];

  return (
    <div className="animate-fade-in pb-10">
      <h1 className="text-2xl font-extrabold text-text-primary">Claude paketi</h1>
      <p className="mt-1 max-w-2xl text-sm text-text-muted">Bitta fayl — bitta video: subtitrlar, so‘zlar va ularning vaqti, savollar. So‘zlarni server o‘zi bazadan topib ulaydi.</p>

      <ol className="my-5 grid gap-3 sm:grid-cols-4">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="card-glass p-3">
            <p className="text-xs font-black text-primary">{i + 1}</p>
            <p className="font-bold text-text-primary">{t}</p>
            <p className="mt-1 text-xs text-text-muted">{d}</p>
          </li>
        ))}
      </ol>

      <label
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files?.[0]; if (f) void load(f); }}
        className={cn('card-glass mb-5 flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed p-8 text-center transition-colors hover:border-primary/50', dragging && 'border-primary bg-primary/5', busy === 'plan' && 'opacity-60')}>
        {busy === 'plan' ? <Loader2 className="h-7 w-7 animate-spin text-primary" /> : <FileJson className="h-7 w-7 text-primary" />}
        <span className="font-bold text-text-primary">{fileName || 'Video faylini shu yerga tashlang yoki tanlang (.json)'}</span>
        <span className="text-xs text-text-muted">Claude Code yozgan fayl: data/videos/&lt;nom&gt;.json</span>
        <input type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(f); e.target.value = ''; }} />
      </label>
      {raw !== null && !busy && <button type="button" onClick={() => void check(raw)} className="btn-ghost -mt-3 mb-4 flex items-center gap-1 px-3 py-1.5 text-xs"><RefreshCw className="h-3.5 w-3.5" /> Qayta tekshirish</button>}

      {err && <div className="mb-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger" role="alert">{err}</div>}

      {done && (
        <div className="card-glass mb-5 border-success/40 p-5">
          <p className="flex items-center gap-2 text-lg font-extrabold text-success"><Check className="h-5 w-5" /> {done.action === 'UPDATED' ? 'Video yangilandi' : 'Qoralama yaratildi'}</p>
          <p className="mt-1 text-sm text-text-secondary">
            {done.created.lines} ta gap, {done.created.pieces} ta bo‘lak. {done.created.linked} ta so‘z lug‘atga ulandi
            {done.created.newWords + done.created.waiting > 0 ? `, ${done.created.newWords + done.created.waiting} tasi «Yangi so‘zlar»da tasdiq kutadi — tasdiqlanganda videoga o‘zi ulanadi` : ''}.
          </p>
          <p className="mt-1 text-xs text-text-muted">Holati: {done.status === 'PUBLISHED' ? 'nashr qilingan' : 'qoralama — o‘quvchilar ko‘rmaydi, nashrni muharrirda qilasiz'}.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/admin/shorts/${done.shortId}`} className="btn-primary px-4 py-2 text-sm">Muharrirda ochish</Link>
            {done.created.newWords + done.created.waiting > 0 && <Link href="/admin/shorts/words" className="btn-ghost px-4 py-2 text-sm">Yangi so‘zlar</Link>}
          </div>
        </div>
      )}

      {plan && (
        <div className="space-y-4">
          {plan.errors.length > 0 && (
            <div className="card-glass border-danger/30 p-4">
              <p className="mb-2 flex items-center gap-2 font-extrabold text-danger"><X className="h-4 w-4" /> Xatolar · {plan.errors.length} — tuzatilmaguncha yuklab bo‘lmaydi</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">{plan.errors.slice(0, 40).map((e, i) => <li key={i}>{e}</li>)}</ul>
              <p className="mt-3 text-xs text-text-muted">Xatolarni nusxalab Claude Code’ga bering: «Shu xatolarni tuzat» — u faylni yangilaydi, keyin qayta tashlaysiz.</p>
            </div>
          )}

          {v && s && (
            <div className="card-glass flex flex-wrap gap-4 p-4">
              {v.youtubeId && <img src={`https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg`} alt="" className={cn('rounded-xl object-cover', v.format === 'VERTICAL' ? 'h-40 w-24' : 'h-28 w-48')} />}
              <div className="min-w-0 flex-1">
                <p className="text-lg font-extrabold text-text-primary">{v.title}</p>
                <p className="mt-0.5 text-sm text-text-muted">
                  {v.format === 'VERTICAL' ? 'Short' : 'Video'} · {DIFFICULTY_LABEL[v.difficulty]} · {v.category ? CATEGORY_LABEL[v.category] ?? v.category : 'bo‘limsiz'}
                  {v.startSec !== null && ` · bo‘lak ${v.startSec}–${v.endSec} s`}
                </p>
                <p className={cn('mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold', !plan.existing ? 'bg-primary/10 text-primary' : published ? 'bg-danger/10 text-danger' : 'bg-[#FBEBCB] text-[#9A6A12]')}>
                  {!plan.existing ? 'Yangi video' : published ? <><AlertTriangle className="h-3.5 w-3.5" /> Nashr qilingan «{plan.existing.title}» almashtiriladi</> : <>Qoralama «{plan.existing.title}» yangilanadi</>}
                </p>
              </div>
            </div>
          )}

          {s && (
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {([
                ['Gaplar', s.lines, ''],
                ['Bo‘laklar', s.pieces, `${s.timed} tasi vaqtli`],
                ['Lug‘atga ulanadi', s.linked, `${s.dictionaryWords} so‘zdan`],
                ['Yangi so‘zlar', s.newWords + s.waiting, s.waiting ? `${s.waiting} tasi oldin kelgan` : 'tasdiq kutadi'],
                ['Grammatika · izoh', `${s.grammar} · ${s.notes}`, ''],
              ] as const).map(([label, value, note]) => (
                <div key={label} className="card-glass p-3">
                  <p className="text-xs font-bold text-text-muted">{label}</p>
                  <p className="text-2xl font-extrabold text-text-primary">{value}</p>
                  {note && <p className="text-[11px] text-text-muted">{note}</p>}
                </div>
              ))}
            </div>
          )}

          {plan.words.length > 0 && (
            <div className="card-glass overflow-x-auto p-0">
              <p className="p-4 pb-2 font-extrabold text-text-primary">So‘zlar · {plan.words.length}{fresh.length > 0 && <span className="ml-2 text-xs font-bold text-[#9A6A12]">{fresh.length} tasi lug‘atda yo‘q</span>}</p>
              <table className="w-full text-sm">
                <thead><tr className="border-b border-border text-left text-xs text-text-muted"><th className="px-4 py-2">So‘z</th><th className="px-4 py-2">Holat</th><th className="px-4 py-2">Lug‘atda / ma’nosi</th><th className="px-4 py-2">Gap</th></tr></thead>
                <tbody>
                  {[...plan.words].sort((a, b) => Number(a.kind === 'WORD') - Number(b.kind === 'WORD')).map((w) => (
                    <tr key={`${w.word}|${w.reading}`} className="border-b border-border/60 last:border-0">
                      <td className="px-4 py-2"><b lang="ja">{w.word}</b> <span className="text-xs text-text-muted" lang="ja">{w.reading !== w.word ? w.reading : ''}</span></td>
                      <td className="px-4 py-2"><span className={cn('rounded-md px-2 py-0.5 text-xs font-bold', KIND[w.kind].style)}>{KIND[w.kind].text}{w.how === 'reading' ? ' ?' : ''}</span></td>
                      <td className="px-4 py-2 text-text-secondary">{w.kind === 'NEW' ? (w.meaning ?? <span className="text-[#9A6A12]">ma’nosi yozilmagan</span>) : w.label}</td>
                      <td className="px-4 py-2 text-xs text-text-muted">{w.lines.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {plan.warnings.length > 0 && (
            <div className="card-glass p-4">
              <p className="mb-2 text-sm font-extrabold text-text-secondary">Ogohlantirishlar · {plan.warnings.length}</p>
              <ul className="list-disc space-y-1 pl-5 text-xs text-text-muted">{plan.warnings.slice(0, 30).map((w, i) => <li key={i}>{w}</li>)}</ul>
            </div>
          )}

          {s && (
            <div className="card-glass flex flex-wrap items-center gap-3 p-4">
              <div className="flex-1 text-sm text-text-secondary">
                {!plan.ready ? 'Avval xatolarni tuzating.' : 'Video qoralama bo‘lib yoziladi: o‘quvchilar ko‘rmaydi, nashrni muharrirda o‘zingiz qilasiz.'}
                {plan.ready && published && (
                  <label className="mt-2 flex items-center gap-2 font-bold text-danger">
                    <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
                    Nashr qilingan videoni shu fayl bilan almashtirishga roziman{fresh.length ? ' (yangi so‘zlar tasdiqlanguncha qoralamaga qaytadi)' : ''}
                  </label>
                )}
              </div>
              <button type="button" disabled={!plan.ready || busy === 'apply' || (published && !replace)} onClick={() => void apply()} className="btn-primary flex items-center gap-1.5 px-5 py-2.5 text-sm disabled:opacity-50">
                {busy === 'apply' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {plan.existing ? 'Yangilash' : 'Yuklash'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
