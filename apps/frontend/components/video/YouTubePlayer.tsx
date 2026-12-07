'use client';

/**
 * The official YouTube IFrame player with YouTube's own controls hidden: our
 * subtitle and controls sit over it (design «Web 2»). The video stays
 * YouTube's — embedded, never downloaded.
 */

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export type PlayerHandle = {
  play: () => void; pause: () => void;
  seekTo: (ms: number) => void; currentMs: () => number;
  setRate: (rate: number) => void;
};

type YTPlayer = {
  playVideo(): void; pauseVideo(): void; seekTo(s: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number; getDuration(): number; setPlaybackRate(r: number): void; destroy(): void;
};
type YTNamespace = { Player: new (el: HTMLElement, options: unknown) => YTPlayer; PlayerState: { PLAYING: number; PAUSED: number; ENDED: number } };
type YTWindow = Window & { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void };

let ready: Promise<YTNamespace> | null = null;
function loadYouTube(): Promise<YTNamespace> {
  const w = window as YTWindow;
  if (w.YT?.Player) return Promise.resolve(w.YT);
  ready ??= new Promise((resolve) => {
    const previous = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => { previous?.(); resolve(w.YT!); };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(script);
  });
  return ready;
}

export const YouTubePlayer = forwardRef<PlayerHandle, {
  videoId: string; startMs?: number; endSec?: number | null; autoplay?: boolean;
  onTime?: (ms: number) => void; onDuration?: (seconds: number) => void;
  onPlayingChange?: (playing: boolean) => void; onEnded?: () => void; onError?: (message: string) => void;
  className?: string;
}>(function YouTubePlayer({ videoId, startMs = 0, endSec, autoplay = true, onTime, onDuration, onPlayingChange, onEnded, onError, className }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const yt = useRef<YTPlayer | null>(null);
  const cb = useRef({ onTime, onDuration, onPlayingChange, onEnded, onError });
  cb.current = { onTime, onDuration, onPlayingChange, onEnded, onError };

  useImperativeHandle(ref, () => ({
    play: () => yt.current?.playVideo?.(),
    pause: () => yt.current?.pauseVideo?.(),
    seekTo: (ms) => yt.current?.seekTo?.(ms / 1000, true),
    currentMs: () => (yt.current?.getCurrentTime ? yt.current.getCurrentTime() * 1000 : 0),
    setRate: (rate) => yt.current?.setPlaybackRate?.(rate),
  }));

  useEffect(() => {
    if (!host.current) return;
    let alive = true;
    const mount = document.createElement('div');
    host.current.appendChild(mount);
    const timer = window.setInterval(() => { if (yt.current?.getCurrentTime) cb.current.onTime?.(yt.current.getCurrentTime() * 1000); }, 100);
    void loadYouTube().then((YT) => {
      if (!alive) return;
      yt.current = new YT.Player(mount, {
        width: '100%', height: '100%', videoId,
        playerVars: {
          // YouTube's own controls and captions off: ours are drawn over the video.
          controls: 0, disablekb: 1, fs: 0, rel: 0, iv_load_policy: 3, cc_load_policy: 0, playsinline: 1,
          autoplay: autoplay ? 1 : 0, start: Math.floor(startMs / 1000), ...(endSec != null && { end: endSec }),
          origin: window.location.origin,
        },
        events: {
          onReady: () => cb.current.onDuration?.(yt.current?.getDuration() ?? 0),
          onStateChange: (event: { data: number }) => {
            if (event.data === YT.PlayerState.PLAYING) cb.current.onPlayingChange?.(true);
            else if (event.data === YT.PlayerState.PAUSED) cb.current.onPlayingChange?.(false);
            else if (event.data === YT.PlayerState.ENDED) { cb.current.onPlayingChange?.(false); cb.current.onEnded?.(); }
          },
          onError: (event: { data: number }) => cb.current.onError?.(
            event.data === 101 || event.data === 150 ? 'Video egasi uni boshqa saytlarda ko‘rsatishga ruxsat bermagan.'
              : event.data === 100 ? 'Video YouTube’dan olib tashlangan yoki yopiq.' : 'Video ochilmadi. Qayta urinib ko‘ring.'),
        },
      });
    });
    return () => { alive = false; window.clearInterval(timer); yt.current?.destroy(); yt.current = null; mount.remove(); };
    // The player is made once per video; a new start position would reload it.
  }, [videoId]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={host} className={`h-full w-full [&>div]:h-full [&>iframe]:h-full [&>iframe]:w-full ${className ?? ''}`} />;
});
