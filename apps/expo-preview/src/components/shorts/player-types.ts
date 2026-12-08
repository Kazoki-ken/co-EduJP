import type { Ref } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

export type PlayerHandle = { seekTo: (ms: number) => void; play: () => void; pause: () => void; setRate: (rate: number) => void };

export type PlayerProps = {
  videoId: string;
  start: number | null;
  end: number | null;
  playing: boolean;
  /**
   * Our own controls sit over the video (Darslar design), so YouTube's are
   * hidden and the player does not take touches. Its logo and ads are left alone.
   */
  bare?: boolean;
  /**
   * YouTube's own controls stay and work, only drawn smaller (its title,
   * buttons and time): the player is laid out larger and scaled down, so the
   * video still fills the same box. Used where nothing of ours sits on the
   * video (design «Uzun 5/7»).
   */
  smallUi?: boolean;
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
  if (code === 152 || code === 153) return 'YouTube pleyeri ochilmadi. Ilovani yangilab ko‘ring.';
  return 'Video ochilmadi. Internetni tekshirib, qayta urining.';
}

/**
 * With our controls on top (bare), YouTube's own title, logo and buttons are
 * drawn at this size: the player is laid out larger and scaled down, so the
 * video still fills the box while YouTube's text stays small and out of the way.
 */
export const BARE_UI_SCALE = 0.5;
/** YouTube's controls with `smallUi`: smaller, but still big enough to tap. */
export const SMALL_UI_SCALE = 0.65;

/** How much YouTube's own drawing is scaled down (1 = as YouTube draws it). */
export const uiScale = (bare: boolean, smallUi: boolean) => (bare ? BARE_UI_SCALE : smallUi ? SMALL_UI_SCALE : 1);

/** IFrame player options shared by the native and web players. */
export function playerVars(start: number | null, end: number | null, bare: boolean, origin: string) {
  return {
    playsinline: 1, rel: 0, iv_load_policy: 3, origin,
    controls: bare ? 0 : 1, disablekb: bare ? 1 : 0, fs: bare ? 0 : 1,
    ...(start != null && { start }), ...(end != null && { end }),
  };
}
