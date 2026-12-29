/**
 * Their words reach the director only between two steps. A step can take minutes: a slow command, one that hangs. So
 * when words lie waiting and a step still runs after a moment, the director lets go of it. The step goes on beside it.
 */
/** A step that ends within this time is let to its end. */
export const MOMENT = 1000;

export interface Reach {
  /** words were handed on while it works */
  sent(): void;
  /** it takes up what was handed on, or its turn is over */
  heard(): void;
}
/** `letGo` is asked again until the words are heard: the step may begin only after them, and Claude Code lets go of a
 * command only when it has run for about three seconds. */
export function reach(letGo: () => void, moment = MOMENT): Reach {
  let waits: ReturnType<typeof setInterval> | undefined;
  const heard = () => { clearInterval(waits); waits = undefined; };
  return {
    sent() { waits ??= setInterval(letGo, moment); waits.unref?.(); },
    heard,
  };
}
