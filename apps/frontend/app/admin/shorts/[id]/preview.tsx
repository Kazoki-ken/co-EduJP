'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export type PreviewHandle = {
  currentMs: () => number; seek: (ms: number) => void; pause: () => void;
  /** Playback speed (0.5 helps when tapping word times). */
  rate: (r: number) => void;
  /** Plays from..to once and stops, to listen to one word. */
  playSpan: (fromMs: number, toMs: number) => void;
};
type Playback = { videoId: string; start: number | null; end: number | null };
type YTPlayer = { playVideo(): void; pauseVideo(): void; seekTo(s: number, a: boolean): void; getCurrentTime(): number; getDuration(): number; setPlaybackRate(r: number): void; getPlaybackRate(): number; destroy(): void };
type YTNamespace = { Player: new (el: HTMLElement, o: unknown) => YTPlayer };
declare global { interface Window { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void } }

let ytReady: Promise<YTNamespace> | null = null;
function loadYouTube(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  ytReady ??= new Promise((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { previous?.(); resolve(window.YT!); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);
  });
  return ytReady;
}

/** Editor preview: the official YouTube IFrame player, with its time readable for timing lines. */
export const ShortPreview = forwardRef<PreviewHandle, { playback: Playback; onTime: (ms: number) => void; onDuration: (s: number) => void }>(
  function ShortPreview({ playback, onTime, onDuration }, ref) {
    const host = useRef<HTMLDivElement>(null);
    const yt = useRef<YTPlayer | null>(null);
    const cb = useRef({ onTime, onDuration });
    cb.current = { onTime, onDuration };
    /** Where playSpan stops (video ms), checked by the time poll. */
    const stopAt = useRef<number | null>(null);

    useImperativeHandle(ref, () => ({
      currentMs: () => (yt.current?.getCurrentTime ? yt.current.getCurrentTime() * 1000 : 0),
      seek: (ms) => { stopAt.current = null; if (yt.current?.seekTo) { yt.current.seekTo(ms / 1000, true); yt.current.playVideo(); } },
      pause: () => { stopAt.current = null; yt.current?.pauseVideo?.(); },
      rate: (r) => yt.current?.setPlaybackRate?.(r),
      playSpan: (fromMs, toMs) => {
        if (!yt.current?.seekTo) return;
        yt.current.seekTo(fromMs / 1000, true);
        yt.current.playVideo();
        stopAt.current = toMs;
      },
    }));

    const key = `${playback.videoId}|${playback.start}|${playback.end}`;
    useEffect(() => {
      if (!host.current) return;
      let alive = true;
      const mount = document.createElement('div');
      host.current.appendChild(mount);
      // Checked every 50 ms so playSpan stops on the word; the page hears the time every 200 ms.
      let tick = 0;
      const timer = setInterval(() => {
        if (!yt.current?.getCurrentTime) return;
        const ms = yt.current.getCurrentTime() * 1000;
        if (tick++ % 4 === 0) cb.current.onTime(ms);
        if (stopAt.current !== null && ms >= stopAt.current) { stopAt.current = null; yt.current.pauseVideo(); }
      }, 50);
      void loadYouTube().then((YT) => {
        if (!alive) return;
        yt.current = new YT.Player(mount, {
          width: '100%', height: '100%', videoId: playback.videoId,
          playerVars: { playsinline: 1, rel: 0, origin: window.location.origin, ...(playback.start != null && { start: playback.start }), ...(playback.end != null && { end: playback.end }) },
          events: { onReady: () => cb.current.onDuration(yt.current?.getDuration() ?? 0) },
        });
      });
      return () => { alive = false; clearInterval(timer); yt.current?.destroy(); yt.current = null; mount.remove(); };
    }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- key covers the source

    return <div ref={host} className="h-full w-full [&>div]:h-full [&>iframe]:h-full [&>iframe]:w-full" />;
  },
);
