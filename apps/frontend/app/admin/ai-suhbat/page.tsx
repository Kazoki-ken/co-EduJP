'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, ImagePlus, Plus, Save, Trash2, X } from 'lucide-react';
import api from '@/lib/api';
import { aiError } from '@/lib/ai';

// Declared here rather than in packages/shared: the release script ships only apps/.
interface AiAdminTopic {
  id: string; title: string; description: string; prompt: string; imageUrl: string | null; color: string;
  language: 'ja' | 'uz'; enabled: boolean; sortOrder: number; favorites: number; sessions: number;
}
interface AiAdminCharacter {
  id: string; name: string; description: string; prompt: string; color: string; ttsVoice: string; ttsStyle: string;
  jaVoice: string; uzVoice: string; enabled: boolean; sortOrder: number; users: number;
}

type TopicDraft = Pick<AiAdminTopic, 'title' | 'description' | 'prompt' | 'color' | 'language' | 'enabled'>;
type CharacterDraft = Pick<AiAdminCharacter, 'name' | 'description' | 'prompt' | 'color' | 'ttsVoice' | 'ttsStyle' | 'jaVoice' | 'uzVoice' | 'enabled'>;
const NEW_TOPIC: TopicDraft = { title: 'Yangi mavzu', description: '', prompt: 'Talk with the learner about this topic: ask about their experience and opinions.', color: '#7b78e0', language: 'ja', enabled: false };
const NEW_CHARACTER: CharacterDraft = { name: 'Yangi xarakter', description: '', prompt: 'A kind and attentive conversation partner.', color: '#7b78e0', ttsVoice: 'Kore', ttsStyle: 'Warm, natural and clear, with brief pauses.', jaVoice: 'ja-JP-NanamiNeural', uzVoice: 'uz-UZ-MadinaNeural', enabled: true };
const topicDraft = ({ title, description, prompt, color, language, enabled }: AiAdminTopic): TopicDraft => ({ title, description, prompt, color, language, enabled });
const characterDraft = ({ name, description, prompt, color, ttsVoice, ttsStyle, jaVoice, uzVoice, enabled }: AiAdminCharacter): CharacterDraft => ({ name, description, prompt, color, ttsVoice, ttsStyle, jaVoice, uzVoice, enabled });

export default function AiCompanionsAdminPage() {
  const [tab, setTab] = useState<'topics' | 'characters'>('topics');
  const [topics, setTopics] = useState<AiAdminTopic[] | null>(null);
  const [characters, setCharacters] = useState<AiAdminCharacter[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    try { const { data } = await api.get('/ai/admin/companions'); setTopics(data.topics); setCharacters(data.characters); setError(''); }
    catch (e) { setError(aiError(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  function done(message: string) { setNotice(message); setError(''); void load(); }
  async function run(action: () => Promise<unknown>, message: string) {
    setNotice('');
    try { await action(); done(message); } catch (e) { setError(aiError(e)); throw e; }
  }
  async function move(model: 'topics' | 'characters', index: number, delta: number) {
    const list = [...(model === 'topics' ? topics ?? [] : characters)];
    [list[index], list[index + delta]] = [list[index + delta], list[index]];
    await run(() => api.put('/ai/admin/companions/order', { model, ids: list.map(item => item.id) }), 'Tartib saqlandi.').catch(() => {});
  }
  if (!topics) return <div className="p-6">{error || 'Yuklanmoqda…'}<button onClick={() => void load()} className="underline ml-3">Qayta yuklash</button></div>;
  return <div className="space-y-6 pb-12">
    <header className="flex justify-between items-start gap-4 flex-wrap">
      <div><h1 className="text-2xl font-bold">AI suhbatdoshlar</h1><p className="text-sm text-text-secondary mt-1 max-w-2xl">Ilovadagi «Suhbat» bo‘limi. Mavzu kartasi AI <b>nima haqida</b> gaplashishini, foydalanuvchi ⚙ orqali tanlagan xarakter esa <b>qanday</b> gaplashishini belgilaydi. Model, token limiti va suhbat vaqti <Link className="underline" href="/admin/ai">AI boshqaruvi</Link> bilan umumiy.</p></div>
      <button onClick={() => void run(() => tab === 'topics' ? api.post('/ai/admin/companions/topics', NEW_TOPIC) : api.post('/ai/admin/companions/characters', NEW_CHARACTER), tab === 'topics' ? 'Yangi mavzu qo‘shildi. To‘ldirib, yoqib qo‘ying.' : 'Yangi xarakter qo‘shildi.').catch(() => {})} className="btn-primary flex gap-2 items-center"><Plus size={17} />{tab === 'topics' ? 'Mavzu qo‘shish' : 'Xarakter qo‘shish'}</button>
    </header>
    <div role="tablist" className="flex gap-2">
      {(['topics', 'characters'] as const).map(value => <button key={value} role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className={`px-4 py-2 rounded-xl text-sm font-semibold border ${tab === value ? 'bg-primary text-white border-primary' : 'border-border'}`}>{value === 'topics' ? `Mavzular · ${topics.length}` : `Xarakterlar · ${characters.length}`}</button>)}
    </div>
    {error && <p role="alert" className="text-danger bg-danger/10 rounded-xl p-4">{error}</p>}
    {notice && <p role="status" className="text-success bg-success/10 rounded-xl p-4">{notice}</p>}
    {tab === 'topics' ? <section className="space-y-4">
      {topics.length === 0 && <p className="card-glass p-6 text-sm text-text-secondary">Hali mavzu yo‘q. «Mavzu qo‘shish» tugmasini bosing. Foydalanuvchilar ilovada «Tez orada yangi mavzular» yozuvini ko‘radi.</p>}
      {topics.map((topic, i) => <TopicCard key={topic.id} topic={topic} first={i === 0} last={i === topics.length - 1} onMove={delta => void move('topics', i, delta)} run={run} />)}
    </section> : <section className="space-y-4">
      <p className="text-xs text-text-muted">Foydalanuvchi ilovadagi ⚙ tugmasi orqali bittasini tanlaydi. Tanlamagan bo‘lsa, ro‘yxatdagi birinchi yoqilgan xarakter ishlaydi.</p>
      {characters.map((character, i) => <CharacterCard key={character.id} character={character} first={i === 0} last={i === characters.length - 1} onMove={delta => void move('characters', i, delta)} run={run} />)}
    </section>}
  </div>;
}

type Run = (action: () => Promise<unknown>, message: string) => Promise<void>;
function Controls({ first, last, onMove, onDelete }: { first: boolean; last: boolean; onMove: (delta: number) => void; onDelete: () => void }) {
  return <div className="flex gap-2 items-center"><button aria-label="Yuqoriga" disabled={first} onClick={() => onMove(-1)} className="disabled:opacity-30"><ChevronUp size={18} /></button><button aria-label="Pastga" disabled={last} onClick={() => onMove(1)} className="disabled:opacity-30"><ChevronDown size={18} /></button><button aria-label="O‘chirish" onClick={onDelete} className="text-danger"><Trash2 size={16} /></button></div>;
}

function TopicCard({ topic, first, last, onMove, run }: { topic: AiAdminTopic; first: boolean; last: boolean; onMove: (delta: number) => void; run: Run }) {
  const [draft, setDraft] = useState(() => topicDraft(topic));
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => setDraft(topicDraft(topic)), [topic]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(topicDraft(topic));
  const set = (patch: Partial<TopicDraft>) => setDraft(d => ({ ...d, ...patch }));
  async function act(action: () => Promise<unknown>, message: string) { setBusy(true); try { await run(action, message); } catch { /* shown by the page */ } finally { setBusy(false); } }
  function upload(picked: File | undefined) {
    if (!picked) return;
    const form = new FormData(); form.append('image', picked);
    void act(() => api.post(`/ai/admin/companions/topics/${topic.id}/image`, form, { headers: { 'Content-Type': 'multipart/form-data' } }), 'Rasm yangilandi.');
    if (file.current) file.current.value = '';
  }
  return <article className="card-glass p-5 grid gap-5 md:grid-cols-[220px_1fr]" style={{ borderTop: `3px solid ${draft.color}` }}>
    <div className="space-y-3">
      <div className="aspect-[4/5] rounded-2xl overflow-hidden flex items-center justify-center text-center p-3" style={{ background: `${draft.color}18`, border: `1px solid ${draft.color}40` }}>
        {topic.imageUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={topic.imageUrl} alt={draft.title} className="w-full h-full object-cover rounded-xl" /> : <span className="text-sm text-text-muted">Rasm yo‘q<br />(kartada rang fon ko‘rinadi)</span>}
      </div>
      <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={e => upload(e.target.files?.[0])} />
      <div className="flex gap-2"><button disabled={busy} onClick={() => file.current?.click()} className="flex-1 flex gap-2 items-center justify-center text-sm border border-border rounded-xl py-2"><ImagePlus size={16} />{topic.imageUrl ? 'Almashtirish' : 'Rasm yuklash'}</button>{topic.imageUrl && <button aria-label="Rasmni olib tashlash" disabled={busy} onClick={() => void act(() => api.delete(`/ai/admin/companions/topics/${topic.id}/image`), 'Rasm olib tashlandi.')} className="border border-border rounded-xl px-3"><X size={16} /></button>}</div>
      <p className="text-xs text-text-muted">PNG, JPG yoki WebP, 10 MB gacha. Tik (4:5) rasm kartaga eng yaxshi mos keladi.</p>
    </div>
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap"><h3 className="font-bold flex-1">{topic.title}</h3><span className="text-xs text-text-muted">♥ {topic.favorites} · {topic.sessions} suhbat</span><Controls first={first} last={last} onMove={onMove} onDelete={() => { if (confirm(`«${topic.title}» o‘chirilsinmi? U barcha foydalanuvchilarning sevimlilaridan ham yo‘qoladi.`)) void act(() => api.delete(`/ai/admin/companions/topics/${topic.id}`), 'Mavzu o‘chirildi.'); }} /></div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-[1fr_120px_180px] gap-4"><Field label="Kartadagi nom"><input className="input-field w-full" maxLength={80} value={draft.title} onChange={e => set({ title: e.target.value })} /></Field><Field label="Rang"><input type="color" className="w-full h-10" value={draft.color} onChange={e => set({ color: e.target.value })} /></Field><Field label="Suhbat tili"><select className="input-field w-full" value={draft.language} onChange={e => set({ language: e.target.value as TopicDraft['language'] })}><option value="ja">Yaponcha (mashq)</option><option value="uz">O‘zbekcha</option></select></Field></div>
      <Field label="Qisqa tavsif (kartada ko‘rinadi)"><input className="input-field w-full" maxLength={200} value={draft.description} onChange={e => set({ description: e.target.value })} /></Field>
      <Field label="AI ko‘rsatmasi — nima haqida va qanday gaplashsin (foydalanuvchiga ko‘rinmaydi)"><textarea className="input-field w-full font-mono text-sm" rows={5} maxLength={4000} value={draft.prompt} onChange={e => set({ prompt: e.target.value })} /></Field>
      <div className="flex items-center gap-4 flex-wrap"><Toggle label="Ilovada ko‘rinsin" checked={draft.enabled} onChange={enabled => set({ enabled })} /><span className="flex-1" /><button disabled={busy || !dirty} onClick={() => void act(() => api.put(`/ai/admin/companions/topics/${topic.id}`, draft), 'Mavzu saqlandi.')} className="btn-primary flex gap-2 items-center disabled:opacity-40"><Save size={16} />Saqlash</button></div>
    </div>
  </article>;
}

function CharacterCard({ character, first, last, onMove, run }: { character: AiAdminCharacter; first: boolean; last: boolean; onMove: (delta: number) => void; run: Run }) {
  const [draft, setDraft] = useState(() => characterDraft(character));
  const [busy, setBusy] = useState(false);
  useEffect(() => setDraft(characterDraft(character)), [character]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(characterDraft(character));
  const set = (patch: Partial<CharacterDraft>) => setDraft(d => ({ ...d, ...patch }));
  async function act(action: () => Promise<unknown>, message: string) { setBusy(true); try { await run(action, message); } catch { /* shown by the page */ } finally { setBusy(false); } }
  return <article className="card-glass p-5 space-y-4" style={{ borderTop: `3px solid ${draft.color}` }}>
    <div className="flex items-center gap-3 flex-wrap"><h3 className="font-bold flex-1">{character.name}</h3><span className="text-xs text-text-muted">{character.users} kishi tanlagan</span><Controls first={first} last={last} onMove={onMove} onDelete={() => { if (confirm(`«${character.name}» o‘chirilsinmi? Uni tanlaganlar birinchi xarakterga o‘tadi.`)) void act(() => api.delete(`/ai/admin/companions/characters/${character.id}`), 'Xarakter o‘chirildi.'); }} /></div>
    <div className="grid sm:grid-cols-[1fr_120px] gap-4"><Field label="Nomi"><input className="input-field w-full" maxLength={40} value={draft.name} onChange={e => set({ name: e.target.value })} /></Field><Field label="Rang"><input type="color" className="w-full h-10" value={draft.color} onChange={e => set({ color: e.target.value })} /></Field></div>
    <Field label="Foydalanuvchiga ko‘rinadigan tavsif"><input className="input-field w-full" maxLength={160} value={draft.description} onChange={e => set({ description: e.target.value })} /></Field>
    <Field label="Xarakter ko‘rsatmasi (system prompt)"><textarea className="input-field w-full font-mono text-sm" rows={4} maxLength={3000} value={draft.prompt} onChange={e => set({ prompt: e.target.value })} /></Field>
    <div className="grid sm:grid-cols-2 gap-4"><Field label="Google TTS ovozi"><select className="input-field w-full" value={draft.ttsVoice} onChange={e => set({ ttsVoice: e.target.value })}>{['Kore', 'Puck', 'Charon', 'Fenrir', 'Aoede'].map(voice => <option key={voice} value={voice}>{voice}</option>)}</select></Field><Field label="Google TTS talaffuz uslubi"><textarea className="input-field w-full" rows={2} maxLength={300} value={draft.ttsStyle} onChange={e => set({ ttsStyle: e.target.value })} /></Field></div>
    <div className="grid sm:grid-cols-2 gap-4"><Field label="Edge: yaponcha ovoz"><select className="input-field w-full" value={draft.jaVoice} onChange={e => set({ jaVoice: e.target.value })}><option value="ja-JP-NanamiNeural">Nanami</option><option value="ja-JP-KeitaNeural">Keita</option></select></Field><Field label="Edge: o‘zbekcha ovoz"><select className="input-field w-full" value={draft.uzVoice} onChange={e => set({ uzVoice: e.target.value })}><option value="uz-UZ-MadinaNeural">Madina</option><option value="uz-UZ-SardorNeural">Sardor</option></select></Field></div>
    <div className="flex items-center gap-4 flex-wrap"><Toggle label="Xarakter yoqilgan" checked={draft.enabled} onChange={enabled => set({ enabled })} /><span className="flex-1" /><button disabled={busy || !dirty} onClick={() => void act(() => api.put(`/ai/admin/companions/characters/${character.id}`, draft), 'Xarakter saqlandi.')} className="btn-primary flex gap-2 items-center disabled:opacity-40"><Save size={16} />Saqlash</button></div>
  </article>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block"><span className="block text-sm text-text-secondary mb-2">{label}</span>{children}</label>; }
function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) { return <label className="flex gap-2 items-center text-sm cursor-pointer"><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />{label}</label>; }
