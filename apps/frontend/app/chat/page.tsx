'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Mic, MicOff, PhoneOff, ArrowLeft, X, RotateCcw, Headphones } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { aiApi, aiError, type AiMe, type AiSession } from '@/lib/ai';
import { useSenseiCall, type CallPhase } from '@/lib/useSenseiCall';
import { usePremiumGate, usePremiumSheet } from '@/components/premium/PremiumSheet';

const LABELS: Record<CallPhase, string> = { idle: 'Suhbat to‘xtatildi', connecting: 'Mikrofon ulanmoqda', listening: 'Sizni tinglayapman', thinking: 'Bir oz o‘ylab olay…', speaking: 'Sensei gapiryapti', muted: 'Mikrofon o‘chirilgan', error: 'Suhbat to‘xtab qoldi' };
const FOXES: Record<string, string> = { angry: 'angry', strict: 'strict', classic: 'classic', friendly: 'friendly' };

export default function ChatPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const [me, setMe] = useState<AiMe | null>(null);
  const [index, setIndex] = useState(0);
  const [session, setSession] = useState<AiSession | null>(null);
  const [adult, setAdult] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [agree, setAgree] = useState(false);
  const [age, setAge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const rail = useRef<HTMLDivElement>(null);
  // Sensei AI is a Premium section: free learners see it behind the paywall.
  usePremiumGate('ai');
  const { openPremium } = usePremiumSheet();
  const call = useSenseiCall((detail) => openPremium('ai', { detail }));
  const persona = me?.personas[index];
  const current = me?.personas.find(p => p.id === session?.personaId) || persona;
  async function load() { try { const value = await aiApi.me(); setMe(value); setIndex(i => Math.min(i, value.personas.length - 1)); } catch (e) { setError(aiError(e)); } }
  useEffect(() => { if (isAuthenticated) void load(); }, [isAuthenticated]);
  async function begin(overrideAdultConsent = false) {
    if (!persona || busy) return;
    if (adult && !me?.adultAccepted && !overrideAdultConsent) { setAgree(false); setAge(false); setConsentOpen(true); return; }
    setBusy(true); setError('');
    try { const value = { ...await aiApi.start(persona.id, adult), turns: [] }; setSession(value); await call.start(value.id); }
    catch (e) { setError(aiError(e)); } finally { setBusy(false); }
  }
  async function accept() {
    if (!me || !age || !agree) return;
    setBusy(true); setError('');
    try { setMe(await aiApi.consent(me.termsVersion, true)); setConsentOpen(false); const value = { ...await aiApi.start(persona!.id, true), turns: [] }; setSession(value); await call.start(value.id); }
    catch (e) { setError(aiError(e)); } finally { setBusy(false); }
  }
  function end() { call.end(); setSession(null); void load(); }
  const choose = (i: number) => { setAdult(false); setIndex(i); rail.current?.children[i]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); };
  if (isLoading) return <div className="p-12 text-center">Yuklanmoqda…</div>;
  if (!isAuthenticated) return <div className="max-w-md mx-auto p-10 text-center"><h1 className="text-3xl font-bold mb-5">Sensei AI</h1><p className="mb-6">Oq tulki bilan yaponcha ovozli suhbat.</p><Link className="btn-primary" href="/auth/login">Kirish</Link></div>;
  return <main className="max-w-2xl mx-auto px-5 py-6 pb-24">
    <header className="flex items-center justify-between mb-8"><div><p className="text-[10px] tracking-[.24em] text-primary uppercase">KitsuGO · voice beta</p><h1 className="text-xl font-bold mt-1">Sensei AI</h1></div><Headphones size={23} className="text-text-muted" /></header>
    {error && <p role="alert" className="rounded-2xl bg-danger/10 text-danger p-4 mb-5">{error}<button onClick={() => void load()} className="underline ml-3">Qayta yuklash</button></p>}
    {!me ? <p className="text-center py-20 text-text-secondary">Xarakterlar yuklanmoqda…</p> : !me.enabled ? <p className="card-glass p-8">AI vaqtincha o‘chirilgan. Keyinroq qayting.</p> : !session ? <>
      <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">Suhbatdoshingizni tanlang.</h2><p className="text-text-secondary text-sm mt-3 mb-7">Har bir tulkining o‘z fe’li bor. Surib tanlang va gap boshlang.</p>
      <div ref={rail} onScroll={e => { const i = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth); if (i !== index) { setIndex(i); setAdult(false); } }} className="flex snap-x snap-mandatory overflow-x-auto rounded-[2rem]" style={{ scrollbarWidth: 'none' }}>
        {me.personas.map(p => <article key={p.id} className="shrink-0 w-full snap-center rounded-[2rem] text-center p-7 sm:p-9 border" style={{ borderColor: `${p.color}35`, background: `radial-gradient(ellipse at 50% 38%, ${p.color}20, transparent 70%)` }}><Image src={`/ai/${FOXES[p.id] || 'classic'}.png`} width={300} height={300} alt={p.name} className="w-64 h-64 sm:w-72 sm:h-72 object-contain mx-auto drop-shadow-xl" priority={p.id === 'angry'} /><div className="inline-flex items-center gap-2 text-[10px] tracking-[.2em] uppercase mt-3" style={{ color: p.color }}><span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: p.color }} />Yaponcha suhbat</div><h3 className="text-2xl font-bold mt-3">{p.name}</h3><p className="text-sm text-text-secondary mt-3 max-w-xs mx-auto min-h-10">{p.description}</p></article>)}
      </div>
      <div className="flex items-center justify-center gap-3 my-5"><button disabled={index === 0} aria-label="Oldingi xarakter" onClick={() => choose(index - 1)} className="p-2 disabled:opacity-20"><ChevronLeft size={20} /></button>{me.personas.map((p, i) => <button aria-label={p.name} aria-pressed={i === index} key={p.id} onClick={() => choose(i)} className="h-1.5 rounded-full transition-all" style={{ width: i === index ? 24 : 6, backgroundColor: i === index ? p.color : '#8885' }} />)}<button disabled={index === me.personas.length - 1} aria-label="Keyingi xarakter" onClick={() => choose(index + 1)} className="p-2 disabled:opacity-20"><ChevronRight size={20} /></button></div>
      {persona?.adultAllowed && me.adultAvailable && <label className="flex items-center justify-between gap-4 border border-border rounded-2xl p-4 mb-4 cursor-pointer"><span><b className="text-sm">18+ hazil</b><span className="block text-xs text-text-muted mt-1">Keskinroq kinoya. Faqat rozilik bilan.</span></span><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} className="w-5 h-5 accent-primary" /></label>}
      <button className="btn-primary w-full py-4 rounded-2xl flex gap-3 justify-center items-center disabled:opacity-50" disabled={busy || !persona} onClick={() => void begin()}><Mic size={20} />{busy ? 'Ulanmoqda…' : 'Gaplashishni boshlash'}</button>
      <p className="text-center text-xs text-text-muted mt-4">Mikrofonni yoqing. Gapiring. Sensei javobini tinglang.</p>
      {me.adultAccepted && <button onClick={async () => { try { setMe(await aiApi.consent(me.termsVersion, false)); setAdult(false); } catch (e) { setError(aiError(e)); } }} className="block mx-auto text-xs text-text-muted underline mt-4">18+ roziligini bekor qilish</button>}
    </> : <section className="fixed inset-0 z-40 bg-background px-6 py-7 flex flex-col items-center text-center">
      <div className="w-full flex items-center gap-3"><button aria-label="Suhbatni tugatib qaytish" onClick={end}><ArrowLeft size={21} /></button><div className="flex-1 text-left"><p className="font-semibold text-sm">{current?.name || 'Sensei'}</p><p className="text-[10px] text-text-muted mt-0.5">{session.adult ? '18+ hazil · ' : ''}Ovozli suhbat</p></div><span className="text-[10px] tracking-widest text-text-muted">LIVE</span></div>
      <div className="flex-1 flex flex-col items-center justify-center w-full py-10">
        <button aria-label={call.phase === 'speaking' ? 'Sensei ovozini to‘xtatib gapirish' : 'Sensei tinglayapti'} onClick={call.interrupt} className="relative w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center outline-none" style={{ '--fox-tint': current?.color || '#9AAE47' } as React.CSSProperties}>
          <span className={`absolute inset-4 rounded-full transition-all duration-300 ${call.phase === 'thinking' ? 'animate-pulse' : ''}`} style={{ background: `radial-gradient(circle, ${current?.color || '#9AAE47'}28, transparent 70%)`, transform: `scale(${1 + call.level * .3})` }} />
          <Image src="/ai/fox-welcome.png" width={300} height={300} alt="KitsuGO oq tulkisi" className={`relative w-64 h-64 sm:w-72 sm:h-72 object-contain drop-shadow-xl transition-transform duration-200 ${call.phase === 'speaking' ? 'animate-[pulse_2s_ease-in-out_infinite]' : ''}`} style={{ transform: `translateY(${-call.level * 7}px) scale(${1 + call.level * .035})` }} priority />
        </button>
        <div className="h-9 flex items-center gap-1 mb-5" aria-hidden>{[.35, .6, .85, 1, .7, .5, .8, .4, .65].map((value, i) => <span key={i} className={`w-1 rounded-full transition-all duration-150 ${call.phase === 'speaking' ? 'animate-pulse' : ''}`} style={{ height: call.phase === 'speaking' ? 8 + value * 18 : 4 + value * call.level * 30, backgroundColor: current?.color || '#9AAE47', animationDelay: `${i * 110}ms`, opacity: call.phase === 'idle' ? .2 : .8 }} />)}</div>
        <p role="status" aria-live="polite" className="text-lg font-medium">{LABELS[call.phase]}</p><p className="text-xs text-text-muted mt-3 max-w-xs leading-relaxed">{call.phase === 'listening' ? 'Bemalol gapiring. To‘xtaganingizda javob beraman.' : call.phase === 'speaking' ? 'Gapirmoqchi bo‘lsangiz tulkini bosing.' : call.phase === 'thinking' ? 'Yaponcha suhbatimiz davom etadi.' : call.phase === 'muted' ? 'Davom etish uchun mikrofonni yoqing.' : ''}</p>
        {call.error && <div className="max-w-sm mt-5 text-danger text-sm"><p role="alert">{call.error}</p><button onClick={call.resume} className="flex gap-2 items-center mx-auto underline mt-3"><RotateCcw size={15} />Davom etish</button></div>}
        {call.phase === 'idle' && <button onClick={() => void call.start(session.id)} className="btn-primary mt-5">Suhbatni davom ettirish</button>}
      </div>
      <div className="flex items-center justify-center gap-6"><button aria-label={call.muted ? 'Mikrofonni yoqish' : 'Mikrofonni o‘chirish'} onClick={call.toggleMute} className={`w-16 h-16 rounded-full flex items-center justify-center border ${call.muted ? 'bg-primary/15 border-primary text-primary' : 'border-border bg-surface'}`}>{call.muted ? <MicOff size={23} /> : <Mic size={23} />}</button><button aria-label="Suhbatni tugatish" onClick={end} className="w-16 h-16 rounded-full bg-danger/15 text-danger flex items-center justify-center"><PhoneOff size={23} /></button></div>
      <p className="text-[10px] text-text-muted mt-7">AI javoblari xato bo‘lishi mumkin.</p>
    </section>}
    {consentOpen && <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-5" role="dialog" aria-modal="true" aria-labelledby="adult-title"><div className="w-full max-w-md bg-surface border border-border rounded-3xl p-6"><div className="flex justify-between items-center"><h2 id="adult-title" className="text-xl font-bold">18+ hazilga tayyormisiz?</h2><button aria-label="Yopish" onClick={() => setConsentOpen(false)}><X size={21} /></button></div><p className="text-sm text-text-secondary mt-4 leading-relaxed">Bu rejimda Sensei keskinroq hazil va qo‘pol iboralar ishlatishi mumkin. Istalgan payt chiqishingiz mumkin.</p><Link href="/ai-terms" target="_blank" className="text-primary underline text-sm inline-block mt-4">18+ rejim shartlarini o‘qish ↗</Link><label className="flex items-start gap-3 text-sm mt-6"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} className="mt-0.5" />Shartlarga roziman.</label><label className="flex items-start gap-3 text-sm mt-4"><input type="checkbox" checked={age} onChange={e => setAge(e.target.checked)} className="mt-0.5" />Men 18 yoshdaman yoki undan kattaman.</label><button disabled={busy || !agree || !age} onClick={() => void accept()} className="btn-primary w-full py-3 mt-6 disabled:opacity-40">{busy ? 'Ulanmoqda…' : 'Roziman, suhbatni boshlash'}</button></div></div>}
  </main>;
}
