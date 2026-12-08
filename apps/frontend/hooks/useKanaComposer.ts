'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  KANA_KEYS, flushRomaji, inScript, isRomajiChar, modifyKana, romajiToKana,
  type FlickDir, FLICK_DIRS, type KanaScript,
} from '@/lib/kanaInput';

/**
 * State of a Japanese answer typed without a Japanese keyboard.
 *
 * `text` is what is written; while a key is being tapped repeatedly its last
 * character is still "pending" (あ → い → う…) until another key, →, or a short
 * pause commits it. `romaji` is the not-yet-converted tail typed on a physical
 * keyboard ("k" before "a" makes か).
 *
 * `mode` is 'kana' (our on-screen keyboard, no system keyboard pops up) or
 * 'native' (a plain input for people who have a Japanese IME); the choice is
 * remembered on this device.
 */

/** A repeated tap must follow within this pause to cycle the same key. */
export const TAP_CYCLE_MS = 1200;
const MODE_KEY = 'kitsugo.kanaKeyboard';

export type KanaMode = 'kana' | 'native';

interface State {
  text: string;
  romaji: string;
  pending: { keyId: string; step: number; nonce: number } | null;
  script: KanaScript;
  /** Bumped on every edit, so the field can pulse/shake per keystroke. */
  rev: number;
}

type Action =
  | { type: 'tap'; keyId: string }
  | { type: 'flick'; keyId: string; dir: FlickDir }
  | { type: 'commit'; nonce?: number }
  | { type: 'modify' }
  | { type: 'backspace' }
  | { type: 'clear' }
  | { type: 'space' }
  | { type: 'latin'; ch: string }
  | { type: 'insert'; text: string }
  | { type: 'set'; text: string }
  | { type: 'script' }
  | { type: 'reset' };

const chars = (s: string) => Array.from(s);
const dropLast = (s: string) => chars(s).slice(0, -1).join('');
const withRomajiFlushed = (s: State) => s.text + flushRomaji(s.romaji);

let nonceSeq = 0;

function reducer(s: State, a: Action): State {
  const next = (patch: Partial<State>): State => ({ ...s, ...patch, rev: s.rev + 1 });
  switch (a.type) {
    case 'tap': {
      const key = KANA_KEYS[a.keyId];
      if (!key) return s;
      if (s.pending?.keyId === a.keyId && !s.romaji) {
        const step = (s.pending.step + 1) % key.cycle.length;
        return next({
          text: dropLast(s.text) + inScript(key.cycle[step], s.script),
          pending: { keyId: a.keyId, step, nonce: ++nonceSeq },
        });
      }
      return next({
        text: withRomajiFlushed(s) + inScript(key.cycle[0], s.script),
        romaji: '',
        pending: { keyId: a.keyId, step: 0, nonce: ++nonceSeq },
      });
    }
    case 'flick': {
      const ch = KANA_KEYS[a.keyId]?.flick[FLICK_DIRS.indexOf(a.dir)];
      if (!ch) return s;
      return next({ text: withRomajiFlushed(s) + inScript(ch, s.script), romaji: '', pending: null });
    }
    case 'commit':
      if (a.nonce !== undefined && s.pending?.nonce !== a.nonce) return s;
      if (!s.pending && !s.romaji) return s;
      return { ...s, text: withRomajiFlushed(s), romaji: '', pending: null };
    case 'modify': {
      const text = withRomajiFlushed(s);
      const last = chars(text).pop();
      const changed = last && modifyKana(last);
      if (!changed) return s.romaji ? next({ text, romaji: '', pending: null }) : s;
      return next({ text: dropLast(text) + changed, romaji: '', pending: null });
    }
    case 'backspace':
      if (s.romaji) return next({ romaji: s.romaji.slice(0, -1) });
      if (!s.text) return s;
      return next({ text: dropLast(s.text), pending: null });
    case 'clear':
      return s.text || s.romaji ? next({ text: '', romaji: '', pending: null }) : s;
    case 'space':
      // While a kana is pending, space only confirms it (as on phone keyboards).
      if (s.pending || s.romaji) return { ...s, text: withRomajiFlushed(s), romaji: '', pending: null };
      return next({ text: s.text + ' ' });
    case 'latin': {
      const { out, rest } = romajiToKana(s.romaji + a.ch);
      return next({ text: s.text + inScript(out, s.script), romaji: rest, pending: null });
    }
    case 'insert':
      return next({ text: withRomajiFlushed(s) + a.text, romaji: '', pending: null });
    case 'set':
      return next({ text: a.text, romaji: '', pending: null });
    case 'script':
      return { ...s, script: s.script === 'hira' ? 'kata' : 'hira' };
    case 'reset':
      return { ...s, text: '', romaji: '', pending: null, rev: s.rev + 1 };
  }
}

export interface KanaComposer {
  /** What would be submitted now (a trailing "n" counts as ん). */
  value: string;
  text: string;
  romaji: string;
  pending: State['pending'];
  script: KanaScript;
  rev: number;
  mode: KanaMode;
  disabled: boolean;
  setMode: (mode: KanaMode) => void;
  tap: (keyId: string) => void;
  flick: (keyId: string, dir: FlickDir) => void;
  commit: () => void;
  modify: () => void;
  backspace: () => void;
  clear: () => void;
  space: () => void;
  toggleScript: () => void;
  setText: (text: string) => void;
  insert: (text: string) => void;
  reset: () => void;
  submit: () => void;
}

export function useKanaComposer({ onSubmit, disabled = false }: { onSubmit: (value: string) => void; disabled?: boolean }): KanaComposer {
  const [state, dispatch] = useReducer(reducer, { text: '', romaji: '', pending: null, script: 'hira', rev: 0 });
  const [mode, setModeState] = useState<KanaMode>('kana');

  useEffect(() => {
    try { if (localStorage.getItem(MODE_KEY) === 'native') setModeState('native'); } catch { /* private mode */ }
  }, []);
  const setMode = useCallback((m: KanaMode) => {
    setModeState(m);
    dispatch({ type: 'commit' });
    try { localStorage.setItem(MODE_KEY, m); } catch { /* private mode */ }
  }, []);

  // A pause ends the tap cycle, so tapping あ twice slowly writes ああ.
  const nonce = state.pending?.nonce;
  useEffect(() => {
    if (nonce === undefined) return;
    const id = window.setTimeout(() => dispatch({ type: 'commit', nonce }), TAP_CYCLE_MS);
    return () => window.clearTimeout(id);
  }, [nonce]);

  const value = state.text + flushRomaji(state.romaji);
  const latest = useRef({ value, disabled, onSubmit });
  latest.current = { value, disabled, onSubmit };

  const guarded = useCallback((action: Action) => {
    if (!latest.current.disabled) dispatch(action);
  }, []);

  const submit = useCallback(() => {
    const { value: v, disabled: off, onSubmit: send } = latest.current;
    if (off || !v.trim()) return;
    dispatch({ type: 'commit' });
    send(v);
  }, []);

  // Physical keyboard while our keyboard is shown: romaji → kana, ⌫, ↵.
  useEffect(() => {
    if (mode !== 'kana') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (latest.current.disabled) return;
      if (e.key === 'Enter') {
        // A focused button (top bar, "next") keeps its own Enter.
        if (t?.tagName === 'BUTTON' && !t.dataset.kanaKey) return;
        e.preventDefault(); submit();
      } else if (e.key === 'Backspace') { e.preventDefault(); dispatch({ type: 'backspace' }); }
      else if (e.key === ' ') { if (t?.tagName === 'BUTTON') return; e.preventDefault(); dispatch({ type: 'space' }); }
      else if (e.key.length === 1 && isRomajiChar(e.key)) { e.preventDefault(); dispatch({ type: 'latin', ch: e.key }); }
      else if (e.key.length === 1 && /[　-ヿ一-鿿]/.test(e.key)) { e.preventDefault(); dispatch({ type: 'insert', text: e.key }); }
    };
    const onPaste = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const pasted = e.clipboardData?.getData('text')?.trim();
      if (pasted && !latest.current.disabled) { e.preventDefault(); dispatch({ type: 'insert', text: pasted }); }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('paste', onPaste);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('paste', onPaste); };
  }, [mode, submit]);

  // Stable callbacks: parents may list them in effect deps (reset per word).
  const actions = useMemo(() => ({
    tap: (keyId: string) => guarded({ type: 'tap', keyId }),
    flick: (keyId: string, dir: FlickDir) => guarded({ type: 'flick', keyId, dir }),
    commit: () => guarded({ type: 'commit' }),
    modify: () => guarded({ type: 'modify' }),
    backspace: () => guarded({ type: 'backspace' }),
    clear: () => guarded({ type: 'clear' }),
    space: () => guarded({ type: 'space' }),
    toggleScript: () => dispatch({ type: 'script' }),
    setText: (text: string) => guarded({ type: 'set', text }),
    insert: (text: string) => guarded({ type: 'insert', text }),
    reset: () => dispatch({ type: 'reset' }),
  }), [guarded]);

  return useMemo(() => ({
    value, text: state.text, romaji: state.romaji, pending: state.pending, script: state.script, rev: state.rev,
    mode, disabled, setMode, submit, ...actions,
  }), [value, state, mode, disabled, setMode, submit, actions]);
}
