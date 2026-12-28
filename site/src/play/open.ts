/** Into the player and out of it again, to where they were. */
import { flushSync } from 'react-dom';
import { go } from '../route.ts';

let pushed = false;

/** The page is made inside the tap, so that the films on it may sound. */
export function play(): void {
  pushed = true;
  flushSync(() => go('/play'));
}
export function leave(): void {
  if (pushed) history.back();
  else go('/film', true);
  pushed = false;
}
