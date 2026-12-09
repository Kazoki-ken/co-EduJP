/**
 * Sound for every game (answer feedback, the finish jingle, and the block
 * puzzle's effects and music), played from recorded MP3 files.
 *
 * The files live in `public/sounds/games` (CC0 recordings — see the README
 * there for sources). Effects are decoded once into Web Audio buffers so they
 * start instantly and can overlap; the background music streams through a
 * single looping <audio> element. Browsers refuse to start audio before a user
 * gesture, so everything is created lazily on the first play/`unlockAudio()`.
 *
 * Audio is best-effort throughout: a browser that blocks it, a missing file or
 * a failed decode must never break the game, so failures are swallowed.
 */

const BASE = '/sounds/games';

type Effect = 'pick' | 'place' | 'denied' | 'clear' | 'clear-big' | 'correct' | 'wrong' | 'over' | 'complete';

const EFFECTS: readonly Effect[] = ['pick', 'place', 'denied', 'clear', 'clear-big', 'correct', 'wrong', 'over', 'complete'];

/** Per-effect level, so quick UI ticks don't drown out the jingles. */
const LEVEL: Record<Effect, number> = {
  pick: 0.45,
  place: 0.6,
  denied: 0.55,
  clear: 0.7,
  'clear-big': 0.75,
  correct: 0.6,
  wrong: 0.55,
  over: 0.7,
  complete: 0.7,
};

const MASTER = 0.9;
const MUSIC_VOLUME = 0.28;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let music: HTMLAudioElement | null = null;
let musicWanted = false;
let muted = false;
/** True once Web Audio has failed, so we stop retrying on every single sound. */
let audioBroken = false;

const buffers = new Map<Effect, AudioBuffer>();
const loading = new Map<Effect, Promise<AudioBuffer | null>>();

/** One switch for every game. The key the block puzzle used first is still read. */
const MUTE_KEY = 'vocabjp:games:muted';
const LEGACY_MUTE_KEY = 'vocabjp:blocks:muted';

export const isMuted = (): boolean => {
  if (typeof window === 'undefined') return false;
  if (muted) return true;
  try {
    const saved = localStorage.getItem(MUTE_KEY) ?? localStorage.getItem(LEGACY_MUTE_KEY);
    return saved === '1';
  } catch { return false; }
};

export const setMuted = (value: boolean) => {
  muted = value;
  try {
    localStorage.setItem(MUTE_KEY, value ? '1' : '0');
    localStorage.removeItem(LEGACY_MUTE_KEY);
  } catch { /* ignore */ }
  if (master && ctx) {
    master.gain.setTargetAtTime(value ? 0 : MASTER, ctx.currentTime, 0.05);
  }
  if (value) stopMusic();
};

/** Returns the shared AudioContext, creating it on first use. */
const ensure = (): AudioContext | null => {
  if (typeof window === 'undefined' || audioBroken) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) { audioBroken = true; return null; }
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = isMuted() ? 0 : MASTER;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    audioBroken = true;
    return null;
  }
};

const load = (effect: Effect): Promise<AudioBuffer | null> => {
  const cached = buffers.get(effect);
  if (cached) return Promise.resolve(cached);
  const pending = loading.get(effect);
  if (pending) return pending;

  const c = ensure();
  if (!c) return Promise.resolve(null);

  const request = fetch(`${BASE}/${effect}.mp3`)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    // Callback form as well as the promise: older Safari only supports callbacks.
    .then((data) => new Promise<AudioBuffer>((resolve, reject) => {
      const result = c.decodeAudioData(data, resolve, reject);
      if (result && typeof result.then === 'function') result.then(resolve, reject);
    }))
    .then((buffer) => { buffers.set(effect, buffer); return buffer; })
    .catch(() => null)
    .finally(() => { loading.delete(effect); });

  loading.set(effect, request);
  return request;
};

/** Starts fetching and decoding every effect so the first move is not silent. */
const preload = () => { for (const effect of EFFECTS) void load(effect); };

/** Call from a click handler once, so later sounds are allowed to play. */
export const unlockAudio = () => {
  if (ensure()) preload();
};

const play = (effect: Effect) => {
  if (isMuted()) return;
  const c = ensure();
  if (!c || !master) return;

  const start = (buffer: AudioBuffer) => {
    if (isMuted() || !master) return;
    try {
      const source = c.createBufferSource();
      const gain = c.createGain();
      source.buffer = buffer;
      gain.gain.value = LEVEL[effect];
      source.connect(gain);
      gain.connect(master);
      source.start();
    } catch {
      // A single failed sound is never worth interrupting the game for.
    }
  };

  const ready = buffers.get(effect);
  if (ready) { start(ready); return; }

  // Not decoded yet (first use): play it as soon as it arrives, unless that
  // takes so long the sound would no longer match what happened on screen.
  const asked = performance.now();
  void load(effect).then((buffer) => {
    if (buffer && performance.now() - asked < 400) start(buffer);
  });
};

// ─── Effects ──────────────────────────────────────────────────────────────────

/** Picking a piece up. */
export const sfxPick = () => play('pick');

/** Dropping a piece onto the board. */
export const sfxPlace = () => play('place');

/** Rejected placement. */
export const sfxDenied = () => play('denied');

/** Line clear — clearing two or more lines at once gets the bigger jingle. */
export const sfxClear = (lines: number) => play(lines >= 2 ? 'clear-big' : 'clear');

export const sfxCorrect = () => play('correct');

export const sfxWrong = () => play('wrong');

export const sfxGameOver = () => play('over');

/** A question game's run is finished and its results are on screen. */
export const sfxComplete = () => play('complete');

/** Answer feedback for the question games. */
export const sfxAnswer = (correct: boolean) => (correct ? sfxCorrect() : sfxWrong());

// ─── Background music ─────────────────────────────────────────────────────────

/**
 * "Hot Springs Town" by Kistol (CC0) — a calm koto loop that stays out of the
 * way while the player reads vocabulary.
 */
export const startMusic = () => {
  if (typeof window === 'undefined' || isMuted()) return;
  musicWanted = true;
  try {
    if (!music) {
      music = new Audio(`${BASE}/music.mp3`);
      music.loop = true;
      music.preload = 'auto';
      music.volume = MUSIC_VOLUME;
    }
    if (music.paused) {
      void music.play().catch(() => {
        // Autoplay was refused (no gesture yet); the next startMusic() retries.
      });
    }
  } catch {
    // No <audio> support — play on without music.
  }
};

export const stopMusic = () => {
  musicWanted = false;
  try { music?.pause(); } catch { /* ignore */ }
};

/** Pause music while the tab is hidden; resume it on return if it was playing. */
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!music) return;
    if (document.hidden) { try { music.pause(); } catch { /* ignore */ } }
    else if (musicWanted && !isMuted()) startMusic();
  });
}
