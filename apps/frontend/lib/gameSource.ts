'use client';

import { useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import type { GameSessionOptions } from '@/hooks/useGameSession';
import type { GameType } from '@/lib/types';

/**
 * One game, two sources (docs/GAMES_UNIFIED.md): every game page reads what it
 * plays from its URL.
 *
 *   words: ?topicId=… &name=… &due=1 &from=<topic page>
 *   kanji: ?source=kanji &set=saved|due|level|category &value=N5|<category id> &name=… &kanjiMode=meaning|reading
 */

export type KanjiSet = 'saved' | 'due' | 'level' | 'category';
export type KanjiMode = 'meaning' | 'reading';

/** Short game names for the end screen title ("<Game> tugadi"). */
export const GAME_SHORT_NAME: Record<GameType, string> = {
  FLASHCARD: 'Flashcard',
  TEST: 'Test',
  MATCH: 'Mos juftliklar',
  WRITE: 'Yozish',
  MIXED: 'Aralash mashq',
  BLOCKS: 'Blok jumboq',
  SHOOTER: 'Kosmik otishma',
};

/** The one name per game used on the hub, setup and game pages. */
export const GAME_NAME: Record<GameType, string> = {
  FLASHCARD: 'Flashcard',
  TEST: 'Variantli test',
  MATCH: 'Mos juftliklar',
  WRITE: 'Yozish amaliyoti',
  MIXED: 'Aralash mashq',
  BLOCKS: 'Blok jumboq',
  SHOOTER: 'Kosmik otishma',
};

export const KANJI_GAME_TYPES: GameType[] = ['FLASHCARD', 'TEST', 'MATCH'];

const KANJI_SETS: KanjiSet[] = ['saved', 'due', 'level', 'category'];

/** "Saqlangan kanjilar", "N5", "Bo‘lim: Tabiat", "Takrorlash". */
export function kanjiSetName(set: KanjiSet, value?: string, name?: string): string {
  if (set === 'due') return 'Takrorlash';
  if (set === 'level') return value || 'Kanji';
  if (set === 'category') return name ? `Bo‘lim: ${name}` : 'Bo‘lim kanjilari';
  return 'Saqlangan kanjilar';
}

export const KANJI_MODE_LABEL: Record<KanjiMode, string> = { meaning: 'ma’no', reading: 'o‘qilish' };

/** The games hub with the kanji set still chosen. */
export function kanjiHubHref(set: KanjiSet, value?: string): string {
  const p = new URLSearchParams({ source: 'kanji' });
  if (set === 'level' && value) p.set('set', value);
  else if (set === 'category' && value) { p.set('set', 'category'); p.set('category', value); }
  else p.set('set', set === 'category' ? 'saved' : set);
  return `/games?${p.toString()}`;
}

/** Link to a unified game page playing a kanji set. */
export function kanjiGameHref(
  path: string,
  q: { set: KanjiSet; value?: string; name?: string; kanjiMode?: KanjiMode },
): string {
  const p = new URLSearchParams({ source: 'kanji', set: q.set });
  if (q.value) p.set('value', q.value);
  if (q.name) p.set('name', q.name);
  if (q.kanjiMode) p.set('kanjiMode', q.kanjiMode);
  return `${path}?${p.toString()}`;
}

export interface GameSource {
  isKanji: boolean;
  kanjiSet: KanjiSet;
  kanjiValue?: string;
  kanjiMode: KanjiMode;
  topicId?: string;
  /** Words from the dashboard's review button (?due=1). */
  dueOnly: boolean;
  /** Close button and "Yopish": the topic page that opened the game, else the games hub. */
  closeHref: string;
  /** Session params for a kanji run (null for words). */
  kanjiOptions: Pick<GameSessionOptions, 'source' | 'set' | 'value' | 'kanjiMode'> | null;
  /** End screen subtitle before the mode/XP parts: "N5", "Saqlangan so‘zlar", "Mavzu: …". */
  setLabel: string;
  /** Kanji TEST only: "o‘qilish" / "ma’no". */
  modeLabel: string | null;
}

export function useGameSource(gameType: GameType): GameSource {
  const params = useSearchParams();
  const key = params.toString();
  return useMemo(() => {
    const p = new URLSearchParams(key);
    // Kanji plays FLASHCARD, TEST and MATCH only; the other games ignore the param.
    const isKanji = p.get('source') === 'kanji' && KANJI_GAME_TYPES.includes(gameType);
    const rawSet = p.get('set') as KanjiSet | null;
    const kanjiSet: KanjiSet = rawSet && KANJI_SETS.includes(rawSet) ? rawSet : 'saved';
    const kanjiValue = p.get('value') || undefined;
    const kanjiMode: KanjiMode = p.get('kanjiMode') === 'reading' ? 'reading' : 'meaning';
    const name = p.get('name') || undefined;
    const topicId = p.get('topicId') || undefined;
    const dueOnly = p.get('due') === '1' || p.get('review') === '1';
    const from = p.get('from');
    const fromPath = from && from.startsWith('/') && !from.startsWith('//') && !from.includes('\\') ? from : null;
    const closeHref = fromPath ?? (isKanji ? kanjiHubHref(kanjiSet, kanjiValue) : '/games');
    const setLabel = isKanji
      ? kanjiSetName(kanjiSet, kanjiValue, name)
      : dueOnly ? 'Takrorlash'
        : topicId ? (name ? `Mavzu: ${name}` : 'Mavzu so‘zlari')
          : 'Saqlangan so‘zlar';
    return {
      isKanji,
      kanjiSet,
      kanjiValue,
      kanjiMode,
      topicId,
      dueOnly,
      closeHref,
      kanjiOptions: isKanji
        ? { source: 'kanji' as const, set: kanjiSet, value: kanjiValue, ...(gameType === 'TEST' && { kanjiMode }) }
        : null,
      setLabel,
      modeLabel: isKanji && gameType === 'TEST' ? KANJI_MODE_LABEL[kanjiMode] : null,
    };
  }, [key, gameType]);
}

/** Words picked on GameSetup: "Takrorlash", "Mavzu: …", "Kitob: …" or the saved words. */
export function wordSetLabel(opts: { dueOnly?: boolean; topicName?: string; bookTitle?: string }): string {
  if (opts.dueOnly) return 'Takrorlash';
  if (opts.topicName) return `Mavzu: ${opts.topicName}`;
  if (opts.bookTitle) return `Kitob: ${opts.bookTitle}`;
  return 'Saqlangan so‘zlar';
}
