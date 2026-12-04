'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { aiError } from '@/lib/ai';
import type { AiAdminConfig, AiExpressionTag } from '../../../../packages/shared/src/types/ai';

/** Supertonic 3's ten voice styles: 0–4 female (F1–F5), 5–9 male (M1–M5). */
const VOICES = Array.from({ length: 10 }, (_, i) => ({ id: i, label: i < 5 ? `Ayol F${i + 1}` : `Erkak M${i - 4}` }));
const TAGS: { id: AiExpressionTag; label: string }[] = [
  { id: 'laugh', label: 'kulgi' }, { id: 'breath', label: 'nafas' }, { id: 'sigh', label: 'xo‘rsinish' }, { id: 'surprise', label: 'hayrat' },
  { id: 'scream', label: 'qichqiriq' }, { id: 'throatclear', label: 'tomoq qirish' }, { id: 'sad', label: 'xafa ohang' }, { id: 'angry', label: 'jahl' },
  { id: 'cough', label: 'yo‘tal' }, { id: 'yawn', label: 'esnash' },
];
const FALLBACKS: { id: AiAdminConfig['supertonicFallback']; label: string }[] = [
  { id: 'edge', label: 'Microsoft Edge (bepul)' }, { id: 'azure', label: 'Azure Speech' }, { id: 'gemini', label: 'Google Gemini TTS' },
  { id: 'openai', label: 'OpenAI' }, { id: 'elevenlabs', label: 'ElevenLabs' },
];
type Character = { id: string; name: string; enabled: boolean; ttsVoice: string };
const FEMALE = new Set(['Kore', 'Aoede']);

/**
 * «Supertonic»: the app voices replies itself with the Supertonic 3 model it
 * downloaded once (~145 MB). The server only teaches Gemini where to put the
 * expression tags, and voices replies for apps that do not have the model yet.
 */
export default function SupertonicSettings({ config, update }: {
  config: AiAdminConfig;
  update: <K extends keyof AiAdminConfig>(name: K, value: AiAdminConfig[K]) => void;
}) {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [error, setError] = useState('');
  useEffect(() => { api.get<{ characters: Character[] }>('/ai/admin/companions').then(r => setCharacters(r.data.characters)).catch(e => setError(aiError(e))); }, []);
  const people = [
    ...config.personas.map(p => ({ id: p.id, name: p.name, group: 'Sensei', female: FEMALE.has(p.ttsVoice), enabled: p.enabled })),
    ...characters.map(c => ({ id: c.id, name: c.name, group: 'Suhbatdosh', female: FEMALE.has(c.ttsVoice), enabled: c.enabled })),
  ];
  const voiceOf = (id: string, female: boolean) => config.supertonicVoices[id] ?? { voice: female ? 0 : 6, speed: 1 };
  const setVoice = (id: string, female: boolean, patch: Partial<{ voice: number; speed: number }>) =>
    update('supertonicVoices', { ...config.supertonicVoices, [id]: { ...voiceOf(id, female), ...patch } });
  const toggleUzTag = (tag: AiExpressionTag) => update('supertonicUzTags', config.supertonicUzTags.includes(tag) ? config.supertonicUzTags.filter(t => t !== tag) : [...config.supertonicUzTags, tag]);

  return <div className="space-y-5">
    <p className="text-sm text-text-secondary">Javob ovozini ilovaning o‘zi telefonda yaratadi (Supertonic 3, internetsiz, bepul). Ilova modelni bir marta yuklab oladi (~145 MB, Wi-Fi tavsiya etiladi). Model yuklanmaguncha, eski ilova versiyalarida va brauzerda pastdagi zaxira ovoz ishlaydi. Ilovaning build 16 va yangi versiyalari kerak.</p>
    <div className="grid sm:grid-cols-2 gap-4">
      <Field label="Zaxira ovoz" hint="Model hali yuklanmagan telefonlar, eski versiyalar va brauzer uchun.">
        <select className="input-field w-full" value={config.supertonicFallback} onChange={e => update('supertonicFallback', e.target.value as AiAdminConfig['supertonicFallback'])}>{FALLBACKS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
      </Field>
      <Field label="O‘zbekcha qismni o‘qish" hint={config.supertonicUzbek === 'turkish' ? 'Turkcha ovoz o‘qiydi, harflar turkchaga moslanadi (sh→ş, q→k, x→h, j→c).' : config.supertonicUzbek === 'katakana' ? 'Yapon ovozi o‘qiydi: o‘zbekcha katakanaga o‘giriladi (yaponcha urg‘u bilan).' : 'Yapon ovozi lotin yozuvini o‘zicha o‘qiydi.'}>
        <select className="input-field w-full" value={config.supertonicUzbek} onChange={e => update('supertonicUzbek', e.target.value as AiAdminConfig['supertonicUzbek'])}>
          <option value="turkish">Turk ovozi (harflar moslanadi)</option><option value="katakana">Yapon ovozi, katakana</option><option value="latin">Yapon ovozi, lotin harfida</option>
        </select>
      </Field>
      <Field label={`Sifat qadamlari: ${config.supertonicSteps}`} hint="Ko‘proq — tozaroq ovoz, lekin telefonda sekinroq. 6 — yaxshi muvozanat, 4 — eng tez.">
        <input type="range" min={2} max={16} value={config.supertonicSteps} onChange={e => update('supertonicSteps', Number(e.target.value))} className="w-full" />
      </Field>
      <label className="flex gap-2 items-start text-sm cursor-pointer pt-7"><input type="checkbox" className="mt-1" checked={config.supertonicTags} onChange={e => update('supertonicTags', e.target.checked)} /><span>Gemini javobga emotsiya teglarini qo‘shsin<span className="block text-xs text-text-muted">&lt;laugh&gt;, &lt;sigh&gt;, &lt;surprise&gt;… Teglar yaponcha gaplarga qo‘yiladi.</span></span></label>
    </div>
    <Field label="O‘zbekcha gaplarda ishlaydigan teglar" hint="Sinovda o‘zbekchada &lt;sigh&gt;, &lt;angry&gt; va boshqa ba’zilari eshitilmadi. Belgilanmaganlarini Gemini o‘zbekcha gapga qo‘ymaydi, ilova esa olib tashlaydi.">
      <div className="flex flex-wrap gap-2">{TAGS.map(t => <label key={t.id} className={`text-sm px-3 py-1.5 rounded-xl border cursor-pointer ${config.supertonicUzTags.includes(t.id) ? 'border-primary bg-primary/10' : 'border-border'}`}><input type="checkbox" className="sr-only" checked={config.supertonicUzTags.includes(t.id)} onChange={() => toggleUzTag(t.id)} />&lt;{t.id}&gt; {t.label}</label>)}</div>
    </Field>
    <div className="space-y-2">
      <h3 className="font-semibold">Xarakterlar ovozi</h3>
      {error && <p role="alert" className="text-danger bg-danger/10 rounded-xl p-3 text-sm">{error}</p>}
      <div className="divide-y divide-border rounded-2xl border border-border">
        {people.map(p => {
          const v = voiceOf(p.id, p.female);
          return <div key={p.id} className={`grid sm:grid-cols-[1fr_160px_200px] gap-3 items-center p-3 ${p.enabled ? '' : 'opacity-60'}`}>
            <div><b className="text-sm">{p.name}</b><span className="block text-xs text-text-muted">{p.group}{p.enabled ? '' : ' · o‘chirilgan'}</span></div>
            <select aria-label={`${p.name}: ovoz`} className="input-field w-full" value={v.voice} onChange={e => setVoice(p.id, p.female, { voice: Number(e.target.value) })}>{VOICES.map(o => <option key={o.id} value={o.id}>{o.id} · {o.label}</option>)}</select>
            <label className="flex items-center gap-2 text-sm"><span className="w-16 text-text-secondary">{v.speed.toFixed(2)}×</span><input aria-label={`${p.name}: tezlik`} type="range" min={0.7} max={1.4} step={0.05} value={v.speed} onChange={e => setVoice(p.id, p.female, { speed: Number(e.target.value) })} className="w-full" /></label>
          </div>;
        })}
      </div>
    </div>
  </div>;
}
function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) { return <label className="block"><span className="block text-sm text-text-secondary mb-2">{label}</span>{children}{hint ? <span className="block text-xs text-text-muted mt-1">{hint}</span> : null}</label>; }
