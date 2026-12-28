/**
 * The talk opens at its newest words, with a whole bubble at the top: one that would be cut by the edge stays above it,
 * and the room it leaves stands empty at the foot. It keeps so while pictures come in, until they scroll themselves.
 */
import { useLayoutEffect, type RefObject } from 'react';
import { restAt } from './rest-at.ts';

export function useNewest(list: RefObject<HTMLDivElement | null>, foot: RefObject<HTMLDivElement | null>, count: number): void {
  useLayoutEffect(() => {
    const box = list.current!;
    const end = foot.current!;
    const place = () => {
      end.style.height = '0px';
      const top = box.getBoundingClientRect().top - box.scrollTop;
      const tops = [...box.querySelectorAll('.bubble')].map((b) => b.getBoundingClientRect().top - top);
      const { scroll, empty } = restAt(tops, box.scrollHeight, box.clientHeight);
      end.style.height = `${empty}px`;
      box.scrollTop = scroll;
    };
    const watch = new ResizeObserver(place);
    const theirs = () => watch.disconnect();
    watch.observe(box);
    for (const child of box.children) if (child !== end) watch.observe(child);
    place();
    for (const kind of ['pointerdown', 'wheel', 'keydown'] as const) box.addEventListener(kind, theirs, { passive: true });
    return () => {
      watch.disconnect();
      for (const kind of ['pointerdown', 'wheel', 'keydown'] as const) box.removeEventListener(kind, theirs);
    };
  }, [list, foot, count]);
}
