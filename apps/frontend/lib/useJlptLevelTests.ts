'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import type { LevelId } from '@/lib/jlpt';

/** A published test as GET /jlpt/levels/:level lists it. */
export interface LiveTest {
  id: string;
  section: string;
  number: number;
  title: string | null;
  minutes: number;
  questionCount: number;
  /** The learner's own best result, once they have sat this test. */
  best: { score: number; maxScore: number } | null;
}

/** lib/jlpt.ts ids are lowercase; the API speaks the enum. */
export const SECTION_KEYS: Record<string, string> = {
  moji: 'MOJI_GOI',
  bunpou: 'BUNPOU',
  dokkai: 'DOKKAI',
  choukai: 'CHOUKAI',
};

/** Published tests with questions in one section of `tests`. */
export const testsInSection = (tests: LiveTest[], sectionId: string): LiveTest[] =>
  tests.filter((t) => t.section === SECTION_KEYS[sectionId] && t.questionCount > 0);

/** Unfinished tests first, then the rest; the first one is "where to start". */
export const nextTest = (tests: LiveTest[]): LiveTest | undefined =>
  tests.find((t) => !t.best) ?? tests[0];

/**
 * The real tests of one level. `loaded` stays false until the first answer,
 * so screens can tell "no tests yet" apart from "still asking".
 */
export function useJlptLevelTests(level: LevelId) {
  const [state, setState] = useState<{ level: LevelId; tests: LiveTest[]; loaded: boolean }>({
    level,
    tests: [],
    loaded: false,
  });

  useEffect(() => {
    let cancelled = false;
    setState({ level, tests: [], loaded: false });
    api
      .get<{ tests: LiveTest[] }>(`/jlpt/levels/${level}`)
      .then((r) => !cancelled && setState({ level, tests: r.data.tests, loaded: true }))
      .catch(() => !cancelled && setState({ level, tests: [], loaded: true }));
    return () => {
      cancelled = true;
    };
  }, [level]);

  return state.level === level ? state : { level, tests: [], loaded: false };
}
