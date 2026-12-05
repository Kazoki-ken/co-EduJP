import type { Ref } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

export type PlayerHandle = { seekTo: (ms: number) => void; play: () => void; pause: () => void };

export type PlayerProps = {
  playing: boolean;
  onTime: (ms: number) => void;
  onPlayingChange?: (playing: boolean) => void;
  onDuration?: (seconds: number) => void;
  onEnded?: () => void;
  onError?: (message: string) => void;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<PlayerHandle>;
};

/** YouTube IFrame API error codes → learner-facing text. */
export function youtubeErrorText(code: number): string {
  if (code === 100) return 'Video YouTube’dan o‘chirilgan.';
  if (code === 101 || code === 150) return 'Video egasi uni boshqa ilovalarda ko‘rsatishni taqiqlagan.';
  if (code === 153) return 'YouTube pleyeri ochilmadi. Ilovani yangilab ko‘ring.';
  return 'Video ochilmadi. Internetni tekshirib, qayta urining.';
}
