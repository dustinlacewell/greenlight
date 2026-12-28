/**
 * One tap plays: a tap on a film's still opens its page and the film there runs at once. The page is made inside the
 * tap (a phone lets a film sound only then), and the first film on it takes the word that it is to run.
 */
import { flushSync } from 'react-dom';

let due = false;

export function takeArrival(): boolean {
  const was = due;
  due = false;
  return was;
}

export function openPlaying(open: () => void): void {
  due = true;
  flushSync(open);
  due = false;
  document.querySelector<HTMLVideoElement>('.screen:not(.warm) video, .stage video')?.play().catch(() => {});
}
