import type { ShortPlayback } from '../../lib/shorts-api';
import { HlsPlayer } from './hls-player';
import type { PlayerProps } from './player-types';
import { YouTubePlayer } from './youtube-player';

/** One player for both sources: YouTube embeds and our own HLS (R2). */
export function ShortPlayer({ playback, fit, ...props }: PlayerProps & { playback: ShortPlayback; fit?: 'contain' | 'cover' }) {
  return playback.kind === 'youtube'
    ? <YouTubePlayer videoId={playback.videoId} start={playback.start} end={playback.end} {...props} />
    : <HlsPlayer url={playback.url} fit={fit} {...props} />;
}
