/** A new page begins at its top; one gone back to stands where it was left. */
import { useLayoutEffect, type RefObject } from 'react';

const left = new Map<string, number>();
let backwards = false;
if (typeof window !== 'undefined') window.addEventListener('popstate', () => { backwards = true; }, true);

/** The words of a page may come a moment later than the page: until they do, or a hand takes over, the place is sought again. */
function holdAt(box: HTMLElement, goal: number): () => void {
  const put = () => {
    box.scrollTop = goal;
    if (goal && Math.abs(box.scrollTop - goal) <= 2) stop();
  };
  const grown = new MutationObserver(put);
  const HANDS = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  const stop = () => { grown.disconnect(); for (const by of HANDS) window.removeEventListener(by, stop, true); };
  if (goal) {
    grown.observe(box, { childList: true, subtree: true });
    for (const by of HANDS) window.addEventListener(by, stop, { capture: true, passive: true });
  }
  put();
  return stop;
}

/** `ref`: the box that scrolls. `at`: the page that stands in it; what is only opened beside a list is no page of its own. */
export function useScroll(ref: RefObject<HTMLElement | null>, at: string): void {
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const stop = holdAt(box, backwards ? left.get(at) ?? 0 : 0);
    backwards = false;
    const keep = () => left.set(at, box.scrollTop);
    box.addEventListener('scroll', keep, { passive: true });
    return () => { stop(); box.removeEventListener('scroll', keep); };
  }, [ref, at]);
}
