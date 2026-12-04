'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Save, RotateCcw, Plus, ChevronUp, ChevronDown, Trash2, Undo2, Power, Cpu, AudioLines, Coins, Play, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { aiError } from '@/lib/ai';
import type { AiAdminConfig } from '../../../../../packages/shared/src/types/ai';
import SupertonicSettings from '@/components/admin/SupertonicSettings';

type Tab = 'general' | 'voice' | 'limits' | 'sensei';
const TABS: { id: Tab; label: string }[] = [
  { id: 'general', label: 'Umumiy' },
  { id: 'voice', label: 'Ovoz (TTS)' },
  { id: 'limits', label: 'Limitlar va narxlar' },
  { id: 'sensei', label: 'Sensei xarakterlari' },
];
/** Google bills TTS audio at 25 tokens per second of speech. */
const AUDIO_TOKENS_PER_SECOND = 25;
/** Google's Flash-Lite TTS list price until the end of 2026, used when the fields are left at 0. */
const LIST_TTS_PRICE = { in: 0.5, out: 6 };
type Totals = { replies: number; tokens: number; cost: number; ttsCost: number };
/** Speeds measured on the server, 2026-11-04: seconds to voice one short sentence. */
const PROVIDERS: Record<AiAdminConfig['ttsProvider'], { name: string; hint: string }> = {
  gemini: { name: 'Google Gemini TTS', hint: 'Bitta ovoz ikkala tilni o‘qiydi. Sekin: bir gapga 1.5–4 soniya. 2027-yildan narxi 2 barobar.' },
  azure: { name: 'Microsoft Azure Speech (rasmiy)', hint: 'Edge’dagi ovozlar (Nanami, Keita, Madina, Sardor), lekin rasmiy servis: barqaror, limitlari aniq. Butun javob bitta so‘rovda, tillar o‘z ovozida, bitta uzluksiz ovoz bo‘lib keladi. Bepul tarif (F0): oyiga 0.5 mln belgi; keyin ~$15 / 1 mln belgi. Limit tugasa Edge o‘qiydi.' },
  edge: { name: 'Microsoft Edge (bepul)', hint: 'Eng tez: bir gapga ~0.4 soniya. Kalit kerak emas. Rasmiy API emas — Microsoft o‘zgartirsa vaqtincha ishlamay qolishi mumkin.' },
  openai: { name: 'OpenAI gpt-4o-mini-tts', hint: 'Bitta ovoz ikkala tilni o‘qiydi, tez. OpenAI API kaliti kerak (≈ $0.015 / daqiqa).' },
  elevenlabs: { name: 'ElevenLabs', hint: 'Juda tez va tabiiy, lekin qimmatroq. API kaliti va ovoz ID lari kerak.' },
  supertonic: { name: 'Supertonic (telefonda, bepul)', hint: 'Ovozni ilovaning o‘zi Supertonic 3 modeli bilan yaratadi: tabiiy ovoz, emotsiya teglari (<laugh>, <sigh>…), internetsiz va bepul. Model bir marta yuklanadi (~145 MB).' },
  device: { name: 'Telefon ovozi (bepul)', hint: 'Javobni foydalanuvchining telefoni o‘zi o‘qiydi: server ovoz yaratmaydi, narxi va limiti yo‘q, ovoz javob kelishi bilan boshlanadi. Ilovaning yangi versiyasi (build 15+) kerak; eski versiyalarga Edge o‘qiydi.' },
};
/** Azure neural voices for the two languages (Multilingual ones speak Japanese with a more natural flow). */
const AZURE_VOICES = {
  jaFemale: ['ja-JP-NanamiNeural', 'ja-JP-AoiNeural', 'ja-JP-MayuNeural', 'ja-JP-ShioriNeural'],
  jaMale: ['ja-JP-KeitaNeural', 'ja-JP-DaichiNeural', 'ja-JP-NaokiNeural', 'ja-JP-MasaruMultilingualNeural'],
  uzFemale: ['uz-UZ-MadinaNeural'], uzMale: ['uz-UZ-SardorNeural'],
};
const withCurrent = (list: string[], current: string) => list.includes(current) ? list : [current, ...list];
const OPENAI_VOICES = ['alloy', 'ash', 'ballad', 'coral', 'echo', 'fable', 'nova', 'onyx', 'sage', 'shimmer', 'verse'];
const providerModel = (c: AiAdminConfig) => c.ttsProvider === 'gemini' ? c.ttsModel : c.ttsProvider === 'openai' ? c.openaiTtsModel : c.ttsProvider === 'elevenlabs' ? c.elevenModel : c.ttsProvider === 'device' ? 'iPhone / Android ovozlari' : c.ttsProvider === 'supertonic' ? `Supertonic 3 · zaxira: ${PROVIDERS[c.supertonicFallback].name}` : c.ttsProvider === 'azure' ? `${c.azureVoiceJaFemale.split('-')[2]?.replace('Neural', '')} · ${c.azureVoiceUzFemale.split('-')[2]?.replace('Neural', '')} · ${c.azureRegion}` : 'Nanami · Keita · Madina · Sardor';

export default function AiAdminPage() {
  const [config, setConfig] = useState<AiAdminConfig | null>(null);
  const [saved, setSaved] = useState<AiAdminConfig | null>(null);
  const [defaults, setDefaults] = useState<AiAdminConfig | null>(null);
  const [keyConfigured, setKeyConfigured] = useState(false);
  const [key, setKey] = useState('');
  const [keys, setKeys] = useState({ gemini: false, azure: false, openai: false, elevenlabs: false });
  const [azureKey, setAzureKey] = useState('');
  const [openaiKey, setOpenaiKey] = useState('');
  const [elevenKey, setElevenKey] = useState('');
  const [tab, setTab] = useState<Tab>('general');
  const [totals, setTotals] = useState<Totals | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/ai/admin/config');
      setConfig(data.config); setSaved(data.config); setDefaults(data.defaults); setKeyConfigured(data.keyConfigured); if (data.keys) setKeys(data.keys);
      // The period summary is a convenience; the settings work without it.
      api.get('/ai/admin/usage', { params: { page: 1 } }).then(({ data: usage }) => setTotals({
        replies: usage.total._count || 0, tokens: usage.total._sum.totalTokens || 0, cost: usage.total._sum.cost || 0, ttsCost: usage.total._sum.ttsCost || 0,
      })).catch(() => setTotals(null));
    } catch (e) { setError(aiError(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const dirty = useMemo(() => !!config && !!saved && (JSON.stringify(config) !== JSON.stringify(saved) || !!key.trim() || !!azureKey.trim() || !!openaiKey.trim() || !!elevenKey.trim()), [config, saved, key, azureKey, openaiKey, elevenKey]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  function update<K extends keyof AiAdminConfig>(name: K, value: AiAdminConfig[K]) { setConfig(c => c ? { ...c, [name]: value } : c); setNotice(''); }
  function updatePersona(index: number, patch: Partial<AiAdminConfig['personas'][number]>) { setConfig(c => c ? { ...c, personas: c.personas.map((p, i) => i === index ? { ...p, ...patch } : p) } : c); setNotice(''); }
  function move(index: number, delta: number) { if (!config) return; const personas = [...config.personas]; [personas[index], personas[index + delta]] = [personas[index + delta], personas[index]]; update('personas', personas); }
  async function save() {
    if (!config || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await api.put('/ai/admin/config', { config, ...(key.trim() ? { apiKey: key.trim() } : {}), ...(azureKey.trim() ? { azureKey: azureKey.trim() } : {}), ...(openaiKey.trim() ? { openaiKey: openaiKey.trim() } : {}), ...(elevenKey.trim() ? { elevenlabsKey: elevenKey.trim() } : {}) });
      if (key.trim()) setKeyConfigured(true);
      setKeys(k => ({ gemini: k.gemini || !!key.trim(), azure: k.azure || !!azureKey.trim(), openai: k.openai || !!openaiKey.trim(), elevenlabs: k.elevenlabs || !!elevenKey.trim() }));
      setKey(''); setOpenaiKey(''); setElevenKey(''); setSaved(config); setNotice('AI sozlamalari saqlandi. Keyingi xabardan kuchga kiradi.');
    }
    catch (e) { setError(aiError(e)); } finally { setBusy(false); }
  }
  if (!config) return <div className="p-6">{error || 'AI sozlamalari yuklanmoqda…'}<button onClick={() => void load()} className="underline ml-3">Qayta yuklash</button></div>;
  const numeric = (name: 'dailyReplies' | 'sessionMinutes' | 'maxReplyTokens' | 'defaultTokens' | 'priceIn' | 'priceOut' | 'priceAudioIn' | 'ttsPriceIn' | 'ttsPriceOut' | 'openaiPriceIn' | 'openaiPriceOut' | 'elevenPricePerMChars' | 'livePriceTextIn' | 'livePriceAudioIn' | 'livePriceTextOut' | 'livePriceAudioOut' | 'deviceRate' | 'azureRate' | 'azurePricePerMChars', label: string, hint?: string, min = 0, max = 100000000, step = 1) => <Field label={label} hint={hint}><input type="number" min={min} max={max} step={step} className="input-field w-full" value={config[name]} onChange={e => update(name, Number(e.target.value))} /></Field>;

  return <div className="space-y-6 pb-28">
    <header className="flex justify-between items-start gap-4 flex-wrap">
      <div><h1 className="text-2xl font-bold">AI boshqaruvi</h1><p className="text-sm text-text-secondary mt-1">Sensei va <Link className="underline" href="/admin/ai-suhbat">AI suhbatdoshlar</Link> uchun umumiy sozlamalar · <Link className="underline" href="/admin/ai/reports">Hisobot va limitlar</Link></p></div>
    </header>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat icon={<Power size={18} />} label="Xizmat" value={config.enabled ? 'Yoqilgan' : 'O‘chirilgan'} tone={config.enabled ? 'good' : 'bad'} detail={keyConfigured ? 'Gemini kaliti ulangan' : 'Gemini kaliti kiritilmagan'} onClick={() => setTab('general')} />
      <Stat icon={<Cpu size={18} />} label="Suhbat modeli" value={config.model} detail={`${config.engine === 'live' ? 'Live' : config.engine === 'stream' ? 'Oqimli' : 'Klassik'} · javob ${config.maxReplyTokens} token gacha`} onClick={() => setTab('general')} />
      <Stat icon={<AudioLines size={18} />} label="Ovoz" value={PROVIDERS[config.ttsProvider].name} detail={providerModel(config)} onClick={() => setTab('voice')} />
      <Stat icon={<Coins size={18} />} label="Shu davr sarfi" value={totals ? `$${(totals.cost + totals.ttsCost).toFixed(2)}` : '—'} detail={totals ? `${totals.replies.toLocaleString()} javob · ${totals.tokens.toLocaleString()} token` : 'Hisobot yuklanmadi'} onClick={() => setTab('limits')} />
    </section>

    <div role="tablist" className="flex gap-2 flex-wrap border-b border-border pb-3">
      {TABS.map(t => <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`px-4 py-2 rounded-xl text-sm font-semibold border ${tab === t.id ? 'bg-primary text-white border-primary' : 'border-border hover:bg-surface-2'}`}>{t.label}</button>)}
    </div>
    {error && <p role="alert" className="text-danger bg-danger/10 rounded-xl p-4">{error}</p>}{notice && <p role="status" className="text-success bg-success/10 rounded-xl p-4">{notice}</p>}

    {tab === 'general' && <section className="card-glass p-5 space-y-5">
      <Toggle checked={config.enabled} onChange={v => update('enabled', v)} label="AI xizmatini yoqish (Sensei va suhbatdoshlar)" />
      <Field label="Suhbat usuli" hint={config.engine === 'stream' ? 'Javob yozilayotgan paytdayoq birinchi gapdan boshlab ovozga aylanadi va bitta uzluksiz ovoz bo‘lib keladi. Tezroq. Ilovaning 1.0.2 (13) va undan yangi versiyalarida ishlaydi; eskilari Klassik usulda qoladi.' : 'Butun javob va uning ovozi tayyor bo‘lgach o‘qiladi. Sekinroq, lekin barcha ilova versiyalarida ishlaydi.'}><select className="input-field w-full" value={config.engine} onChange={e => update('engine', e.target.value as AiAdminConfig['engine'])}><option value="classic">Klassik</option><option value="stream">Oqimli (tez)</option><option value="live">Live (Gemini Live, real vaqt)</option></select></Field>
      {config.engine === 'live' && <div className="rounded-2xl border border-border p-4 space-y-4"><p className="text-sm text-text-secondary">Live: mikrofon gapirayotgan paytdayoq Gemini Live’ga oqib boradi, model o‘zi eshitadi va o‘z ovozi bilan javob beradi. «Ovoz (TTS)» bo‘limidagi servis bu rejimda ishlatilmaydi — ovozni xarakterning Gemini ovozi (Kore, Puck…) beradi. Narxi Oqimli rejimdan ~10 barobar qimmat. Ilovaning 1.0.2 (14) va yangi versiyalarida ishlaydi; eskilari Oqimli usulga o‘tadi.</p><div className="grid sm:grid-cols-3 gap-4"><Field label="Live modeli" hint="Sinovda eng tezi: gemini-3.8-live (~2 s)"><select className="input-field w-full" value={config.liveModel} onChange={e => update('liveModel', e.target.value)}>{['gemini-3.8-live', 'gemini-3.1-flash-live-preview', 'gemini-2.5-flash-native-audio-latest'].map(m => <option key={m} value={m}>{m}</option>)}</select></Field>{numeric('livePriceAudioIn', 'Audio kirish ($ / 1 mln token)', '3.8 Live: 3.00', 0, 1000, 0.01)}{numeric('livePriceAudioOut', 'Audio chiqish ($ / 1 mln token)', '3.8 Live: 12.00', 0, 1000, 0.01)}{numeric('livePriceTextIn', 'Matn kirish ($ / 1 mln token)', '3.8 Live: 0.75', 0, 1000, 0.01)}{numeric('livePriceTextOut', 'Matn chiqish va fikrlash ($ / 1 mln token)', '3.8 Live: 4.50', 0, 1000, 0.01)}</div></div>}
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Gemini modeli" hint="Audio kirish va JSON chiqishni qo‘llaydigan model. Standart: gemini-3.5-flash-lite (tez va arzon). 1-dekabrdan gemini-2.5-flash so‘rovlari avtomatik gemini-3.5-flash-lite’ga yo‘naltiriladi. Model almashsa, «Limitlar va narxlar»dagi narxlarni ham yangilang."><input className="input-field w-full" value={config.model} onChange={e => update('model', e.target.value)} /></Field>
        <Field label={`Gemini API kaliti · ${keyConfigured ? 'ulangan' : 'kiritilmagan'}`} hint="Bo‘sh qolsa joriy kalit saqlanadi. Kalit qurilmaga yuborilmaydi."><input autoComplete="new-password" type="password" className="input-field w-full" placeholder="Yangi kalit" value={key} onChange={e => setKey(e.target.value)} /></Field>
      </div>
      <p className="text-xs text-text-secondary">Suhbat navbatma-navbat: avval AI salom beradi, keyin foydalanuvchi tugmani bosib gapiradi va yana bosib yuboradi. Ovoz Gemini’ga yuboriladi, javob matni «Ovoz (TTS)» bo‘limida tanlangan servis orqali o‘qiladi.</p>
    </section>}

    {tab === 'voice' && <section className="space-y-4">
      {config.ttsProvider === 'device' ? <DeviceVoices /> : config.ttsProvider === 'supertonic' ? null : <VoicePreview provider={config.ttsProvider} />}
      <div className="card-glass p-5 space-y-4">
        <Field label="TTS servisi" hint={PROVIDERS[config.ttsProvider].hint}><select className="input-field w-full" value={config.ttsProvider} onChange={e => update('ttsProvider', e.target.value as AiAdminConfig['ttsProvider'])}>{(Object.keys(PROVIDERS) as AiAdminConfig['ttsProvider'][]).map(id => <option key={id} value={id}>{PROVIDERS[id].name}{(id === 'azure' && !keys.azure) || (id === 'openai' && !keys.openai) || (id === 'elevenlabs' && !keys.elevenlabs) ? ' · kalit kiritilmagan' : ''}</option>)}</select></Field>
        {config.ttsProvider !== 'device' && config.ttsProvider !== 'supertonic' && <Field label="Javobni o‘qish usuli" hint={config.speechMode === 'whole' ? 'Butun javob bitta ovoz bo‘lib, gaplar orasida to‘xtamasdan o‘qiladi. Ovoz butun javob tayyor bo‘lgach boshlanadi.' : 'Har bir gap alohida tayyorlanadi: birinchi gap tezroq boshlanadi, lekin gaplar orasida qisqa pauza bo‘ladi.'}><select className="input-field w-full" value={config.speechMode} onChange={e => update('speechMode', e.target.value as AiAdminConfig['speechMode'])}><option value="whole">Butun javob birdaniga (pauzasiz)</option><option value="sentences">Gap-gap (tezroq boshlanadi)</option></select></Field>}
        {config.ttsProvider === 'gemini' && <div className="grid sm:grid-cols-3 gap-4">
          <Field label="Google TTS modeli" hint="Standart: gemini-3.8-flash-lite-tts"><input className="input-field w-full" value={config.ttsModel} onChange={e => update('ttsModel', e.target.value)} /></Field>
          {numeric('ttsPriceIn', 'TTS kirish narxi ($ / 1 mln matn tokeni)', '2026-yil oxirigacha: 0.50 · 2027-yildan: 1.00', 0, 1000, 0.01)}
          {numeric('ttsPriceOut', 'TTS chiqish narxi ($ / 1 mln audio tokeni)', '2026-yil oxirigacha: 6.00 · 2027-yildan: 12.00', 0, 1000, 0.01)}
        </div>}
        {config.ttsProvider === 'edge' && <p className="text-sm text-text-secondary">Kalit va narx kerak emas. Yaponcha qismlarni Nanami/Keita, o‘zbekcha qismlarni Madina/Sardor o‘qiydi — xarakter ovozining jinsiga qarab (Kore, Aoede = ayol; Puck, Charon, Fenrir = erkak). Microsoft bir vaqtda ko‘p so‘rovni rad etgani uchun gaplar navbat bilan tayyorlanadi.</p>}
        {config.ttsProvider === 'supertonic' && <SupertonicSettings config={config} update={update} />}
        {config.ttsProvider === 'device' && <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="O‘zbekcha qismlarni o‘qish" hint={config.deviceUzVoice === 'auto' ? 'Telefonda o‘zbekcha ovoz bo‘lsa o‘sha o‘qiydi, bo‘lmasa turkcha ovoz (lotin yozuvini ancha to‘g‘ri o‘qiydi).' : 'Har doim turkcha ovoz o‘qiydi — hamma telefonda bir xil eshitiladi.'}><select className="input-field w-full" value={config.deviceUzVoice} onChange={e => update('deviceUzVoice', e.target.value as AiAdminConfig['deviceUzVoice'])}><option value="auto">O‘zbekcha ovoz, bo‘lmasa turkcha</option><option value="turkish">Doim turkcha ovoz</option></select></Field>
            {numeric('deviceRate', 'O‘qish tezligi', '1 — oddiy tezlik; 0.8 — sekinroq (o‘rganuvchilar uchun qulay); 1.2 — tezroq', 0.5, 1.5, 0.05)}
          </div>
          <p className="text-sm text-text-secondary">Yaponcha qismlarni telefonning yaponcha ovozi o‘qiydi (iPhone: Kyoko, Otoya va boshqalar), xarakter ovozining jinsiga qarab (Kore, Aoede = ayol). Sifati telefonga bog‘liq: iPhone’da Sozlamalar → Maxsus imkoniyatlar → O‘qib berish → Ovozlar bo‘limida «Kengaytirilgan (Enhanced)» ovozni yuklab olsa, ancha tabiiy eshitiladi. Live usulida ovozni Gemini o‘zi chiqaradi, bu sozlama unga ta’sir qilmaydi.</p>
        </div>}
        {config.ttsProvider === 'azure' && <div className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label={`Azure Speech kaliti · ${keys.azure ? 'ulangan' : 'kiritilmagan'}`} hint="Azure portal → Speech resursi → «Keys and Endpoint» → KEY 1. Bo‘sh qolsa joriy kalit saqlanadi."><input autoComplete="new-password" type="password" className="input-field w-full" value={azureKey} onChange={e => setAzureKey(e.target.value)} /></Field>
            <Field label="Hudud (Region)" hint="Resurs yaratilgan hudud, kichik harflarda: westeurope, germanywestcentral, eastus…"><input className="input-field w-full font-mono text-sm" value={config.azureRegion} onChange={e => update('azureRegion', e.target.value.trim().toLowerCase())} /></Field>
            {numeric('azurePricePerMChars', 'Narx ($ / 1 mln belgi)', 'Neural ovozlar: ~15. Bepul tarif (F0) ichida haqiqiy to‘lov 0.', 0, 10000, 0.01)}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field label="Yaponcha · ayol"><select className="input-field w-full" value={config.azureVoiceJaFemale} onChange={e => update('azureVoiceJaFemale', e.target.value)}>{withCurrent(AZURE_VOICES.jaFemale, config.azureVoiceJaFemale).map(v => <option key={v} value={v}>{v}</option>)}</select></Field>
            <Field label="Yaponcha · erkak"><select className="input-field w-full" value={config.azureVoiceJaMale} onChange={e => update('azureVoiceJaMale', e.target.value)}>{withCurrent(AZURE_VOICES.jaMale, config.azureVoiceJaMale).map(v => <option key={v} value={v}>{v}</option>)}</select></Field>
            <Field label="O‘zbekcha · ayol"><select className="input-field w-full" value={config.azureVoiceUzFemale} onChange={e => update('azureVoiceUzFemale', e.target.value)}>{withCurrent(AZURE_VOICES.uzFemale, config.azureVoiceUzFemale).map(v => <option key={v} value={v}>{v}</option>)}</select></Field>
            <Field label="O‘zbekcha · erkak"><select className="input-field w-full" value={config.azureVoiceUzMale} onChange={e => update('azureVoiceUzMale', e.target.value)}>{withCurrent(AZURE_VOICES.uzMale, config.azureVoiceUzMale).map(v => <option key={v} value={v}>{v}</option>)}</select></Field>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">{numeric('azureRate', 'O‘qish tezligi', '1 — oddiy; 0.9 — biroz sekinroq (o‘rganuvchilar uchun); 1.1 — tezroq', 0.5, 1.5, 0.05)}</div>
          <p className="text-sm text-text-secondary">Xarakter ovozining jinsiga qarab tanlanadi (Kore, Aoede = ayol; Puck, Charon, Fenrir = erkak). Azure kaliti yo‘q bo‘lsa: portal.azure.com → «Speech service» resursi yarating (Pricing tier: Free F0) → kalit va hududni shu yerga kiriting.</p>
        </div>}
        {config.ttsProvider === 'openai' && <div className="grid sm:grid-cols-3 gap-4">
          <Field label={`OpenAI API kaliti · ${keys.openai ? 'ulangan' : 'kiritilmagan'}`} hint="Bo‘sh qolsa joriy kalit saqlanadi."><input autoComplete="new-password" type="password" className="input-field w-full" placeholder="sk-…" value={openaiKey} onChange={e => setOpenaiKey(e.target.value)} /></Field>
          <Field label="Model" hint="Standart: gpt-4o-mini-tts"><input className="input-field w-full" value={config.openaiTtsModel} onChange={e => update('openaiTtsModel', e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-2"><Field label="Ayol ovozi"><select className="input-field w-full" value={config.openaiVoiceFemale} onChange={e => update('openaiVoiceFemale', e.target.value)}>{OPENAI_VOICES.map(v => <option key={v}>{v}</option>)}</select></Field><Field label="Erkak ovozi"><select className="input-field w-full" value={config.openaiVoiceMale} onChange={e => update('openaiVoiceMale', e.target.value)}>{OPENAI_VOICES.map(v => <option key={v}>{v}</option>)}</select></Field></div>
          {numeric('openaiPriceIn', 'Kirish narxi ($ / 1 mln matn tokeni)', 'gpt-4o-mini-tts: 0.60', 0, 1000, 0.01)}
          {numeric('openaiPriceOut', 'Chiqish narxi ($ / 1 mln audio tokeni)', 'gpt-4o-mini-tts: 12.00 (≈ $0.015 / daqiqa)', 0, 1000, 0.01)}
        </div>}
        {config.ttsProvider === 'elevenlabs' && <div className="grid sm:grid-cols-3 gap-4">
          <Field label={`ElevenLabs API kaliti · ${keys.elevenlabs ? 'ulangan' : 'kiritilmagan'}`} hint="Bo‘sh qolsa joriy kalit saqlanadi."><input autoComplete="new-password" type="password" className="input-field w-full" placeholder="xi-…" value={elevenKey} onChange={e => setElevenKey(e.target.value)} /></Field>
          <Field label="Model" hint="eleven_flash_v2_5 — eng tez. O‘zbek tilini qo‘llashini ElevenLabs ro‘yxatidan tekshiring."><input className="input-field w-full" value={config.elevenModel} onChange={e => update('elevenModel', e.target.value)} /></Field>
          {numeric('elevenPricePerMChars', 'Narx ($ / 1 mln belgi)', 'Tarifingizdagi narxni kiriting', 0, 10000, 0.01)}
          <Field label="Ayol ovozi ID"><input className="input-field w-full font-mono text-sm" value={config.elevenVoiceFemale} onChange={e => update('elevenVoiceFemale', e.target.value)} /></Field>
          <Field label="Erkak ovozi ID"><input className="input-field w-full font-mono text-sm" value={config.elevenVoiceMale} onChange={e => update('elevenVoiceMale', e.target.value)} /></Field>
        </div>}
        <CostCalculator config={config} />
        <p className="text-xs text-text-muted">Xarakter ovozi va talaffuz uslubi Sensei xarakterlarida hamda AI suhbatdoshlar sahifasida boshqariladi.</p>
      </div>
    </section>}

    {tab === 'limits' && <section className="card-glass p-5 space-y-5">
      <div className="grid sm:grid-cols-3 gap-4">{numeric('dailyReplies', 'Kunlik javoblar (0 = cheksiz)', 'Har bir foydalanuvchiga, barcha AI’lar uchun', 0, 10000)}{numeric('sessionMinutes', 'Bitta suhbat daqiqasi (0 = cheksiz)', undefined, 0, 240)}{numeric('maxReplyTokens', 'Javob uzunligi (token)', 'Kamroq bo‘lsa javob tezroq', 256, 4096)}</div>
      <Toggle label="Token limitlarini yoqish" checked={config.tokenLimitsEnabled} onChange={v => update('tokenLimitsEnabled', v)} />
      <div className="grid sm:grid-cols-2 gap-4">{numeric('defaultTokens', 'Standart token limiti (0 = cheksiz)', 'Individual limitlar Hisobot sahifasida')}<Field label="Token hisob davri"><select className="input-field w-full" value={config.resetPeriod} onChange={e => update('resetPeriod', e.target.value as AiAdminConfig['resetPeriod'])}><option value="day">Kun</option><option value="week">Hafta (dushanbadan)</option><option value="month">Oy</option></select></Field>{numeric('priceIn', 'Model kirish narxi ($ / 1 mln token)', undefined, 0, 1000, 0.01)}{numeric('priceOut', 'Model chiqish narxi ($ / 1 mln token)', 'Fikrlash tokenlari ham shu narxda', 0, 1000, 0.01)}{numeric('priceAudioIn', 'Model audio kirish narxi ($ / 1 mln token)', 'Foydalanuvchi ovozi. 3.5 Flash-Lite: 0.30 · 2.5 Flash: 1.00', 0, 1000, 0.01)}</div>
      <p className="text-xs text-text-secondary">Tarifdagi bepul/Premium AI limiti ham amal qiladi (<Link className="underline" href="/admin/config">Site Config</Link>). Narxlar faqat hisobot uchun; hisob davri Toshkent vaqti bilan.</p>
    </section>}

    {tab === 'sensei' && <section className="space-y-4">
      <div className="card-glass p-5 space-y-4"><h2 className="text-lg font-bold">Til va 18+ hazil</h2><Field label="Javob tili"><select className="input-field w-full" value={config.replyLanguage} onChange={e => update('replyLanguage', e.target.value as AiAdminConfig['replyLanguage'])}><option value="mix">Yaponcha + o‘zbekcha izoh (har javobda)</option><option value="ja">Faqat yaponcha</option></select></Field><Field label="O‘zbekcha iboralar chastotasi"><select className="input-field w-full" value={config.uzFrequency} onChange={e => update('uzFrequency', e.target.value as AiAdminConfig['uzFrequency'])}><option value="never">Ishlatmasin</option><option value="rare">Kamdan-kam</option><option value="sometimes">Ba’zan</option><option value="often">Ko‘pincha</option></select></Field><Toggle label="18+ hazil rejimini taklif qilish" checked={config.adultMode} onChange={v => update('adultMode', v)} /><Field label="18+ rejimdagi qo‘shimcha o‘zbekcha iboralar (vergul bilan)"><textarea className="input-field w-full" rows={2} maxLength={1000} value={config.adultWords} onChange={e => update('adultWords', e.target.value)} /></Field></div>
      <div className="flex justify-between items-center"><h2 className="text-lg font-bold">Xarakterlar · {config.personas.length}/12</h2><button disabled={config.personas.length >= 12} onClick={() => update('personas', [...config.personas, { id: `sensei-${crypto.randomUUID().slice(0, 8)}`, name: 'Yangi Sensei', description: 'Yangi yapon tili suhbatdoshi.', color: '#7b78e0', character: 'A calm and helpful Japanese conversation tutor.', uzWords: 'barakalla', enabled: true, adultAllowed: false, jaVoice: 'ja-JP-NanamiNeural', uzVoice: 'uz-UZ-MadinaNeural', ttsVoice: 'Kore', ttsStyle: 'Clear and friendly Japanese teacher.' }])} className="flex gap-1 text-sm items-center"><Plus size={17} />Qo‘shish</button></div>
      {config.personas.map((p, i) => <details key={p.id} className="card-glass group" style={{ borderLeft: `4px solid ${p.color}` }}>
        <summary className="flex items-center gap-3 p-4 cursor-pointer list-none">
          <span className="w-3 h-3 rounded-full shrink-0" style={{ background: p.color }} />
          <span className="font-bold flex-1 min-w-0 truncate">{i + 1}. {p.name}<span className="font-normal text-text-muted text-sm"> · {p.ttsVoice} · {p.enabled ? 'yoqilgan' : 'o‘chirilgan'}</span></span>
          <button aria-label="Yuqoriga" disabled={i === 0} onClick={e => { e.preventDefault(); move(i, -1); }} className="disabled:opacity-30"><ChevronUp size={18} /></button>
          <button aria-label="Pastga" disabled={i === config.personas.length - 1} onClick={e => { e.preventDefault(); move(i, 1); }} className="disabled:opacity-30"><ChevronDown size={18} /></button>
          <ChevronDown size={18} className="transition-transform group-open:rotate-180 text-text-muted" />
        </summary>
        <div className="px-5 pb-5 space-y-4">
          <div className="grid sm:grid-cols-[1fr_120px] gap-4"><Field label="Nomi"><input className="input-field w-full" value={p.name} maxLength={80} onChange={e => updatePersona(i, { name: e.target.value })} /></Field><Field label="Rang"><input type="color" className="w-full h-10" value={p.color} onChange={e => updatePersona(i, { color: e.target.value })} /></Field></div>
          <Field label="Foydalanuvchiga ko‘rinadigan tavsif"><input className="input-field w-full" maxLength={250} value={p.description} onChange={e => updatePersona(i, { description: e.target.value })} /></Field>
          <Field label="Xarakter ko‘rsatmasi (system prompt)"><textarea className="input-field w-full font-mono text-sm" rows={5} maxLength={6000} value={p.character} onChange={e => updatePersona(i, { character: e.target.value })} /></Field>
          <Field label="O‘zbekcha iboralar (vergul bilan)"><textarea className="input-field w-full" rows={2} maxLength={1000} value={p.uzWords} onChange={e => updatePersona(i, { uzWords: e.target.value })} /></Field>
          <div className="grid sm:grid-cols-2 gap-4"><Field label="Google TTS ovozi"><select className="input-field w-full" value={p.ttsVoice} onChange={e => updatePersona(i, { ttsVoice: e.target.value })}>{['Kore', 'Puck', 'Charon', 'Fenrir', 'Aoede'].map(voice => <option key={voice} value={voice}>{voice}</option>)}</select></Field><Field label="Google TTS talaffuz uslubi"><textarea className="input-field w-full" rows={2} maxLength={300} value={p.ttsStyle} onChange={e => updatePersona(i, { ttsStyle: e.target.value })} /></Field></div>
          <div className="flex gap-5 flex-wrap items-center"><Toggle label="Xarakter yoqilgan" checked={p.enabled} onChange={v => updatePersona(i, { enabled: v })} /><Toggle label="18+ hazilga ruxsat" checked={p.adultAllowed} onChange={v => updatePersona(i, { adultAllowed: v })} /><span className="flex-1" />
            <button title="Standart holatga qaytarish" disabled={!defaults?.personas.find(item => item.id === p.id)} onClick={() => { const value = defaults?.personas.find(item => item.id === p.id); if (value) updatePersona(i, value); }} className="flex gap-1 items-center text-sm disabled:opacity-30"><RotateCcw size={15} />Standart</button>
            <button disabled={config.personas.length === 1} onClick={() => { if (confirm(`«${p.name}» o‘chirilsinmi?`)) update('personas', config.personas.filter(item => item.id !== p.id)); }} className="flex gap-1 items-center text-sm text-danger disabled:opacity-30"><Trash2 size={15} />O‘chirish</button></div>
          <p className="text-xs text-text-muted">ID: {p.id}</p>
        </div>
      </details>)}
    </section>}

    {/* Unsaved changes stay visible on every tab until saved or discarded. */}
    <div className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-40 transition-all ${dirty ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface shadow-xl px-4 py-3">
        <span className="text-sm font-semibold">Saqlanmagan o‘zgarishlar bor</span>
        <button disabled={busy} onClick={() => { setConfig(saved); setKey(''); }} className="flex gap-1 items-center text-sm px-3 py-2 rounded-xl border border-border"><Undo2 size={15} />Bekor qilish</button>
        <button disabled={busy} onClick={() => void save()} className="btn-primary flex gap-2 items-center"><Save size={16} />{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button>
      </div>
    </div>
  </div>;
}

function CostCalculator({ config }: { config: AiAdminConfig }) {
  const [seconds, setSeconds] = useState(7);
  const [perDay, setPerDay] = useState(300);
  const ttsTokens = seconds * AUDIO_TOKENS_PER_SECOND;
  // A spoken reply of a few short sentences is roughly 60 text tokens going in.
  const listPrice = config.ttsProvider === 'gemini' && !config.ttsPriceIn && !config.ttsPriceOut;
  const priceIn = listPrice ? LIST_TTS_PRICE.in : config.ttsPriceIn, priceOut = listPrice ? LIST_TTS_PRICE.out : config.ttsPriceOut;
  // Per service: Gemini tokens, OpenAI ~1,250 audio tokens a minute, ElevenLabs ~15 characters a second, Edge free.
  const tts = config.ttsProvider === 'edge' || config.ttsProvider === 'device' || config.ttsProvider === 'supertonic' ? 0
    : config.ttsProvider === 'azure' ? seconds * 15 * config.azurePricePerMChars / 1e6
    : config.ttsProvider === 'openai' ? (60 * config.openaiPriceIn + seconds * 1250 / 60 * config.openaiPriceOut) / 1e6
    : config.ttsProvider === 'elevenlabs' ? seconds * 15 * config.elevenPricePerMChars / 1e6
    : (60 * priceIn + ttsTokens * priceOut) / 1e6;
  // History, prompt and the learner's audio are about 1,500 tokens in; a reply about 120 out.
  // About 1,300 text tokens of prompt and history, ~200 tokens of the learner's voice, ~120 out.
  const model = (1300 * config.priceIn + 200 * config.priceAudioIn + 120 * config.priceOut) / 1e6;
  const usd = (value: number) => value < 0.01 ? `$${value.toFixed(4)}` : `$${value.toFixed(2)}`;
  return <div className="rounded-2xl border border-border p-4 space-y-3">
    <h3 className="font-bold">Narx kalkulyatori (taxminiy)</h3>
    <div className="grid sm:grid-cols-2 gap-4">
      <Field label={`Bitta javob ovozi: ${seconds} soniya`}><input type="range" min={3} max={20} value={seconds} onChange={e => setSeconds(Number(e.target.value))} className="w-full" /></Field>
      <Field label="Kuniga javoblar soni (barcha foydalanuvchilar)"><input type="number" min={0} className="input-field w-full" value={perDay} onChange={e => setPerDay(Math.max(0, Number(e.target.value)))} /></Field>
    </div>
    <div className="grid sm:grid-cols-4 gap-3 text-sm">
      <Cell label="1 javob: ovoz" value={usd(tts)} />
      <Cell label="1 javob: model" value={usd(model)} />
      <Cell label="Kuniga" value={usd((tts + model) * perDay)} />
      <Cell label="Oyiga (30 kun)" value={usd((tts + model) * perDay * 30)} />
    </div>
    <p className="text-xs text-text-muted">Ovoz: {PROVIDERS[config.ttsProvider].name}. Gemini hisobi: audio {AUDIO_TOKENS_PER_SECOND} token/soniya{listPrice ? `; TTS narxi kiritilmagani uchun Google narxi olindi (${LIST_TTS_PRICE.in} / ${LIST_TTS_PRICE.out})` : ''}. 2027-yildan Google TTS narxi 2 barobar oshadi. Model narxi «Limitlar va narxlar» bo‘limidan olinadi.</p>
  </div>;
}
function Cell({ label, value }: { label: string; value: string }) { return <div className="rounded-xl bg-surface-2/60 p-3"><div className="text-xs text-text-muted">{label}</div><div className="font-bold text-base mt-1">{value}</div></div>; }
function Stat({ icon, label, value, detail, tone, onClick }: { icon: React.ReactNode; label: string; value: string; detail: string; tone?: 'good' | 'bad'; onClick: () => void }) {
  return <button onClick={onClick} className="card-glass p-4 text-left hover:shadow-md transition-shadow">
    <div className="flex items-center gap-2 text-text-muted text-xs font-semibold">{icon}{label}</div>
    <div className={`text-lg font-bold mt-2 truncate ${tone === 'good' ? 'text-success' : tone === 'bad' ? 'text-danger' : ''}`}>{value}</div>
    <div className="text-xs text-text-secondary mt-1 truncate">{detail}</div>
  </button>;
}
/** Hear a Gemini voice with the current TTS model before assigning it to a character. */
function VoicePreview({ provider }: { provider: AiAdminConfig['ttsProvider'] }) {
  const [voice, setVoice] = useState('Kore');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => { audio.current?.pause(); }, []);
  async function preview() {
    audio.current?.pause(); setError(''); setBusy(true);
    try {
      const { data } = await api.post('/ai/admin/tts-preview', { voice, provider }, { responseType: 'blob', timeout: 60000 });
      const player = new Audio(URL.createObjectURL(data as Blob)); audio.current = player;
      player.onended = () => setBusy(false); await player.play();
    } catch (e) {
      setBusy(false);
      // A failed blob request carries the JSON error inside the blob.
      const blob = (e as { response?: { data?: Blob } }).response?.data;
      try { setError(blob ? JSON.parse(await blob.text()).error : aiError(e)); } catch { setError(aiError(e)); }
    }
  }
  return <div className="card-glass p-5 space-y-3">
    <h2 className="text-lg font-bold">Ovozni eshitib ko‘rish</h2>
    <p className="text-sm text-text-secondary">Pastda tanlangan servis bilan o‘qiladi: <b>{PROVIDERS[provider].name}</b>. Ilovada ham shu ovoz ishlashi uchun tanlagach pastdagi <b>«Saqlash»</b> tugmasini bosing. Har bir xarakterning ovozi (Kore, Aoede, Puck, Charon, Fenrir) va talaffuz uslubi o‘z sozlamasida tanlanadi; Edge, OpenAI va ElevenLabs shu ovozning jinsiga qarab o‘z ovozini oladi.</p>
    <div className="flex items-center gap-3 flex-wrap">
      <select aria-label="Ovoz" className="input-field" value={voice} onChange={e => setVoice(e.target.value)}>{['Kore', 'Aoede', 'Puck', 'Charon', 'Fenrir'].map(v => <option key={v} value={v}>{v}</option>)}</select>
      <button onClick={() => void preview()} disabled={busy} className="flex items-center gap-1 text-sm px-3 py-2 rounded-xl border border-border disabled:opacity-40">{busy ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}Eshitish</button>
    </div>
    {error && <p role="alert" className="text-danger bg-danger/10 rounded-xl p-3 text-sm">{error}</p>}
    <p className="text-xs text-text-muted">Gemini TTS: kalitda billing yoqilgan bo‘lishi shart (bepul tarifda kuniga 10 ta ovoz); o‘zbek tili rasman yo‘q, o‘zbekcha so‘zlarni taxminiy o‘qiydi. Edge o‘zbekchani asl o‘zbek ovozi bilan o‘qiydi.</p>
  </div>;
}
type DeviceReport = { platform: string; os: string; model?: string; at: string; uzbek: boolean; voices: { identifier: string; name: string; language: string; quality: string }[] };
/** The voices the users' phones reported: what «Telefon ovozi» can read with. */
function DeviceVoices() {
  const [reports, setReports] = useState<DeviceReport[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get<DeviceReport[]>('/ai/admin/device-voices').then(r => setReports(r.data)).catch(e => setError(aiError(e))); }, []);
  const names = (r: DeviceReport, lang: string) => r.voices.filter(v => v.language.toLowerCase().startsWith(lang)).map(v => v.quality === 'Enhanced' || v.quality === 'Premium' ? `${v.name} ★` : v.name);
  return <div className="card-glass p-5 space-y-3">
    <h2 className="text-lg font-bold">Telefonlardagi ovozlar</h2>
    <p className="text-sm text-text-secondary">Ilova suhbat boshlanganda telefonidagi yaponcha, o‘zbekcha va turkcha ovozlar ro‘yxatini yuboradi. ★ — kengaytirilgan (sifatliroq) ovoz.</p>
    {error && <p role="alert" className="text-danger bg-danger/10 rounded-xl p-3 text-sm">{error}</p>}
    {reports && !reports.length && <p className="text-sm text-text-muted">Hali hech bir telefon ro‘yxat yubormadi. Ilovaning yangi versiyasida bitta suhbat boshlang.</p>}
    {reports?.map(r => <div key={r.platform + r.os + (r.model || '')} className="rounded-xl border border-border p-3 text-sm space-y-1">
      <div className="flex flex-wrap items-center gap-2"><b>{r.platform === 'ios' ? 'iPhone' : r.platform === 'android' ? 'Android' : 'Brauzer'} {r.os}</b>{r.model && <span className="text-text-muted">{r.model}</span>}<span className={`ml-auto text-xs font-semibold ${r.uzbek ? 'text-success' : 'text-danger'}`}>{r.uzbek ? 'O‘zbekcha ovoz bor' : 'O‘zbekcha ovoz yo‘q → turkcha'}</span></div>
      <div className="text-text-secondary">Yaponcha: {names(r, 'ja').join(', ') || '—'}</div>
      <div className="text-text-secondary">O‘zbekcha: {names(r, 'uz').join(', ') || '—'} · Turkcha: {names(r, 'tr').join(', ') || '—'}</div>
      <div className="text-xs text-text-muted">{new Date(r.at).toLocaleString('uz-UZ')}</div>
    </div>)}
  </div>;
}
function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) { return <label className="block"><span className="block text-sm text-text-secondary mb-2">{label}</span>{children}{hint ? <span className="block text-xs text-text-muted mt-1">{hint}</span> : null}</label>; }
function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) { return <label className="flex gap-2 items-center text-sm cursor-pointer"><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />{label}</label>; }
