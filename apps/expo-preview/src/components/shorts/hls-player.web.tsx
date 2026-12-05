import HlsPlayer_, { Events } from 'hls.js';
import { useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { PlayerProps } from './player-types';

/** Browser build: native HLS on Safari, hls.js elsewhere. */
export function HlsPlayer({ url, playing, onTime, onPlayingChange, onDuration, onEnded, onError, style, ref, fit = 'contain' }: PlayerProps & { url: string; fit?: 'contain' | 'cover' }) {
  const video = useRef<HTMLVideoElement>(null);
  const fail = useRef(onError);
  fail.current = onError;
  useImperativeHandle(ref, () => ({
    seekTo: ms => { if (video.current) { video.current.currentTime = Math.max(0, ms / 1000); void video.current.play().catch(() => {}); } },
    play: () => { void video.current?.play().catch(() => {}); },
    pause: () => video.current?.pause(),
  }));
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (element.canPlayType('application/vnd.apple.mpegurl')) { element.src = url; return () => { element.removeAttribute('src'); element.load(); }; }
    // eslint-disable-next-line import/no-named-as-default-member -- static method in hls.js types
    if (!HlsPlayer_.isSupported()) { fail.current?.('Brauzer video strimingni qo‘llamaydi.'); return; }
    const hls = new HlsPlayer_({ enableWorker: true });
    hls.loadSource(url); hls.attachMedia(element);
    hls.on(Events.ERROR, (_event, data) => { if (data.fatal) fail.current?.('Video yuklanmadi. Internetni tekshiring.'); });
    return () => hls.destroy();
  }, [url]);
  useEffect(() => { if (playing) void video.current?.play().catch(() => {}); else video.current?.pause(); }, [playing]);
  return <View style={[styles.frame, style]}>
    <video ref={video} controls playsInline style={{ width: '100%', height: '100%', objectFit: fit, background: '#000' }}
      onTimeUpdate={event => onTime(event.currentTarget.currentTime * 1000)} onPlay={() => onPlayingChange?.(true)} onPause={() => onPlayingChange?.(false)}
      onLoadedMetadata={event => onDuration?.(event.currentTarget.duration)} onEnded={() => onEnded?.()} />
  </View>;
}

const styles = StyleSheet.create({ frame: { backgroundColor: '#000', overflow: 'hidden' } });
