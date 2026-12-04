import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { aiApi, type DeviceSpeech } from './ai';

/**
 * «Telefon ovozi» (admin TTS): the reply is read by the phone's own voices,
 * so the server makes no audio at all — free, no limit, and the voice starts
 * as soon as the text arrives. Japanese runs get a Japanese voice; Uzbek runs
 * the phone's Uzbek voice, or a Turkish one (it reads Uzbek Latin well) when
 * there is none or the admin asks for it. All runs are queued at once, so the
 * phone reads them back to back.
 */
export type Segment = { lang: 'ja' | 'uz'; text: string };
const JAPANESE = /[぀-ヿ㐀-䶿一-鿿ｦ-ﾟ]/;
const LATIN = /[A-Za-zÀ-ɏ]/;

/** Splits a mixed reply into Japanese and Uzbek runs; spaces, digits and punctuation stay with the run they are in. */
export function splitLanguages(text: string): Segment[] {
  const out: Segment[] = [];
  let lang: Segment['lang'] | null = null, run = '';
  const flush = () => { const t = run.trim(); if (lang && /[\p{L}\p{N}]/u.test(t)) out.push({ lang, text: t }); run = ''; };
  for (const ch of text) {
    const kind = JAPANESE.test(ch) ? 'ja' : LATIN.test(ch) ? 'uz' : null;
    if (kind && lang && kind !== lang) {
      // Opening punctuation and spaces at the end of a run belong to the next one.
      flush();
    }
    if (kind) lang = kind;
    run += ch;
  }
  flush();
  // Neighbouring runs of one language (split by a stray symbol) read better as one.
  return out.reduce<Segment[]>((list, s) => {
    const last = list[list.length - 1];
    if (last?.lang === s.lang) last.text += ` ${s.text}`; else list.push({ ...s });
    return list;
  }, []);
}

// ─── Voices ──────────────────────────────────────────────────────────────────

const MALE = /otoya|hattori|cem|sardor|keita|male|-jad-|-jac-/i;
const FEMALE = /kyoko|o-ren|yelda|madina|nanami|female|-jab-|-htm-/i;
/** Apple's joke voices (Eddy, Grandma…) and robotic Eloquence ones. */
const NOVELTY = /eloquence|speech\.synthesis\.voice|novelty/i;
let voicesPromise: Promise<Speech.Voice[]> | null = null;
/** The phone's voices; iOS sometimes returns none on the first call, so it asks once more. */
export function deviceVoices(): Promise<Speech.Voice[]> {
  voicesPromise ??= (async () => {
    try {
      let voices = await Speech.getAvailableVoicesAsync();
      if (!voices.length) { await new Promise(r => setTimeout(r, 600)); voices = await Speech.getAvailableVoicesAsync(); }
      return voices;
    } catch { return []; }
  })().then(voices => { if (!voices.length) voicesPromise = null; return voices; });
  return voicesPromise;
}
function best(voices: Speech.Voice[], lang: string, female: boolean) {
  const score = (v: Speech.Voice) =>
    (NOVELTY.test(v.identifier) ? -10 : 0)
    + ((female ? FEMALE : MALE).test(`${v.name} ${v.identifier}`) ? 3 : (female ? MALE : FEMALE).test(`${v.name} ${v.identifier}`) ? -2 : 0)
    + (/premium/i.test(v.identifier) ? 3 : v.quality === Speech.VoiceQuality.Enhanced ? 2 : 0)
    + (/network/i.test(v.identifier) ? -1 : 0); // Android network voices need internet and start slower
  return voices.filter(v => v.language.toLowerCase().replace('_', '-').startsWith(lang)).sort((a, b) => score(b) - score(a))[0];
}
type Voicing = { language: string; voice?: string };
export async function pickVoices(speech: Pick<DeviceSpeech, 'female' | 'uzVoice'>): Promise<Record<Segment['lang'], Voicing>> {
  const voices = await deviceVoices();
  const ja = best(voices, 'ja', speech.female);
  const uz = speech.uzVoice === 'auto' ? best(voices, 'uz', speech.female) : undefined;
  const tr = best(voices, 'tr', speech.female);
  return {
    ja: { language: ja?.language || 'ja-JP', voice: ja?.identifier },
    uz: uz ? { language: uz.language, voice: uz.identifier } : { language: tr?.language || 'tr-TR', voice: tr?.identifier },
  };
}

// ─── Speaking ────────────────────────────────────────────────────────────────

export type SpeakHandlers = { onStart: () => void; onDone: () => void; onError: (error: Error) => void };
/** Reads the reply; returns a cancel function. Callbacks stop once cancelled. */
export function speakReply(speech: DeviceSpeech, handlers: SpeakHandlers): () => void {
  let cancelled = false, started = false;
  const segments = splitLanguages(speech.text);
  void (async () => {
    if (!segments.length) { handlers.onDone(); return; }
    let voicing: Awaited<ReturnType<typeof pickVoices>>;
    try { voicing = await pickVoices(speech); } catch (e) { if (!cancelled) handlers.onError(e as Error); return; }
    if (cancelled) return;
    segments.forEach((segment, index) => {
      const { language, voice } = voicing[segment.lang];
      Speech.speak(segment.text, {
        language, voice, rate: speech.rate,
        onStart: () => { if (!cancelled && !started) { started = true; handlers.onStart(); } },
        onDone: () => { if (!cancelled && index === segments.length - 1) handlers.onDone(); },
        onError: error => { if (!cancelled) { cancelled = true; void Speech.stop(); handlers.onError(error); } },
      });
    });
  })();
  return () => { if (cancelled) return; cancelled = true; void Speech.stop().catch(() => {}); };
}

/** Once per app run: tells the admin which Japanese/Uzbek/Turkish voices this phone has. */
let reported = false;
export function reportDeviceVoices() {
  if (reported) return; reported = true;
  void deviceVoices().then(voices => {
    const wanted = voices.filter(v => /^(ja|uz|tr)([-_]|$)/i.test(v.language))
      .map(v => ({ identifier: v.identifier.slice(0, 200), name: v.name.slice(0, 120), language: v.language.slice(0, 20), quality: /premium/i.test(v.identifier) ? 'Premium' : String(v.quality).slice(0, 20) }));
    const platform = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web';
    return aiApi.deviceVoices({ platform, os: String(Platform.Version).slice(0, 40), voices: wanted.slice(0, 200) });
  }).catch(() => { reported = false; });
}
