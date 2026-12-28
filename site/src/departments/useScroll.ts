/** A new page begins at its top; one gone back to stands where it was left. */
import { useLayoutEffect, type RefObject } from 'react';

const left = new Map<string, number>();
let backwards = false;
if (typeof window !== 'undefined') window.addEventListener('popstate', () => { backwards = true; }, true);

/** On a phone the whole page scrolls; on the desk the list, or the reading region. */
const boxOf = (page: HTMLElement): HTMLElement | null =>
  page.classList.contains('phone') ? page : page.querySelector<HTMLElement>('.dp-main, .dp-list');

/** The words of a page may come a moment later than the page: until they do, or a hand takes over, the place is sought again. */
function holdAt(page: HTMLElement, goal: number): () => void {
  const put = () => {
    const box = boxOf(page);
    if (box) box.scrollTop = goal;
    if (goal && Math.abs((box?.scrollTop ?? 0) - goal) <= 2) stop();
  };
  const grown = new MutationObserver(put);
  const HANDS = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  const stop = () => { grown.disconnect(); for (const by of HANDS) window.removeEventListener(by, stop, true); };
  if (goal) {
    grown.observe(page, { childList: true, subtree: true });
    for (const by of HANDS) window.addEventListener(by, stop, { capture: true, passive: true });
  }
  put();
  return stop;
}

export function useScroll(ref: RefObject<HTMLElement | null>, url: string): void {
  useLayoutEffect(() => {
    const page = ref.current;
    if (!page) return;
    const stop = holdAt(page, backwards ? left.get(url) ?? 0 : 0);
    backwards = false;
    const keep = (e: Event) => { const box = boxOf(page); if (box && e.target === box) left.set(url, box.scrollTop); };
    window.addEventListener('scroll', keep, { capture: true, passive: true });
    return () => { stop(); window.removeEventListener('scroll', keep, true); };
  }, [ref, url]);
}
