/**
 * Supertonic 3 text-to-speech, run on the phone with ONNX Runtime.
 *
 * A port of Supertone's reference pipeline (MIT, github.com/supertone-inc/supertonic,
 * nodejs/helper.js): text → duration predictor → text encoder → a few
 * flow-matching steps of the vector estimator → vocoder → 44.1 kHz audio.
 * It uses the int8 model files published by sherpa-onnx
 * (sherpa-onnx-supertonic-3-tts-int8-2026-05-11), whose graphs have the same
 * inputs as Supertone's, plus its voice.bin and unicode_indexer.bin.
 *
 * No React Native imports: the same file runs in Node for tests.
 */

/** The few ONNX Runtime pieces used here (onnxruntime-react-native / -web / -node). */
export type OrtTensor = { data: unknown; dims: readonly number[] };
export type OrtSession = { run(feeds: Record<string, OrtTensor>): Promise<Record<string, OrtTensor>>; release?(): Promise<void> };
export type Ort = {
  InferenceSession: { create(model: string | Uint8Array, options?: Record<string, unknown>): Promise<OrtSession> };
  Tensor: new (type: 'float32' | 'int64', data: Float32Array | BigInt64Array, dims: number[]) => OrtTensor;
};
export type SupertonicFiles = {
  /** Model sources: a file path (phone) or the bytes (tests). */
  durationPredictor: string | Uint8Array; textEncoder: string | Uint8Array; vectorEstimator: string | Uint8Array; vocoder: string | Uint8Array;
  /** tts.json */
  config: { ae: { sample_rate: number; base_chunk_size: number }; ttl: { chunk_compress_factor: number; latent_dim: number } };
  /** unicode_indexer.bin and voice.bin */
  indexer: Uint8Array; voices: Uint8Array;
};
export const LANGUAGES = ['en', 'ko', 'ja', 'ar', 'bg', 'cs', 'da', 'de', 'el', 'es', 'et', 'fi', 'fr', 'hi', 'hr', 'hu', 'id', 'it', 'lt', 'lv', 'nl', 'pl', 'pt', 'ro', 'ru', 'sk', 'sl', 'sv', 'tr', 'uk', 'vi', 'na'] as const;
export type Language = typeof LANGUAGES[number];
export type SynthOptions = { voice: number; speed?: number; steps?: number };

/** Supertone's text clean-up, then the language tags the model was trained with. */
export function preprocess(input: string, lang: Language): string {
  let text = input.normalize('NFKD');
  text = text.replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}]+/gu, '');
  const replacements: [string, string][] = [['–', '-'], ['‑', '-'], ['—', '-'], ['_', ' '], ['“', '"'], ['”', '"'], ['‘', "'"], ['’', "'"], ['´', "'"], ['`', "'"], ['[', ' '], [']', ' '], ['|', ' '], ['/', ' '], ['#', ' '], ['→', ' '], ['←', ' ']];
  for (const [from, to] of replacements) text = text.split(from).join(to);
  text = text.replace(/[♥☆♡©\\]/g, '');
  for (const [from, to] of [['@', ' at '], ['e.g.,', 'for example, '], ['i.e.,', 'that is, ']] as const) text = text.split(from).join(to);
  text = text.replace(/ ,/g, ',').replace(/ \./g, '.').replace(/ !/g, '!').replace(/ \?/g, '?').replace(/ ;/g, ';').replace(/ :/g, ':').replace(/ '/g, "'");
  text = text.replace(/"{2,}/g, '"').replace(/'{2,}/g, "'");
  text = text.replace(/\s+/g, ' ').trim();
  if (!/[.!?;:,'"')\]}…。」』】〉》›»]$/.test(text)) text += '.';
  return `<${lang}>${text}</${lang}>`;
}

/** voice.bin: six int64 dims (count, ttl rows, ttl cols, count, dp rows, dp cols), then every ttl style, then every dp style. */
function readVoices(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const dim = (i: number) => Number(view.getBigInt64(i * 8, true));
  const [count, ttlRows, ttlCols, , dpRows, dpCols] = [0, 1, 2, 3, 4, 5].map(dim);
  const floats = new Float32Array(bytes.buffer.slice(bytes.byteOffset + 48, bytes.byteOffset + bytes.byteLength));
  const ttlSize = ttlRows * ttlCols, dpSize = dpRows * dpCols;
  if (floats.length < count * (ttlSize + dpSize)) throw new Error('Supertonic: voice.bin is damaged.');
  return {
    count, ttlDims: [1, ttlRows, ttlCols], dpDims: [1, dpRows, dpCols],
    ttl: (voice: number) => floats.slice(voice * ttlSize, (voice + 1) * ttlSize),
    dp: (voice: number) => floats.slice(count * ttlSize + voice * dpSize, count * ttlSize + (voice + 1) * dpSize),
  };
}

export class Supertonic {
  readonly sampleRate: number;
  private readonly ort: Ort;
  private readonly sessions: { dp: OrtSession; enc: OrtSession; est: OrtSession; voc: OrtSession };
  private readonly config: SupertonicFiles['config'];
  private readonly indexer: Int32Array;
  private readonly voiceBank: ReturnType<typeof readVoices>;
  private constructor(ort: Ort, sessions: Supertonic['sessions'], config: SupertonicFiles['config'], indexer: Int32Array, voiceBank: ReturnType<typeof readVoices>) {
    this.ort = ort; this.sessions = sessions; this.config = config; this.indexer = indexer; this.voiceBank = voiceBank;
    this.sampleRate = config.ae.sample_rate;
  }

  static async load(ort: Ort, files: SupertonicFiles, options: Record<string, unknown> = {}) {
    const indexer = new Int32Array(files.indexer.buffer.slice(files.indexer.byteOffset, files.indexer.byteOffset + files.indexer.byteLength));
    const voices = readVoices(files.voices);
    // One at a time: four sessions at once doubles the peak memory on older phones.
    const dp = await ort.InferenceSession.create(files.durationPredictor, options);
    const enc = await ort.InferenceSession.create(files.textEncoder, options);
    const est = await ort.InferenceSession.create(files.vectorEstimator, options);
    const voc = await ort.InferenceSession.create(files.vocoder, options);
    return new Supertonic(ort, { dp, enc, est, voc }, files.config, indexer, voices);
  }

  get voiceCount() { return this.voiceBank.count; }

  /** One short piece of text (a sentence or two) in one language → mono audio in [-1, 1]. */
  async synthesize(text: string, lang: Language, { voice, speed = 1.05, steps = 8 }: SynthOptions): Promise<Float32Array> {
    const { ort } = this;
    if (voice < 0 || voice >= this.voiceBank.count) throw new Error(`Supertonic: there is no voice ${voice}.`);
    const prepared = preprocess(text, lang);
    // Characters the model has never seen are left out instead of read as something else.
    const known = Array.from(prepared).map(ch => { const code = ch.codePointAt(0)!; return code < this.indexer.length ? this.indexer[code] : -1; }).filter(id => id >= 0);
    const chars = known;
    const ids = BigInt64Array.from(known, id => BigInt(id));
    const textIds = new ort.Tensor('int64', ids, [1, chars.length]);
    const textMask = new ort.Tensor('float32', new Float32Array(chars.length).fill(1), [1, 1, chars.length]);
    const styleTtl = new ort.Tensor('float32', this.voiceBank.ttl(voice), this.voiceBank.ttlDims);
    const styleDp = new ort.Tensor('float32', this.voiceBank.dp(voice), this.voiceBank.dpDims);

    const { duration } = await this.sessions.dp.run({ text_ids: textIds, style_dp: styleDp, text_mask: textMask });
    const seconds = (duration.data as Float32Array)[0] / speed;
    const { text_emb: textEmb } = await this.sessions.enc.run({ text_ids: textIds, style_ttl: styleTtl, text_mask: textMask });

    const { sample_rate: rate, base_chunk_size: baseChunk } = this.config.ae;
    const compress = this.config.ttl.chunk_compress_factor;
    const wavLength = Math.floor(seconds * rate);
    const chunk = baseChunk * compress;
    const frames = Math.max(1, Math.floor((wavLength + chunk - 1) / chunk));
    const depth = this.config.ttl.latent_dim * compress;
    let latent = new Float32Array(depth * frames);
    for (let i = 0; i < latent.length; i++) {
      const u1 = Math.max(1e-10, Math.random()), u2 = Math.random();
      latent[i] = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    }
    const latentMask = new ort.Tensor('float32', new Float32Array(frames).fill(1), [1, 1, frames]);
    const totalStep = new ort.Tensor('float32', new Float32Array([steps]), [1]);
    for (let step = 0; step < steps; step++) {
      const out = await this.sessions.est.run({
        noisy_latent: new ort.Tensor('float32', latent, [1, depth, frames]), text_emb: textEmb, style_ttl: styleTtl,
        text_mask: textMask, latent_mask: latentMask, total_step: totalStep, current_step: new ort.Tensor('float32', new Float32Array([step]), [1]),
      });
      latent = new Float32Array(out.denoised_latent.data as Float32Array);
    }
    const { wav_tts: wav } = await this.sessions.voc.run({ latent: new ort.Tensor('float32', latent, [1, depth, frames]) });
    const samples = wav.data as Float32Array;
    return samples.length > wavLength ? samples.slice(0, wavLength) : new Float32Array(samples);
  }

  async release() { await Promise.all(Object.values(this.sessions).map(s => s.release?.())); }
}

/** 16-bit PCM WAV bytes, for the audio player. */
export function wavBytes(samples: Float32Array, sampleRate: number): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => { for (let i = 0; i < value.length; i++) bytes[at + i] = value.charCodeAt(i); };
  text(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVE');
  text(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) view.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true);
  return bytes;
}
