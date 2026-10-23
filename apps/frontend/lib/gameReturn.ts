'use client';

import { useSearchParams } from 'next/navigation';

/**
 * Where a game's back link and "go home" button lead. A topic page opens its
 * games with ?from=<its own path>, so the learner lands back in that topic
 * instead of the games hub. Only same-site paths are accepted.
 */
export function useGameReturn() {
  const from = useSearchParams().get('from');
  const topicPath = from && from.startsWith('/') && !from.startsWith('//') && !from.includes('\\') ? from : null;
  return {
    topicPath,
    href: topicPath ?? '/games',
    label: topicPath ? 'Mavzuga qaytish' : "O'yinlarga qaytish",
  };
}
