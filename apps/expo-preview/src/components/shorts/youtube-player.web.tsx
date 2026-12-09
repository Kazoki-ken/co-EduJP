import { useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { playerVars, uiScale, youtubeErrorText, type PlayerProps } from './player-types';

type YTPlayer = { playVideo(): void; pauseVideo(): void; seekTo(seconds: number, allowSeekAhead: boolean): void; setPlaybackRate(rate: number): void; getCurrentTime(): number; getDuration(): number; destroy(): void };
type YTNamespace = { Player: new (element: HTMLElement, options: unknown) => YTPlayer };
declare global { interface Window { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void } }

let apiReady: Promise<YTNamespace> | null = null;
function loadApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiReady ??= new Promise(resolve => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { previous?.(); resolve(window.YT!); };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(script);
  });
  return apiReady;
}

/** Browser build: the official IFrame Player API. */
export function YouTubePlayer({ videoId, start, end, playing, bare = false, smallUi = false, onTime, onPlayingChange, onDuration, onEnded, onError, style, ref }: PlayerProps) {
  const host = useRef<View>(null);
  const player = useRef<YTPlayer | null>(null);
  const ready = useRef(false);
  const wantPlaying = useRef(playing);
  const callbacks = useRef({ onTime, onPlayingChange, onDuration, onEnded, onError });
  callbacks.current = { onTime, onPlayingChange, onDuration, onEnded, onError };
  useImperativeHandle(ref, () => ({
    seekTo: ms => { player.current?.seekTo(Math.max(0, ms / 1000), true); player.current?.playVideo(); },
    play: () => player.current?.playVideo(),
    pause: () => player.current?.pauseVideo(),
    setRate: rate => player.current?.setPlaybackRate(rate),
  }));
  useEffect(() => {
    wantPlaying.current = playing;
    if (!ready.current) return;
    if (playing) player.current?.playVideo(); else player.current?.pauseVideo();
  }, [playing]);
  useEffect(() => {
    let alive = true, timer: ReturnType<typeof setInterval> | undefined;
    const mount = document.createElement('div');
    // Lay the player out larger and scale it down, so YouTube's own text and buttons are small while the video fills the box.
    const scale = uiScale(bare, smallUi);
    const box = document.createElement('div');
    Object.assign(box.style, scale < 1
      ? { position: 'absolute', left: '0', top: '0', width: `${100 / scale}%`, height: `${100 / scale}%`, transform: `scale(${scale})`, transformOrigin: '0 0' }
      : { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%' });
    box.appendChild(mount);
    (host.current as unknown as HTMLElement).appendChild(box);
    const tick = () => { if (player.current) callbacks.current.onTime(player.current.getCurrentTime() * 1000); };
    void loadApi().then(YT => {
      if (!alive) return;
      player.current = new YT.Player(mount, {
        width: '100%', height: '100%', videoId,
        playerVars: playerVars(start, end, bare, window.location.origin),
        events: {
          onReady: () => { ready.current = true; callbacks.current.onDuration?.(player.current!.getDuration()); if (wantPlaying.current) player.current!.playVideo(); },
          onStateChange: (event: { data: number }) => {
            // Buffering (3) and cued (5) are not a pause; reporting them would pause the video.
            if (event.data === 1 || event.data === 2 || event.data === 0) callbacks.current.onPlayingChange?.(event.data === 1);
            clearInterval(timer);
            if (event.data === 1) timer = setInterval(tick, 100); else tick();
            if (event.data === 0) callbacks.current.onEnded?.();
          },
          onError: (event: { data: number }) => callbacks.current.onError?.(youtubeErrorText(event.data)),
        },
      });
    });
    return () => { alive = false; clearInterval(timer); ready.current = false; player.current?.destroy(); player.current = null; box.remove(); };
  }, [videoId, start, end, bare, smallUi]);
  return <View ref={host} style={[styles.frame, style]} pointerEvents={bare ? 'none' : 'auto'} />;
}

const styles = StyleSheet.create({ frame: { backgroundColor: '#000', overflow: 'hidden' } });
