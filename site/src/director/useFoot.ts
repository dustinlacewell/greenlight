/** The talk rests at its newest words and stays there while more come, until they scroll up to read. A film that plays in sight is not moved away. */
import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { atFoot, restsAfter, type Stand } from './foot.ts';

const standOf = (el: HTMLElement): Stand => ({ top: el.scrollTop, height: el.scrollHeight, room: el.clientHeight });

/** The film that plays, where at least half of it is seen. */
function playingIn(el: HTMLElement): HTMLVideoElement | undefined {
  const room = el.getBoundingClientRect();
  return [...el.querySelectorAll('video')].find((v) => {
    if (v.paused || v.ended) return false;
    const film = v.getBoundingClientRect();
    return Math.min(film.bottom, room.bottom) - Math.max(film.top, room.top) > film.height / 2;
  });
}

export function useFoot(box: RefObject<HTMLDivElement | null>, inner: RefObject<HTMLDivElement | null>) {
  const rests = useRef(true);
  const was = useRef<Stand>({ top: 0, height: 0, room: 0 });
  const [away, setAway] = useState(false);
  const look = useCallback(() => {
    was.current = standOf(box.current!);
    setAway(!atFoot(was.current));
  }, [box]);
  const toFoot = useCallback(() => {
    rests.current = true;
    box.current!.scrollTop = box.current!.scrollHeight;
    look();
  }, [box, look]);
  useLayoutEffect(() => {
    const el = box.current!;
    const keep = () => {
      const film = rests.current && playingIn(el);
      // Begun at the foot it takes the whole width, and is seen whole.
      if (film) film.scrollIntoView({ block: 'nearest' });
      else if (rests.current) el.scrollTop = el.scrollHeight;
      look();
    };
    const scrolled = () => { rests.current = restsAfter(rests.current, was.current, standOf(el)); look(); };
    const watch = new ResizeObserver(keep);
    watch.observe(el);
    watch.observe(inner.current!);
    el.addEventListener('scroll', scrolled, { passive: true });
    keep();
    return () => { watch.disconnect(); el.removeEventListener('scroll', scrolled); };
  }, [box, inner, look]);
  /** What is put in above leaves the words they read where they are. */
  const holding = useCallback(async (job: () => Promise<void>) => {
    const el = box.current!;
    const below = el.scrollHeight - el.scrollTop;
    rests.current = false;
    await job();
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - below; });
  }, [box]);
  /** What a hand opens stays under the hand: the talk does not go to its foot for it. */
  const letGo = useCallback(() => { rests.current = false; }, []);
  /** Goes to one message, and stays there. */
  const bringTo = useCallback((one: HTMLElement) => {
    rests.current = false;
    one.scrollIntoView({ block: 'center' });
    one.animate([{ opacity: .3 }, { opacity: 1 }], 700);
    look();
  }, [look]);
  return { away, toFoot, holding, bringTo, letGo };
}
