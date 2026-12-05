import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { PlayerProps } from './player-types';

/** Our own HLS videos (Cloudflare R2 behind a Worker) with expo-video. */
export function HlsPlayer({ url, playing, onTime, onPlayingChange, onDuration, onEnded, onError, style, ref, fit = 'contain' }: PlayerProps & { url: string; fit?: 'contain' | 'cover' }) {
  const player = useVideoPlayer({ uri: url, contentType: 'hls' }, video => { video.timeUpdateEventInterval = 0.25; video.loop = false; });
  const on = useRef({ onTime, onPlayingChange, onDuration, onEnded, onError });
  on.current = { onTime, onPlayingChange, onDuration, onEnded, onError };
  useImperativeHandle(ref, () => ({
    seekTo: ms => { player.currentTime = Math.max(0, ms / 1000); player.play(); },
    play: () => player.play(),
    pause: () => player.pause(),
  }));
  useEffect(() => { if (playing) player.play(); else player.pause(); }, [playing, player]);
  useEffect(() => {
    const subscriptions = [
      player.addListener('timeUpdate', value => on.current.onTime(value.currentTime * 1000)),
      player.addListener('playingChange', value => on.current.onPlayingChange?.(value.isPlaying)),
      player.addListener('playToEnd', () => on.current.onEnded?.()),
      player.addListener('statusChange', value => {
        if (value.status === 'readyToPlay') on.current.onDuration?.(player.duration);
        if (value.error) on.current.onError?.('Video yuklanmadi. Internetni tekshiring.');
      }),
    ];
    return () => subscriptions.forEach(subscription => subscription.remove());
  }, [player]);
  return <View style={[styles.frame, style]}>
    <VideoView player={player} style={StyleSheet.absoluteFill} nativeControls contentFit={fit} allowsPictureInPicture={false} />
  </View>;
}

const styles = StyleSheet.create({ frame: { backgroundColor: '#000', overflow: 'hidden' } });
