/** What the player page asks of the films it plays. */
import type { Ref } from 'react';
import type { Clip } from '../film/reel.ts';

export interface FilmsHandle {
  /** seconds into the clip in front */
  seconds: () => number;
  restart: () => void;
  /** runs it, or runs it on, inside a tap */
  resume: () => void;
}

export interface FilmsProps {
  clips: Clip[];
  /** which one is in front; past the last: none */
  at: number;
  /** this one has run to its end, or can't be played */
  onEnd: (at: number) => void;
  /** the browser will not start it without a tap */
  onBlocked: (blocked: boolean) => void;
  ref?: Ref<FilmsHandle>;
}
