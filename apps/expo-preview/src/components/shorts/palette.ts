import { useTheme } from '../../lib/theme';

/**
 * Darslar (Video) colours. Screens and sheets follow the app's day/night
 * setting (`useVideoTheme`); whatever sits on the moving picture — the shorts
 * feed, the subtitles over a video, the full-screen player — stays on the
 * night palette `D`, so it reads on any frame.
 */
export type VideoPalette = {
  background: string; surface: string; surfaceSoft: string; border: string;
  primary: string; accent: string; onPrimary: string;
  text: string; soft: string; secondary: string; muted: string;
  scrim: string; danger: string; like: string;
  /** Soft green fill: the line being said, a right answer. */
  positiveSoft: string; ruleOn: string;
  /** Amber: the learner's wrong answer. */
  warn: string; warnSoft: string;
  /** Level text on a light tint of the same colour (Oson / O‘rtacha / Qiyin). */
  level: { EASY: string; MEDIUM: string; HARD: string };
};

export const DARK: VideoPalette = {
  background: '#161514', surface: '#1F1D1C', surfaceSoft: '#2A2725', border: '#3A3532',
  primary: '#9AAE47', accent: '#C3D383', onPrimary: '#202817',
  text: '#FAF9F6', soft: '#D7D2CB', secondary: '#B3ABA2', muted: '#8F8983',
  scrim: 'rgba(22,21,20,0.55)', danger: '#FF6B8D', like: '#FF6B8D',
  positiveSoft: '#2D3217', ruleOn: 'rgba(195,211,131,0.28)',
  warn: '#F0BC63', warnSoft: '#342A18',
  level: { EASY: '#C3D383', MEDIUM: '#F0BC63', HARD: '#F2A08E' },
};

/** The app's "Matcha bog‘i" day colours (lib/theme lightColors), with the Darslar accents darkened to read on white. */
export const LIGHT: VideoPalette = {
  background: '#F7FAEF', surface: '#FFFFFF', surfaceSoft: '#EDF2E2', border: '#DCE6C6',
  primary: '#8DB33A', accent: '#4C7212', onPrimary: '#1D2A12',
  text: '#1D2A12', soft: '#36422B', secondary: '#4F5B43', muted: '#6E7B5C',
  scrim: 'rgba(29,42,18,0.45)', danger: '#D92350', like: '#D92350',
  positiveSoft: '#EAF3D6', ruleOn: 'rgba(76,114,18,0.22)',
  warn: '#875508', warnSoft: '#FFF1D5',
  level: { EASY: '#4C7212', MEDIUM: '#875508', HARD: '#B4412E' },
};

/** Over the picture: always the night palette. */
export const D = DARK;

const cache = new WeakMap<(p: VideoPalette) => unknown, { dark?: unknown; light?: unknown }>();

/** The palette for the app's current mode, and styles built from it (cached per mode). */
export function useVideoTheme<T = undefined>(createStyles?: (p: VideoPalette) => T): { D: VideoPalette; styles: T; dark: boolean } {
  const { mode } = useTheme();
  const dark = mode === 'dark';
  const palette = dark ? DARK : LIGHT;
  let styles = undefined as T;
  if (createStyles) {
    let entry = cache.get(createStyles);
    if (!entry) { entry = {}; cache.set(createStyles, entry); }
    const key = dark ? 'dark' : 'light';
    if (!(key in entry)) entry[key] = createStyles(palette);
    styles = entry[key] as T;
  }
  return { D: palette, styles, dark };
}
