/** What a page does with a playing film, whether the file plays here or YouTube's player does. */
export interface Playback {
  time: () => number;
  duration: () => number;
  ended: () => boolean;
  paused: () => boolean;
  seek: (seconds: number) => void;
  play: () => void;
  pause: () => void;
  sound: (on: boolean) => void;
  /** seconds two films may drift apart before one is set again */
  slack: number;
}

export const fromVideo = (v: HTMLMediaElement): Playback => ({
  time: () => v.currentTime,
  duration: () => v.duration || 0,
  ended: () => v.ended,
  paused: () => v.paused,
  seek: (t) => { v.currentTime = Math.min(t, v.duration || t); },
  play: () => void v.play().catch(() => {}),
  pause: () => v.pause(),
  sound: (on) => { v.muted = !on; },
  slack: 0.12,
});
