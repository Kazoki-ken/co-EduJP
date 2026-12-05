'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import Hls from 'hls.js';

export type PreviewHandle = { currentMs: () => number; seek: (ms: number) => void };
type Playback = { kind: 'youtube'; videoId: string; start: number | null; end: number | null } | { kind: 'hls'; url: string };
type YTPlayer = { playVideo(): void; seekTo(s: number, a: boolean): void; getCurrentTime(): number; getDuration(): number; destroy(): void };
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

/** Studio preview: YouTube IFrame API or our HLS, with the time readable for timing lines. */
export const ShortPreview = forwardRef<PreviewHandle, { playback: Playback; onTime: (ms: number) => void; onDuration: (s: number) => void }>(
  function ShortPreview({ playback, onTime, onDuration }, ref) {
    const host = useRef<HTMLDivElement>(null);
    const yt = useRef<YTPlayer | null>(null);
    const video = useRef<HTMLVideoElement>(null);
    const cb = useRef({ onTime, onDuration });
    cb.current = { onTime, onDuration };

    useImperativeHandle(ref, () => ({
      currentMs: () => (yt.current ? yt.current.getCurrentTime() * 1000 : (video.current?.currentTime ?? 0) * 1000),
      seek: (ms) => {
        if (yt.current) { yt.current.seekTo(ms / 1000, true); yt.current.playVideo(); }
        else if (video.current) { video.current.currentTime = ms / 1000; void video.current.play().catch(() => {}); }
      },
    }));

    const ytKey = playback.kind === 'youtube' ? `${playback.videoId}|${playback.start}|${playback.end}` : '';
    useEffect(() => {
      if (playback.kind !== 'youtube' || !host.current) return;
      let alive = true;
      const mount = document.createElement('div');
      host.current.appendChild(mount);
      const timer = setInterval(() => { if (yt.current?.getCurrentTime) cb.current.onTime(yt.current.getCurrentTime() * 1000); }, 200);
      void loadYouTube().then((YT) => {
        if (!alive) return;
        yt.current = new YT.Player(mount, {
          width: '100%', height: '100%', videoId: playback.videoId,
          playerVars: { playsinline: 1, rel: 0, origin: window.location.origin, ...(playback.start != null && { start: playback.start }), ...(playback.end != null && { end: playback.end }) },
          events: { onReady: () => cb.current.onDuration(yt.current?.getDuration() ?? 0) },
        });
      });
      return () => { alive = false; clearInterval(timer); yt.current?.destroy(); yt.current = null; mount.remove(); };
    }, [ytKey]); // eslint-disable-line react-hooks/exhaustive-deps -- ytKey covers the YouTube source

    const hlsUrl = playback.kind === 'hls' ? playback.url : '';
    useEffect(() => {
      const el = video.current;
      if (!hlsUrl || !el) return;
      if (el.canPlayType('application/vnd.apple.mpegurl')) { el.src = hlsUrl; return; }
      if (!Hls.isSupported()) return;
      const hls = new Hls();
      hls.loadSource(hlsUrl); hls.attachMedia(el);
      return () => hls.destroy();
    }, [hlsUrl]);

    return playback.kind === 'youtube'
      ? <div ref={host} className="h-full w-full [&>div]:h-full [&>iframe]:h-full [&>iframe]:w-full" />
      : <video ref={video} controls playsInline className="h-full w-full bg-black object-contain"
          onTimeUpdate={(e) => onTime(e.currentTarget.currentTime * 1000)} onLoadedMetadata={(e) => onDuration(e.currentTarget.duration)} />;
  },
);
